import { ProjectStatus, WorkflowStatusCategory } from "@prisma/client";
import { assertCan, type PermissionActor } from "@/shared/permissions";
import { listRecentTaskActivityRows } from "@/shared/audit/audit-activity.repository";
import type { KpiPeriod } from "@/modules/kpi/kpi.schema";
import * as kpiRepository from "@/modules/kpi/kpi.repository";
import { avatarUrlMap } from "@/modules/project/task-common";
import { buildUserWorkloads } from "@/modules/workload/workload.service";
import * as organizationRepository from "@/modules/kpi/kpi-organization.repository";
import type {
  OrganizationProjectRow,
  OrganizationTaskRow,
} from "@/modules/kpi/kpi-organization.repository";
import { isOverdue } from "@/shared/utils/overdue";
import { getOrganizationOverview } from "@/modules/kpi/kpi-department.service";
import {
  DAY_MS,
  addDays,
  bucketsOf,
  diffDays,
  rangeOf,
  utcDate,
  vietnamIso,
} from "@/modules/kpi/kpi.service";

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DANGER_GAP = 35;
const WARN_GAP = 10;
const WORKLOAD_LIMIT = 20;
const ACTIVITY_LIMIT = 8;
const DETAIL_ACTIVITY_LIMIT = 30;
const RISK_LIST_LIMIT = 8;

type HealthLevel = "ok" | "warn" | "danger";

type TaskFact = {
  id: number;
  projectId: number | null;
  assigneeIds: number[];
  category: WorkflowStatusCategory;
  cancelled: boolean;
  done: boolean;
  createdMs: number;
  createdIso: string;
  doneMs: number | null;
  doneIso: string | null;
  dueIso: string | null;
};

type ProjectFact = {
  id: number;
  name: string;
  status: ProjectStatus;
  startIso: string;
  endIso: string;
  sprint: string | null;
};

type Snapshot = {
  running: number;
  lateProjects: number;
  overdueTasks: number;
  slowPeople: number;
};

function dayEndMs(iso: string) {
  return utcDate(iso).getTime() + DAY_MS - VN_OFFSET_MS;
}

function earlier(a: string, b: string) {
  return a < b ? a : b;
}

function toTaskFact(row: OrganizationTaskRow): TaskFact {
  const category = row.status.category;
  const done = category === WorkflowStatusCategory.DONE;
  const doneAt = done ? (row.completedAt ?? row.updatedAt) : null;

  return {
    id: row.id,
    projectId: row.projectId,
    assigneeIds: row.members.map((member) => member.userId),
    category,
    cancelled: category === WorkflowStatusCategory.CANCELLED,
    done,
    createdMs: row.createdAt.getTime(),
    createdIso: vietnamIso(row.createdAt),
    doneMs: doneAt ? doneAt.getTime() : null,
    doneIso: doneAt ? vietnamIso(doneAt) : null,
    dueIso: row.dueDate ? row.dueDate.toISOString().slice(0, 10) : null,
  };
}

function toProjectFact(row: OrganizationProjectRow): ProjectFact {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    startIso: row.startDate.toISOString().slice(0, 10),
    endIso: row.endDate.toISOString().slice(0, 10),
    sprint: row.phases[0]?.name ?? null,
  };
}

function isOpenAt(task: TaskFact, atMs: number) {
  return (
    !task.cancelled &&
    task.createdMs <= atMs &&
    (task.doneMs === null || task.doneMs > atMs)
  );
}

function isOverdueAt(task: TaskFact, atMs: number, atIso: string) {
  return isOpenAt(task, atMs) && task.dueIso !== null && task.dueIso < atIso;
}

function isRunningAt(project: ProjectFact, atIso: string) {
  if (project.startIso > atIso) return false;
  if (project.status === ProjectStatus.IN_PROGRESS) return true;
  return project.status === ProjectStatus.COMPLETED && project.endIso >= atIso;
}

