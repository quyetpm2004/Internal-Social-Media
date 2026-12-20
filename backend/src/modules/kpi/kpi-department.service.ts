import { WorkflowStatusCategory } from "@prisma/client";
import { AppError } from "@/shared/errors/app-error";
import {
  assertCan,
  assertDepartmentInScope,
  resolveDepartmentScope,
  type PermissionActor,
} from "@/shared/permissions";
import type { KpiMemberQuery, KpiPeriod } from "@/modules/kpi/kpi.schema";
import * as kpiRepository from "@/modules/kpi/kpi.repository";
import type { DepartmentTaskRow } from "@/modules/kpi/kpi.repository";
import {
  KPI_TARGETS,
  addDays,
  bucketsOf,
  countReopened,
  diffDays,
  findReopenedTaskIds,
  getMyKpi,
  rangeOf,
  round,
  summarize,
  toFacts,
  utcDate,
  vietnamIso,
} from "@/modules/kpi/kpi.service";
import type { DateRange, TaskFacts } from "@/modules/kpi/kpi.service";
import { isOverdue } from "@/shared/utils/overdue";
import { avatarUrlMap } from "@/modules/project/task-common";
import { buildUserWorkloads } from "@/modules/workload/workload.service";

const MAX_CUSTOM_DAYS = 366;
const PRIORITY_LIMIT = 6;
const SUPPORT_THRESHOLD = 70;
const TOP_LIMIT = 3;

type DepartmentFacts = TaskFacts & { row: DepartmentTaskRow };

function assignedTo(items: DepartmentFacts[], memberId: number) {
  return items.filter((item) =>
    item.row.members.some((member) => member.userId === memberId),
  );
}

function isOpen(item: TaskFacts) {
  return (
    item.category === WorkflowStatusCategory.TODO ||
    item.category === WorkflowStatusCategory.IN_PROGRESS
  );
}

function resolveMemberRanges(query: KpiMemberQuery, todayIso: string) {
  if (query.period !== "custom") {
    const range = rangeOf(query.period, todayIso);
    return {
      range,
      previousRange: rangeOf(query.period, addDays(range.from, -1)),
      buckets: bucketsOf(query.period, range),
    };
  }

  const range = { from: query.from!, to: query.to! };
  const length = diffDays(range.to, range.from) + 1;
  const previousRange = {
    from: addDays(range.from, -length),
    to: addDays(range.from, -1),
  };
  const size = length <= 14 ? 1 : 7;
  const buckets: DateRange[] = [];
  for (let from = range.from; from <= range.to; from = addDays(from, size)) {
    const to = addDays(from, size - 1);
    buckets.push({ from, to: to > range.to ? range.to : to });
  }
  return { range, previousRange, buckets };
}

/**
 * Dashboard/KPI phòng ban: Giám đốc xem mọi phòng, Manager chỉ phòng mình
 * (quyền department.dashboard.view, phạm vi ALL hoặc OWN).
 */
async function requireKpiDepartment(
  actor: PermissionActor,
  departmentId: number,
) {
  const scope = resolveDepartmentScope(actor, "department.dashboard.view");
  assertDepartmentInScope(scope, departmentId);

  const department =
    await kpiRepository.findDepartmentWithMembers(departmentId);
  if (!department) {
    throw new AppError(404, "Phòng ban không tồn tại");
  }
  return department;
}

