import type {
  RelationshipType,
  ScheduleDependency,
  ScheduleTask,
} from "@/modules/project/scheduling/scheduling.types";
import { MINUTES_PER_WORKDAY, type WorkCalendar, utcDay } from "@/shared/utils/work-calendar";

export type ScheduleMode = "PLAN" | "ACTUAL";
export type StatusCategory = "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";

export type DurationSource = "DATES" | "ESTIMATE" | "DEFAULT" | "REMAINING" | "ACTUAL";

export type ScheduleTaskRow = {
  id: number;
  code: string;
  title: string;
  startDate: Date | null;
  dueDate: Date | null;
  estimatedMinutes: number | null;
  completedAt: Date | null;
  statusCategory: StatusCategory;
};

export type ScheduleDependencyRow = {
  id: number;
  predecessorTaskId: number;
  successorTaskId: number;
  relationshipType: RelationshipType;
  lag: number;
  lagUnit: "DAY" | "HOUR";
};

export type BuiltTask = ScheduleTask & { durationSource: DurationSource };

const ONE_DAY = MINUTES_PER_WORKDAY;

export function toLagMinutes(lag: number, unit: "DAY" | "HOUR"): number {
  return Math.round(unit === "DAY" ? lag * MINUTES_PER_WORKDAY : lag * 60);
}

export function plannedDuration(
  row: ScheduleTaskRow,
  calendar: WorkCalendar,
): { duration: number; source: DurationSource } {
  if (row.startDate && row.dueDate && utcDay(row.dueDate) >= utcDay(row.startDate)) {
    const days = calendar.workingDaysInclusive(row.startDate, row.dueDate);
    if (days > 0) return { duration: days * ONE_DAY, source: "DATES" };
  }
  if (row.estimatedMinutes !== null) {
    return { duration: row.estimatedMinutes, source: "ESTIMATE" };
  }
  return { duration: ONE_DAY, source: "DEFAULT" };
}

export function buildScheduleTask(
  row: ScheduleTaskRow,
  calendar: WorkCalendar,
  mode: ScheduleMode,
  dataDate: Date,
): BuiltTask {
  const planned = plannedDuration(row, calendar);
  const base = { id: row.id, duration: planned.duration, durationSource: planned.source };
  if (mode === "PLAN") return { ...base, minStart: 0, pinned: false };

  if (row.statusCategory === "DONE") {
    return {
      id: row.id,
      duration: 0,
      durationSource: "ACTUAL",
      minStart: calendar.endOffsetOf(row.completedAt ?? dataDate),
      pinned: true,
    };
  }

  const minStart = calendar.offsetOf(dataDate);
  if (row.statusCategory === "IN_PROGRESS" && row.dueDate) {
    if (utcDay(row.dueDate) < utcDay(dataDate)) {
      return { id: row.id, duration: ONE_DAY, durationSource: "DEFAULT", minStart, pinned: false };
    }
    const days = calendar.workingDaysInclusive(dataDate, row.dueDate);
    return {
      id: row.id,
      duration: Math.max(days, 1) * ONE_DAY,
      durationSource: "REMAINING",
      minStart,
      pinned: false,
    };
  }
  return { ...base, minStart, pinned: false };
}

export function buildScheduleTasks(
  rows: ScheduleTaskRow[],
  calendar: WorkCalendar,
  mode: ScheduleMode,
  dataDate: Date,
): BuiltTask[] {
  return rows
    .filter((row) => row.statusCategory !== "CANCELLED")
    .map((row) => buildScheduleTask(row, calendar, mode, dataDate));
}

export function buildScheduleDependencies(
  rows: ScheduleDependencyRow[],
): ScheduleDependency[] {
  return rows.map((row) => ({
    id: row.id,
    predecessorId: row.predecessorTaskId,
    successorId: row.successorTaskId,
    type: row.relationshipType,
    lag: toLagMinutes(row.lag, row.lagUnit),
  }));
}
