export const MINUTES_PER_WORKDAY = 480;

const DAY_MS = 24 * 60 * 60 * 1000;

export type WorkloadSource = "THIS_PROJECT" | "OTHER_PROJECT" | "DEPARTMENT";

export type WorkloadLevel = "FREE" | "OK" | "WARNING" | "OVERLOADED";

export type WorkloadTaskInput = {
  id: number;
  estimatedMinutes: number | null;
  startDate: Date | null;
  dueDate: Date | null;
  createdAt: Date;
  statusCategory: "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
  assigneeCount: number;
  source: WorkloadSource;
};

export type WorkloadResult = {
  weekStart: string;
  capacityMinutes: number;
  plannedMinutes: number;
  percent: number;
  level: WorkloadLevel;
  uncountableCount: number;
  breakdown: Record<WorkloadSource, number>;
  contributions: Array<{ taskId: number; minutes: number }>;
};

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function utcDay(date: Date): number {
  return Math.floor(date.getTime() / DAY_MS);
}

function isWorkingDay(day: number): boolean {
  // Todo: Exclude company holidays from working days
  const weekday = (day + 4) % 7;
  return weekday !== 0 && weekday !== 6;
}

function dayToDate(day: number): Date {
  return new Date(day * DAY_MS);
}

export function startOfWeek(date: Date): Date {
  const day = utcDay(date);
  const weekday = (day + 4) % 7;
  const offset = weekday === 0 ? 6 : weekday - 1;
  return dayToDate(day - offset);
}

function countWorkingDaysBetween(startDay: number, endDay: number): number {
  let count = 0;
  for (let day = startDay; day <= endDay; day += 1) {
    if (isWorkingDay(day)) count += 1;
  }
  return count;
}

export function countWorkingDays(start: Date, end: Date): number {
  return countWorkingDaysBetween(utcDay(start), utcDay(end));
}

export function levelOf(percent: number): WorkloadLevel {
  if (percent < 70) return "FREE";
  if (percent <= 100) return "OK";
  if (percent <= 120) return "WARNING";
  return "OVERLOADED";
}

export function computeWorkload(
  tasks: WorkloadTaskInput[],
  weekStart: Date,
  today: Date,
): WorkloadResult {
  // TODO: Fetch company holidays and pass
  // them to the workload calculation.
  const weekStartDay = utcDay(startOfWeek(weekStart));
  const weekEndDay = weekStartDay + 6;
  const todayDay = utcDay(today);
  const capacityMinutes =
    countWorkingDaysBetween(weekStartDay, weekEndDay) * MINUTES_PER_WORKDAY;

  const breakdown: Record<WorkloadSource, number> = {
    THIS_PROJECT: 0,
    OTHER_PROJECT: 0,
    DEPARTMENT: 0,
  };
  const contributions: Array<{ taskId: number; minutes: number }> = [];
  let plannedMinutes = 0;
  let uncountableCount = 0;

  for (const task of tasks) {
    if (task.statusCategory === "DONE" || task.statusCategory === "CANCELLED") {
      continue;
    }
    if (task.estimatedMinutes === null || task.dueDate === null) {
      uncountableCount += 1;
      continue;
    }
    const dueDay = utcDay(task.dueDate);
    if (dueDay < todayDay) {
      // TODO: Track overdue tasks separately,
      // including overdue count and remaining effort.
      uncountableCount += 1;
      continue;
    }
    const startDay = utcDay(task.startDate ?? task.createdAt);
    const workingDays = countWorkingDaysBetween(startDay, dueDay);
    if (workingDays === 0) {
      if (task.estimatedMinutes > 0) uncountableCount += 1;
      continue;
    }
    const overlapDays = countWorkingDaysBetween(
      Math.max(startDay, weekStartDay),
      Math.min(dueDay, weekEndDay),
    );
    const minutes = Math.round(
      ((task.estimatedMinutes / workingDays) * overlapDays) /
        Math.max(task.assigneeCount, 1),
    );
    if (minutes > 0) {
      plannedMinutes += minutes;
      breakdown[task.source] += minutes;
      contributions.push({ taskId: task.id, minutes });
    }
  }

  const percent =
    capacityMinutes > 0
      ? Math.round((plannedMinutes / capacityMinutes) * 1000) / 10
      : 0;

  return {
    weekStart: isoDate(dayToDate(weekStartDay)),
    capacityMinutes,
    plannedMinutes,
    percent,
    level: levelOf(percent),
    uncountableCount,
    breakdown,
    contributions,
  };
}