export async function getDepartmentKpi(
  actor: PermissionActor,
  departmentId: number,
  query: KpiMemberQuery,
) {
  const department = await requireKpiDepartment(actor, departmentId);

  const members = department.users;
  const todayIso = vietnamIso(new Date());
  const { range, previousRange, buckets } = resolveMemberRanges(
    query,
    todayIso,
  );

  if (diffDays(range.to, range.from) > MAX_CUSTOM_DAYS) {
    throw new AppError(400, "Khoảng thời gian tối đa là 1 năm");
  }

  const rows = members.length
    ? await kpiRepository.findDepartmentTasks(
        members.map((member) => member.id),
        utcDate(previousRange.from),
        utcDate(range.to),
      )
    : [];

  const all = rows.map((row) => toFacts(row, todayIso)) as DepartmentFacts[];
  const current = all.filter((item) => item.dueIso >= range.from);
  const previous = all.filter((item) => item.dueIso < range.from);

  const inBucket = (items: DepartmentFacts[], bucket: DateRange) =>
    items.filter(
      (item) => item.dueIso >= bucket.from && item.dueIso <= bucket.to,
    );

  const reopenedIds = await findReopenedTaskIds(all);
  const now = summarize(current, reopenedIds);
  const before = summarize(previous, reopenedIds);

  const avatarUrls = await avatarUrlMap(
    members.map((member) => member.profile?.avatarKey),
  );

  const memberStats = members.map((member) => {
    const mine = assignedTo(current, member.id);
    const stats = summarize(mine, reopenedIds);
    const previousStats = summarize(
      assignedTo(previous, member.id),
      reopenedIds,
    );
    const avatarKey = member.profile?.avatarKey ?? null;

    return {
      id: member.id,
      name: member.fullName,
      email: member.email,
      position: member.position?.name ?? null,
      avatarKey,
      avatarUrl: avatarKey ? (avatarUrls.get(avatarKey) ?? null) : null,
      assigned: stats.active.length,
      done: stats.done.length,
      late: stats.late.length,
      reopened: countReopened(stats.active, reopenedIds),
      completionRate: stats.completionRate,
      onTimeRate: stats.onTimeRate,
      avgDelayDays: stats.avgDelayDays,
      score: stats.score,
      previousScore: previousStats.score,
      trend: buckets.map(
        (bucket) => summarize(inBucket(mine, bucket), reopenedIds).score,
      ),
    };
  });

  const needSupport = memberStats
    .filter(
      (member) => member.score !== null && member.score < SUPPORT_THRESHOLD,
    )
    .sort((a, b) => a.score! - b.score!)
    .map((member) => member.id);

  const trend = buckets.map((bucket) => {
    const stats = summarize(inBucket(current, bucket), reopenedIds);
    return {
      from: bucket.from,
      to: bucket.to,
      completionRate: stats.completionRate,
      onTimeRate: stats.onTimeRate,
      score: stats.score,
    };
  });

  return {
    period: query.period,
    range,
    previousRange,
    department: { id: department.id, name: department.name },
    summary: {
      memberCount: members.length,
      assigned: now.active.length,
      done: now.done.length,
      late: now.late.length,
      reopened: countReopened(now.active, reopenedIds),
      completionRate: now.completionRate,
      onTimeRate: now.onTimeRate,
      score: now.score,
      previousScore: before.score,
      qualityAvailable: reopenedIds !== null,
    },
    members: memberStats,
    needSupport,
    trend,
  };
}

export async function getMemberKpi(
  actor: PermissionActor,
  departmentId: number,
  userId: number,
  period: KpiPeriod,
) {
  const department = await requireKpiDepartment(actor, departmentId);

  const member = department.users.find((user) => user.id === userId);
  if (!member) {
    throw new AppError(404, "Nhân viên không thuộc phòng ban của bạn");
  }

  const todayIso = vietnamIso(new Date());
  const range = rangeOf(period, todayIso);
  const [kpi, rows] = await Promise.all([
    getMyKpi(userId, period),
    kpiRepository.findDepartmentTasks(
      department.users.map((user) => user.id),
      utcDate(range.from),
      utcDate(range.to),
    ),
  ]);

  const current = rows.map((row) =>
    toFacts(row, todayIso),
  ) as DepartmentFacts[];
  const reopenedIds = await findReopenedTaskIds(current);
  const ranked = department.users
    .map((user) => ({
      id: user.id,
      score: summarize(assignedTo(current, user.id), reopenedIds).score,
    }))
    .filter((item) => item.score !== null)
    .sort((a, b) => b.score! - a.score!);
  const position = ranked.findIndex((item) => item.id === userId);

  return {
    ...kpi,
    rank: position >= 0 ? position + 1 : null,
    teamSize: ranked.length,
    member: {
      id: member.id,
      name: member.fullName,
      email: member.email,
      position: member.position?.name ?? null,
      avatarKey: member.profile?.avatarKey ?? null,
    },
  };
}

