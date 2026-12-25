import { Fragment, useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import {
  ChevronRight,
  KeyRound,
  ShieldAlert,
  TriangleAlert,
  Users,
  Activity,
} from "lucide-react";
import AdminPagination from "@/features/admin/components/AdminPagination";
import {
  AdminFilterSelect,
  AdminSearchField,
  adminToolbarClass,
} from "@/features/admin/components/AdminToolbar";
import { adminApi } from "@/features/admin/api/admin.api";
import type {
  AdminAuditLog,
  AdminAuditSummary,
  Pagination,
} from "@/features/admin/types/admin.type";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shared/Table";
import DateInput from "@/components/shared/DateInput";

const PAGE_SIZE = 12;
function getErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: string }).message);
  }
  return "Unexpected error";
}

const EMPTY_SUMMARY: AdminAuditSummary = {
  total: 0,
  failedLogins: 0,
  permissionChanges: 0,
  activeUsers: 0,
  suspicious: [],
};

const ACTIONS = [
  "auth.login",
  "auth.login_failed",
  "auth.logout",
  "auth.password_changed",
  "auth.password_reset_requested",
  "auth.password_reset",
  "admin.user_status_changed",
  "admin.user_role_changed",
  "department.manager_appointed",
  "department.manager_dismissed",
  "department.member_added",
  "department.member_updated",
  "project.created",
  "project.updated",
  "project.manager_reassigned",
  "project.member_added",
  "project.member_role_changed",
  "project.member_removed",
  "config.created",
  "config.updated",
  "config.deleted",
  "task.created",
  "task.status_changed",
  "task.assigned",
  "task.deleted",
  "task.commented",
  "task.dependency_added",
  "task.updated",
  "task.dependency_removed",
  "task_proposal.created",
  "task_proposal.approved",
  "task_proposal.rejected",
  "admin.post_reviewed",
  "admin.post_deleted",
  "admin.comment_moderated",
  "admin.group_deleted",
];

const ENTITY_TYPES = [
  "auth",
  "user",
  "task",
  "task_proposal",
  "project",
  "post",
  "comment",
  "group",
  "department",
  "workflow_status",
  "workflow_transition",
  "task_type",
];

const PERMISSION_PREFIXES = [
  "admin.user",
  "department.manager",
  "department.member",
  "project.member",
  "project.manager",
];

function actionTone(action: string) {
  if (action === "auth.login_failed") return "bg-rose-100 text-rose-700";
  if (action.startsWith("auth.")) return "bg-slate-100 text-slate-700";
  if (PERMISSION_PREFIXES.some((prefix) => action.startsWith(prefix))) {
    return "bg-amber-100 text-amber-800";
  }
  if (action.startsWith("config.")) return "bg-violet-100 text-violet-700";
  return "bg-blue-100 text-blue-700";
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (Array.isArray(value)) return value.map(formatValue).join(", ");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if ("name" in record) return String(record.name);
    if ("from" in record && "to" in record) {
      return `${formatValue(record.from)} → ${formatValue(record.to)}`;
    }
    return JSON.stringify(record);
  }
  return String(value);
}

function summarize(data: Record<string, unknown>) {
  return Object.entries(data)
    .map(([key, value]) => `${key}: ${formatValue(value)}`)
    .join(" · ");
}

