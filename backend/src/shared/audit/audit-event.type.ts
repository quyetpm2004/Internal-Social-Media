import type { WorkflowStatusCategory } from "@prisma/client";
import type { AuditAction } from "./audit-actions";

export type AuditEntityType =
  | "auth"
  | "user"
  | "task"
  | "task_proposal"
  | "project"
  | "post"
  | "comment"
  | "group"
  | "department"
  | "workflow_status"
  | "workflow_transition"
  | "task_type";

export interface AuditStatusSnapshot {
  id: number;
  name: string;
  category: WorkflowStatusCategory;
}

export interface TaskCreatedData {
  taskCode: string;
  title: string;
  status: AuditStatusSnapshot;
  workflowId: number;
  taskTypeId: number | null;
  priority: string;
}

export interface TaskStatusChangedData {
  taskCode: string;
  from: AuditStatusSnapshot;
  to: AuditStatusSnapshot;
  workflowId: number;
  assigneeIds: number[];
  reason: "status_update" | "task_update" | "rejected";
}

// Đưa vào recordEvent (service tạo)
export interface AuditEventInput {
  action: AuditAction;
  actorId: number | null;
  actorName?: string | null;
  entityType: AuditEntityType;
  entityId?: number | null;
  projectId?: number | null;
  departmentId?: number | null;
  groupId?: number | null;
  data?: Record<string, unknown>;
}

// Ghi vào bảng outbox_event (helper recordEvent tạo)
export interface AuditEvent {
  eventId: string;
  occurredAt: string;
  action: AuditAction;
  actorId: number | null;
  actorName: string | null;
  entityType: AuditEntityType;
  entityId: number | null;
  projectId: number | null;
  departmentId: number | null;
  groupId: number | null;
  data: Record<string, unknown>;
  requestId: string | null;
  ip: string | null;
  userAgent: string | null;
}
