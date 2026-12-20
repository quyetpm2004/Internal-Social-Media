import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { WorkloadLevel } from "@/features/workload/types/workload.type";
import {
  levelOfPercent,
  minutesToHours,
  workloadBarClass,
  workloadTextClass,
} from "@/features/workload/utils/workload-level";

type WorkloadBarProps = {
  percent: number;
  level?: WorkloadLevel;
  uncountableCount?: number;
  overdueMinutes?: number;
  showLevel?: boolean;
  className?: string;
};

export default function WorkloadBar({
  percent,
  level,
  uncountableCount = 0,
  overdueMinutes = 0,
  showLevel = false,
  className,
}: WorkloadBarProps) {
  const { t } = useTranslation();
  const resolvedLevel = level ?? levelOfPercent(percent);
  const width = Math.min(100, (percent / 120) * 100);

  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <div className="flex items-center gap-2">
        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
          <div
            className={cn(
              "h-full rounded-full",
              workloadBarClass(resolvedLevel),
            )}
            style={{ width: `${width}%` }}
          />
        </div>
        <span
          className={cn(
            "w-12 text-xs font-medium",
            workloadTextClass(resolvedLevel),
          )}
        >
          {percent}%
        </span>
        {showLevel && (
          <span className={cn("text-xs", workloadTextClass(resolvedLevel))}>
            {t(`workload.level.${resolvedLevel}`)}
          </span>
        )}
      </div>
      {overdueMinutes > 0 && (
        <span className="text-[11px] text-rose-500">
          {t("workload.overdueHours", {
            hours: minutesToHours(overdueMinutes),
          })}
        </span>
      )}
      {uncountableCount > 0 && (
        <span className="text-[11px] text-slate-400">
          {t("workload.uncountable", { count: uncountableCount })}
        </span>
      )}
    </div>
  );
}
