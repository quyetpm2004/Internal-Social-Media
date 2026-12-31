import type { TaskExtraction } from "@prisma/client";
import { env } from "@/configs/env";
import { createLlamaExtractor } from "@/modules/project/extraction/llama-extractor";
import { mapDrafts } from "@/modules/project/extraction/map-drafts";
import { modelOutputSchema } from "@/modules/project/extraction/model-output";
import * as extractionRepository from "@/modules/project/extraction/task-extraction.repository";
import { ExtractionError } from "@/modules/project/extraction/extraction.types";

const POLL_INTERVAL_MS = 2000;
const FAILED_MESSAGE = "Không trích xuất được công việc, vui lòng thử lại";
const INCOMPLETE_MESSAGE =
  "Một phần biên bản chưa trích xuất được, danh sách có thể thiếu công việc";
const INTERRUPTED_MESSAGE = "Máy chủ đã khởi động lại, vui lòng thử lại";

const extractor = createLlamaExtractor(env.taskExtractionModelUrl);

let timer: NodeJS.Timeout | null = null;
let currentTick: Promise<void> | null = null;
let stopped = true;
let shutdown = new AbortController();

async function runExtraction(row: TaskExtraction) {
  const [memberRows, taskTypes] = await Promise.all([
    extractionRepository.listMembers(row.projectId),
    extractionRepository.listActiveTaskTypes(row.projectId),
  ]);
  const people = [
    ...new Map(
      [...memberRows].reverse().map((item) => [item.userId, item]),
    ).values(),
  ].reverse();

  const result = await extractor.extract(
    {
      meetingDate: row.meetingDate.toISOString().slice(0, 10),
      members: people.map((item) => ({
        name: item.user.fullName,
        role: item.projectRole.key,
      })),
      taskTypes: taskTypes.map((item) => item.key),
      text: row.sourceText,
    },
    shutdown.signal,
  );

  const drafts = mapDrafts(modelOutputSchema.parse({ tasks: result.tasks }).tasks, {
    sourceText: row.sourceText,
    members: people.map((item) => ({
      userId: item.userId,
      fullName: item.user.fullName,
    })),
    taskTypes,
  });
  await extractionRepository.markReady(
    row.id,
    drafts,
    result.incomplete ? INCOMPLETE_MESSAGE : null,
  );
}

function failureMessage(error: unknown) {
  if (shutdown.signal.aborted) return INTERRUPTED_MESSAGE;
  return error instanceof ExtractionError ? error.message : FAILED_MESSAGE;
}

async function tick(): Promise<void> {
  try {
    const row = await extractionRepository.takeNextPending();
    if (row) {
      try {
        await runExtraction(row);
      } catch (error) {
        console.error(`Task extraction ${row.id} failed:`, error);
        await extractionRepository.markFailed(row.id, failureMessage(error));
      }
    }
  } catch (error) {
    console.error("Task extraction worker error:", error);
  }
  schedule();
}

function schedule(): void {
  if (stopped) return;
  timer = setTimeout(() => {
    currentTick = tick();
  }, POLL_INTERVAL_MS);
}

export async function startTaskExtractionWorker(): Promise<void> {
  if (!env.taskExtractionEnabled || !stopped) return;
  stopped = false;
  shutdown = new AbortController();
  await extractionRepository.failInterrupted(INTERRUPTED_MESSAGE);
  console.log(`Task extraction worker started (${env.taskExtractionModelUrl})`);
  currentTick = tick();
}

export async function stopTaskExtractionWorker(): Promise<void> {
  stopped = true;
  if (timer) clearTimeout(timer);
  shutdown.abort();
  await currentTick;
}
