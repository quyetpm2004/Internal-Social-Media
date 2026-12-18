import { WorkflowStatusCategory } from "@prisma/client";
import { AppError } from "@/shared/errors/app-error";
import {
  assertDepartmentInScope,
  resolveDepartmentScope,
  type PermissionActor,
} from "@/shared/permissions";
import { buildPagination, paginate } from "@/shared/utils/pagination";
import { avatarUrlMap } from "@/modules/project/task-common";
import * as kpiRepository from "@/modules/kpi/kpi.repository";
import {
  diffDays,
  utcDate,
  vietnamIso,
} from "@/modules/kpi/kpi.service";
import {
  buildDepartmentTaskSets,
  departmentMetricItems,
} from "@/modules/kpi/kpi-department.service";
import { buildOrganizationTaskSets } from "@/modules/kpi/kpi-organization.service";
import {
  TASK_LOOKUP_METRICS,
  type TaskLookupMetric,
  type TaskLookupQuery,
} from "@/modules/work/work.schema";
import * as lookupRepository from "@/modules/work/work-lookup.repository";
import type { LookupTaskRow } from "@/modules/work/work-lookup.repository";

const ORGANIZATION_METRICS: TaskLookupMetric[] = ["overdue", "onTime"];

type MetricCounts = Partial<Record<TaskLookupMetric, number | null>>;

type MetricSource = {
  ids: number[];
  available: boolean;
  counts: MetricCounts;
  onTimeIds: Set<number>;
  range: { from: string; to: string };
};

type DepartmentRecord = NonNullable<
  Awaited<ReturnType<typeof kpiRepository.findDepartmentWithMembers>>
>;

async function departmentSource(
  department: DepartmentRecord,
  query: TaskLookupQuery,
  todayIso: string,
): Promise<MetricSource> {
  const sets = await buildDepartmentTaskSets(
    department.users.map((user) => user.id),
    query.period,
    todayIso,
  );
  const items = departmentMetricItems(sets, query.metric);
  const counts = Object.fromEntries(
    TASK_LOOKUP_METRICS.map((metric) => [
      metric,
      departmentMetricItems(sets, metric)?.length ?? null,
    ]),
  ) as MetricCounts;

  return {
    ids: items?.map((item) => item.row.id) ?? [],
    available: items !== null,
    counts,
    onTimeIds: new Set(sets.now.onTime.map((item) => item.row.id)),
    range: sets.range,
  };
}

async function organizationSource(
  query: TaskLookupQuery,
): Promise<MetricSource> {
  const sets = await buildOrganizationTaskSets(query.period);
  return {
    ids: query.metric === "overdue" ? sets.overdueIds : sets.onTimeEvaluatedIds,
    available: true,
    counts: {
      overdue: sets.overdueIds.length,
      onTime: sets.onTimeEvaluatedIds.length,
    },
    onTimeIds: sets.onTimeIds,
    range: sets.range,
  };
}

async function departmentCounts(
  departments: DepartmentRecord[],
  query: TaskLookupQuery,
  todayIso: string,
) {
  const rows = await Promise.all(
    departments.map(async (department) => {
      const sets = await buildDepartmentTaskSets(
        department.users.map((user) => user.id),
        query.period,
        todayIso,
        query.metric === "reopened",
      );
      return {
        id: department.id,
        name: department.name,
        count: departmentMetricItems(sets, query.metric)?.length ?? null,
      };
    }),
  );
  return rows.sort(
    (left, right) =>
      (right.count ?? 0) - (left.count ?? 0) ||
      left.name.localeCompare(right.name, "vi"),
  );
}

function lateDaysOf(row: LookupTaskRow, todayIso: string) {
  if (!row.dueDate) return 0;
  const category = row.status.category;
  if (category === WorkflowStatusCategory.CANCELLED) return 0;
  const dueIso = row.dueDate.toISOString().slice(0, 10);
  const endIso =
    category === WorkflowStatusCategory.DONE
      ? vietnamIso(row.completedAt ?? row.updatedAt)
      : todayIso;
  return Math.max(0, diffDays(endIso, dueIso));
}

function mapRow(
  row: LookupTaskRow,
  todayIso: string,
  onTimeIds: Set<number>,
  avatarUrls: Map<string, string>,
) {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    priority: row.priority,
    dueDate: row.dueDate ? row.dueDate.toISOString().slice(0, 10) : null,
    lateDays: lateDaysOf(row, todayIso),
    onTime: onTimeIds.has(row.id),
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

export async function lookupTasks(
  actor: PermissionActor,
  query: TaskLookupQuery,
) {
  const scope = resolveDepartmentScope(actor, "department.dashboard.view");
  if (query.departmentId) {
    assertDepartmentInScope(scope, query.departmentId);
  }
  const departmentId =
    query.departmentId ??
    (scope.type === "DEPARTMENT" ? scope.departmentId : undefined);

  if (
    departmentId === undefined &&
    !ORGANIZATION_METRICS.includes(query.metric)
  ) {
    throw new AppError(400, "Hãy chọn một phòng ban để xem chỉ số này");
  }

  const todayIso = vietnamIso(new Date());
  const department = departmentId
    ? await kpiRepository.findDepartmentWithMembers(departmentId)
    : null;
  if (departmentId && !department) {
    throw new AppError(404, "Phòng ban không tồn tại");
  }

  const [source, departments] = await Promise.all([
    department
      ? departmentSource(department, query, todayIso)
      : organizationSource(query),
    scope.type === "ALL"
      ? kpiRepository
          .findAllDepartmentsWithMembers()
          .then((rows) => departmentCounts(rows, query, todayIso))
      : Promise.resolve([]),
  ]);

  const filter = {
    ids: source.ids,
    keyword: query.q,
    assignee: query.assignee,
    from: query.from ? utcDate(query.from) : undefined,
    to: query.to ? utcDate(query.to) : undefined,
  };
  const { take, skip } = paginate(query.page, query.limit);
  const [rows, total] = await Promise.all([
    lookupRepository.listLookupTasks(filter, skip, take),
    lookupRepository.countLookupTasks(filter),
  ]);
  const avatarUrls = await avatarUrlMap(
    rows.flatMap((row) =>
      row.members.map((member) => member.user.profile?.avatarKey),
    ),
  );

  const organizationTotal =
    scope.type === "ALL" && ORGANIZATION_METRICS.includes(query.metric)
      ? department
        ? (await organizationSource(query)).ids.length
        : source.ids.length
      : null;

  return {
    today: todayIso,
    metric: query.metric,
    period: query.period,
    range: source.range,
    scope: scope.type,
    department: department ? { id: department.id, name: department.name } : null,
    available: source.available,
    counts: source.counts,
    onTimeHits: source.ids.filter((id) => source.onTimeIds.has(id)).length,
    organizationTotal,
    departments,
    items: rows.map((row) =>
      mapRow(row, todayIso, source.onTimeIds, avatarUrls),
    ),
    pagination: buildPagination(query.page, take, total),
  };
}
