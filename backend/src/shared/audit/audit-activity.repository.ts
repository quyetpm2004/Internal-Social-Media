import { getClickhouse } from "@/shared/utils/clickhouse";

export interface RecentTaskActivityRow {
  event_id: string;
  occurred_ms: string;
  action: string;
  actor_id: number;
  actor_name: string;
  entity_id: number;
  project_id: number;
  department_id: number;
  from_status_name: string;
  to_status_name: string;
  data: string;
}

const ACTIVITY_ACTIONS = [
  "task.created",
  "task.status_changed",
  "task.assigned",
  "task.commented",
];

export async function listRecentTaskActivityRows(
  limit: number,
): Promise<RecentTaskActivityRow[]> {
  const result = await getClickhouse().query({
    query: `
      SELECT
        toString(event_id) AS event_id,
        toUnixTimestamp64Milli(occurred_at) AS occurred_ms,
        action,
        actor_id,
        actor_name,
        entity_id,
        project_id,
        department_id,
        from_status_name,
        to_status_name,
        data
      FROM audit_events FINAL
      WHERE entity_type = 'task'
        AND action IN {actions:Array(String)}
      ORDER BY occurred_at DESC, outbox_id DESC
      LIMIT {limit:UInt32}
    `,
    query_params: { actions: ACTIVITY_ACTIONS, limit },
    format: "JSONEachRow",
  });
  return result.json<RecentTaskActivityRow>();
}
