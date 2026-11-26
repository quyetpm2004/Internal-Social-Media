import { Prisma } from "@prisma/client";
import { env } from "@/configs/env";
import prisma from "@/shared/utils/prisma";
import { getClickhouse, pingClickhouse } from "@/shared/utils/clickhouse";
import { ensureAuditClickhouseSchema } from "./audit-clickhouse-schema";
import { toClickhouseRow, type ClickhouseAuditRow } from "./audit-row.mapper";

interface OutboxRow {
  id: bigint | number;
  event_id: string;
  payload: unknown;
  attempts: number;
}

// convert sang clickhouse
// giữ lại id vs attempts để đánh dấu bên sql sau khi insert xong
interface ReadyRow {
  id: number;
  attempts: number;
  row: ClickhouseAuditRow;
}

class ClickhouseUnavailableError extends Error {}

const MAX_BACKOFF_MS = 30_000; // time chờ tối đa giữa 2 lần lỗi
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // dọn outbox 1 giờ 1 lần
const CLEANUP_LIMIT = 5000; // mỗi lần dọn bn dòng

let timer: NodeJS.Timeout | null = null;
let currentTick: Promise<void> | null = null; // lượt đang chạy
let stopped = true;
let schemaReady = false; // check xem đã tạo bảng hay chưa
let failureCount = 0; // số lượt lỗi liên tiếp
let lastCleanupAt = 0; // lần dọn outbox gần nhất

//env
const auditBatchSize = env.auditBatchSize;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function parsePayload(value: unknown): unknown {
  return typeof value === "string" ? JSON.parse(value) : value;
}

async function insertRows(rows: ClickhouseAuditRow[]): Promise<void> {
  await getClickhouse().insert({
    table: "audit_events",
    values: rows,
    format: "JSONEachRow",
  });
}

async function markProcessed(
  tx: Prisma.TransactionClient,
  ids: number[],
): Promise<void> {
  if (ids.length === 0) return;
  await tx.$executeRaw(
    Prisma.sql`UPDATE audit_outbox SET processed_at = NOW(3), last_error = NULL WHERE id IN (${Prisma.join(ids)})`,
  );
}

async function markFailed(
  tx: Prisma.TransactionClient,
  id: number,
  attempts: number,
  message: string,
  final: boolean,
): Promise<void> {
  const nextAttempts = attempts + 1;
  const exhausted = final || nextAttempts >= env.auditMaxAttempts;
  await tx.$executeRaw(
    Prisma.sql`UPDATE audit_outbox SET attempts = ${nextAttempts}, last_error = ${message.slice(0, 1000)}, failed_at = ${exhausted ? new Date() : null} WHERE id = ${id}`,
  );
}

async function processBatch(): Promise<number> {
  return prisma.$transaction(
    async (tx) => {
      // B1: Lấy auditBatchSize chưa xử lý
      const rows = await tx.$queryRaw<OutboxRow[]>(
        Prisma.sql`SELECT id, event_id, payload, attempts FROM audit_outbox WHERE processed_at IS NULL AND failed_at IS NULL ORDER BY id ASC LIMIT ${Prisma.raw(String(auditBatchSize))} FOR UPDATE SKIP LOCKED`,
      );
      if (rows.length === 0) return 0;

      // B2: Map từng dòng sang clickhouse
      const ready: ReadyRow[] = [];
      for (const item of rows) {
        const id = Number(item.id);
        try {
          ready.push({
            id,
            attempts: item.attempts,
            row: toClickhouseRow(id, parsePayload(item.payload)),
          });
        } catch (error) {
          await markFailed(tx, id, item.attempts, messageOf(error), true);
        }
      }

      if (ready.length === 0) return rows.length;

      // B3: insert cả batch trong 1 lệnh, rồi đánh dấu xong
      try {
        await insertRows(ready.map((item) => item.row));
        await markProcessed(
          tx,
          ready.map((item) => item.id),
        );
      } catch (error) {
        // B4: insert fail
        if (!(await pingClickhouse())) {
          throw new ClickhouseUnavailableError(messageOf(error));
        }
        // clickhouse vẫn sống
        // thử insert từng dòng
        for (const item of ready) {
          try {
            await insertRows([item.row]);
            await markProcessed(tx, [item.id]);
          } catch (rowError) {
            if (!(await pingClickhouse())) {
              throw new ClickhouseUnavailableError(messageOf(rowError));
            }
            // Dòng này thật sự bị lỗi: tăng attempts, đủ số lần thì failed_at.
            await markFailed(
              tx,
              item.id,
              item.attempts,
              messageOf(rowError),
              false,
            );
          }
        }
      }

      return rows.length;
    },
    { timeout: 60000 },
  );
}

// Clean các row đã xử lí xong trong outbox_event
async function cleanupIfDue(): Promise<void> {
  const now = Date.now();
  if (now - lastCleanupAt < CLEANUP_INTERVAL_MS) return;
  lastCleanupAt = now;
  const threshold = new Date(now - env.auditRetentionDays * 86400000);
  await prisma.$executeRaw(
    Prisma.sql`DELETE FROM audit_outbox WHERE processed_at IS NOT NULL AND processed_at < ${threshold} LIMIT ${Prisma.raw(String(CLEANUP_LIMIT))}`,
  );
}

// Xử lí batch
// Tạo bảng clickhouse từ đầu
export async function processAuditOutboxBatch(): Promise<number> {
  if (!schemaReady) {
    await ensureAuditClickhouseSchema();
    schemaReady = true;
  }
  return processBatch();
}

function schedule(delay: number): void {
  if (stopped) return;
  timer = setTimeout(() => {
    currentTick = tick();
  }, delay);
}

async function tick(): Promise<void> {
  let delay = env.auditPollIntervalMs;
  try {
    const count = await processAuditOutboxBatch();
    failureCount = 0;
    if (count >= env.auditBatchSize) delay = 0;
    await cleanupIfDue();
  } catch (error) {
    // Lỗi (thường là ClickHouse chết): lùi theo cấp số nhân 2s, 4s, 8s, ... tối đa 30s
    // để không dồn dập gọi vào dịch vụ đang hỏng.
    failureCount += 1;
    delay = Math.min(
      env.auditPollIntervalMs * 2 ** failureCount,
      MAX_BACKOFF_MS,
    );
    console.error("Audit outbox worker error:", messageOf(error));
  }
  schedule(delay);
}

export function startAuditOutboxWorker(): void {
  if (!env.auditWorkerEnabled || !stopped) return;
  stopped = false;
  failureCount = 0;
  lastCleanupAt = 0;
  console.log("Audit outbox worker started");
  schedule(0);
}

export async function stopAuditOutboxWorker(): Promise<void> {
  stopped = true;
  if (timer) clearTimeout(timer);
  timer = null;
  if (currentTick) await currentTick;
  currentTick = null;
}
