import { env } from "@/configs/env";
import { getClickhouse } from "@/shared/utils/clickhouse";

const AUDIT_EVENTS_DDL = (retentionDays: number) => `
CREATE TABLE IF NOT EXISTS audit_events (
  event_id UUID,
  outbox_id UInt64,
  occurred_at DateTime64(3, 'UTC'),
  action LowCardinality(String),
  actor_id UInt32,
  actor_name String,
  entity_type LowCardinality(String),
  entity_id UInt32,
  project_id UInt32,
  department_id UInt32,
  group_id UInt32,
  from_status_id UInt32,
  from_status_name String,
  from_category LowCardinality(String),
  to_status_id UInt32,
  to_status_name String,
  to_category LowCardinality(String),
  data String,
  request_id String,
  ip String,
  user_agent String,
  inserted_at DateTime64(3, 'UTC') DEFAULT now64(3)
)
ENGINE = ReplacingMergeTree(inserted_at)
PARTITION BY toYYYYMM(occurred_at)
ORDER BY (project_id, entity_type, entity_id, occurred_at, event_id)
TTL toDateTime(occurred_at) + INTERVAL ${retentionDays} DAY
`;

export async function ensureAuditClickhouseSchema(): Promise<void> {
  const retentionDays = Math.floor(env.auditClickhouseRetentionDays);
  const client = getClickhouse();
  await client.command({ query: AUDIT_EVENTS_DDL(retentionDays) });
  // Bảng có thể đã tồn tại từ trước (chưa có TTL) hoặc đổi số ngày giữ log.
  await client.command({
    query: `ALTER TABLE audit_events MODIFY TTL toDateTime(occurred_at) + INTERVAL ${retentionDays} DAY`,
  });
}
