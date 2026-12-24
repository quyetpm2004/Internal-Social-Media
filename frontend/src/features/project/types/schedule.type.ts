export type ScheduleMode = "PLAN" | "ACTUAL";

export type ScheduleStatus = "OK" | "EMPTY" | "CYCLE";

export type ScheduleDurationSource =
  | "DATES"
  | "ESTIMATE"
  | "DEFAULT"
  | "REMAINING"
  | "ACTUAL";

export type ScheduleStatusCategory =
  | "TODO"
  | "IN_PROGRESS"
  | "DONE"
  | "CANCELLED";

export type ScheduleTask = {
  taskId: number;
  code: string;
  title: string;
  statusCategory: ScheduleStatusCategory;
  durationDays: number;
  durationSource: ScheduleDurationSource;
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

export type ProjectSchedule = {
  status: ScheduleStatus;
  mode: ScheduleMode;
  dataDate: string;
  projectStart: string;
  projectDeadline: string;
  projectFinish: string | null;
  durationDays: number | null;
  delayDays: number | null;
  timeline: string[];
  tasks: ScheduleTask[];
  criticalPaths: number[][];
  pathsTruncated: boolean;
  criticalDependencyIds: number[];
  issues: ScheduleIssue[];
};
