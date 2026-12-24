import { AlertTriangle, CalendarCheck, Route, Timer } from "lucide-react";
import { useTranslation } from "react-i18next";
import StatCard from "@/components/shared/dashboard/StatCard";
import { formatScheduleDate } from "@/features/project/components/schedule/schedule-format";
import type { ProjectSchedule } from "@/features/project/types/schedule.type";

type ScheduleSummaryProps = {
  data: ProjectSchedule;
};

export default function ScheduleSummary({ data }: ScheduleSummaryProps) {
  const { t } = useTranslation();
  const delay = data.delayDays ?? 0;
  const criticalCount = data.tasks.filter((task) => task.isCritical).length;
  const missingCount = data.tasks.filter(
    (task) => task.durationSource === "DEFAULT",
  ).length;

  const delayValue =
    delay > 0
      ? t("pages.projects.schedulePanel.summary.delayLate", { count: delay })
      : delay < 0
        ? t("pages.projects.schedulePanel.summary.delayEarly", {
            count: -delay,
          })
        : t("pages.projects.schedulePanel.summary.delayOnTime");

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label={t("pages.projects.schedulePanel.summary.finish")}
        value={formatScheduleDate(data.projectFinish)}
        hint={t("pages.projects.schedulePanel.summary.finishHint", {
          date: formatScheduleDate(data.projectStart),
        })}
        icon={<CalendarCheck className="size-4" />}
        tone="blue"
      />
      <StatCard
        label={t("pages.projects.schedulePanel.summary.duration")}
        value={t("pages.projects.schedulePanel.summary.durationValue", {
          count: data.durationDays ?? 0,
        })}
        hint={t("pages.projects.schedulePanel.summary.durationHint")}
        icon={<Timer className="size-4" />}
        tone="violet"
      />
      <StatCard
        label={t("pages.projects.schedulePanel.summary.delay")}
        value={delayValue}
        hint={t("pages.projects.schedulePanel.summary.delayHint", {
          date: formatScheduleDate(data.projectDeadline),
        })}
        icon={<AlertTriangle className="size-4" />}
        tone={delay > 0 ? "rose" : "emerald"}
      />
      <StatCard
        label={t("pages.projects.schedulePanel.summary.critical")}
        value={String(criticalCount)}
        hint={
          missingCount > 0
            ? t("pages.projects.schedulePanel.summary.criticalHint", {
                count: missingCount,
              })
            : undefined
        }
        icon={<Route className="size-4" />}
        tone="rose"
      />
    </div>
  );
}
