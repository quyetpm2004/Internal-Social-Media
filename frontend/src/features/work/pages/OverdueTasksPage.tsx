import { useEffect, useState } from "react";
import { AlarmClock, Building2, Mail, Search, X } from "lucide-react";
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
import {
  formatDue,
  priorityTone,
} from "@/features/department/utils/department-task";
import { toastApiError } from "@/features/project-template/utils/api-error";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";
import { workApi } from "@/features/work/api/work.api";
import type {
  OverdueTask,
  OverdueTaskResponse,
} from "@/features/work/types/work.type";

const PAGE_SIZE = 20;

function overdueTone(days: number) {
  if (days > 7) return "bg-rose-100 text-rose-700";
  if (days > 3) return "bg-rose-50 text-rose-600";
  return "bg-amber-50 text-amber-700";
}

function taskPath(task: OverdueTask, isDirector: boolean) {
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

export default function OverdueTasksPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isDirector = useAuthStore((state) => state.user?.role) === "DIRECTOR";
  const [searchParams, setSearchParams] = useSearchParams();
  const rawDepartmentId = Number(searchParams.get("departmentId"));
  const departmentId =
    Number.isInteger(rawDepartmentId) && rawDepartmentId > 0
      ? rawDepartmentId
      : undefined;

  const [taskQuery, setTaskQuery] = useState("");
  const [assigneeQuery, setAssigneeQuery] = useState("");
  const [keyword, setKeyword] = useState("");
  const [assignee, setAssignee] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{
    key: string;
    data: OverdueTaskResponse | null;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setKeyword(taskQuery.trim());
      setAssignee(assigneeQuery.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [taskQuery, assigneeQuery]);

  const requestKey = [keyword, assignee, from, to, departmentId, page].join(
    "|",
  );
  const loading = !result || result.key !== requestKey;
  const data = result?.data ?? null;

  useEffect(() => {
    let cancelled = false;
    const key = [keyword, assignee, from, to, departmentId, page].join("|");
    workApi
      .getOverdueTasks({
        q: keyword || undefined,
        assignee: assignee || undefined,
        from: from || undefined,
        to: to || undefined,
        departmentId,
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
  }, [keyword, assignee, from, to, departmentId, page]);

  const selectDepartment = (id: number | undefined) => {
    setPage(1);
    setSearchParams(id ? { departmentId: String(id) } : {});
  };

  const hasFilters = Boolean(taskQuery || assigneeQuery || from || to);
  const clearFilters = () => {
    setTaskQuery("");
    setAssigneeQuery("");
    setFrom("");
    setTo("");
    setPage(1);
  };

  const ownDepartment =
    data?.scope === "DEPARTMENT" ? data.departments[0]?.name : undefined;
  const items = loading ? [] : (data?.items ?? []);

  return (
    <main className="@container space-y-4 px-4 py-5 sm:px-6 sm:py-6">
      <DepartmentPageHeader
        icon={AlarmClock}
        title={t("pages.overdue.title")}
        subtitle={t("pages.overdue.subtitle")}
        departmentName={ownDepartment}
      />

      {data?.scope === "ALL" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">
              {t("pages.overdue.byDepartment")}
            </h2>
            <span className="text-xs text-slate-400">
              {t("pages.overdue.byDepartmentHint")}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2 @4xl:grid-cols-4">
            <button
              type="button"
              aria-pressed={departmentId === undefined}
              onClick={() => selectDepartment(undefined)}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition",
                departmentId === undefined
                  ? "border-primary bg-primary/5 text-primary ring-2 ring-primary/15"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50",
              )}
            >
              <span className="font-semibold">{t("pages.overdue.all")}</span>
              <span className="rounded-full bg-slate-900/5 px-2 py-0.5 text-xs font-bold">
                {data.total}
              </span>
            </button>
            {data.departments.map((department) => {
              const active = departmentId === department.id;
              return (
                <button
                  key={department.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectDepartment(department.id)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition",
                    active
                      ? "border-rose-300 bg-rose-50 ring-2 ring-rose-100"
                      : "border-slate-200 hover:bg-slate-50",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2 text-slate-700">
                    <Building2 className="size-4 shrink-0 text-slate-400" />
                    <span className="truncate font-medium">
                      {department.name}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-bold",
                      department.count > 0
                        ? "bg-rose-100 text-rose-700"
                        : "bg-emerald-50 text-emerald-600",
                    )}
                  >
                    {department.count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <SearchBox
          value={taskQuery}
          onChange={setTaskQuery}
          placeholder={t("pages.overdue.searchTask")}
          icon={Search}
        />
        <SearchBox
          value={assigneeQuery}
          onChange={setAssigneeQuery}
          placeholder={t("pages.overdue.searchAssignee")}
          icon={Mail}
        />
        <label className="flex items-center gap-2 text-sm text-slate-500">
          {t("pages.overdue.dueFrom")}
          <input
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-500">
          {t("pages.overdue.dueTo")}
          <input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary"
          />
        </label>
        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="size-4" />
            {t("pages.overdue.clear")}
          </button>
        )}
      </div>

      {loading ? (
        <p className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-400">
          {t("common.loading")}
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-400">
          {t(
            hasFilters ? "pages.overdue.emptyFiltered" : "pages.overdue.empty",
          )}
        </p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("pages.overdue.columns.task")}</TableHead>
                <TableHead>{t("pages.overdue.columns.assignee")}</TableHead>
                <TableHead>{t("pages.overdue.columns.due")}</TableHead>
                <TableHead>{t("pages.overdue.columns.late")}</TableHead>
                <TableHead>{t("pages.overdue.columns.status")}</TableHead>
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
                          : t("pages.overdue.departmentTask", {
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
                        {t("pages.overdue.unassigned")}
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
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
                        overdueTone(task.overdueDays),
                      )}
                    >
                      {t("pages.overdue.lateDays", {
                        count: task.overdueDays,
                      })}
                    </span>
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