function healthAt(project: ProjectFact, tasks: TaskFact[], atIso: string) {
  const atMs = dayEndMs(atIso);
  const scoped = tasks.filter(
    (task) => !task.cancelled && task.createdMs <= atMs,
  );
  const tasksDone = scoped.filter(
    (task) => task.doneMs !== null && task.doneMs <= atMs,
  ).length;
  const tasksLate = scoped.filter((task) =>
    isOverdueAt(task, atMs, atIso),
  ).length;
  const progress = scoped.length
    ? Math.round((tasksDone / scoped.length) * 100)
    : 0;
  const span = diffDays(project.endIso, project.startIso);
  const elapsed =
    span > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round((diffDays(atIso, project.startIso) / span) * 100),
          ),
        )
      : 100;
  const gap = elapsed - progress;
  const level: HealthLevel =
    gap >= DANGER_GAP
      ? "danger"
      : gap >= WARN_GAP || tasksLate > 0
        ? "warn"
        : "ok";

  return {
    progress,
    elapsed,
    level,
    tasksTotal: scoped.length,
    tasksDone,
    tasksLate,
  };
}

function groupByProject(tasks: TaskFact[]) {
  const groups = new Map<number, TaskFact[]>();
  for (const task of tasks) {
    if (task.projectId === null) continue;
    const list = groups.get(task.projectId) ?? [];
    list.push(task);
    groups.set(task.projectId, list);
  }
  return groups;
}

function snapshotAt(
  iso: string,
  projects: ProjectFact[],
  tasks: TaskFact[],
  tasksByProject: Map<number, TaskFact[]>,
): Snapshot {
  const atMs = dayEndMs(iso);
  const running = projects.filter((project) => isRunningAt(project, iso));
  const overdue = tasks.filter((task) => isOverdueAt(task, atMs, iso));

  return {
    running: running.length,
    lateProjects: running.filter(
      (project) =>
        healthAt(project, tasksByProject.get(project.id) ?? [], iso).level ===
        "danger",
    ).length,
    overdueTasks: overdue.length,
    slowPeople: new Set(overdue.flatMap((task) => task.assigneeIds)).size,
  };
}

function onTimeSplit(
  tasks: TaskFact[],
  from: string,
  to: string,
  asOf: string,
) {
  const evaluated = tasks.filter((task) => {
    if (task.cancelled || task.dueIso === null) return false;
    if (task.dueIso < from || task.dueIso > to) return false;
    const doneByThen =
      task.done && task.doneIso !== null && task.doneIso <= asOf;
    return doneByThen || task.dueIso < asOf;
  });
  const onTime = evaluated.filter(
    (task) =>
      task.done && task.doneIso !== null && task.doneIso <= task.dueIso!,
  );
  return { evaluated, onTime };
}

function onTimeRate(tasks: TaskFact[], from: string, to: string, asOf: string) {
  const { evaluated, onTime } = onTimeSplit(tasks, from, to, asOf);
  if (evaluated.length === 0) return null;
  return Math.round((onTime.length / evaluated.length) * 100);
}

export async function buildOrganizationTaskSets(period: KpiPeriod) {
  const todayIso = vietnamIso(new Date());
  const range = rangeOf(period, todayIso);
  const previousRange = rangeOf(period, addDays(range.from, -1));
  const rows = await organizationRepository.findOrganizationTasks(
    utcDate(previousRange.from),
  );
  const tasks = rows.map(toTaskFact);
  const atMs = dayEndMs(todayIso);
  const asOf = earlier(range.to, todayIso);
  const { evaluated, onTime } = onTimeSplit(tasks, range.from, asOf, asOf);

  return {
    range,
    overdueIds: tasks
      .filter((task) => isOverdueAt(task, atMs, todayIso))
      .map((task) => task.id),
    onTimeEvaluatedIds: evaluated.map((task) => task.id),
    onTimeIds: new Set(onTime.map((task) => task.id)),
  };
}

