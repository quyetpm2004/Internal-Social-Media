import type { PaginationData } from "@/components/shared/Pagination";
import type { TaskPriority } from "@/features/department/types/department.type";

export type WorkScope = "mine" | "assigned";
export type WorkRole = "ASSIGNEE" | "REVIEWER" | "REPORTER";
export type WorkDue = "overdue" | "today" | "week" | "none";
export type WorkCategory = "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";

export type MyTask = {
  id: number;
  code: string;
  title: string;
  project: { id: number; name: string } | null;
  department: { id: number; name: string } | null;
  myRole: WorkRole;
  status: {
    id: number;
    name: string;
    key: string;
    color: string | null;
    category: WorkCategory;
  };
  dueDate: string | null;
};

export type MyTaskListResponse = {
  items: MyTask[];
  counts: { mine: number; assigned: number };
};

export type MyTaskQuery = {
  scope: WorkScope;
  q?: string;
  projectId?: number;
  role?: WorkRole;
  due?: WorkDue;
};

export type TaskLookupMetric =
  | "running"
  | "done"
  | "overdue"
  | "dueToday"
  | "onTime"
  | "assigned"
  | "late"
  | "reopened"
  | "todo"
  | "inProgress"
  | "cancelled";

export type TaskLookupPeriod = "week" | "month" | "quarter";

export type TaskLookupAssignee = {
  id: number;
  name: string;
  email: string;
  department: { id: number; name: string } | null;
  positionName: string | null;
  avatarUrl: string | null;
};

export type TaskLookupItem = {
  id: number;
  code: string;
  title: string;
  priority: TaskPriority;
  dueDate: string | null;
  lateDays: number;
  onTime: boolean;
  status: { name: string; color: string | null; category: WorkCategory };
  project: { id: number; name: string } | null;
  department: { id: number; name: string } | null;
  assignees: TaskLookupAssignee[];
};

export type TaskLookupDepartmentCount = {
  id: number;
  name: string;
  count: number | null;
};

export type TaskLookupResponse = {
  today: string;
  metric: TaskLookupMetric;
  period: TaskLookupPeriod;
  range: { from: string; to: string };
  scope: "ALL" | "DEPARTMENT";
  department: { id: number; name: string } | null;
  available: boolean;
  counts: Partial<Record<TaskLookupMetric, number | null>>;
  onTimeHits: number;
  organizationTotal: number | null;
  departments: TaskLookupDepartmentCount[];
  items: TaskLookupItem[];
  pagination: PaginationData;
};

export type TaskLookupQuery = {
  metric: TaskLookupMetric;
  period: TaskLookupPeriod;
  q?: string;
  assignee?: string;
  from?: string;
  to?: string;
  departmentId?: number;
  page: number;
  limit: number;
};
