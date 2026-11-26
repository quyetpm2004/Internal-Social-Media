export type WorkloadLevel = "FREE" | "OK" | "WARNING" | "OVERLOADED";

export type WorkloadSource = "THIS_PROJECT" | "OTHER_PROJECT" | "DEPARTMENT";

export type WorkloadBreakdown = Record<WorkloadSource, number>;

export type WorkloadSummary = {
  capacityMinutes: number;
  plannedMinutes: number;
  percent: number;
  level: WorkloadLevel;
  uncountableCount: number;
  breakdown: WorkloadBreakdown;
};

export type ProjectMemberWorkload = WorkloadSummary & {
  userId: number;
  fullName: string;
  avatarUrl: string | null;
};

export type DepartmentWorkloadTask = {
  taskId: number;
  code: string;
  title: string;
  projectName: string | null;
  minutes: number;
};

export type DepartmentMemberWorkload = ProjectMemberWorkload & {
  tasks: DepartmentWorkloadTask[];
};

export type WorkloadWeek<T> = {
  weekStart: string;
  items: T[];
};