function buildCards(
  todayIso: string,
  range: { from: string; to: string },
  previousRange: { from: string; to: string },
  buckets: { from: string; to: string }[],
  projects: ProjectFact[],
  tasks: TaskFact[],
  tasksByProject: Map<number, TaskFact[]>,
) {
  const points = [
    addDays(range.from, -1),
    ...buckets
      .filter((bucket) => bucket.from <= todayIso)
      .map((bucket) => earlier(bucket.to, todayIso)),
  ];
  const snapshots = points.map((iso) =>
    snapshotAt(iso, projects, tasks, tasksByProject),
  );

  const seriesOf = (key: keyof Snapshot) =>
    snapshots.map((snapshot) => snapshot[key]);
  const latest = snapshots[snapshots.length - 1];

  const rates = [
    onTimeRate(tasks, previousRange.from, previousRange.to, range.from),
    ...points.slice(1).map((iso) => onTimeRate(tasks, range.from, iso, iso)),
  ];
  const lastRate = rates[rates.length - 1];
  let carry = 0;
  const onTimeSeries = rates.map((rate) => {
    carry = rate ?? carry;
    return carry;
  });

  return {
    onTime: { value: lastRate, series: onTimeSeries },
    running: { value: latest.running, series: seriesOf("running") },
    lateProjects: {
      value: latest.lateProjects,
      series: seriesOf("lateProjects"),
    },
    overdueTasks: {
      value: latest.overdueTasks,
      series: seriesOf("overdueTasks"),
    },
    slowPeople: { value: latest.slowPeople, series: seriesOf("slowPeople") },
  };
}

function buildTrend(
  todayIso: string,
  buckets: { from: string; to: string }[],
  tasks: TaskFact[],
) {
  const live = tasks.filter((task) => !task.cancelled);
  const within = (iso: string | null, bucket: { from: string; to: string }) =>
    iso !== null && iso >= bucket.from && iso <= bucket.to;
  const countPerBucket = (
    predicate: (
      task: TaskFact,
      bucket: { from: string; to: string },
    ) => boolean,
  ) =>
    buckets.map(
      (bucket) => live.filter((task) => predicate(task, bucket)).length,
    );

  return {
    buckets,
    series: [
      {
        key: "newTasks",
        values: countPerBucket((task, bucket) =>
          within(task.createdIso, bucket),
        ),
      },
      {
        key: "slowTasks",
        values: countPerBucket(
          (task, bucket) =>
            within(task.dueIso, bucket) &&
            (task.done
              ? task.doneIso !== null && task.doneIso > task.dueIso!
              : task.dueIso! < todayIso),
        ),
      },
    ],
  };
}

type DepartmentRecord = Awaited<
  ReturnType<typeof kpiRepository.findAllDepartmentsWithMembers>
>[number];

function departmentRows(
  departments: DepartmentRecord[],
  scoreById: Map<number, number | null>,
  tasks: TaskFact[],
  todayIso: string,
  withMembers: boolean,
  avatarUrls: Map<string, string> = new Map(),
) {
  const atMs = dayEndMs(todayIso);
  const openTasks = tasks.filter((task) => isOpenAt(task, atMs));
  const overdueTasks = tasks.filter((task) => isOverdue(task, todayIso));
  const busyUserIds = new Set(openTasks.flatMap((task) => task.assigneeIds));

  return departments.map((department) => {
    const userIds = new Set(department.users.map((user) => user.id));
    return {
      id: department.id,
      name: department.name,
      headcount: department.users.length,
      late: overdueTasks.filter((task) =>
        task.assigneeIds.some((userId) => userIds.has(userId)),
      ).length,
      idle: department.users.filter((user) => !busyUserIds.has(user.id)).length,
      kpi: scoreById.get(department.id) ?? null,
      ...(withMembers
        ? {
            members: department.users.map((user) => ({
              id: user.id,
              name: user.fullName,
              email: user.email,
              avatarUrl: user.profile?.avatarKey
                ? (avatarUrls.get(user.profile.avatarKey) ?? null)
                : null,
              late: overdueTasks.filter((task) =>
                task.assigneeIds.includes(user.id),
              ).length,
              idle: busyUserIds.has(user.id) ? 0 : 1,
            })),
          }
        : {}),
    };
  });
}

