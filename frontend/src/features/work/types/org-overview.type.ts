import type { PeriodKey } from "@/features/work/data/org-overview.mock";

export type OrgDashboardCard = {
  value: number | null;
  series: number[];
};

export type OrgDashboardCardKey =
  | "onTime"
  | "running"
  | "lateProjects"
  | "overdueTasks"
  | "slowPeople";

export type OrgDashboardProject = {
  id: number;
  name: string;
  sprint: string | null;
  startDate: string;
  endDate: string;
  progress: number;
  elapsed: number;
  level: "ok" | "warn" | "danger";
  tasksTotal: number;
  tasksDone: number;
  tasksLate: number;
};

export type OrgDashboardDepartment = {
  id: number;
  name: string;
  headcount: number;
  late: number;
  idle: number;
  kpi: number | null;
};

export type OrgDashboardWorkload = {
  id: number;
  name: string;
  inProject: number;
  outside: number;
  overdue: number;
};

export type OrgDashboardTrend = {
  buckets: Array<{ from: string; to: string }>;
  series: Array<{ key: string; values: number[] }>;
};

export type OrgDashboardActivity = {
  id: string;
  action: string;
  actorName: string;
  taskCode: string;
  taskTitle: string;
  scopeName: string | null;
  fromStatus: string | null;
  toStatus: string | null;
  occurredAt: string;
};

export type OrgDashboard = {
  period: PeriodKey;
  range: { from: string; to: string };
  today: string;
  cards: Record<OrgDashboardCardKey, OrgDashboardCard>;
  projects: OrgDashboardProject[];
  departments: OrgDashboardDepartment[];
  workload: OrgDashboardWorkload[];
  trend: OrgDashboardTrend;
  activities: OrgDashboardActivity[];
};

export type OrgDetailDepartment = OrgDashboardDepartment & {
  members: Array<{ id: number; name: string; late: number; idle: number }>;
};

export type OrgDetailWorkload = OrgDashboardWorkload & {
  departmentName: string | null;
};

export type OrgDetail = {
  period: PeriodKey;
  range: { from: string; to: string };
  today: string;
  counts: { lateProjects: number; overdueTasks: number };
  projects: OrgDashboardProject[];
  archivedProjects: OrgDashboardProject[];
  departments: OrgDetailDepartment[];
  workload: OrgDetailWorkload[];
  activities: OrgDashboardActivity[];
  slowTasks: {
    total: number;
    items: Array<{ id: number; title: string; dueDate: string }>;
  };
  freshTasks: Array<{ id: number; title: string; createdAt: string }>;
};
