import { avatarUrlMap } from "@/modules/project/task-common";
import { diffDays, utcDate, vietnamIso } from "@/modules/kpi/kpi.service";
import type { OverdueTaskQuery } from "@/modules/work/work.schema";
import * as overdueRepository from "@/modules/work/work-overdue.repository";
import type { OverdueTaskRow } from "@/modules/work/work-overdue.repository";
import {
  assertDepartmentInScope,
  resolveDepartmentScope,
  type PermissionActor,
} from "@/shared/permissions";
import { buildPagination, paginate } from "@/shared/utils/pagination";

function isoOf(date: Date) {
  return date.toISOString().slice(0, 10);
}

function mapRow(
  row: OverdueTaskRow,
  todayIso: string,
  avatarUrls: Map<string, string>,
) {
  const dueIso = row.dueDate ? isoOf(row.dueDate) : todayIso;
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    priority: row.priority,
    dueDate: dueIso,
    overdueDays: diffDays(todayIso, dueIso),
    status: row.status,
    project: row.project,
    department: row.department,
    assignees: row.members.map(({ user }) => ({
      id: user.id,
      name: user.fullName,
      email: user.email,
      department: user.department,
      positionName: user.position?.name ?? null,
      avatarUrl: user.profile?.avatarKey
        ? (avatarUrls.get(user.profile.avatarKey) ?? null)
        : null,
    })),
  };
}

export async function listOverdueTasks(
  actor: PermissionActor,
  query: OverdueTaskQuery,
) {
  const scope = resolveDepartmentScope(actor, "department.dashboard.view");
  if (query.departmentId) {
    assertDepartmentInScope(scope, query.departmentId);
  }
  const ownDepartmentId =
    scope.type === "DEPARTMENT" ? scope.departmentId : undefined;

  const todayIso = vietnamIso(new Date());
  const base = {
    today: utcDate(todayIso),
    keyword: query.q,
    assignee: query.assignee,
    from: query.from ? utcDate(query.from) : undefined,
    to: query.to ? utcDate(query.to) : undefined,
  };
  const filter = {
    ...base,
    departmentId: query.departmentId ?? ownDepartmentId,
  };
  const { take, skip } = paginate(query.page, query.limit);

  const [rows, total, allTotal, departments] = await Promise.all([
    overdueRepository.listOverdueTasks(filter, skip, take),
    overdueRepository.countOverdueTasks(filter),
    overdueRepository.countOverdueTasks({
      ...base,
      departmentId: ownDepartmentId,
    }),
    overdueRepository.findDepartments(ownDepartmentId),
  ]);

  const [departmentCounts, avatarUrls] = await Promise.all([
    Promise.all(
      departments.map(async (department) => ({
        id: department.id,
        name: department.name,
        count: await overdueRepository.countOverdueTasks({
          ...base,
          departmentId: department.id,
        }),
      })),
    ),
    avatarUrlMap(
      rows.flatMap((row) =>
        row.members.map((member) => member.user.profile?.avatarKey),
      ),
    ),
  ]);

  return {
    today: todayIso,
    scope: scope.type,
    total: allTotal,
    departments: departmentCounts.sort(
      (left, right) =>
        right.count - left.count || left.name.localeCompare(right.name, "vi"),
    ),
    items: rows.map((row) => mapRow(row, todayIso, avatarUrls)),
    pagination: buildPagination(query.page, take, total),
  };
}
