import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { TaskLookupMetric } from "@/features/work/types/work.type";
import { METRIC_GROUPS } from "@/features/work/utils/task-lookup";

const metricDot: Record<TaskLookupMetric, string> = {
  running: "bg-blue-500",
  done: "bg-emerald-500",
  overdue: "bg-rose-500",
  dueToday: "bg-violet-500",
  onTime: "bg-violet-500",
  assigned: "bg-slate-400",
  late: "bg-rose-500",
  reopened: "bg-violet-500",
  todo: "bg-slate-400",
  inProgress: "bg-blue-500",
  cancelled: "bg-rose-400",
};

const GROUP_KEYS = ["overview", "period", "status"] as const;

type MetricTabsProps = {
  active: TaskLookupMetric;
  counts: Partial<Record<TaskLookupMetric, number | null>>;
  allowed: TaskLookupMetric[];
  onSelect: (metric: TaskLookupMetric) => void;
};

export default function MetricTabs({
  active,
  counts,
  allowed,
  onSelect,
}: MetricTabsProps) {
  const { t } = useTranslation();

  return (
    <section className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      {METRIC_GROUPS.map((group, index) => {
        const metrics = group.filter((metric) => allowed.includes(metric));
        if (metrics.length === 0) return null;
        return (
          <div
            key={GROUP_KEYS[index]}
            className="flex flex-wrap items-center gap-2"
          >
            <span className="w-28 shrink-0 text-xs font-semibold tracking-wide text-slate-400 uppercase">
              {t(`pages.taskLookup.groups.${GROUP_KEYS[index]}`)}
            </span>
            {metrics.map((metric) => {
              const selected = metric === active;
              const count = counts[metric];
              return (
                <button
                  key={metric}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelect(metric)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 text-sm transition",
                    selected
                      ? "border-primary bg-primary text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                  )}
                >
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      selected ? "bg-white" : metricDot[metric],
                    )}
                  />
                  {t(`pages.taskLookup.metrics.${metric}.label`)}
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-xs font-semibold",
                      selected
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-500",
                    )}
                  >
                    {count ?? "—"}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}
