import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatProjectDate } from "@/features/project/utils/project-date";
import {
  shiftWeekIso,
  startOfWeekIso,
  weekEndIso,
} from "@/features/workload/utils/workload-level";

type WeekPickerProps = {
  weekStart: string;
  onChange: (weekStart: string) => void;
};

export default function WeekPicker({ weekStart, onChange }: WeekPickerProps) {
  const { t, i18n } = useTranslation();
  const currentWeek = startOfWeekIso(new Date());

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onChange(shiftWeekIso(weekStart, -1))}
        aria-label={t("workload.prevWeek")}
        className="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
      >
        <ChevronLeft className="size-4" />
      </button>
      <span className="min-w-40 text-center text-sm font-medium text-slate-700">
        {formatProjectDate(weekStart, i18n.language)} –{" "}
        {formatProjectDate(weekEndIso(weekStart), i18n.language)}
      </span>
      <button
        type="button"
        onClick={() => onChange(shiftWeekIso(weekStart, 1))}
        aria-label={t("workload.nextWeek")}
        className="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
      >
        <ChevronRight className="size-4" />
      </button>
      {weekStart !== currentWeek && (
        <button
          type="button"
          onClick={() => onChange(currentWeek)}
          className="h-9 cursor-pointer rounded-lg px-3 text-sm font-semibold text-primary hover:bg-primary/5"
        >
          {t("workload.thisWeek")}
        </button>
      )}
    </div>
  );
}
