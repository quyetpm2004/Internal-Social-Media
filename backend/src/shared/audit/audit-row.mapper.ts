export interface ClickhouseAuditRow {
  event_id: string;
  outbox_id: number;
  occurred_at: string;
  action: string;
  actor_id: number;
  actor_name: string;
  entity_type: string;
  entity_id: number;
  project_id: number;
  department_id: number;
  group_id: number;
  from_status_id: number;
  from_status_name: string;
  from_category: string;
  to_status_id: number;
  to_status_name: string;
  to_category: string;
  data: string;
  request_id: string;
  ip: string;
  user_agent: string;
}

interface StatusColumns {
  id: number;
  name: string;
  category: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toId(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : 0;
}

function toText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function toStatus(value: unknown): StatusColumns {
  if (!isRecord(value)) return { id: 0, name: "", category: "" };
  return {
    id: toId(value.id),
    name: toText(value.name),
    category: toText(value.category),
  };
}

function toClickhouseTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid occurredAt");
  return date.toISOString().replace("T", " ").replace("Z", "");
}

export function toClickhouseRow(
  outboxId: number,
  payload: unknown,
): ClickhouseAuditRow {
  if (!isRecord(payload)) throw new Error("Invalid payload");

  const eventId = toText(payload.eventId);
  const action = toText(payload.action);
  if (!eventId || !action) throw new Error("Missing eventId or action");

  const data = isRecord(payload.data) ? payload.data : {};
  const from = toStatus(data.from);
  const to = toStatus(data.to ?? data.status);
  // data.status: create task

  return {
    event_id: eventId,
    outbox_id: outboxId,
    occurred_at: toClickhouseTime(toText(payload.occurredAt)),
    action,
    actor_id: toId(payload.actorId),
    actor_name: toText(payload.actorName),
    entity_type: toText(payload.entityType),
    entity_id: toId(payload.entityId),
    project_id: toId(payload.projectId),
    department_id: toId(payload.departmentId),
    group_id: toId(payload.groupId),
    from_status_id: from.id,
    from_status_name: from.name,
    from_category: from.category,
    to_status_id: to.id,
    to_status_name: to.name,
    to_category: to.category,
    data: JSON.stringify(data),
    request_id: toText(payload.requestId),
    ip: toText(payload.ip),
    user_agent: toText(payload.userAgent),
  };
}
