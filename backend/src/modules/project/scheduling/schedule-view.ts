import type { ScheduleResult } from "@/modules/project/scheduling/cpm";
import type {
  BuiltTask,
  DurationSource,
  ScheduleMode,
  ScheduleTaskRow,
  StatusCategory,
} from "@/modules/project/scheduling/schedule-builder";
import type { ResolveResult } from "@/modules/project/scheduling/scheduling.types";
import { MINUTES_PER_WORKDAY, type WorkCalendar, isoDate } from "@/shared/utils/work-calendar";

export type ScheduleStatus = "OK" | "EMPTY" | "CYCLE";

export type ScheduleTaskView = {
  taskId: number;
  code: string;
  title: string;
  statusCategory: StatusCategory;
  durationDays: number;
  durationSource: DurationSource;
  es: number;
  ef: number;
  ls: number;
  lf: number;
  totalFloatDays: number;
  earlyStart: string;
  earlyFinish: string;
  lateStart: string;
  lateFinish: string;
  plannedStart: string | null;
  plannedDue: string | null;
  finishVarianceDays: number | null;
  isCritical: boolean;
  pinned: boolean;
};

export type ScheduleIssue = {
  taskId: number;
  code: string;
  title: string;
};

export type ProjectScheduleView = {
  status: ScheduleStatus;
  mode: ScheduleMode;
  dataDate: string;
  projectStart: string;
  projectDeadline: string;
  projectFinish: string | null;
  durationDays: number | null;
  delayDays: number | null;
  timeline: string[];
  tasks: ScheduleTaskView[];
  criticalPaths: number[][];
  pathsTruncated: boolean;
  criticalDependencyIds: number[];
  issues: ScheduleIssue[];
};

export type ScheduleViewContext = {
  mode: ScheduleMode;
  dataDate: Date;
  projectStart: Date;
  projectDeadline: Date;
  calendar: WorkCalendar;
  rows: ScheduleTaskRow[];
};

export function toDays(minutes: number): number {
  return Math.round((minutes / MINUTES_PER_WORKDAY) * 100) / 100;
}

export function emptyScheduleView(
  context: ScheduleViewContext,
  status: ScheduleStatus,
): ProjectScheduleView {
  return {
    status,
    mode: context.mode,
    dataDate: isoDate(context.dataDate),
    projectStart: isoDate(context.projectStart),
    projectDeadline: isoDate(context.projectDeadline),
    projectFinish: null,
    durationDays: null,
    delayDays: null,
    timeline: [],
    tasks: [],
    criticalPaths: [],
    pathsTruncated: false,
    criticalDependencyIds: [],
    issues: [],
  };
}

export function buildIssueView(
  context: ScheduleViewContext,
  result: Extract<ResolveResult, { status: "CYCLE" }>,
): ProjectScheduleView {
  const rowById = new Map(context.rows.map((row) => [row.id, row]));
  const issues = [...new Set(result.taskIds)].map((taskId): ScheduleIssue => {
    const row = rowById.get(taskId);
    return { taskId, code: row?.code ?? `#${taskId}`, title: row?.title ?? "" };
  });
  return { ...emptyScheduleView(context, "CYCLE"), issues };
}

export function buildScheduleView(
  context: ScheduleViewContext,
  built: BuiltTask[],
  result: ScheduleResult,
): ProjectScheduleView {
  const { calendar } = context;
  const rowById = new Map(context.rows.map((row) => [row.id, row]));
  const builtById = new Map(built.map((task) => [task.id, task]));

  const tasks = result.tasks.map((item): ScheduleTaskView => {
    const row = rowById.get(item.taskId)!;
    const task = builtById.get(item.taskId)!;
    const earlyFinish = calendar.finishDateOf(item.ef);
    const lateFinish = calendar.finishDateOf(item.lf);
    const isMilestone = task.duration === 0;
    return {
      taskId: item.taskId,
      code: row.code,
      title: row.title,
      statusCategory: row.statusCategory,
      durationDays: toDays(task.duration),
      durationSource: task.durationSource,
      es: toDays(item.es),
      ef: toDays(item.ef),
      ls: toDays(item.ls),
      lf: toDays(item.lf),
      totalFloatDays: toDays(item.totalFloat),
      earlyStart: isoDate(isMilestone ? earlyFinish : calendar.startDateOf(item.es)),
      earlyFinish: isoDate(earlyFinish),
      lateStart: isoDate(isMilestone ? lateFinish : calendar.startDateOf(item.ls)),
      lateFinish: isoDate(lateFinish),
      plannedStart: row.startDate ? isoDate(row.startDate) : null,
      plannedDue: row.dueDate ? isoDate(row.dueDate) : null,
      finishVarianceDays: row.dueDate ? calendar.workdayDiff(row.dueDate, earlyFinish) : null,
      isCritical: item.isCritical,
      pinned: task.pinned,
    };
  });

  const projectFinish = calendar.finishDateOf(result.projectDuration);
  const timelineLength = Math.ceil(result.projectDuration / MINUTES_PER_WORKDAY);

  return {
    ...emptyScheduleView(context, "OK"),
    projectFinish: isoDate(projectFinish),
    durationDays: toDays(result.projectDuration),
    delayDays: calendar.workdayDiff(context.projectDeadline, projectFinish),
    timeline: calendar.timeline(timelineLength).map(isoDate),
    tasks,
    criticalPaths: result.criticalPaths,
    pathsTruncated: result.pathsTruncated,
    criticalDependencyIds: result.criticalDependencyIds,
  };
}
