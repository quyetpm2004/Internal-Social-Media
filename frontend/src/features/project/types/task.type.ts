import type { Pagination } from "@/features/admin/types/admin.type";
import type { ProjectPriority } from "@/features/project/types/project.type";

export type TaskMatch = "title" | "title_or_code";
export type TaskView = "table" | "grid";

export type TaskRef = {
  id: number;
  code: string;
  title: string;
};

export type TaskStatusInfo = {
  id: number;
  name: string;
  key: string;
  color: string | null;
  category: "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
};

export type TaskTypeInfo = {
  id: number;
  name: string;
  key: string;
};

export type TaskWorkflowInfo = {
  id: number;
  name: string;
};

export type TaskPerson = {
  userId: number;
  fullName: string;
  avatarUrl: string | null;
  email?: string;
  departmentName?: string | null;
  positionName?: string | null;
};

export type TaskAssignee = TaskPerson & {
  projectRole: {
    id: number;
    key: string;
    name: string;
  };
};

export type TaskListItem = {
  id: number;
  code: string;
  title: string;
  taskType: TaskTypeInfo;
  workflow: TaskWorkflowInfo;
  status: TaskStatusInfo;
  assignees: TaskAssignee[];
  priority: ProjectPriority;
  startDate: string | null;
  dueDate: string | null;
  createdAt: string;
  estimatedMinutes: number | null;
  canEdit: boolean;
};

export type TaskStatusSummary = {
  id: number;
  name: string;
  key: string;
  color: string | null;
  sortOrder: number;
  count: number;
  category?: TaskStatusInfo["category"];
};

export type TaskWorkflowSummary = {
  id: number;
  name: string;
  count: number;
};

export type TaskListSummary = {
  mode: "status" | "workflow";
  statuses?: TaskStatusSummary[];
  workflows?: TaskWorkflowSummary[];
};

export type TaskListResponse = {
  tasks: TaskListItem[];
  pagination: Pagination;
  summary: TaskListSummary;
};

export type TaskListParams = {
  page?: number;
  limit?: number;
  keyword?: string;
  match?: TaskMatch;
  workflowId?: number;
  taskTypeId?: number;
  statusId?: number;
  statusIds?: number[];
  assigneeId?: number;
  reporterId?: number;
  reviewerId?: number;
  date?: string;
  overdue?: boolean;
};

export type SaveTaskPayload = {
  title: string;
  description: string | null;
  workflowId: number;
  taskTypeId: number;
  statusId: number;
  priority: ProjectPriority;
  startDate: string | null;
  dueDate: string | null;
  estimatedMinutes: number | null;
  assignees: Array<{ projectRoleId: number; userId: number }>;
  reporterId: number;
  reviewerId: number | null;
  attachmentIds: number[];
  phaseId: number | null;
};

export type TaskAttachmentType = "IMAGE" | "VIDEO" | "FILE";

export type TaskAttachment = {
  id: number;
  fileName: string;
  mimeType: string;
  fileSize: number;
  attachmentType: TaskAttachmentType;
  fileUrl: string;
};

export type TaskAttachmentGroups = {
  images: TaskAttachment[];
  files: TaskAttachment[];
};

export type TaskComment = {
  id: number;
  content: string;
  createdAt: string;
  author: TaskPerson;
  attachments: TaskAttachment[];
};

/** Một bước duyệt mà người xem là người duyệt: duyệt = chuyển sang toStatus, từ chối = về rejectStatus. */
export type TaskApprovalAction = {
  toStatus: TaskStatusInfo;
  rejectStatus: TaskStatusInfo;
};

export type TaskDependencyBlocker = {
  taskId: number;
  code: string;
  title: string;
  relationshipType: "FS" | "SS" | "FF" | "SF";
};

export type TaskDependencyBlock = {
  category: TaskStatusInfo["category"];
  blockers: TaskDependencyBlocker[];
};

export type TaskDetail = {
  id: number;
  code: string;
  title: string;
  description: string | null;
  workflowId: number;
  taskTypeId: number;
  statusId: number;
  taskType: TaskTypeInfo;
  workflow: TaskWorkflowInfo;
  status: TaskStatusInfo;
  statusOptions: TaskStatusInfo[];
  dependencyBlocks?: TaskDependencyBlock[];
  approvalActions?: TaskApprovalAction[];
  priority: ProjectPriority;
  startDate: string | null;
  dueDate: string | null;
  estimatedMinutes: number | null;
  phaseId: number | null;
  assignees: TaskAssignee[];
  reporter: TaskPerson | null;
  reviewer: TaskPerson | null;
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
  canChangeStatus: boolean;
};

export type TaskHistoryStatus = {
  name: string;
  category: "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
};

export type TaskHistoryItem = {
  id: string;
  action: string;
  occurredAt: string;
  actor: {
    id: number;
    fullName: string;
    email: string;
    departmentName: string | null;
    positionName: string | null;
    avatarUrl: string | null;
  } | null;
  from: TaskHistoryStatus | null;
  to: TaskHistoryStatus | null;
  data: Record<string, unknown>;
};
