import { AUDIT_ACTIONS } from "./audit-actions";
import type { AuditEventInput } from "./audit-event.type";

type ConfigAction =
  | typeof AUDIT_ACTIONS.CONFIG_CREATED
  | typeof AUDIT_ACTIONS.CONFIG_UPDATED
  | typeof AUDIT_ACTIONS.CONFIG_DELETED;

interface ConfigChange {
  actorId: number;
  projectId: number;
  entityType: AuditEventInput["entityType"];
  entityId: number | null;
  data?: Record<string, unknown>;
}

// Dựng sự kiện thay đổi cấu hình quy trình/loại công việc/vai trò dự án.
// Repository ghi sự kiện này trong cùng transaction với thao tác chính.
export function configEvent(
  action: ConfigAction,
  change: ConfigChange,
): AuditEventInput {
  return {
    action,
    actorId: change.actorId,
    entityType: change.entityType,
    entityId: change.entityId,
    projectId: change.projectId,
    data: change.data ?? {},
  };
}
