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

export type OverdueTaskAssignee = {
  id: number;
  name: string;
  email: string;
  department: { id: number; name: string } | null;
  positionName: string | null;
  avatarUrl: string | null;
};

export type OverdueTask = {
  id: number;
  code: string;
  title: string;
  priority: TaskPriority;
  dueDate: string;
  overdueDays: number;
  status: { name: string; color: string | null; category: WorkCategory };
  project: { id: number; name: string } | null;
  department: { id: number; name: string } | null;
  assignees: OverdueTaskAssignee[];
};

export type OverdueDepartmentCount = {
  id: number;
  name: string;
  count: number;
};

export type OverdueTaskResponse = {
  today: string;
  scope: "ALL" | "DEPARTMENT";
  total: number;
  departments: OverdueDepartmentCount[];
  items: OverdueTask[];
  pagination: PaginationData;
};

export type OverdueTaskQuery = {
  q?: string;
  assignee?: string;
  from?: string;
  to?: string;
  departmentId?: number;
  page: number;
  limit: number;
};
