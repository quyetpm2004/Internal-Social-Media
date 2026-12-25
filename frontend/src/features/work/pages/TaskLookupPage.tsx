import { useEffect, useState } from "react";
import {
  Building2,
  CalendarRange,
  Info,
  ListChecks,
  Mail,
  Search,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import Pagination from "@/components/shared/Pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shared/Table";
import { useAuthStore } from "@/features/auth/store/auth.store";
import DepartmentPageHeader from "@/features/department/components/DepartmentPageHeader";
import SegmentedControl from "@/features/department/components/SegmentedControl";
import {
  formatDue,
  priorityTone,
} from "@/features/department/utils/department-task";
import { toastApiError } from "@/features/project-template/utils/api-error";
import DeadlineBadge from "@/features/work/components/task-lookup/DeadlineBadge";
import MetricTabs from "@/features/work/components/task-lookup/MetricTabs";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";
import { workApi } from "@/features/work/api/work.api";
import type {
  TaskLookupItem,
  TaskLookupMetric,
  TaskLookupPeriod,
  TaskLookupResponse,
} from "@/features/work/types/work.type";
import {
  METRIC_GROUPS,
  ORGANIZATION_METRICS,
  SNAPSHOT_METRICS,
  isTaskLookupMetric,
} from "@/features/work/utils/task-lookup";
import DateInput from "@/components/shared/DateInput";

const PAGE_SIZE = 20;
const PERIODS: TaskLookupPeriod[] = ["week", "month", "quarter"];
const ALL_METRICS = METRIC_GROUPS.flat();

function taskPath(task: TaskLookupItem, isDirector: boolean) {
  if (task.project) {
    return `/projects/${task.project.id}?tab=tasks&task=${task.id}`;
  }
  if (isDirector && task.department) {
    return `/work/departments/${task.department.id}/tasks?task=${task.id}`;
  }
  return `/work/department/tasks?task=${task.id}`;
}

function SearchBox({
  value,
  onChange,
  placeholder,
  icon: Icon,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  icon: typeof Search;
}) {
  return (
    <label className="flex h-9 min-w-52 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-slate-400 sm:max-w-xs">
      <Icon className="size-4 shrink-0" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
      />
    </label>
  );
}

export default function TaskLookupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isDirector = useAuthStore((state) => state.user?.role) === "DIRECTOR";
  const [searchParams, setSearchParams] = useSearchParams();

  const rawPeriod = searchParams.get("period") as TaskLookupPeriod | null;
  const period: TaskLookupPeriod =
    rawPeriod && PERIODS.includes(rawPeriod) ? rawPeriod : "month";
  const rawDepartmentId = Number(searchParams.get("departmentId"));
  const departmentId =
    Number.isInteger(rawDepartmentId) && rawDepartmentId > 0
      ? rawDepartmentId
      : undefined;
  const organizationScope = isDirector && departmentId === undefined;
  const rawMetric = searchParams.get("metric") ?? "";
  const metric: TaskLookupMetric =
    isTaskLookupMetric(rawMetric) &&
    (!organizationScope || ORGANIZATION_METRICS.includes(rawMetric))
      ? rawMetric
      : "overdue";

  const [taskQuery, setTaskQuery] = useState("");
  const [assigneeQuery, setAssigneeQuery] = useState("");
  const [keyword, setKeyword] = useState("");
  const [assignee, setAssignee] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{
    key: string;
    data: TaskLookupResponse | null;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setKeyword(taskQuery.trim());
      setAssignee(assigneeQuery.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [taskQuery, assigneeQuery]);

  const requestKey = [
    metric,
    period,
    departmentId,
    keyword,
    assignee,
    from,
    to,
    page,
  ].join("|");
  const loading = !result || result.key !== requestKey;
  const data = result?.data ?? null;

  useEffect(() => {
    let cancelled = false;
    const key = [
      metric,
      period,
      departmentId,
      keyword,
      assignee,
      from,
      to,
      page,
    ].join("|");
    workApi
      .lookupTasks({
        metric,
        period,
        departmentId,
        q: keyword || undefined,
        assignee: assignee || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        limit: PAGE_SIZE,
      })
      .then((response) => {
        if (!cancelled) setResult({ key, data: response.data });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setResult({ key, data: null });
        toastApiError(error);
      });
    return () => {
      cancelled = true;
    };
  }, [metric, period, departmentId, keyword, assignee, from, to, page]);

  const updateParams = (patch: {
    metric?: TaskLookupMetric;
    period?: TaskLookupPeriod;
    departmentId?: number | null;
  }) => {
    const next = new URLSearchParams(searchParams);
    if (patch.metric) next.set("metric", patch.metric);
    if (patch.period) next.set("period", patch.period);
    if (patch.departmentId === null) next.delete("departmentId");
    if (patch.departmentId) {
      next.set("departmentId", String(patch.departmentId));
    }
    setPage(1);
    setSearchParams(next);
  };

  const hasFilters = Boolean(taskQuery || assigneeQuery || from || to);
  const clearFilters = () => {
    setTaskQuery("");
    setAssigneeQuery("");
    setFrom("");
    setTo("");
    setPage(1);
  };

  const allowedMetrics = organizationScope ? ORGANIZATION_METRICS : ALL_METRICS;
  const items = loading ? [] : (data?.items ?? []);
  const total = data?.pagination.total ?? 0;
  const snapshot = SNAPSHOT_METRICS.includes(metric);
  const onTimeRate =
    data && data.metric === "onTime" && total > 0 && !hasFilters
      ? Math.round((data.onTimeHits / total) * 1000) / 10
      : null;

  return (
    <main className="@container space-y-4 px-4 py-5 sm:px-6 sm:py-6">
      <DepartmentPageHeader
        icon={ListChecks}
        title={t("pages.taskLookup.title")}
        subtitle={t("pages.taskLookup.subtitle")}
        departmentName={data?.department?.name}
        actions={
          <SegmentedControl
            value={period}
            options={PERIODS.map((key) => ({
              value: key,
              label: t(`pages.kpi.periods.${key}`),
            }))}
            onChange={(value) => updateParams({ period: value })}
          />
        }
      />

      <MetricTabs
        active={metric}
        counts={data?.counts ?? {}}
        allowed={allowedMetrics}
        onSelect={(value) => updateParams({ metric: value })}
      />

      {isDirector && data && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              {t("pages.taskLookup.byDepartment", {
                metric: t(`pages.taskLookup.metrics.${metric}.label`),
              })}
            </h2>
            <span className="text-xs text-slate-400">
              {t("pages.taskLookup.byDepartmentHint")}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2 @4xl:grid-cols-4">
            {ORGANIZATION_METRICS.includes(metric) && (
              <button
                type="button"
                aria-pressed={departmentId === undefined}
                onClick={() => updateParams({ departmentId: null })}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition",
                  departmentId === undefined
                    ? "border-primary bg-primary/5 text-primary ring-2 ring-primary/15"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50",
                )}
              >
                <span className="font-semibold">
                  {t("pages.taskLookup.allDepartments")}
                </span>
                <span className="rounded-full bg-slate-900/5 px-2 py-0.5 text-xs font-bold">
                  {data.organizationTotal ?? "—"}
                </span>
              </button>
            )}
            {data.departments.map((department) => {
              const active = departmentId === department.id;
              return (
                <button
                  key={department.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateParams({ departmentId: department.id })}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition",
                    active
                      ? "border-primary bg-primary/5 ring-2 ring-primary/15"
                      : "border-slate-200 hover:bg-slate-50",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2 text-slate-700">
                    <Building2 className="size-4 shrink-0 text-slate-400" />
                    <span className="truncate font-medium">
                      {department.name}
                    </span>
                  </span>
                  <span className="rounded-full bg-slate-900/5 px-2 py-0.5 text-xs font-bold text-slate-700">
                    {department.count ?? "—"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-start gap-x-4 gap-y-2 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
        <span className="flex min-w-0 flex-1 items-start gap-2">
          <Info className="mt-0.5 size-4 shrink-0 text-slate-400" />
          <span>{t(`pages.taskLookup.metrics.${metric}.hint`)}</span>
        </span>
        {data && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-slate-500">
            <CalendarRange className="size-3.5" />
            {snapshot
              ? t("pages.taskLookup.snapshot", {
                  date: formatDue(data.today),
                })
              : t("pages.taskLookup.periodRange", {
                  from: formatDue(data.range.from),
                  to: formatDue(data.range.to),
                })}
          </span>
        )}
      </div>

      {onTimeRate !== null && data && (
        <p className="text-sm text-slate-600">
          {t("pages.taskLookup.onTimeSummary", {
            hits: data.onTimeHits,
            total,
            rate: onTimeRate,
          })}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <SearchBox
          value={taskQuery}
          onChange={setTaskQuery}
          placeholder={t("pages.taskLookup.searchTask")}
          icon={Search}
        />
        <SearchBox
          value={assigneeQuery}
          onChange={setAssigneeQuery}
          placeholder={t("pages.taskLookup.searchAssignee")}
          icon={Mail}
        />
        <label className="flex items-center gap-2 text-sm text-slate-500">
          {t("pages.taskLookup.dueFrom")}
          <DateInput
            value={from}
            max={to || undefined}
            onChange={(nextDate) => {
              setFrom(nextDate);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary"
            wrapperClassName="w-36"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-500">
          {t("pages.taskLookup.dueTo")}
          <DateInput
            value={to}
            min={from || undefined}
            onChange={(nextDate) => {
              setTo(nextDate);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary"
            wrapperClassName="w-36"
          />
        </label>
        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="size-4" />
            {t("pages.taskLookup.clear")}
          </button>
        )}
      </div>

      {loading ? (
        <p className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-400">
          {t("common.loading")}
        </p>
      ) : data && !data.available ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 py-16 text-center text-sm text-amber-700">
          {t("pages.taskLookup.unavailable")}
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-400">
          {t(
            hasFilters
              ? "pages.taskLookup.emptyFiltered"
              : "pages.taskLookup.empty",
          )}
        </p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("pages.taskLookup.columns.task")}</TableHead>
                <TableHead>{t("pages.taskLookup.columns.assignee")}</TableHead>
                <TableHead>{t("pages.taskLookup.columns.due")}</TableHead>
                <TableHead>{t("pages.taskLookup.columns.deadline")}</TableHead>
                <TableHead>{t("pages.taskLookup.columns.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((task) => (
                <TableRow key={task.id}>
                  <TableCell className="max-w-80">
                    <button
                      type="button"
                      onClick={() => navigate(taskPath(task, isDirector))}
                      className="block max-w-full cursor-pointer truncate text-left font-medium text-slate-800 hover:text-primary"
                    >
                      {task.title}
                    </button>
                    <p className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-slate-400">
                      <span className="font-mono">{task.code}</span>
                      <span>·</span>
                      <span className="truncate">
                        {task.project
                          ? task.project.name
                          : t("pages.taskLookup.departmentTask", {
                              name: task.department?.name ?? "",
                            })}
                      </span>
                      <span
                        className={cn(
                          "ml-1 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold",
                          priorityTone[task.priority],
                        )}
                      >
                        {t(`pages.projects.tasks.priority.${task.priority}`)}
                      </span>
                    </p>
                  </TableCell>
                  <TableCell>
                    {task.assignees.length === 0 ? (
                      <span className="text-sm text-slate-400">
                        {t("pages.taskLookup.unassigned")}
                      </span>
                    ) : (
                      <div className="space-y-1.5">
                        {task.assignees.map((person) => (
                          <div
                            key={person.id}
                            className="flex min-w-0 items-center gap-2"
                          >
                            <MemberAvatarCard
                              userId={person.id}
                              name={person.name}
                              avatarUrl={person.avatarUrl}
                              email={person.email}
                              departmentName={person.department?.name ?? "—"}
                              position={person.positionName ?? undefined}
                              tone={person.id}
                              className="size-7"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm text-slate-700">
                                {person.name}
                              </p>
                              <p className="truncate text-xs text-slate-400">
                                {person.department?.name ?? person.email}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap text-slate-600">
                    {formatDue(task.dueDate)}
                  </TableCell>
                  <TableCell>
                    <DeadlineBadge task={task} today={data?.today ?? ""} />
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap text-slate-700">
                      <span
                        className="size-2.5 shrink-0 rounded-full bg-slate-400"
                        style={
                          task.status.color
                            ? { backgroundColor: task.status.color }
                            : undefined
                        }
                      />
                      {task.status.name}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {data && data.pagination.totalPages > 1 && (
            <Pagination pagination={data.pagination} onPageChange={setPage} />
          )}
        </>
      )}
    </main>
  );
}
