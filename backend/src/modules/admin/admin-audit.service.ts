import prisma from "@/shared/utils/prisma";
import {
  getAuditSummaryRows,
  listAuditLogRows,
} from "@/shared/audit/audit-logs.repository";
import type { AdminAuditLogListQuery } from "@/modules/admin/admin.schema";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const BRUTE_FORCE_WINDOW_MS = 60 * MINUTE;
const BRUTE_FORCE_THRESHOLD = 5;
const SUMMARY_WINDOW_MS = 7 * DAY;
const VN_OFFSET = "+07:00";

function parseData(raw: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

const orNull = (value: number) => (value > 0 ? value : null);

export async function listAuditLogs(query: AdminAuditLogListQuery) {
  const { page, limit } = query;
  const { rows, total } = await listAuditLogRows(
    {
      search: query.search || undefined,
      action: query.action,
      entityType: query.entityType,
      fromMs: query.from
        ? new Date(`${query.from}T00:00:00${VN_OFFSET}`).getTime()
        : undefined,
      toMs: query.to
        ? new Date(`${query.to}T23:59:59.999${VN_OFFSET}`).getTime()
        : undefined,
    },
    page,
    limit,
  );

  const actorIds = [
    ...new Set(rows.map((row) => row.actor_id).filter((id) => id > 0)),
  ];
  const users = actorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, fullName: true, email: true },
      })
    : [];
  const userById = new Map(users.map((user) => [user.id, user]));

  const logs = rows.map((row) => {
    const user = userById.get(row.actor_id);
    const actor =
      row.actor_id > 0
        ? {
            id: row.actor_id,
            fullName: user?.fullName ?? (row.actor_name || `#${row.actor_id}`),
            email: user?.email ?? "",
          }
        : null;
    return {
      id: row.event_id,
      occurredAt: new Date(Number(row.occurred_ms)).toISOString(),
      action: row.action,
      actor,
      entityType: row.entity_type,
      entityId: orNull(row.entity_id),
      projectId: orNull(row.project_id),
      departmentId: orNull(row.department_id),
      ip: row.ip || null,
      data: parseData(row.data),
    };
  });

  return {
    logs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getAuditLogSummary() {
  const now = Date.now();
  const { summary, suspicious } = await getAuditSummaryRows({
    sinceMs: now - SUMMARY_WINDOW_MS,
    bruteForceSinceMs: now - BRUTE_FORCE_WINDOW_MS,
    bruteForceThreshold: BRUTE_FORCE_THRESHOLD,
  });

  return {
    total: Number(summary?.total ?? 0),
    failedLogins: Number(summary?.failed_logins ?? 0),
    permissionChanges: Number(summary?.permission_changes ?? 0),
    activeUsers: Number(summary?.active_users ?? 0),
    suspicious: suspicious.map((row) => ({
      ip: row.ip,
      count: Number(row.count),
    })),
  };
}
