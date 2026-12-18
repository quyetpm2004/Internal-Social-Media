import type {
  TaskLookupMetric,
  TaskLookupPeriod,
} from "@/features/work/types/work.type";

export const TASK_LOOKUP_PATH = "/work/tasks";

export const ORGANIZATION_METRICS: TaskLookupMetric[] = ["overdue", "onTime"];

export const METRIC_GROUPS: TaskLookupMetric[][] = [
  ["running", "done", "overdue", "dueToday", "onTime"],
  ["assigned", "late", "reopened"],
  ["todo", "inProgress", "cancelled"],
];

export const SNAPSHOT_METRICS: TaskLookupMetric[] = [
  "running",
  "overdue",
  "dueToday",
];

export function isTaskLookupMetric(value: string): value is TaskLookupMetric {
  return METRIC_GROUPS.some((group) =>
    group.includes(value as TaskLookupMetric),
  );
}

// nơi tạo link để sang trang work/tasks
export function taskLookupPath(
  metric: TaskLookupMetric,
  options: { period?: TaskLookupPeriod; departmentId?: number } = {},
) {
  const params = new URLSearchParams({ metric });
  if (options.period) params.set("period", options.period);
  if (options.departmentId) {
    params.set("departmentId", String(options.departmentId));
  }
  return `${TASK_LOOKUP_PATH}?${params.toString()}`;
}