export type DepartmentTaskMetric =
  | "running"
  | "done"
  | "overdue"
  | "dueToday"
  | "onTime"
  | "assigned"
  | "late"
  | "reopened"
  | "todo"
  | "inProgress"
  | "cancelled";

export async function buildDepartmentTaskSets(
  memberIds: number[],
  period: KpiPeriod,
  todayIso: string,
  withReopened = true,
) {
  const range = rangeOf(period, todayIso);
  const previousRange = rangeOf(period, addDays(range.from, -1));

  const [rows, unfinishedRows] = memberIds.length
    ? await Promise.all([
        kpiRepository.findDepartmentTasks(
          memberIds,
          utcDate(previousRange.from),
          utcDate(range.to),
        ),
        kpiRepository.findDepartmentUnfinishedTasks(
          memberIds,
          utcDate(todayIso),
        ),
      ])
    : [[], []];

  const all = rows.map((row) => toFacts(row, todayIso)) as DepartmentFacts[];
  const current = all.filter((item) => item.dueIso >= range.from);
  const previous = all.filter((item) => item.dueIso < range.from);
  const unfinished = unfinishedRows.map((row) =>
    toFacts(row, todayIso),
  ) as DepartmentFacts[];

  const reopenedIds = withReopened ? await findReopenedTaskIds(all) : null;
  const now = summarize(current, reopenedIds);
  const before = summarize(previous, reopenedIds);

  const openById = new Map<number, DepartmentFacts>();
  for (const item of [...current.filter(isOpen), ...unfinished]) {
    openById.set(item.row.id, item);
  }
  const open = [...openById.values()]; // task chưa xong + task từ kỳ trước ch xong
  const overdue = unfinished.filter((item) => isOverdue(item, todayIso));
  const dueToday = unfinished.filter((item) => item.dueIso === todayIso);

  return {
    range,
    previousRange,
    current,
    previous,
    reopenedIds,
    now,
    before,
    open,
    overdue,
    dueToday,
  };
}

export type DepartmentTaskSets = Awaited<
  ReturnType<typeof buildDepartmentTaskSets>
>;

export function departmentMetricItems(
  sets: DepartmentTaskSets,
  metric: DepartmentTaskMetric,
): TaskFacts[] | null {
  // Lọc ra các task có cùng category
  const byCategory = (category: WorkflowStatusCategory) =>
    sets.current.filter((item) => item.category === category);

  switch (metric) {
    case "running":
      return sets.open;
    case "done":
      return sets.now.done;
    case "overdue":
      return sets.overdue;
    case "dueToday":
      return sets.dueToday;
    case "onTime":
      return sets.now.evaluated;
    case "assigned":
      return sets.now.active;
    case "late":
      return sets.now.late;
    case "reopened":
      return sets.reopenedIds
        ? sets.now.active.filter((item) => sets.reopenedIds!.has(item.row.id))
        : null;
    case "todo":
      return byCategory(WorkflowStatusCategory.TODO);
    case "inProgress":
      return byCategory(WorkflowStatusCategory.IN_PROGRESS);
    case "cancelled":
      return byCategory(WorkflowStatusCategory.CANCELLED);
  }
}

