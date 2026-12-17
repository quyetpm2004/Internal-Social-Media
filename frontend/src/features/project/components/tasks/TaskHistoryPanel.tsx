import { useMemo, useState } from "react";
import {
  ArrowRight,
  FilePlus2,
  Pencil,
  RotateCcw,
  Trash2,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type {
  TaskHistoryItem,
  TaskHistoryStatus,
} from "@/features/project/types/task.type";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";

const HOUR = 3_600_000;
const KEY = "pages.projects.tasks.detail.history";

const categoryColor: Record<TaskHistoryStatus["category"], string> = {
  TODO: "#94a3b8",
  IN_PROGRESS: "#3b82f6",
  DONE: "#22c55e",
  CANCELLED: "#f43f5e",
};

const actionIcon: Record<string, LucideIcon> = {
  "task.created": FilePlus2,
  "task.status_changed": ArrowRight,
  "task.assigned": UserPlus,
  "task.updated": Pencil,
  "task.deleted": Trash2,
};

const actionKey: Record<string, string> = {
  "task.created": "created",
  "task.status_changed": "statusChanged",
  "task.assigned": "assigned",
  "task.updated": "updated",
  "task.deleted": "deleted",
};

const fieldKeys = [
  "title",
  "priority",
  "startDate",
  "dueDate",
  "estimatedMinutes",
  "taskTypeId",
  "workflowId",
  "phaseId",
];

type FieldChange = { from: unknown; to: unknown };

function isReopen(event: TaskHistoryItem) {
  return (
    event.action === "task.status_changed" &&
    event.from?.category === "DONE" &&
    (event.to?.category === "TODO" || event.to?.category === "IN_PROGRESS")
  );
}

function StatusChip({ status }: { status: TaskHistoryStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
      <span
        className="size-2 rounded-full"
        style={{ backgroundColor: categoryColor[status.category] }}
      />
      {status.name}
    </span>
  );
}

type TaskHistoryPanelProps = {
  events: TaskHistoryItem[];
  loading: boolean;
};

export default function TaskHistoryPanel({
  events,
  loading,
}: TaskHistoryPanelProps) {
  const { t, i18n } = useTranslation();
  const [now] = useState(() => Date.now());

  const formatDuration = (ms: number) => {
    const hours = Math.round(ms / HOUR);
    if (hours < 1) return t(`${KEY}.lessThanHour`);
    if (hours < 24) return t(`${KEY}.hours`, { count: hours });
    const days = Math.floor(hours / 24);
    const rest = hours % 24;
    return rest
      ? t(`${KEY}.daysHours`, { days, hours: rest })
      : t(`${KEY}.days`, { count: days });
  };

  const formatTime = (value: string) =>
    new Intl.DateTimeFormat(i18n.language.startsWith("vi") ? "vi-VN" : "en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));

  const detailOf = (event: TaskHistoryItem): string | null => {
    const data = event.data;
    if (event.action === "task.updated") {
      const changes = (data.changes ?? {}) as Record<string, FieldChange>;
      const parts = Object.entries(changes).map(([key, change]) => {
        const label = fieldKeys.includes(key)
          ? t(`${KEY}.fields.${key}`)
          : key;
        return `${label}: ${change.from ?? "—"} → ${change.to ?? "—"}`;
      });
      if (data.descriptionChanged) parts.push(t(`${KEY}.descriptionUpdated`));
      return parts.join(" · ") || null;
    }
    if (event.action === "task.assigned") {
      const added = Array.isArray(data.added) ? data.added.length : 0;
      const removed = Array.isArray(data.removed) ? data.removed.length : 0;
      const parts: string[] = [];
      if (added > 0) parts.push(t(`${KEY}.assignedAdded`, { count: added }));
      if (removed > 0) {
        parts.push(t(`${KEY}.assignedRemoved`, { count: removed }));
      }
      return parts.join(", ") || null;
    }
    if (event.action === "task.status_changed" && data.reason === "rejected") {
      return t(`${KEY}.rejectedDetail`);
    }
    return null;
  };

  const stats = useMemo(() => {
    const transitions = events.flatMap((event) =>
      (event.action === "task.created" ||
        event.action === "task.status_changed") &&
      event.to
        ? [{ at: new Date(event.occurredAt).getTime(), status: event.to }]
        : [],
    );
    const deleted = events.some((event) => event.action === "task.deleted");
    const durations = new Map<
      string,
      { ms: number; category: TaskHistoryStatus["category"] }
    >();
    transitions.forEach((item, index) => {
      const next = transitions[index + 1];
      if (!next && deleted) return;
      const end = next ? next.at : now;
      const current = durations.get(item.status.name);
      durations.set(item.status.name, {
        category: item.status.category,
        ms: (current?.ms ?? 0) + Math.max(end - item.at, 0),
      });
    });
    const total = [...durations.values()].reduce(
      (sum, item) => sum + item.ms,
      0,
    );
    return {
      durations: [...durations.entries()],
      total,
      reopened: events.filter(isReopen).length,
    };
  }, [events, now]);

  if (loading) {
    return (
      <p className="py-8 text-center text-sm text-slate-400">
        {t(`${KEY}.loading`)}
      </p>
    );
  }

  if (events.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-slate-400">
        {t(`${KEY}.empty`)}
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 px-4 py-3">
          <p className="text-xs text-slate-500">{t(`${KEY}.totalEvents`)}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {events.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 px-4 py-3">
          <p className="text-xs text-slate-500">{t(`${KEY}.processingTime`)}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {formatDuration(stats.total)}
          </p>
        </div>
        <div
          className={`rounded-xl border px-4 py-3 ${
            stats.reopened > 0
              ? "border-rose-200 bg-rose-50"
              : "border-slate-200"
          }`}
        >
          <p className="flex items-center gap-1 text-xs text-slate-500">
            <RotateCcw className="size-3" />
            {t(`${KEY}.reopenedCount`)}
          </p>
          <p
            className={`mt-1 text-2xl font-semibold ${
              stats.reopened > 0 ? "text-rose-600" : "text-slate-900"
            }`}
          >
            {stats.reopened}
          </p>
        </div>
      </div>

      {stats.total > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">
            {t(`${KEY}.timeByStatus`)}
          </p>
          <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
            {stats.durations.map(([name, item]) => (
              <div
                key={name}
                title={`${name}: ${formatDuration(item.ms)}`}
                style={{
                  width: `${(item.ms / stats.total) * 100}%`,
                  backgroundColor: categoryColor[item.category],
                }}
              />
            ))}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
            {stats.durations.map(([name, item]) => (
              <li key={name} className="flex items-center gap-1.5">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: categoryColor[item.category] }}
                />
                {name}: <b>{formatDuration(item.ms)}</b>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ol className="relative space-y-4 border-l border-slate-200 pl-5">
        {[...events].reverse().map((event) => {
          const Icon = actionIcon[event.action] ?? Pencil;
          const label = actionKey[event.action]
            ? t(`${KEY}.actions.${actionKey[event.action]}`)
            : event.action;
          const reopen = isReopen(event);
          const detail = detailOf(event);
          const actorName = event.actor?.fullName ?? t(`${KEY}.unknownUser`);
          return (
            <li key={event.id} className="relative text-sm">
              <span
                className={`absolute -left-[1.9rem] flex size-6 items-center justify-center rounded-full border bg-white ${
                  reopen
                    ? "border-rose-300 text-rose-500"
                    : "border-slate-200 text-slate-500"
                }`}
              >
                <Icon className="size-3.5" />
              </span>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-1.5 text-slate-800">
                    {event.actor && (
                      <MemberAvatarCard
                        userId={event.actor.id}
                        name={event.actor.fullName}
                        avatarUrl={event.actor.avatarUrl}
                        email={event.actor.email}
                        departmentName={event.actor.departmentName ?? "—"}
                        position={event.actor.positionName ?? undefined}
                        tone={event.actor.id}
                        className="size-5"
                      />
                    )}
                    <b>{actorName}</b> · {label}
                    {reopen && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-600">
                        {t(`${KEY}.reopenBadge`)}
                      </span>
                    )}
                  </p>
                  {event.action === "task.status_changed" &&
                    event.from &&
                    event.to && (
                      <p className="mt-1 flex flex-wrap items-center gap-1.5">
                        <StatusChip status={event.from} />
                        <ArrowRight className="size-3.5 text-slate-400" />
                        <StatusChip status={event.to} />
                      </p>
                    )}
                  {event.action === "task.created" && event.to && (
                    <p className="mt-1">
                      <StatusChip status={event.to} />
                    </p>
                  )}
                  {detail && (
                    <p className="mt-0.5 text-xs text-slate-500">{detail}</p>
                  )}
                </div>
                <span className="shrink-0 text-xs text-slate-400">
                  {formatTime(event.occurredAt)}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
