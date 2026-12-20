import { AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { workloadTextClass } from "@/features/workload/utils/workload-level";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";
import type { WorkloadRow } from "@/features/work/types/org-overview.type";

type WorkloadBarsProps = {
  rows: WorkloadRow[];
  limit?: number;
  className?: string;
};

export default function WorkloadBars({
  rows,
  limit,
  className,
}: WorkloadBarsProps) {
  const { t } = useTranslation();
  const sorted = [...rows]
    .sort((a, b) => b.percent - a.percent)
    .slice(0, limit);

  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      <ul className="flex min-h-0 flex-1 flex-col justify-between gap-1.5">
        {sorted.map((row) => {
          const capacity = Math.max(row.capacityMinutes, 1);
          const overloaded =
            row.level === "WARNING" || row.level === "OVERLOADED";
          const index = rows.findIndex((item) => item.id === row.id);
          return (
            <li key={row.id} className="flex items-center gap-2.5">
              <MemberAvatarCard
                userId={Number(row.id)}
                name={row.name}
                avatarUrl={row.avatarUrl}
                email={row.email}
                departmentName={row.departmentName ?? "—"}
                tone={index}
                className="shrink-0"
              />
              <span className="w-28 shrink-0 truncate text-xs font-medium text-slate-700">
                {row.name}
              </span>
              <div className="relative flex h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={cn(
                    "h-full",
                    overloaded ? "bg-rose-500" : "bg-primary",
                  )}
                  style={{
                    width: `${Math.min(100, (row.inProjectMinutes / capacity) * 100)}%`,
                  }}
                />
                <div
                  className={cn(
                    "h-full",
                    overloaded ? "bg-rose-300" : "bg-violet-400",
                  )}
                  style={{
                    width: `${Math.min(100, (row.outsideMinutes / capacity) * 100)}%`,
                  }}
                />
              </div>
              <span
                className={cn(
                  "flex w-12 shrink-0 items-center justify-end gap-1 text-xs font-semibold tabular-nums",
                  workloadTextClass(row.level),
                )}
              >
                {overloaded && <AlertTriangle className="size-3" />}
                {row.percent}%
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex shrink-0 flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-primary" />
          {t("pages.orgDashboard.workload.inProject")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-violet-400" />
          {t("pages.orgDashboard.workload.outside")}
        </span>
      </div>
    </div>
  );
}