export async function getDepartmentOverview(
  actor: PermissionActor,
  departmentId: number,
  period: KpiPeriod,
) {
  const department = await requireKpiDepartment(actor, departmentId);

  const members = department.users;
  const memberIds = members.map((member) => member.id);
  const todayIso = vietnamIso(new Date());
  const sets = await buildDepartmentTaskSets(memberIds, period, todayIso);
  const {
    range,
    previousRange,
    current,
    previous,
    reopenedIds,
    now,
    before,
    open,
    overdue,
    dueToday,
  } = sets;

  const [avatarUrls, { byUser: loads }] = await Promise.all([
    avatarUrlMap(members.map((member) => member.profile?.avatarKey)),
    buildUserWorkloads(memberIds),
  ]);

  // workload nhân viên trong phòng
  const memberStats = members.map((member) => {
    const stats = summarize(assignedTo(current, member.id), reopenedIds);
    const previousStats = summarize(
      assignedTo(previous, member.id),
      reopenedIds,
    );
    const load = loads.get(member.id);
    const avatarKey = member.profile?.avatarKey ?? null;

    return {
      id: member.id,
      name: member.fullName,
      email: member.email,
      position: member.position?.name ?? null,
      avatarKey,
      avatarUrl: avatarKey ? (avatarUrls.get(avatarKey) ?? null) : null,
      assigned: stats.active.length,
      done: stats.done.length,
      late: stats.late.length,
      reopened: countReopened(stats.active, reopenedIds),
      completionRate: stats.completionRate,
      onTimeRate: stats.onTimeRate,
      score: stats.score,
      previousScore: previousStats.score,
      workload: {
        open: load?.openCount ?? 0,
        overdue: load?.overdueCount ?? 0,
        dueToday: assignedTo(dueToday, member.id).length,
        remainingHours: round((load?.remainingMinutes ?? 0) / 60),
        weekHours: round((load?.plannedMinutes ?? 0) / 60),
        percent: load?.percent ?? 0,
        level: load?.level ?? "FREE",
      },
    };
  });

  // Tổng quan KPI
  const ranked = memberStats
    .filter((member) => member.score !== null)
    .sort((a, b) => b.score! - a.score!);
  const topPerformers = ranked.slice(0, TOP_LIMIT).map((member) => member.id);
  const needSupport = [...ranked]
    .reverse()
    .filter((member) => member.score! < SUPPORT_THRESHOLD)
    .map((member) => member.id);

  // Biểu đồ
  const trend = bucketsOf(period, range).map((bucket) => {
    const stats = summarize(
      current.filter(
        (item) => item.dueIso >= bucket.from && item.dueIso <= bucket.to,
      ),
      reopenedIds,
    );
    return {
      from: bucket.from,
      to: bucket.to,
      completionRate: stats.completionRate,
      onTimeRate: stats.onTimeRate,
      reopenRate: stats.reopenRate,
    };
  });

  // Đếm status có bao nhiêu task
  const countOf = (metric: DepartmentTaskMetric) =>
    departmentMetricItems(sets, metric)?.length ?? 0;

  const priorityTasks = [...overdue, ...dueToday]
    .sort((a, b) => a.dueIso.localeCompare(b.dueIso))
    .slice(0, PRIORITY_LIMIT)
    .map((item) => ({
      id: item.row.id,
      code: item.row.code,
      title: item.row.title,
      project: item.row.project?.name ?? null,
      priority: item.row.priority,
      status: item.row.status.name,
      dueDate: item.dueIso,
      kind: item.dueIso < todayIso ? ("overdue" as const) : ("today" as const),
      lateDays: item.lateDays,
      // chỉ lấy thành viên trong phòng
      assignees: item.row.members
        .map((member) => members.find((user) => user.id === member.userId))
        .filter((user) => user !== undefined)
        .map((user) => ({ id: user.id, name: user.fullName })),
    }));

  return {
    period,
    range,
    previousRange,
    targets: KPI_TARGETS,
    department: { id: department.id, name: department.name },
    summary: {
      memberCount: members.length,
      running: open.length,
      done: now.done.length,
      overdue: overdue.length,
      dueToday: dueToday.length,
      completionRate: now.completionRate,
      onTimeRate: now.onTimeRate,
      score: now.score,
      previousScore: before.score,
      qualityAvailable: reopenedIds !== null,
    },
    counts: {
      assigned: now.active.length,
      done: now.done.length,
      onTime: now.onTime.length,
      late: now.late.length, // những việc quá hạn + việc làm rồi nhưng bị trễ
      reopened: countReopened(now.active, reopenedIds),
    },
    status: {
      todo: countOf("todo"),
      inProgress: countOf("inProgress"),
      done: current.filter(
        (item) => item.category === WorkflowStatusCategory.DONE,
      ).length,
      cancelled: countOf("cancelled"),
    },
    members: memberStats,
    topPerformers,
    needSupport,
    trend,
    priorityTasks,
    priorityTotals: { overdue: overdue.length, dueToday: dueToday.length },
  };
}

