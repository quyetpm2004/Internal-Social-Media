import { getClickhouse } from "@/shared/utils/clickhouse";

export interface TaskHistoryRow {
  event_id: string;
  occurred_ms: string;
  action: string;
  actor_id: number;
  from_status_name: string;
  from_category: string;
  to_status_name: string;
  to_category: string;
  data: string;
}

export async function listReopenedTaskIds(taskIds: number[]): Promise<number[]> {
  if (taskIds.length === 0) return [];
  const result = await getClickhouse().query({
    query: `
      SELECT DISTINCT entity_id
      FROM audit_events FINAL
      WHERE entity_type = 'task'
        AND action = 'task.status_changed'
        AND entity_id IN {taskIds:Array(UInt32)}
        AND from_category = 'DONE'
        AND to_category IN ('TODO', 'IN_PROGRESS')
    `,
    query_params: { taskIds },
    format: "JSONEachRow",
  });
  const rows = await result.json<{ entity_id: number }>();
  return rows.map((row) => Number(row.entity_id));
}

export async function listTaskHistoryRows(input: {
  projectId: number;
  taskId: number;
  limit: number;
}): Promise<TaskHistoryRow[]> {
  const result = await getClickhouse().query({
    query: `
      SELECT
        event_id,
        toUnixTimestamp64Milli(occurred_at) AS occurred_ms,
        action,
        actor_id,
        from_status_name,
        from_category,
        to_status_name,
        to_category,
        data
      FROM audit_events FINAL
      WHERE entity_type = 'task'
        AND project_id = {projectId:UInt32}
        AND entity_id = {taskId:UInt32}
      ORDER BY occurred_at ASC, outbox_id ASC
      LIMIT {limit:UInt32}
    `,
    query_params: {
      projectId: input.projectId,
      taskId: input.taskId,
      limit: input.limit,
    },
    format: "JSONEachRow",
  });
  return result.json<TaskHistoryRow>();
}
