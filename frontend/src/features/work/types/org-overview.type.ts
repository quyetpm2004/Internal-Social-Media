import type { WorkloadLevel } from "@/features/workload/types/workload.type";

export type PeriodKey = "week" | "month" | "quarter";

export type ProjectRow = {
  id: string;
  name: string;
  sprint: string;
  start: string;
  end: string;
  progress: number;
  tasksDone: number;
  tasksTotal: number;
  tasksLate: number;
  status: "slow" | "onTrack" | "done";
  archived?: boolean;
};

export type WorkloadRow = {
  id: string;
  name: string;
  avatarUrl?: string | null;
  email?: string | null;
  departmentName?: string | null;
  inProjectMinutes: number;
  outsideMinutes: number;
  overdueMinutes: number;
  plannedMinutes: number;
  capacityMinutes: number;
  percent: number;
  level: WorkloadLevel;
  open: number;
  overdue: number;
  uncountable: number;
};

export type ActivityItem = {
  id: string;
  message: { vi: string; en: string };
  time: { vi: string; en: string };
  project: string;
  actor: {
    id: number;
    name: string;
    avatarUrl: string | null;
    email: string | null;
    departmentName: string;
  } | null;
  tone: "blue" | "emerald" | "violet" | "amber";
};

export type OrgDashboardCard = {
  value: number | null;
  series: number[];
};

export type OrgDashboardCardKey =
  "onTime" | "running" | "lateProjects" | "overdueTasks" | "slowPeople";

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
  email: string | null;
  avatarUrl: string | null;
  departmentId: number | null;
  departmentName: string | null;
  inProjectMinutes: number;
  outsideMinutes: number;
  overdueMinutes: number;
  plannedMinutes: number;
  capacityMinutes: number;
  percent: number;
  level: WorkloadLevel;
  open: number;
  overdue: number;
  uncountable: number;
};

export type OrgDashboardTrend = {
  buckets: Array<{ from: string; to: string }>;
  series: Array<{ key: string; values: number[] }>;
};

export type OrgDashboardActivity = {
  id: string;
  action: string;
  actorId: number | null;
  actorName: string;
  actorEmail: string | null;
  actorAvatarUrl: string | null;
  actorDepartmentName: string | null;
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
  members: Array<{
    id: number;
    name: string;
    email: string;
    avatarUrl: string | null;
    late: number;
    idle: number;
  }>;
};

export type OrgDetailWorkload = OrgDashboardWorkload;

export type OrgTaskAssignee = {
  id: number;
  name: string;
  email: string | null;
  avatarUrl: string | null;
  departmentId: number | null;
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
    items: Array<{
      id: number;
      title: string;
      dueDate: string;
      projectId: number | null;
      departmentId: number | null;
      assignees: OrgTaskAssignee[];
    }>;
  };
  freshTasks: Array<{
    id: number;
    title: string;
    createdAt: string;
    projectId: number | null;
    departmentId: number | null;
    assignees: OrgTaskAssignee[];
  }>;
};
