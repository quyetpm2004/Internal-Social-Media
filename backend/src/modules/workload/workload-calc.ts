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
  openCount: number;
  overdueCount: number;
  remainingMinutes: number;
  overdueMinutes: number;
  holidayCount: number;
  breakdown: Record<WorkloadSource, number>;
  contributions: Array<{ taskId: number; minutes: number; overdue: boolean }>;
};

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function utcDay(date: Date): number {
  return Math.floor(date.getTime() / DAY_MS);
}

function isWeekend(day: number): boolean {
  const weekday = (day + 4) % 7;
  return weekday === 0 || weekday === 6;
}

function isWorkingDay(day: number, holidays: ReadonlySet<number>): boolean {
  return !isWeekend(day) && !holidays.has(day);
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

function countWorkingDaysBetween(
  startDay: number,
  endDay: number,
  holidays: ReadonlySet<number>,
): number {
  let count = 0;
  for (let day = startDay; day <= endDay; day += 1) {
    if (isWorkingDay(day, holidays)) count += 1;
  }
  return count;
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
  holidays: ReadonlySet<number> = new Set(),
): WorkloadResult {
  const weekStartDay = utcDay(startOfWeek(weekStart));
  const weekEndDay = weekStartDay + 6;
  const todayDay = utcDay(today);
  const currentWeekStartDay = utcDay(startOfWeek(today));
  const workingDaysInWeek = countWorkingDaysBetween(
    weekStartDay,
    weekEndDay,
    holidays,
  );
  const capacityMinutes = workingDaysInWeek * MINUTES_PER_WORKDAY;
  const holidayCount =
    countWorkingDaysBetween(weekStartDay, weekEndDay, new Set()) -
    workingDaysInWeek;

  const breakdown: Record<WorkloadSource, number> = {
    THIS_PROJECT: 0,
    OTHER_PROJECT: 0,
    DEPARTMENT: 0,
  };
  const contributions: WorkloadResult["contributions"] = [];
  let plannedMinutes = 0;
  let overdueMinutes = 0;
  let uncountableCount = 0;
  let openCount = 0;
  let overdueCount = 0;
  let remainingMinutes = 0;

  const add = (task: WorkloadTaskInput, minutes: number, overdue: boolean) => {
    if (minutes <= 0) return;
    plannedMinutes += minutes;
    breakdown[task.source] += minutes;
    if (overdue) overdueMinutes += minutes;
    contributions.push({ taskId: task.id, minutes, overdue });
  };

  for (const task of tasks) {
    if (task.statusCategory === "DONE" || task.statusCategory === "CANCELLED") {
      continue;
    }
    const assignees = Math.max(task.assigneeCount, 1);
    const overdue = task.dueDate !== null && utcDay(task.dueDate) < todayDay;
    openCount += 1;
    if (overdue) overdueCount += 1;
    remainingMinutes += (task.estimatedMinutes ?? 0) / assignees;

    if (task.estimatedMinutes === null || task.dueDate === null) {
      uncountableCount += 1;
      continue;
    }

    if (overdue && weekStartDay >= currentWeekStartDay) {
      if (weekStartDay === currentWeekStartDay) {
        add(task, Math.round(task.estimatedMinutes / assignees), true);
      }
      continue;
    }

    const dueDay = utcDay(task.dueDate);
    const startDay = utcDay(task.startDate ?? task.createdAt);
    const workingDays = countWorkingDaysBetween(startDay, dueDay, holidays);
    if (workingDays === 0) {
      if (task.estimatedMinutes > 0) uncountableCount += 1;
      continue;
    }
    const overlapDays = countWorkingDaysBetween(
      Math.max(startDay, weekStartDay),
      Math.min(dueDay, weekEndDay),
      holidays,
    );
    add(
      task,
      Math.round(
        ((task.estimatedMinutes / workingDays) * overlapDays) / assignees,
      ),
      false,
    );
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
    openCount,
    overdueCount,
    remainingMinutes: Math.round(remainingMinutes),
    overdueMinutes,
    holidayCount,
    breakdown,
    contributions,
  };
}
