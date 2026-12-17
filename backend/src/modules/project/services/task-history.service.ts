import prisma from "@/shared/utils/prisma";
import { avatarUrlMap } from "@/modules/project/task-common";
import { listTaskHistoryRows } from "@/shared/audit/audit-history.repository";

const HISTORY_LIMIT = 500;

function parseData(value: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value);
    return typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function statusOrNull(name: string, category: string) {
  return category ? { name, category } : null;
}

export async function buildTaskHistory(projectId: number, taskId: number) {
  const rows = await listTaskHistoryRows({
    projectId,
    taskId,
    limit: HISTORY_LIMIT,
  });

  const actorIds = [
    ...new Set(rows.map((row) => row.actor_id).filter((id) => id > 0)),
  ];
  const users =
    actorIds.length === 0
      ? []
      : await prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: {
            id: true,
            fullName: true,
            email: true,
            department: { select: { name: true } },
            position: { select: { name: true } },
            profile: { select: { avatarKey: true } },
          },
        });
  const avatarUrls = await avatarUrlMap(
    users.map((user) => user.profile?.avatarKey),
  );
  const actors = new Map(
    users.map((user) => [
      user.id,
      {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        departmentName: user.department?.name ?? null,
        positionName: user.position?.name ?? null,
        avatarUrl: user.profile?.avatarKey
          ? (avatarUrls.get(user.profile.avatarKey) ?? null)
          : null,
      },
    ]),
  );

  return rows.map((row) => ({
    id: row.event_id,
    action: row.action,
    occurredAt: new Date(Number(row.occurred_ms)).toISOString(),
    actor: actors.get(row.actor_id) ?? null,
    from: statusOrNull(row.from_status_name, row.from_category),
    to: statusOrNull(row.to_status_name, row.to_category),
    data: parseData(row.data),
  }));
}
