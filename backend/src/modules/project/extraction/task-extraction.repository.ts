import { Prisma, TaskExtractionStatus } from "@prisma/client";
import type { ExtractionDraft } from "@/modules/project/extraction/extraction.types";
import prisma from "@/shared/utils/prisma";

const OPEN_STATUSES = [
  TaskExtractionStatus.PENDING,
  TaskExtractionStatus.PROCESSING,
  TaskExtractionStatus.READY,
  TaskExtractionStatus.FAILED,
];

export function createExtraction(data: {
  projectId: number;
  createdById: number;
  sourceText: string;
  meetingDate: Date;
}) {
  return prisma.taskExtraction.create({ data });
}

export function findOpenExtraction(projectId: number, userId: number) {
  return prisma.taskExtraction.findFirst({
    where: { projectId, createdById: userId, status: { in: OPEN_STATUSES } },
    orderBy: { id: "desc" },
  });
}

export async function discardExtractions(
  projectId: number,
  userId: number,
  extractionId?: number,
) {
  const result = await prisma.taskExtraction.updateMany({
    where: {
      projectId,
      createdById: userId,
      status: { in: OPEN_STATUSES },
      ...(extractionId ? { id: extractionId } : {}),
    },
    data: {
      status: TaskExtractionStatus.DISCARDED,
      finishedAt: new Date(),
    },
  });
  return result.count;
}

export async function claimForSubmit(
  tx: Prisma.TransactionClient,
  projectId: number,
  userId: number,
  extractionId: number,
) {
  const result = await tx.taskExtraction.updateMany({
    where: {
      id: extractionId,
      projectId,
      createdById: userId,
      status: TaskExtractionStatus.READY,
    },
    data: { status: TaskExtractionStatus.SUBMITTED },
  });
  return result.count;
}

export async function takeNextPending() {
  const next = await prisma.taskExtraction.findFirst({
    where: { status: TaskExtractionStatus.PENDING },
    orderBy: { id: "asc" },
  });
  if (!next) return null;
  const claimed = await prisma.taskExtraction.updateMany({
    where: { id: next.id, status: TaskExtractionStatus.PENDING },
    data: { status: TaskExtractionStatus.PROCESSING },
  });
  return claimed.count === 1 ? next : null;
}

export function markReady(
  id: number,
  drafts: ExtractionDraft[],
  warning: string | null,
) {
  return prisma.taskExtraction.updateMany({
    where: { id, status: TaskExtractionStatus.PROCESSING },
    data: {
      status: TaskExtractionStatus.READY,
      drafts: drafts as unknown as Prisma.InputJsonValue,
      errorMessage: warning,
      finishedAt: new Date(),
    },
  });
}

export function markFailed(id: number, errorMessage: string) {
  return prisma.taskExtraction.updateMany({
    where: { id, status: TaskExtractionStatus.PROCESSING },
    data: {
      status: TaskExtractionStatus.FAILED,
      errorMessage,
      finishedAt: new Date(),
    },
  });
}

export function failInterrupted(errorMessage: string) {
  return prisma.taskExtraction.updateMany({
    where: { status: TaskExtractionStatus.PROCESSING },
    data: {
      status: TaskExtractionStatus.FAILED,
      errorMessage,
      finishedAt: new Date(),
    },
  });
}

export function listMembers(projectId: number) {
  return prisma.projectMember.findMany({
    where: { projectId },
    orderBy: { id: "asc" },
    select: {
      userId: true,
      user: { select: { fullName: true } },
      projectRole: { select: { key: true } },
    },
  });
}

export function listActiveTaskTypes(projectId: number) {
  return prisma.projectTaskType.findMany({
    where: { projectId, isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, key: true },
  });
}
