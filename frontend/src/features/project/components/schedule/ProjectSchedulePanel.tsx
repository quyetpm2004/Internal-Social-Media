import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { projectApi } from "@/features/project/api/project.api";
import ScheduleGantt from "@/features/project/components/schedule/ScheduleGantt";
import ScheduleIssues from "@/features/project/components/schedule/ScheduleIssues";
import ScheduleSummary from "@/features/project/components/schedule/ScheduleSummary";
import ScheduleTable from "@/features/project/components/schedule/ScheduleTable";
import { formatScheduleDate } from "@/features/project/components/schedule/schedule-format";
import type {
  ProjectSchedule,
  ScheduleMode,
} from "@/features/project/types/schedule.type";
import {
  getApiErrorMessages,
  toastApiError,
} from "@/features/project-template/utils/api-error";
import { cn } from "@/lib/utils";

const MODES: ScheduleMode[] = ["PLAN", "ACTUAL"];

type ProjectSchedulePanelProps = {
  projectId: number;
  onOpenTask: (taskId: number) => void;
};

export default function ProjectSchedulePanel({
  projectId,
  onOpenTask,
}: ProjectSchedulePanelProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<ScheduleMode>("PLAN");
  const [data, setData] = useState<ProjectSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await projectApi.getSchedule(projectId, mode);
        if (!cancelled) setData(response.data);
      } catch (loadError) {
        if (cancelled) return;
        setData(null);
        setError(
          getApiErrorMessages(loadError)[0] ??
            t("pages.projects.schedulePanel.loadFailed"),
        );
        toastApiError(loadError);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [projectId, mode, t]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {t("pages.projects.schedulePanel.title")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t(`pages.projects.schedulePanel.modeHint.${mode}`)}
            {data && mode === "ACTUAL" && (
              <>
                {" "}
                {t("pages.projects.schedulePanel.dataDate", {
                  date: formatScheduleDate(data.dataDate),
                })}
              </>
            )}
          </p>
        </div>
        <div className="flex rounded-xl bg-slate-100 p-1">
          {MODES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setMode(item)}
              className={cn(
                "cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold",
                mode === item
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500",
              )}
            >
              {t(`pages.projects.schedulePanel.mode.${item}`)}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? (
        <p className="text-sm text-slate-500">{t("common.loading")}</p>
      ) : error || !data ? (
        <p className="text-sm text-red-600">
          {error || t("pages.projects.schedulePanel.loadFailed")}
        </p>
      ) : data.status === "EMPTY" ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          {t("pages.projects.schedulePanel.empty")}
        </p>
      ) : data.status !== "OK" ? (
        <ScheduleIssues data={data} onOpenTask={onOpenTask} />
      ) : (
        <>
          <ScheduleSummary data={data} />
          {data.pathsTruncated && (
            <p className="text-xs text-amber-700">
              {t("pages.projects.schedulePanel.pathsTruncated")}
            </p>
          )}
          <ScheduleGantt data={data} onOpenTask={onOpenTask} />
          <ScheduleTable
            tasks={data.tasks}
            onOpenTask={onOpenTask}
          />
        </>
      )}
    </section>
  );
}
