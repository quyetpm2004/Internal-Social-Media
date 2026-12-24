import { AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ProjectSchedule } from "@/features/project/types/schedule.type";

type ScheduleIssuesProps = {
  data: ProjectSchedule;
  onOpenTask: (taskId: number) => void;
};

export default function ScheduleIssues({
  data,
  onOpenTask,
}: ScheduleIssuesProps) {
  const { t } = useTranslation();
  const chain =
    data.status === "CYCLE" && data.issues.length > 0
      ? [...data.issues.map((issue) => issue.code), data.issues[0].code].join(
          " → ",
        )
      : null;

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-amber-900">
            {t(`pages.projects.schedulePanel.issues.${data.status}.title`)}
          </p>
          <p className="mt-1 text-sm text-amber-800">
            {t(`pages.projects.schedulePanel.issues.${data.status}.description`)}
          </p>
          {chain && (
            <p className="mt-2 font-mono text-sm text-amber-900">{chain}</p>
          )}
          <ul className="mt-3 space-y-2">
            {data.issues.map((issue) => (
              <li
                key={issue.taskId}
                className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2"
              >
                <span className="min-w-0 truncate text-sm text-slate-800">
                  <span className="font-semibold">{issue.code}</span>{" "}
                  {issue.title}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenTask(issue.taskId)}
                  className="shrink-0 cursor-pointer text-sm font-semibold text-primary"
                >
                  {t("pages.projects.schedulePanel.issues.openTask")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
