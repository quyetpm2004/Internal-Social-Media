import { env } from "@/configs/env";
import { vietnamIso } from "@/modules/kpi/kpi.service";
import { runTaskDeadlineScan } from "@/modules/work/task-deadline.service";

const CHECK_INTERVAL_MS = 10 * 60 * 1000;

let timer: NodeJS.Timeout | null = null;
let currentTick: Promise<void> | null = null;
let stopped = true;
let lastRunDate: string | null = null;

function vietnamHour(date: Date) {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      hour12: false,
    }).format(date),
  );
}

async function tick(): Promise<void> {
  const now = new Date();
  const todayIso = vietnamIso(now);
  if (
    lastRunDate !== todayIso &&
    vietnamHour(now) >= env.taskDeadlineNotifyHour
  ) {
    try {
      const result = await runTaskDeadlineScan(todayIso);
      lastRunDate = todayIso;
      console.log(
        `Task deadline scan ${todayIso}: ${result.dueSoon} due soon, ${result.overdue} overdue, ${result.digest} digests`,
      );
    } catch (error) {
      console.error(
        "Task deadline worker error:",
        error instanceof Error ? error.message : String(error),
      );
    }
  }
  schedule();
}

function schedule(): void {
  if (stopped) return;
  timer = setTimeout(() => {
    currentTick = tick();
  }, CHECK_INTERVAL_MS);
}

export function startTaskDeadlineWorker(): void {
  if (!env.taskDeadlineWorkerEnabled || !stopped) return;
  stopped = false;
  console.log("Task deadline worker started");
  currentTick = tick();
}

export async function stopTaskDeadlineWorker(): Promise<void> {
  stopped = true;
  if (timer) clearTimeout(timer);
  timer = null;
  if (currentTick) await currentTick;
  currentTick = null;
}
