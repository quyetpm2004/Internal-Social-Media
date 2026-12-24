import { useTranslation } from "react-i18next";
import {
  formatDays,
  formatScheduleDate,
} from "@/features/project/components/schedule/schedule-format";
import type { ScheduleTask } from "@/features/project/types/schedule.type";
import { cn } from "@/lib/utils";

type ScheduleTableProps = {
  tasks: ScheduleTask[];
  onOpenTask: (taskId: number) => void;
};

export default function ScheduleTable({
  tasks,
  onOpenTask,
}: ScheduleTableProps) {
  const { t } = useTranslation();
  const rows = [...tasks].sort(
    (a, b) => a.es - b.es || a.code.localeCompare(b.code),
  );

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full min-w-[960px] text-left text-sm">
        <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
          <tr>
            <th className="px-4 py-3">{t("pages.projects.schedulePanel.table.task")}</th>
            <th className="px-3 py-3">{t("pages.projects.schedulePanel.table.duration")}</th>
            <th className="px-3 py-3">{t("pages.projects.schedulePanel.table.earlyStart")}</th>
            <th className="px-3 py-3">{t("pages.projects.schedulePanel.table.earlyFinish")}</th>
            <th className="px-3 py-3">{t("pages.projects.schedulePanel.table.lateStart")}</th>
            <th className="px-3 py-3">{t("pages.projects.schedulePanel.table.lateFinish")}</th>
            <th className="px-3 py-3">{t("pages.projects.schedulePanel.table.float")}</th>
            <th className="px-3 py-3">{t("pages.projects.schedulePanel.table.variance")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((task) => (
            <tr
              key={task.taskId}
              onClick={() => onOpenTask(task.taskId)}
              className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
            >
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{task.title}</span>
                  {task.isCritical && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                      {t("pages.projects.schedulePanel.critical")}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{task.code}</p>
              </td>
              <td className="px-3 py-3 text-slate-700">
                {formatDays(task.durationDays)}
                {task.durationSource === "DEFAULT" && (
                  <p
                    className="text-[11px] text-amber-600"
                    title={t("pages.projects.schedulePanel.table.missingDuration")}
                  >
                    {t("pages.projects.schedulePanel.table.missingShort")}
                  </p>
                )}
              </td>
              <td className="px-3 py-3 text-slate-700">{formatScheduleDate(task.earlyStart)}</td>
              <td className="px-3 py-3 text-slate-700">{formatScheduleDate(task.earlyFinish)}</td>
              <td className="px-3 py-3 text-slate-700">{formatScheduleDate(task.lateStart)}</td>
              <td className="px-3 py-3 text-slate-700">{formatScheduleDate(task.lateFinish)}</td>
              <td
                className={cn(
                  "px-3 py-3 font-semibold",
                  task.totalFloatDays === 0 ? "text-rose-600" : "text-slate-700",
                )}
              >
                {task.pinned ? "—" : formatDays(task.totalFloatDays)}
              </td>
              <td
                className={cn(
                  "px-3 py-3",
                  (task.finishVarianceDays ?? 0) > 0 ? "font-semibold text-rose-600" : "text-slate-700",
                )}
              >
                {task.finishVarianceDays === null
                  ? "—"
                  : task.finishVarianceDays > 0
                    ? `+${task.finishVarianceDays}`
                    : String(task.finishVarianceDays)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
