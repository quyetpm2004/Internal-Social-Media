import { useTranslation } from "react-i18next";
import {
  formatDays,
  formatScheduleDate,
} from "@/features/project/components/schedule/schedule-format";
import type {
  ProjectSchedule,
  ScheduleTask,
} from "@/features/project/types/schedule.type";
import { cn } from "@/lib/utils";

const MAX_TICKS = 12;

type ScheduleGanttProps = {
  data: ProjectSchedule;
  onOpenTask: (taskId: number) => void;
};

function barColor(task: ScheduleTask) {
  if (task.pinned) return "bg-slate-400";
  if (task.isCritical) return "bg-rose-500";
  return "bg-blue-500";
}

export default function ScheduleGantt({ data, onOpenTask }: ScheduleGanttProps) {
  const { t } = useTranslation();
  const total = Math.max(data.timeline.length, 1);
  const step = Math.max(1, Math.ceil(total / MAX_TICKS));
  const percent = (days: number) => `${(days / total) * 100}%`;
  const rows = [...data.tasks].sort(
    (a, b) => a.es - b.es || a.code.localeCompare(b.code),
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-900">
          {t("pages.projects.schedulePanel.gantt.title")}
        </h3>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-rose-500" />
            {t("pages.projects.schedulePanel.gantt.legendCritical")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-blue-500" />
            {t("pages.projects.schedulePanel.gantt.legendNormal")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-4 rounded-sm bg-slate-200" />
            {t("pages.projects.schedulePanel.gantt.legendFloat")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-slate-400" />
            {t("pages.projects.schedulePanel.gantt.legendDone")}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-[220px_minmax(0,1fr)] border-b border-slate-200 pb-1">
            <span />
            <div className="relative h-5">
              {data.timeline.map((day, index) =>
                index % step === 0 ? (
                  <span
                    key={day}
                    className="absolute text-[11px] text-slate-400"
                    style={{ left: percent(index) }}
                  >
                    {formatScheduleDate(day).slice(0, 5)}
                  </span>
                ) : null,
              )}
            </div>
          </div>

          {rows.map((task) => {
            const span = task.ef - task.es;
            const floatSpan = task.lf - task.ef;
            return (
              <div
                key={task.taskId}
                className="grid grid-cols-[220px_minmax(0,1fr)] border-b border-slate-100"
              >
                <button
                  type="button"
                  onClick={() => onOpenTask(task.taskId)}
                  className="flex min-w-0 cursor-pointer items-center gap-2 py-2 pr-3 text-left"
                >
                  <span
                    className={cn(
                      "shrink-0 text-xs font-semibold",
                      task.isCritical ? "text-rose-600" : "text-slate-500",
                    )}
                  >
                    {task.code}
                  </span>
                  <span className="truncate text-sm text-slate-800">
                    {task.title}
                  </span>
                </button>
                <div className="relative h-9">
                  {floatSpan > 0 && (
                    <div
                      className="absolute top-4 h-1.5 rounded-sm bg-slate-200"
                      style={{ left: percent(task.ef), width: percent(floatSpan) }}
                    />
                  )}
                  {span > 0 ? (
                    <div
                      title={`${formatScheduleDate(task.earlyStart)} → ${formatScheduleDate(task.earlyFinish)} · ${formatDays(task.durationDays)}d`}
                      className={cn("absolute top-2 h-5 rounded-md", barColor(task))}
                      style={{ left: percent(task.es), width: percent(span) }}
                    />
                  ) : (
                    <div
                      title={formatScheduleDate(task.earlyFinish)}
                      className={cn(
                        "absolute top-3 size-3 -translate-x-1/2 rotate-45",
                        barColor(task),
                      )}
                      style={{ left: percent(task.es) }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
