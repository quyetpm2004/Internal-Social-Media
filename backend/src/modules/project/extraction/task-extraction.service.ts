import type { TaskExtraction } from "@prisma/client";
import type { ExtractionDraft } from "@/modules/project/extraction/extraction.types";
import {
  DocumentReadError,
  readDocument,
} from "@/modules/project/extraction/read-document";
import * as extractionRepository from "@/modules/project/extraction/task-extraction.repository";
import {
  MAX_SOURCE_LENGTH,
  type CreateTaskExtractionInput,
  type SubmitTaskExtractionInput,
} from "@/modules/project/extraction/task-extraction.schema";
import {
  assertMember,
  createProposalWithin,
  prepareProposal,
} from "@/modules/project/services/task-proposal.service";
import { assertDates, toDate } from "@/modules/project/task-common";
import { env } from "@/configs/env";
import { AppError } from "@/shared/errors/app-error";
import prisma from "@/shared/utils/prisma";

function assertExtractionEnabled() {
  if (!env.taskExtractionEnabled) {
    throw new AppError(503, "Chức năng trích xuất công việc chưa được bật");
  }
}

function presentExtraction(row: TaskExtraction) {
  const drafts = (
    typeof row.drafts === "string" ? JSON.parse(row.drafts) : row.drafts
  ) as ExtractionDraft[] | null;
  return {
    id: row.id,
    status: row.status,
    meetingDate: row.meetingDate.toISOString().slice(0, 10),
    sourceText: row.sourceText,
    drafts: drafts ?? [],
    errorMessage: row.errorMessage,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function readExtractionFile(
  projectId: number,
  userId: number,
  file: Express.Multer.File | undefined,
) {
  assertExtractionEnabled();
  await assertMember(projectId, userId);
  if (!file) throw new AppError(400, "Chưa chọn tệp");
  let text: string;
  try {
    text = await readDocument(file.originalname, file.buffer);
  } catch (error) {
    if (error instanceof DocumentReadError) {
      throw new AppError(400, error.message);
    }
    throw error;
  }
  if (text.length > MAX_SOURCE_LENGTH) {
    throw new AppError(400, "Nội dung tệp vượt quá 20000 ký tự");
  }
  return { text };
}

export async function createExtraction(
  projectId: number,
  userId: number,
  input: CreateTaskExtractionInput,
) {
  assertExtractionEnabled();
  await assertMember(projectId, userId);
  assertDates(input.meetingDate, null);

  const open = await extractionRepository.findOpenExtraction(projectId, userId);
  if (open?.status === "PENDING" || open?.status === "PROCESSING") {
    throw new AppError(409, "Bạn đang có một lượt trích xuất chưa xong");
  }
  await extractionRepository.discardExtractions(projectId, userId);

  const row = await extractionRepository.createExtraction({
    projectId,
    createdById: userId,
    sourceText: input.sourceText,
    meetingDate: toDate(input.meetingDate)!,
  });
  return presentExtraction(row);
}

export async function getCurrentExtraction(projectId: number, userId: number) {
  await assertMember(projectId, userId);
  const row = await extractionRepository.findOpenExtraction(projectId, userId);
  return row ? presentExtraction(row) : null;
}

export async function discardExtraction(
  projectId: number,
  userId: number,
  extractionId: number,
) {
  await assertMember(projectId, userId);
  const count = await extractionRepository.discardExtractions(
    projectId,
    userId,
    extractionId,
  );
  if (count === 0) throw new AppError(404, "Không tìm thấy lượt trích xuất");
}

export async function submitExtraction(
  projectId: number,
  userId: number,
  extractionId: number,
  input: SubmitTaskExtractionInput,
) {
  await assertMember(projectId, userId);
  const prepared: Awaited<ReturnType<typeof prepareProposal>>[] = [];
  for (const item of input.items) {
    prepared.push(await prepareProposal(projectId, userId, item));
  }

  await prisma.$transaction(
    async (tx) => {
      const claimed = await extractionRepository.claimForSubmit(
        tx,
        projectId,
        userId,
        extractionId,
      );
      if (claimed === 0) {
        throw new AppError(409, "Lượt trích xuất đã được xử lý");
      }
      for (const data of prepared) {
        await createProposalWithin(tx, projectId, userId, data);
      }
    },
    { timeout: 15000 },
  );
  return { count: prepared.length };
}
