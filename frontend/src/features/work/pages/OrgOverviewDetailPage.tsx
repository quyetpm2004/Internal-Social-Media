import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Info,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import ActivityList from "@/features/work/components/overview/ActivityList";
import DepartmentHeatmap from "@/features/work/components/overview/DepartmentHeatmap";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";
import OverviewPanel from "@/features/work/components/overview/OverviewPanel";
import PeriodSwitch from "@/features/work/components/overview/PeriodSwitch";
import ProjectHealthChart from "@/features/work/components/overview/ProjectHealthChart";
import RiskGauge from "@/features/work/components/overview/RiskGauge";
import { toastApiError } from "@/features/project-template/utils/api-error";
import { taskLookupPath } from "@/features/work/utils/task-lookup";
import { orgOverviewApi } from "@/features/work/api/org-overview.api";
import {
  calcOrgRisk,
  healthColors,
  isOverviewSection,
  type HealthLevel,
  type OverviewSection,
  type ProjectHealth,
} from "@/features/work/data/org-overview-dashboard";
import type { PeriodKey } from "@/features/work/types/org-overview.type";
import { useOverviewPeriod } from "@/features/work/hooks/use-overview-period";
import WorkloadBar from "@/features/workload/components/WorkloadBar";
import { minutesToHours } from "@/features/workload/utils/workload-level";
import type {
  OrgDetail,
  OrgTaskAssignee,
} from "@/features/work/types/org-overview.type";
import {
  relativeAge,
  toActivityItems,
  toDepartmentHeatRows,
  toProjectHealthList,
  toShortDayMonth,
} from "@/features/work/utils/org-overview.mapper";

const MAX_DEPARTMENT_MEMBERS = 5;
const ACTIVITY_RETENTION_DAYS = 90;

function toLocalDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function pickText(language: string, value: { vi: string; en: string }) {
  return language.startsWith("en") ? value.en : value.vi;
}

function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-400">
      <Search className="size-3.5" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-44 bg-transparent text-slate-700 outline-none placeholder:text-slate-400"
      />
    </label>
  );
}

function ProjectCard({ project }: { project: ProjectHealth }) {
  const { t } = useTranslation();
  const color = healthColors[project.level];

  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-slate-900">
            {project.name}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            {project.sprint} · {project.start} → {project.end}
          </p>
        </div>
        <span
          className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
          style={{ backgroundColor: color }}
        >
          {t(`pages.orgDashboard.health.${project.level}`)}
        </span>
      </div>
      <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
        <span>{t("pages.workOverview.colProgress")}</span>
        <span className="font-semibold text-slate-800 tabular-nums">
          {project.progress}%
        </span>
      </div>
      <div className="relative mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full"
          style={{ width: `${project.progress}%`, backgroundColor: color }}
        />
        <span
          className="absolute inset-y-0 w-0.5 bg-slate-500/70"
          style={{ left: `${project.elapsed}%` }}
        />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>
          {t("pages.workOverview.colTasks")}:{" "}
          <span className="font-semibold text-slate-800">
            {project.tasksDone}/{project.tasksTotal}
          </span>
        </span>
        {project.tasksLate > 0 && (
          <span className="font-semibold text-rose-500">
            {t("pages.workOverview.tasksLate", { count: project.tasksLate })}
          </span>
        )}
      </div>
    </article>
  );
}

function ProjectsSection({ data }: { data: OrgDetail }) {
  const { t } = useTranslation();
  const [showArchived, setShowArchived] = useState(false);
  const active = toProjectHealthList(data.projects);
  const listed = showArchived
    ? toProjectHealthList(data.archivedProjects)
    : active;
  const levels: HealthLevel[] = ["danger", "warn", "ok"];

  return (
    <div className="space-y-2">
      <div className="grid gap-3 xl:grid-cols-12">
        <OverviewPanel
          title={t("pages.orgDashboard.health.title")}
          className="xl:col-span-5"
        >
          <ProjectHealthChart projects={active} className="h-80" />
        </OverviewPanel>
        <section className="grid gap-3 sm:grid-cols-3 xl:col-span-7 xl:grid-cols-1 xl:grid-rows-3">
          {levels.map((level) => {
            const items = active.filter((item) => item.level === level);
            return (
              <article
                key={level}
                className="flex flex-col justify-center rounded-2xl border border-slate-200/80 bg-white px-4 py-2 shadow-sm"
              >
                <div className="flex items-baseline gap-2">
                  <span
                    className="text-2xl font-bold tabular-nums"
                    style={{ color: healthColors[level] }}
                  >
                    {items.length}
                  </span>
                  <span className="text-sm font-semibold text-slate-700">
                    {t(`pages.orgDashboard.health.${level}`)}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                  {items.map((item) => item.name).join(" · ")}
                </p>
              </article>
            );
          })}
        </section>
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setShowArchived((open) => !open)}
          className="cursor-pointer text-sm font-medium text-primary hover:underline"
        >
          {showArchived
            ? t("pages.workOverview.activeProjects")
            : t("pages.workOverview.archivedProjects")}
        </button>
      </div>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {listed.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </section>
    </div>
  );
}

