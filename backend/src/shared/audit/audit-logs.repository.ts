import { getClickhouse } from "@/shared/utils/clickhouse";

export interface AuditLogRow {
  event_id: string;
  occurred_ms: string;
  action: string;
  actor_id: number;
  actor_name: string;
  entity_type: string;
  entity_id: number;
  project_id: number;
  department_id: number;
  ip: string;
  data: string;
}

export interface AuditLogFilter {
  search?: string;
  action?: string;
  entityType?: string;
  fromMs?: number;
  toMs?: number;
}

export interface AuditSummaryRow {
  total: string;
  failed_logins: string;
  permission_changes: string;
  active_users: string;
}

export interface SuspiciousIpRow {
  ip: string;
  count: string;
}

// Các nhóm hành động liên quan đến thay đổi phân quyền.
const PERMISSION_PREFIXES = [
  "admin.user",
  "department.manager",
  "department.member",
  "project.member",
  "project.manager",
];

function buildWhere(filter: AuditLogFilter) {
  const conditions: string[] = ["1 = 1"];
  const params: Record<string, unknown> = {};

  if (filter.action) {
    conditions.push("action = {action:String}");
    params.action = filter.action;
  }
  if (filter.entityType) {
    conditions.push("entity_type = {entityType:String}");
    params.entityType = filter.entityType;
  }
  if (filter.fromMs !== undefined) {
    conditions.push("occurred_at >= fromUnixTimestamp64Milli({fromMs:Int64})");
    params.fromMs = filter.fromMs;
  }
  if (filter.toMs !== undefined) {
    conditions.push("occurred_at <= fromUnixTimestamp64Milli({toMs:Int64})");
    params.toMs = filter.toMs;
  }
  if (filter.search) {
    conditions.push(
      `(positionCaseInsensitive(actor_name, {search:String}) > 0
        OR positionCaseInsensitive(ip, {search:String}) > 0
        OR positionCaseInsensitive(action, {search:String}) > 0)`,
    );
    params.search = filter.search;
  }

  return { where: conditions.join(" AND "), params };
}

export async function listAuditLogRows(
  filter: AuditLogFilter,
  page: number,
  limit: number,
): Promise<{ rows: AuditLogRow[]; total: number }> {
  const { where, params } = buildWhere(filter);
  const client = getClickhouse();

  const [rowsResult, countResult] = await Promise.all([
    client.query({
      query: `
        SELECT
          toString(event_id) AS event_id,
          toUnixTimestamp64Milli(occurred_at) AS occurred_ms,
          action,
          actor_id,
          actor_name,
          entity_type,
          entity_id,
          project_id,
          department_id,
          ip,
          data
        FROM audit_events FINAL
        WHERE ${where}
        ORDER BY occurred_at DESC, outbox_id DESC
        LIMIT {limit:UInt32} OFFSET {offset:UInt32}
      `,
      query_params: { ...params, limit, offset: (page - 1) * limit },
      format: "JSONEachRow",
    }),
    client.query({
      query: `SELECT count() AS total FROM audit_events FINAL WHERE ${where}`,
      query_params: params,
      format: "JSONEachRow",
    }),
  ]);

  const rows = await rowsResult.json<AuditLogRow>();
  const counts = await countResult.json<{ total: string }>();
  return { rows, total: Number(counts[0]?.total ?? 0) };
}

export async function getAuditSummaryRows(input: {
  sinceMs: number;
  bruteForceSinceMs: number;
  bruteForceThreshold: number;
}): Promise<{ summary: AuditSummaryRow | undefined; suspicious: SuspiciousIpRow[] }> {
  const client = getClickhouse();
  const permissionCondition = PERMISSION_PREFIXES.map(
    (_, index) => `startsWith(action, {prefix${index}:String})`,
  ).join(" OR ");
  const prefixParams = Object.fromEntries(
    PERMISSION_PREFIXES.map((prefix, index) => [`prefix${index}`, prefix]),
  );

  const [summaryResult, suspiciousResult] = await Promise.all([
    client.query({
      query: `
        SELECT
          count() AS total,
          countIf(action = 'auth.login_failed') AS failed_logins,
          countIf(${permissionCondition}) AS permission_changes,
          uniqExactIf(actor_id, actor_id > 0) AS active_users
        FROM audit_events FINAL
        WHERE occurred_at >= fromUnixTimestamp64Milli({sinceMs:Int64})
      `,
      query_params: { sinceMs: input.sinceMs, ...prefixParams },
      format: "JSONEachRow",
    }),
    client.query({
      query: `
        SELECT ip, count() AS count
        FROM audit_events FINAL
        WHERE action = 'auth.login_failed'
          AND ip != ''
          AND occurred_at >= fromUnixTimestamp64Milli({sinceMs:Int64})
        GROUP BY ip
        HAVING count() >= {threshold:UInt32}
        ORDER BY count DESC
        LIMIT 10
      `,
      query_params: {
        sinceMs: input.bruteForceSinceMs,
        threshold: input.bruteForceThreshold,
      },
      format: "JSONEachRow",
    }),
  ]);

  const summary = (await summaryResult.json<AuditSummaryRow>())[0];
  const suspicious = await suspiciousResult.json<SuspiciousIpRow>();
  return { summary, suspicious };
}