async function loadDepartments(actor: PermissionActor, period: KpiPeriod) {
  const [departments, overview] = await Promise.all([
    kpiRepository.findAllDepartmentsWithMembers(),
    getOrganizationOverview(actor, period),
  ]);
  const scoreById = new Map(
    overview.departments.map((department) => [department.id, department.score]),
  );
  return { departments, scoreById };
}

async function buildWorkload(
  tasks: TaskFact[],
  todayIso: string,
  limit: number | null,
  departmentByUser: Map<number, DepartmentRef>,
  departmentMembersOnly = false,
) {
  const atMs = dayEndMs(todayIso);
  const userIds = new Set<number>(
    departmentMembersOnly ? departmentByUser.keys() : [],
  );
  if (!departmentMembersOnly) {
    for (const task of tasks) {
      if (!isOpenAt(task, atMs)) continue;
      for (const userId of task.assigneeIds) userIds.add(userId);
    }
  }
  const { byUser } = await buildUserWorkloads([...userIds]);

  const top = [...byUser.entries()]
    .map(
      ([userId, result]) =>
        [
          userId,
          {
            inProjectMinutes:
              result.breakdown.THIS_PROJECT + result.breakdown.OTHER_PROJECT,
            outsideMinutes: result.breakdown.DEPARTMENT,
        overdueMinutes: result.overdueMinutes,
            plannedMinutes: result.plannedMinutes,
            capacityMinutes: result.capacityMinutes,
            percent: result.percent,
            level: result.level,
            open: result.openCount,
            overdue: result.overdueCount,
            uncountable: result.uncountableCount,
          },
        ] as const,
    )
    .sort(
      ([, a], [, b]) =>
        b.percent - a.percent || b.overdue - a.overdue || b.open - a.open,
    )
    .slice(0, limit ?? undefined);
  if (top.length === 0) return [];

  const users = await organizationRepository.findUserNames(
    top.map(([userId]) => userId),
  );
  const names = new Map(users.map((user) => [user.id, user.fullName]));
  const emails = new Map(users.map((user) => [user.id, user.email]));
  const avatarKeys = new Map(
    users.map((user) => [user.id, user.profile?.avatarKey ?? null]),
  );
  const avatarUrls = await avatarUrlMap([...avatarKeys.values()]);

  return top.map(([userId, row]) => ({
    id: userId,
    name: names.get(userId) ?? `#${userId}`,
    email: emails.get(userId) ?? null,
    avatarUrl: avatarUrls.get(avatarKeys.get(userId) ?? "") ?? null,
    departmentId: departmentByUser.get(userId)?.id ?? null,
    departmentName: departmentByUser.get(userId)?.name ?? null,
    ...row,
  }));
}

type ActivityData = { taskCode?: string; title?: string };

function parseActivityData(raw: string): ActivityData {
  try {
    return JSON.parse(raw) as ActivityData;
  } catch {
    return {};
  }
}

type DepartmentRef = { id: number; name: string };

function departmentByUserId(departments: DepartmentRecord[]) {
  return new Map<number, DepartmentRef>(
    departments.flatMap((department) =>
      department.users.map(
        (user) =>
          [user.id, { id: department.id, name: department.name }] as const,
      ),
    ),
  );
}