function metricTone(value: number | null, metric: "late" | "idle" | "kpi") {
  if (value === null) return "bg-slate-50 text-slate-400";
  if (metric === "kpi") {
    if (value >= 80) return "bg-emerald-50 text-emerald-700";
    if (value >= 70) return "bg-amber-50 text-amber-700";
    return "bg-rose-50 text-rose-600";
  }
  if (value > 1) return "bg-rose-50 text-rose-600";
  if (value === 1) return "bg-amber-50 text-amber-700";
  return "bg-slate-50 text-slate-400";
}

function DepartmentsSection({ data }: { data: OrgDetail }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const heatRows = toDepartmentHeatRows(data.departments);
  const visible = heatRows.filter((row) =>
    row.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const metrics = ["late", "idle", "kpi"] as const;

  return (
    <div className="space-y-3">
      <OverviewPanel title={t("pages.orgDashboard.heat.title")}>
        <DepartmentHeatmap
          rows={heatRows}
          orientation="columns"
          lateHref={(row) =>
            taskLookupPath("overdue", { departmentId: Number(row.id) })
          }
        />
      </OverviewPanel>
      <SearchBox
        value={query}
        onChange={setQuery}
        placeholder={t("pages.workOverview.searchDepartment")}
      />
      {visible.length === 0 && (
        <p className="py-6 text-center text-sm text-slate-400">
          {t("pages.workOverview.noMatch")}
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((row) => {
          const source = data.departments.find(
            (item) => String(item.id) === row.id,
          );
          return (
            <article
              key={row.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  <Link
                    to={`/work/departments/${row.id}`}
                    className="hover:text-primary hover:underline"
                  >
                    {row.name}
                  </Link>
                </h3>
                <span className="text-xs text-slate-400">
                  {t("pages.orgDashboard.members", { count: row.headcount })}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {metrics.map((metric) => {
                  const tone = cn(
                    "rounded-xl py-1.5",
                    metricTone(row[metric], metric),
                  );
                  const body = (
                    <>
                      <p className="text-lg leading-tight font-bold">
                        {row[metric] ?? "–"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {t(`pages.orgDashboard.heat.${metric}`)}
                      </p>
                    </>
                  );
                  return metric === "late" ? (
                    <Link
                      key={metric}
                      to={taskLookupPath("overdue", {
                        departmentId: Number(row.id),
                      })}
                      title={t("pages.taskLookup.viewDepartment")}
                      className={cn(
                        tone,
                        "transition hover:ring-2 hover:ring-rose-200",
                      )}
                    >
                      {body}
                    </Link>
                  ) : (
                    <div key={metric} className={tone}>
                      {body}
                    </div>
                  );
                })}
              </div>
              <ul className="mt-3 space-y-1.5">
                {source?.members
                  .slice(0, MAX_DEPARTMENT_MEMBERS)
                  .map((member, index) => (
                    <li
                      key={member.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <MemberAvatarCard
                          userId={member.id}
                          name={member.name}
                          avatarUrl={member.avatarUrl}
                          email={member.email}
                          departmentName={row.name}
                          tone={index}
                        />
                        <Link
                          to={`/work/departments/${row.id}/member-kpi?member=${member.id}`}
                          className="truncate font-medium text-slate-700 hover:text-primary hover:underline"
                        >
                          {member.name}
                        </Link>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        {member.late > 0 && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-600">
                            {t("pages.orgDashboard.heat.late")} {member.late}
                          </span>
                        )}
                        {member.idle > 0 && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 font-semibold text-sky-700">
                            {t("pages.orgDashboard.heat.idle")} {member.idle}
                          </span>
                        )}
                        {member.late === 0 && member.idle === 0 && (
                          <span className="text-slate-400">—</span>
                        )}
                      </span>
                    </li>
                  ))}
              </ul>
              <div className="mt-3 flex justify-end">
                <Link
                  to={`/work/departments/${row.id}`}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  {t("pages.workOverview.seeAll")}
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function WorkloadSection({ data }: { data: OrgDetail }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const rows = data.workload.filter((row) =>
    row.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <OverviewPanel
      title={t("pages.workOverview.workload")}
      extra={
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder={t("pages.workOverview.searchMember")}
        />
      }
    >
      <p className="mb-3 flex items-center gap-1.5 text-xs text-slate-400">
        <Info className="size-3.5 shrink-0" />
        {t("pages.workOverview.workloadScope")}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-140 text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs text-slate-400">
              <th className="px-2 py-2 font-medium">
                {t("pages.workOverview.colMember")}
              </th>
              <th className="px-2 py-2 font-medium">
                {t("pages.workOverview.colDepartment")}
              </th>
              <th className="px-2 py-2 font-medium">
                {t("pages.workOverview.colInProject")}
              </th>
              <th className="px-2 py-2 font-medium">
                {t("pages.workOverview.colOutside")}
              </th>
              <th className="px-2 py-2 font-medium">
                {t("pages.workOverview.colTotal")}
              </th>
              <th className="px-2 py-2 font-medium">
                {t("pages.orgDashboard.workload.overdue")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-2 py-8 text-center text-slate-400"
                >
                  {t("pages.workOverview.noMatch")}
                </td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr
                  key={row.id}
                  className="border-b border-slate-50 last:border-0"
                >
                  <td className="px-2 py-2.5">
                    <span className="flex min-w-0 items-center gap-2">
                      <MemberAvatarCard
                        userId={row.id}
                        name={row.name}
                        avatarUrl={row.avatarUrl}
                        email={row.email}
                        departmentName={row.departmentName || ""}
                        tone={index}
                      />
                      <Link
                        to={`/work/departments/${row.departmentId}/member-kpi?member=${row.id}`}
                        className="truncate font-medium text-slate-800 hover:text-primary hover:underline"
                      >
                        {row.name}
                      </Link>
                    </span>
                  </td>
                  <td className="px-2 py-2.5 text-slate-600">
                    {row.departmentName ?? "—"}
                  </td>
                  <td className="px-2 py-2.5 text-slate-600">
                    {minutesToHours(row.inProjectMinutes)}h
                  </td>
                  <td className="px-2 py-2.5 text-slate-600">
                    {minutesToHours(row.outsideMinutes)}h
                  </td>
                  <td className="px-2 py-2.5">
                    <WorkloadBar
                      percent={row.percent}
                      level={row.level}
                      uncountableCount={row.uncountable}
                      overdueMinutes={row.overdueMinutes}
                    />
                  </td>
                  <td
                    className={cn(
                      "px-2 py-2.5 font-medium",
                      row.overdue > 0 ? "text-rose-600" : "text-slate-400",
                    )}
                  >
                    {row.overdue}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </OverviewPanel>
  );
}

function ActivitySection({ data }: { data: OrgDetail }) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState("");
  const [day, setDay] = useState("");
  const today = new Date();
  const maxDay = toLocalDay(today);
  const earliest = new Date(today);
  earliest.setDate(earliest.getDate() - ACTIVITY_RETENTION_DAYS);
  const minDay = toLocalDay(earliest);
  const items = toActivityItems(
    data.activities.filter(
      (activity) => !day || toLocalDay(new Date(activity.occurredAt)) === day,
    ),
  ).filter((item) => {
    const needle = query.trim().toLowerCase();
    return (
      pickText(i18n.language, item.message).toLowerCase().includes(needle) ||
      item.project.toLowerCase().includes(needle)
    );
  });

  return (
    <OverviewPanel
      title={t("pages.orgDashboard.activity.title")}
      extra={
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-400">
            <CalendarDays className="size-3.5" />
            <input
              type="date"
              value={day}
              min={minDay}
              max={maxDay}
              onChange={(event) => setDay(event.target.value)}
              aria-label={t("pages.workOverview.activityDate")}
              className="bg-transparent text-slate-700 outline-none"
            />
            {day && (
              <button
                type="button"
                onClick={() => setDay("")}
                aria-label={t("pages.workOverview.clearDate")}
                className="cursor-pointer text-slate-400 hover:text-slate-700"
              >
                <X className="size-3.5" />
              </button>
            )}
          </label>
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder={t("pages.workOverview.searchActivity")}
          />
        </div>
      }
    >
      <p className="mb-3 flex items-center gap-1.5 text-xs text-slate-400">
        <Info className="size-3.5 shrink-0" />
        {t("pages.workOverview.activityRetention", {
          days: ACTIVITY_RETENTION_DAYS,
        })}
      </p>
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">
          {t("pages.workOverview.noMatch")}
        </p>
      ) : (
        <ActivityList
          items={items}
          className="md:grid md:grid-cols-2 md:gap-x-8"
        />
      )}
    </OverviewPanel>
  );
}

function AssigneeList({
  assignees,
  className,
}: {
  assignees: OrgTaskAssignee[];
  className?: string;
}) {
  if (assignees.length === 0) return null;

  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      {assignees.map((assignee, index) => (
        <span key={assignee.id} className="flex min-w-0 items-center gap-1.5">
          <MemberAvatarCard
            userId={assignee.id}
            name={assignee.name}
            avatarUrl={assignee.avatarUrl}
            email={assignee.email}
            departmentName={assignee.departmentName ?? "—"}
            tone={assignee.id + index}
            className="shrink-0"
          />
          <span className="min-w-0 truncate text-xs font-medium text-slate-600">
            {assignee.name}
          </span>
        </span>
      ))}
    </span>
  );
}

function taskPath(task: {
  id: number;
  projectId: number | null;
  departmentId: number | null;
}) {
  if (task.projectId !== null) {
    return `/projects/${task.projectId}?tab=tasks&task=${task.id}`;
  }
  if (task.departmentId !== null) {
    return `/work/departments/${task.departmentId}/tasks?task=${task.id}`;
  }
  return null;
}

function TaskTitle({
  task,
  className,
}: {
  task: {
    id: number;
    title: string;
    projectId: number | null;
    departmentId: number | null;
  };
  className?: string;
}) {
  const path = taskPath(task);
  if (!path) return <p className={className}>{task.title}</p>;
  return (
    <p className={className}>
      <Link to={path} className="hover:text-primary hover:underline">
        {task.title}
      </Link>
    </p>
  );
}

function RisksSection({ data }: { data: OrgDetail }) {
  const { t } = useTranslation();
  const risk = calcOrgRisk(data.counts);

  return (
    <div className="space-y-3">
      <div className="grid gap-3 xl:grid-cols-12">
        <OverviewPanel
          title={t("pages.orgDashboard.risk.title")}
          className="xl:col-span-4"
        >
          <RiskGauge risk={risk} factorLimit={4} />
        </OverviewPanel>
        <OverviewPanel
          title={t("pages.workOverview.slowTasks")}
          extra={
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-600">
              {data.slowTasks.total}
            </span>
          }
          className="xl:col-span-8"
        >
          <ul className="flex h-full flex-col justify-between gap-2">
            {data.slowTasks.items.map((task) => (
              <li
                key={task.id}
                className="flex items-center gap-3 rounded-xl border border-rose-100 bg-rose-50/60 px-3 py-2.5"
              >
                <span className="size-2 shrink-0 rounded-full bg-rose-500" />
                <TaskTitle
                  task={task}
                  className="min-w-0 flex-1 text-sm text-slate-700"
                />
                <AssigneeList assignees={task.assignees} className="shrink-0" />
                <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-rose-600">
                  {t("pages.workOverview.lateSince", {
                    date: toShortDayMonth(task.dueDate),
                  })}
                </span>
              </li>
            ))}
          </ul>
        </OverviewPanel>
      </div>
      <OverviewPanel title={t("pages.workOverview.seriesNewTasks")}>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {data.freshTasks.map((item) => {
            const age = relativeAge(item.createdAt);
            return (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5"
              >
                <TaskTitle task={item} className="text-sm text-slate-700" />
                <div className="flex items-center justify-between gap-2">
                  <AssigneeList assignees={item.assignees} />
                  <p className="shrink-0 text-xs text-slate-400">
                    {t(`pages.workOverview.${age.unit}`, { count: age.count })}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </OverviewPanel>
    </div>
  );
}

export default function OrgOverviewDetailPage() {
  const { t } = useTranslation();
  const { section } = useParams<{ section: string }>();
  const { period, setPeriod } = useOverviewPeriod();
  const [result, setResult] = useState<{
    period: PeriodKey;
    data: OrgDetail | null;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    orgOverviewApi
      .getDetail(period)
      .then((response) => {
        if (!cancelled) setResult({ period, data: response.data });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setResult({ period, data: null });
        toastApiError(error);
      });
    return () => {
      cancelled = true;
    };
  }, [period]);

  if (!isOverviewSection(section)) {
    return <Navigate to="/work" replace />;
  }

  const current = section as OverviewSection;
  const loading = result?.period !== period;
  const data = loading ? null : result.data;

  return (
    <main className="space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to={`/work?period=${period}`}
            className="flex size-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:text-primary"
            aria-label={t("pages.orgDashboard.back")}
          >
            <ArrowLeft className="size-4" />
          </Link>
          <h1 className="text-lg font-bold tracking-tight text-slate-900">
            {t(`pages.orgDashboard.sections.${current}`)}
          </h1>
        </div>
        <PeriodSwitch
          period={period}
          onChange={setPeriod}
          range={data?.range}
        />
      </header>

      {!data ? (
        <div className="flex h-64 items-center justify-center text-sm text-slate-400">
          {loading ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            t("pages.kpi.loadFailed")
          )}
        </div>
      ) : (
        <>
          {current === "projects" && <ProjectsSection data={data} />}
          {current === "departments" && <DepartmentsSection data={data} />}
          {current === "workload" && <WorkloadSection data={data} />}
          {current === "activity" && <ActivitySection data={data} />}
          {current === "risks" && <RisksSection data={data} />}
        </>
      )}
    </main>
  );
}