function formatTime(value: string, language: string) {
  return new Intl.DateTimeFormat(language.startsWith("vi") ? "vi-VN" : "en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Activity;
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${tone}`}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs text-slate-500">{label}</p>
        <p className="text-2xl font-semibold text-slate-900">{value}</p>
      </div>
    </div>
  );
}

const EMPTY_PAGINATION: Pagination = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 1,
};

export default function AdminAuditLogsPage() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const summaryQuery = useQuery({
    queryKey: ["admin", "audit-logs", "summary"],
    queryFn: async () => (await adminApi.getAuditLogSummary()).data,
  });
  const logsQuery = useQuery({
    queryKey: [
      "admin",
      "audit-logs",
      "list",
      { page, debouncedSearch, action, entityType, from, to },
    ],
    queryFn: async () =>
      (
        await adminApi.getAuditLogs({
          page,
          limit: PAGE_SIZE,
          search: debouncedSearch || undefined,
          action: action || undefined,
          entityType: entityType || undefined,
          from: from || undefined,
          to: to || undefined,
        })
      ).data,
    placeholderData: keepPreviousData,
  });
  const summary: AdminAuditSummary = summaryQuery.data ?? EMPTY_SUMMARY;
  const logs: AdminAuditLog[] = logsQuery.data?.logs ?? [];
  const pagination: Pagination = logsQuery.data?.pagination ?? EMPTY_PAGINATION;
  const loading = logsQuery.isFetching;
  const queryError = summaryQuery.error ?? logsQuery.error;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (queryError) toast.error(getErrorMessage(queryError));
  }, [queryError]);

  const change = (apply: () => void) => {
    apply();
    setPage(1);
    setExpandedId(null);
  };

  const stats = summary;
  const pageItems = logs;

  const actionLabel = (log: AdminAuditLog) =>
    t(`admin.auditLog.actions.${log.action.replace(".", "_")}`, {
      defaultValue: log.action,
    });

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-xl font-semibold text-slate-900">
          {t("admin.auditLog.title")}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {t("admin.auditLog.subtitle")}
        </p>
      </div>

      {stats.suspicious.map(({ ip, count }) => (
        <div
          key={ip}
          className="mb-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-rose-600" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-rose-800">
              {t("admin.auditLog.bruteForceTitle")}
            </p>
            <p className="text-rose-700">
              {t("admin.auditLog.bruteForceBody", { count, ip })}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              change(() => {
                setAction("auth.login_failed");
                setSearch(ip);
                setDebouncedSearch(ip);
              })
            }
            className="ml-auto shrink-0 cursor-pointer rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
          >
            {t("admin.auditLog.viewEvents")}
          </button>
        </div>
      ))}

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Activity}
          label={t("admin.auditLog.stats.events")}
          value={stats.total}
          tone="bg-blue-100 text-blue-600"
        />
        <StatCard
          icon={ShieldAlert}
          label={t("admin.auditLog.stats.failedLogins")}
          value={stats.failedLogins}
          tone="bg-rose-100 text-rose-600"
        />
        <StatCard
          icon={KeyRound}
          label={t("admin.auditLog.stats.permissionChanges")}
          value={stats.permissionChanges}
          tone="bg-amber-100 text-amber-700"
        />
        <StatCard
          icon={Users}
          label={t("admin.auditLog.stats.activeUsers")}
          value={stats.activeUsers}
          tone="bg-emerald-100 text-emerald-600"
        />
      </div>

      <div className={adminToolbarClass}>
        <AdminSearchField
          value={search}
          placeholder={t("admin.auditLog.searchPlaceholder")}
          onChange={(event) => change(() => setSearch(event.target.value))}
        />
        <AdminFilterSelect
          value={action}
          onChange={(event) => change(() => setAction(event.target.value))}
        >
          <option value="">{t("admin.auditLog.allActions")}</option>
          {ACTIONS.map((item) => (
            <option key={item} value={item}>
              {t(`admin.auditLog.actions.${item.replace(".", "_")}`, {
                defaultValue: item,
              })}
            </option>
          ))}
        </AdminFilterSelect>
        <AdminFilterSelect
          value={entityType}
          onChange={(event) => change(() => setEntityType(event.target.value))}
        >
          <option value="">{t("admin.auditLog.allEntities")}</option>
          {ENTITY_TYPES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </AdminFilterSelect>
        <DateInput
          value={from}
          onChange={(nextDate) => change(() => setFrom(nextDate))}
          className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
          wrapperClassName="w-40"
        />
        <DateInput
          value={to}
          onChange={(nextDate) => change(() => setTo(nextDate))}
          className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
          wrapperClassName="w-40"
        />
      </div>

      {loading ? (
        <div className="flex justify-center rounded-xl border border-slate-200 bg-white py-12">
          <Spinner />
        </div>
      ) : pageItems.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-400">
          {t("admin.auditLog.empty")}
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>{t("admin.auditLog.time")}</TableHead>
                <TableHead>{t("admin.auditLog.actor")}</TableHead>
                <TableHead>{t("admin.auditLog.action")}</TableHead>
                <TableHead>{t("admin.auditLog.entity")}</TableHead>
                <TableHead>{t("admin.auditLog.details")}</TableHead>
                <TableHead>IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageItems.map((log) => {
                const open = expandedId === log.id;
                return (
                  <Fragment key={log.id}>
                    <TableRow
                      className="cursor-pointer"
                      onClick={() => setExpandedId(open ? null : log.id)}
                    >
                      <TableCell>
                        <ChevronRight
                          className={`size-4 text-slate-400 transition-transform ${
                            open ? "rotate-90" : ""
                          }`}
                        />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-slate-600">
                        {formatTime(log.occurredAt, i18n.language)}
                      </TableCell>
                      <TableCell>
                        {log.actor ? (
                          <>
                            <span className="font-medium text-slate-800">
                              {log.actor.fullName}
                            </span>
                            <span className="block text-xs text-slate-400">
                              {log.actor.email}
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-400">
                            {t("admin.auditLog.anonymous")}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${actionTone(log.action)}`}
                        >
                          {actionLabel(log)}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        {log.entityType}
                        {log.entityId ? (
                          <span className="text-slate-400"> #{log.entityId}</span>
                        ) : null}
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-xs text-slate-500">
                        {summarize(log.data)}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-500">
                        {log.ip ?? "—"}
                      </TableCell>
                    </TableRow>
                    {open && (
                      <TableRow>
                        <TableCell />
                        <TableCell colSpan={6}>
                          <div className="grid gap-3 py-2 text-xs sm:grid-cols-[max-content_minmax(0,1fr)]">
                            <dl className="space-y-1 text-slate-500">
                              <div>
                                <dt className="inline font-medium">
                                  {t("admin.auditLog.eventCode")}:
                                </dt>{" "}
                                <dd className="inline font-mono">{log.action}</dd>
                              </div>
                              <div>
                                <dt className="inline font-medium">event_id:</dt>{" "}
                                <dd className="inline font-mono">{log.id}</dd>
                              </div>
                              {log.projectId && (
                                <div>
                                  <dt className="inline font-medium">
                                    project_id:
                                  </dt>{" "}
                                  <dd className="inline font-mono">
                                    {log.projectId}
                                  </dd>
                                </div>
                              )}
                              {log.departmentId && (
                                <div>
                                  <dt className="inline font-medium">
                                    department_id:
                                  </dt>{" "}
                                  <dd className="inline font-mono">
                                    {log.departmentId}
                                  </dd>
                                </div>
                              )}
                            </dl>
                            <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-slate-100">
                              {JSON.stringify(log.data, null, 2)}
                            </pre>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <AdminPagination
        pagination={pagination}
        onPageChange={setPage}
      />
    </div>
  );
}