async function buildRiskLists(
  tasks: TaskFact[],
  todayIso: string,
  departmentByUser: Map<number, DepartmentRef>,
) {
  const atMs = dayEndMs(todayIso);
  const slow = tasks
    .filter(
      (task) =>
        isOpenAt(task, atMs) && task.dueIso !== null && task.dueIso < todayIso,
    )
    .sort((a, b) => a.dueIso!.localeCompare(b.dueIso!));
  const shownSlow = slow.slice(0, RISK_LIST_LIMIT);
  const fresh = tasks
    .filter((task) => !task.cancelled)
    .sort((a, b) => b.createdMs - a.createdMs)
    .slice(0, RISK_LIST_LIMIT);

  const details = await organizationRepository.findTasksForActivity([
    ...shownSlow.map((task) => task.id),
    ...fresh.map((task) => task.id),
  ]);
  const titles = new Map(details.map((task) => [task.id, task.title]));
  const detailById = new Map(details.map((task) => [task.id, task]));
  const toLink = (taskId: number) => ({
    projectId: detailById.get(taskId)?.projectId ?? null,
    departmentId: detailById.get(taskId)?.departmentId ?? null,
  });
  const assigneeIds = [
    ...new Set([...shownSlow, ...fresh].flatMap((task) => task.assigneeIds)),
  ];
  const assigneeUsers =
    assigneeIds.length > 0
      ? await organizationRepository.findUserNames(assigneeIds)
      : [];
  const assigneeNames = new Map(
    assigneeUsers.map((user) => [user.id, user.fullName]),
  );
  const assigneeEmails = new Map(
    assigneeUsers.map((user) => [user.id, user.email]),
  );
  const assigneeAvatarKeys = new Map(
    assigneeUsers.map((user) => [user.id, user.profile?.avatarKey ?? null]),
  );
  const assigneeAvatarUrls = await avatarUrlMap([
    ...assigneeAvatarKeys.values(),
  ]);
  const toAssignees = (task: TaskFact) =>
    [...new Set(task.assigneeIds)].map((userId) => ({
      id: userId,
      name: assigneeNames.get(userId) ?? `#${userId}`,
      email: assigneeEmails.get(userId) ?? null,
      avatarUrl:
        assigneeAvatarUrls.get(assigneeAvatarKeys.get(userId) ?? "") ?? null,
      departmentId: departmentByUser.get(userId)?.id ?? null,
      departmentName: departmentByUser.get(userId)?.name ?? null,
    }));

  return {
    slowTasks: {
      total: slow.length,
      items: shownSlow.map((task) => ({
        id: task.id,
        title: titles.get(task.id) ?? "",
        dueDate: task.dueIso!,
        ...toLink(task.id),
        assignees: toAssignees(task),
      })),
    },
    freshTasks: fresh.map((task) => ({
      id: task.id,
      title: titles.get(task.id) ?? "",
      createdAt: new Date(task.createdMs).toISOString(),
      ...toLink(task.id),
      assignees: toAssignees(task),
    })),
  };
}

async function buildActivities(limit: number) {
  let rows: Awaited<ReturnType<typeof listRecentTaskActivityRows>>;
  try {
    rows = await listRecentTaskActivityRows(limit);
  } catch (error) {
    console.error("Failed to load organization activity:", error);
    return [];
  }
  if (rows.length === 0) return [];

  const [tasks, actors] = await Promise.all([
    organizationRepository.findTasksForActivity(
      rows.map((row) => Number(row.entity_id)),
    ),
    organizationRepository.findUserNames(
      [...new Set(rows.map((row) => Number(row.actor_id)))].filter(
        (id) => id > 0,
      ),
    ),
  ]);
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const actorById = new Map(actors.map((user) => [user.id, user]));
  const avatarUrls = await avatarUrlMap(
    actors.map((user) => user.profile?.avatarKey),
  );

  return rows.map((row) => {
    const task = byId.get(Number(row.entity_id));
    const data = parseActivityData(row.data);
    const actorId = Number(row.actor_id);
    const actor = actorById.get(actorId);
    const avatarKey = actor?.profile?.avatarKey;
    return {
      id: row.event_id,
      action: row.action,
      actorId: actor ? actorId : null,
      actorName: actor?.fullName ?? row.actor_name,
      actorEmail: actor?.email ?? null,
      actorAvatarUrl: avatarKey ? (avatarUrls.get(avatarKey) ?? null) : null,
      actorDepartmentName: actor?.department?.name ?? null,
      taskCode: task?.code ?? data.taskCode ?? "",
      taskTitle: task?.title ?? data.title ?? "",
      scopeName: task?.project?.name ?? task?.department?.name ?? null,
      fromStatus: row.from_status_name || null,
      toStatus: row.to_status_name || null,
      occurredAt: new Date(Number(row.occurred_ms)).toISOString(),
    };
  });
}

