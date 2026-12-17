import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Layers,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import StatCard, { type StatTone } from "@/components/shared/dashboard/StatCard";
import FilterStatCard from "@/components/shared/dashboard/FilterStatCard";

export type DepartmentQuickFilter = "all" | "overdue" | "atRisk" | "unassigned";

type DepartmentTaskSummaryProps = {
  counts: Record<DepartmentQuickFilter, number>;
  open: number;
  done: number;
  total: number;
  active: DepartmentQuickFilter;
  onSelect: (key: DepartmentQuickFilter) => void;
};

const filters: Array<{
  key: DepartmentQuickFilter;
  icon: LucideIcon;
  tone: StatTone;
}> = [
  { key: "all", icon: Layers, tone: "blue" },
  { key: "overdue", icon: AlertTriangle, tone: "rose" },
  { key: "atRisk", icon: CalendarClock, tone: "violet" },
  { key: "unassigned", icon: UserX, tone: "violet" },
];

export default function DepartmentTaskSummary({
  counts,
  open,
  done,
  total,
  active,
  onSelect,
}: DepartmentTaskSummaryProps) {
  const { t } = useTranslation();
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <section className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-5">
      <StatCard
        tone="emerald"
        icon={<CheckCircle2 className="size-4" />}
        label={t("department.tasks.summary.progress")}
        value={`${percent}%`}
        hint={t("department.tasks.summary.progressHint", { done, total })}
      />
      {filters.map(({ key, icon: Icon, tone }) => (
        <FilterStatCard
          key={key}
          tone={tone}
          icon={<Icon className="size-4" />}
          label={t(`department.tasks.quick.${key}`)}
          value={counts[key]}
          hint={t(`department.tasks.summary.hint.${key}`, { open })}
          active={active === key}
          onClick={() => onSelect(key)}
        />
      ))}
    </section>
  );
}
