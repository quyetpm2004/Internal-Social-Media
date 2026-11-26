import { AppError } from "@/shared/errors/app-error";
import {
  resolveDepartmentScope,
  type PermissionActor,
} from "@/shared/permissions";
import * as projectRepository from "@/modules/project/project.repository";
import { avatarUrlMap, isCalendarDate } from "@/modules/project/task-common";
import * as memberRepository from "@/modules/department/department-member.repository";
import { utcDate, vietnamIso } from "@/modules/kpi/kpi.service";
import * as workloadRepository from "@/modules/workload/workload.repository";
import type { OpenAssignedTaskRow } from "@/modules/workload/workload.repository";
import {
  computeWorkload,
  startOfWeek,
  type WorkloadResult,
  type WorkloadSource,
  type WorkloadTaskInput,
} from "@/modules/workload/workload-calc";

const FORBIDDEN = "Bạn không có quyền thực hiện thao tác này";

function today() {
  return utcDate(vietnamIso(new Date()));
}

function resolveWeekStart(value: string | undefined) {
  if (value === undefined) return startOfWeek(today());
  if (!isCalendarDate(value)) throw new AppError(400, "Ngày không hợp lệ");
  return startOfWeek(utcDate(value));
}

function sourceOf(
  row: OpenAssignedTaskRow,
  currentProjectId: number | null,
): WorkloadSource {
  if (row.projectId === null) return "DEPARTMENT";
  return row.projectId === currentProjectId ? "THIS_PROJECT" : "OTHER_PROJECT";
}

function tasksOf(
  rows: OpenAssignedTaskRow[],
  userId: number,
  currentProjectId: number | null,
): WorkloadTaskInput[] {
  return rows
    .filter((row) => row.members.some((member) => member.userId === userId))
    .map((row) => ({
      id: row.id,
      estimatedMinutes: row.estimatedMinutes,
      startDate: row.startDate,
      dueDate: row.dueDate,
      createdAt: utcDate(vietnamIso(row.createdAt)),
      statusCategory: row.status.category,
      assigneeCount: new Set(row.members.map((member) => member.userId)).size,
      source: sourceOf(row, currentProjectId),
    }));
}

function summaryOf(result: WorkloadResult) {
  return {
    capacityMinutes: result.capacityMinutes,
    plannedMinutes: result.plannedMinutes,
    percent: result.percent,
    level: result.level,
    uncountableCount: result.uncountableCount,
    breakdown: result.breakdown,
  };
}

function avatarOf(
  profile: { avatarKey: string | null } | null,
  avatarUrls: Map<string, string>,
) {
  const key = profile?.avatarKey;
  return key ? (avatarUrls.get(key) ?? null) : null;
}

export async function getProjectMembersWorkload(
  projectId: number,
  actorId: number,
  weekStartValue?: string,
) {
  await projectRepository.findVisibleProject(projectId, actorId);
  const isManager = await projectRepository.canManageMembers(
    projectId,
    actorId,
  );
  if (!isManager) throw new AppError(403, FORBIDDEN);

  const weekStart = resolveWeekStart(weekStartValue);
  const users = await workloadRepository.findProjectMemberUsers(projectId);
  const userIds = users.map((user) => user.id);
  const rows = userIds.length
    ? await workloadRepository.findOpenAssignedTasks(userIds)
    : [];
  const avatarUrls = await avatarUrlMap(
    users.map((user) => user.profile?.avatarKey),
  );

  return {
    weekStart: weekStart.toISOString().slice(0, 10),
    items: users.map((user) => {
      const result = computeWorkload(
        tasksOf(rows, user.id, projectId),
        weekStart,
        today(),
      );
      return {
        userId: user.id,
        fullName: user.fullName,
        avatarUrl: avatarOf(user.profile, avatarUrls),
        ...summaryOf(result),
      };
    }),
  };
}

export async function getDepartmentWorkload(
  actor: PermissionActor,
  weekStartValue?: string,
) {
  const scope = resolveDepartmentScope(actor, "workload.view");
  if (scope.type !== "DEPARTMENT") throw new AppError(403, FORBIDDEN);

  const weekStart = resolveWeekStart(weekStartValue);
  const members = await memberRepository.findMembers(scope.departmentId);
  const userIds = members.map((member) => member.id);
  const rows = userIds.length
    ? await workloadRepository.findOpenAssignedTasks(userIds)
    : [];
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const avatarUrls = await avatarUrlMap(
    members.map((member) => member.profile?.avatarKey),
  );

  return {
    weekStart: weekStart.toISOString().slice(0, 10),
    items: members.map((member) => {
      const result = computeWorkload(
        tasksOf(rows, member.id, null),
        weekStart,
        today(),
      );
      return {
        userId: member.id,
        fullName: member.fullName,
        avatarUrl: avatarOf(member.profile, avatarUrls),
        ...summaryOf(result),
        tasks: result.contributions.flatMap((contribution) => {
          const row = rowById.get(contribution.taskId);
          if (!row) return [];
          return [
            {
              taskId: row.id,
              code: row.code,
              title: row.title,
              projectName: row.project?.name ?? null,
              minutes: contribution.minutes,
            },
          ];
        }),
      };
    }),
  };
}

export async function currentWeekPercentByUser(userIds: number[]) {
  const percents = new Map<number, number>();
  if (userIds.length === 0) return percents;
  const weekStart = startOfWeek(today());
  const rows = await workloadRepository.findOpenAssignedTasks(userIds);
  for (const userId of userIds) {
    percents.set(
      userId,
      computeWorkload(tasksOf(rows, userId, null), weekStart, today()).percent,
    );
  }
  return percents;
}