export async function getOrganizationDashboard(
  actor: PermissionActor,
  period: KpiPeriod,
) {
  assertCan(actor.role, "organization.dashboard.view");

  const todayIso = vietnamIso(new Date());
  const range = rangeOf(period, todayIso);
  const previousRange = rangeOf(period, addDays(range.from, -1));
  const buckets = bucketsOf(period, range);

  const [projectRows, taskRows] = await Promise.all([
    organizationRepository.findOrganizationProjects(),
    organizationRepository.findOrganizationTasks(utcDate(previousRange.from)),
  ]);

  const projects = projectRows.map(toProjectFact);
  const tasks = taskRows.map(toTaskFact);
  const tasksByProject = groupByProject(tasks);

  const projectHealth = projects
    .filter((project) => isRunningAt(project, todayIso))
    .map((project) => ({
      id: project.id,
      name: project.name,
      sprint: project.sprint,
      startDate: project.startIso,
      endDate: project.endIso,
      ...healthAt(project, tasksByProject.get(project.id) ?? [], todayIso),
    }));

  const [{ departments, scoreById }, activities] = await Promise.all([
    loadDepartments(actor, period),
    buildActivities(ACTIVITY_LIMIT),
  ]);
  const workload = await buildWorkload(
    tasks,
    todayIso,
    WORKLOAD_LIMIT,
    departmentByUserId(departments),
  );

  return {
    period,
    range,
    today: todayIso,
    cards: buildCards(
      todayIso,
      range,
      previousRange,
      buckets,
      projects,
      tasks,
      tasksByProject,
    ),
    projects: projectHealth,
    departments: departmentRows(departments, scoreById, tasks, todayIso, false),
    workload,
    trend: buildTrend(todayIso, buckets, tasks),
    activities,
  };
}

export async function getOrganizationDetail(
  actor: PermissionActor,
  period: KpiPeriod,
) {
  assertCan(actor.role, "organization.dashboard.view");

  const todayIso = vietnamIso(new Date());
  const range = rangeOf(period, todayIso);
  const previousRange = rangeOf(period, addDays(range.from, -1));

  const [projectRows, taskRows] = await Promise.all([
    organizationRepository.findOrganizationProjects(),
    organizationRepository.findOrganizationTasks(utcDate(previousRange.from)),
  ]);

  const projects = projectRows.map(toProjectFact);
  const tasks = taskRows.map(toTaskFact);
  const tasksByProject = groupByProject(tasks);

  const toItem = (project: ProjectFact) => ({
    id: project.id,
    name: project.name,
    sprint: project.sprint,
    startDate: project.startIso,
    endDate: project.endIso,
    ...healthAt(project, tasksByProject.get(project.id) ?? [], todayIso),
  });

  const [{ departments, scoreById }, activities] = await Promise.all([
    loadDepartments(actor, period),
    buildActivities(DETAIL_ACTIVITY_LIMIT),
  ]);
  const departmentByUser = departmentByUserId(departments);
  const [risks, workload] = await Promise.all([
    buildRiskLists(tasks, todayIso, departmentByUser),
    buildWorkload(tasks, todayIso, null, departmentByUser, true),
  ]);
  const snapshot = snapshotAt(todayIso, projects, tasks, tasksByProject);
  const memberAvatarUrls = await avatarUrlMap(
    departments.flatMap((department) =>
      department.users.map((user) => user.profile?.avatarKey),
    ),
  );

  return {
    period,
    range,
    today: todayIso,
    counts: {
      lateProjects: snapshot.lateProjects,
      overdueTasks: snapshot.overdueTasks,
    },
    projects: projects
      .filter((project) => isRunningAt(project, todayIso))
      .map(toItem),
    archivedProjects: projects
      .filter((project) => project.status === ProjectStatus.COMPLETED)
      .map(toItem),
    departments: departmentRows(
      departments,
      scoreById,
      tasks,
      todayIso,
      true,
      memberAvatarUrls,
    ),
    workload,
    activities,
    ...risks,
  };
}
