import type { Prisma, WorkflowStatusCategory } from "@prisma/client";
import { AUDIT_ACTIONS } from "./audit-actions";
import type {
  AuditStatusSnapshot,
  TaskCreatedData,
  TaskStatusChangedData,
} from "./audit-event.type";
import { recordEvent } from "./record-event";

export interface TaskAuditBase {
  actorId: number;
  taskId: number;
  taskCode: string;
  projectId: number | null;
  departmentId: number | null;
}

type FieldChange = { from: string | number | null; to: string | number | null };

function normalize(value: unknown): string | number | null {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "number" || typeof value === "string") return value;
  return String(value);
}

export function snapshotOf(status: {
  id: number;
  name: string;
  category: WorkflowStatusCategory;
}): AuditStatusSnapshot {
  return { id: status.id, name: status.name, category: status.category };
}

export async function loadStatusSnapshot(
  tx: Prisma.TransactionClient,
  statusId: number,
): Promise<AuditStatusSnapshot> {
  const status = await tx.workflowStatus.findUniqueOrThrow({
    where: { id: statusId },
    select: { id: true, name: true, category: true },
  });
  return snapshotOf(status);
}

export async function loadTaskStatusSnapshot(
  tx: Prisma.TransactionClient,
  taskId: number,
): Promise<AuditStatusSnapshot> {
  const task = await tx.task.findUniqueOrThrow({
    where: { id: taskId },
    select: { status: { select: { id: true, name: true, category: true } } },
  });
  return snapshotOf(task.status);
}

export function diffTaskFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): Record<string, FieldChange> {
  const changes: Record<string, FieldChange> = {};
  for (const key of Object.keys(after)) {
    const from = normalize(before[key]);
    const to = normalize(after[key]);
    if (from !== to) changes[key] = { from, to };
  }
  return changes;
}

export function diffIds(before: number[], after: number[]) {
  const previous = new Set(before);
  const next = new Set(after);
  return {
    added: [...next].filter((id) => !previous.has(id)),
    removed: [...previous].filter((id) => !next.has(id)),
  };
}

export function recordTaskCreated(
  tx: Prisma.TransactionClient,
  base: TaskAuditBase,
  data: Omit<TaskCreatedData, "taskCode">,
) {
  return recordEvent(tx, {
    action: AUDIT_ACTIONS.TASK_CREATED,
    actorId: base.actorId,
    entityType: "task",
    entityId: base.taskId,
    projectId: base.projectId,
    departmentId: base.departmentId,
    data: { taskCode: base.taskCode, ...data },
  });
}

export function recordTaskStatusChanged(
  tx: Prisma.TransactionClient,
  base: TaskAuditBase,
  data: Omit<TaskStatusChangedData, "taskCode">,
) {
  return recordEvent(tx, {
    action: AUDIT_ACTIONS.TASK_STATUS_CHANGED,
    actorId: base.actorId,
    entityType: "task",
    entityId: base.taskId,
    projectId: base.projectId,
    departmentId: base.departmentId,
    data: { taskCode: base.taskCode, ...data },
  });
}

export function recordTaskUpdated(
  tx: Prisma.TransactionClient,
  base: TaskAuditBase,
  changes: Record<string, FieldChange>,
  descriptionChanged: boolean,
) {
  return recordEvent(tx, {
    action: AUDIT_ACTIONS.TASK_UPDATED,
    actorId: base.actorId,
    entityType: "task",
    entityId: base.taskId,
    projectId: base.projectId,
    departmentId: base.departmentId,
    data: { taskCode: base.taskCode, changes, descriptionChanged },
  });
}

export function recordTaskAssigned(
  tx: Prisma.TransactionClient,
  base: TaskAuditBase,
  added: number[],
  removed: number[],
) {
  return recordEvent(tx, {
    action: AUDIT_ACTIONS.TASK_ASSIGNED,
    actorId: base.actorId,
    entityType: "task",
    entityId: base.taskId,
    projectId: base.projectId,
    departmentId: base.departmentId,
    data: { taskCode: base.taskCode, added, removed },
  });
}

export function recordTaskDeleted(
  tx: Prisma.TransactionClient,
  base: TaskAuditBase,
  data: { title: string; status: AuditStatusSnapshot },
) {
  return recordEvent(tx, {
    action: AUDIT_ACTIONS.TASK_DELETED,
    actorId: base.actorId,
    entityType: "task",
    entityId: base.taskId,
    projectId: base.projectId,
    departmentId: base.departmentId,
    data: { taskCode: base.taskCode, ...data },
  });
}