/**
 * Dashboard tổng quan tổ chức (chỉ Giám đốc, quyền organization.dashboard.view):
 * điểm KPI từng phòng và toàn tổ chức. Chỉ tính nhân sự đang hoạt động thuộc một phòng ban.
 */
export async function getOrganizationOverview(
  actor: PermissionActor,
  period: KpiPeriod,
) {
  assertCan(actor.role, "organization.dashboard.view");

  const departments = await kpiRepository.findAllDepartmentsWithMembers();
  const memberIds = departments.flatMap((department) =>
    department.users.map((user) => user.id),
  );
  const todayIso = vietnamIso(new Date());
  const range = rangeOf(period, todayIso);
  const previousRange = rangeOf(period, addDays(range.from, -1));

  const rows = memberIds.length
    ? await kpiRepository.findDepartmentTasks(
        memberIds,
        utcDate(previousRange.from),
        utcDate(range.to),
      )
    : [];

  const all = rows.map((row) => toFacts(row, todayIso)) as DepartmentFacts[];
  const current = all.filter((item) => item.dueIso >= range.from);
  const previous = all.filter((item) => item.dueIso < range.from);

  const ofDepartment = (items: DepartmentFacts[], userIds: Set<number>) =>
    items.filter((item) =>
      item.row.members.some((member) => userIds.has(member.userId)),
    );

  const reopenedIds = await findReopenedTaskIds(all);
  const managerAvatarUrls = await avatarUrlMap(
    departments.map((department) => department.manager?.profile?.avatarKey),
  );

  const departmentStats = departments.map((department) => {
    const userIds = new Set(department.users.map((user) => user.id));
    const stats = summarize(ofDepartment(current, userIds), reopenedIds);
    const previousStats = summarize(
      ofDepartment(previous, userIds),
      reopenedIds,
    );
    const manager = department.manager;
    const managerAvatarKey = manager?.profile?.avatarKey ?? null;

    return {
      id: department.id,
      name: department.name,
      manager: manager
        ? {
            id: manager.id,
            fullName: manager.fullName,
            email: manager.email,
            position: manager.position?.name ?? null,
            avatarUrl: managerAvatarKey
              ? (managerAvatarUrls.get(managerAvatarKey) ?? null)
              : null,
          }
        : null,
      memberCount: department.users.length,
      assigned: stats.active.length,
      done: stats.done.length,
      late: stats.late.length,
      completionRate: stats.completionRate,
      onTimeRate: stats.onTimeRate,
      score: stats.score,
      previousScore: previousStats.score,
    };
  });

  const ranked = departmentStats
    .filter((department) => department.score !== null)
    .sort((a, b) => b.score! - a.score!);
  const topDepartments = ranked
    .slice(0, TOP_LIMIT)
    .map((department) => department.id);
  const needSupport = [...ranked]
    .reverse()
    .filter((department) => department.score! < SUPPORT_THRESHOLD)
    .map((department) => department.id);

  const now = summarize(current, reopenedIds);
  const before = summarize(previous, reopenedIds);

  const trend = bucketsOf(period, range).map((bucket) => {
    const stats = summarize(
      current.filter(
        (item) => item.dueIso >= bucket.from && item.dueIso <= bucket.to,
      ),
      reopenedIds,
    );
    return {
      from: bucket.from,
      to: bucket.to,
      completionRate: stats.completionRate,
      onTimeRate: stats.onTimeRate,
      score: stats.score,
    };
  });

  return {
    period,
    range,
    previousRange,
    targets: KPI_TARGETS,
    summary: {
      departmentCount: departments.length,
      memberCount: memberIds.length,
      assigned: now.active.length,
      done: now.done.length,
      late: now.late.length,
      completionRate: now.completionRate,
      onTimeRate: now.onTimeRate,
      score: now.score,
      previousScore: before.score,
      qualityAvailable: reopenedIds !== null,
    },
    departments: departmentStats,
    topDepartments,
    needSupport,
    trend,
  };
}
