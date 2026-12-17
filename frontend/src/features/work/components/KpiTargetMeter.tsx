import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

type MeterTone = "emerald" | "amber" | "rose";

type KpiTargetMeterProps = {
  label: string;
  valueLabel: string;
  targetLabel: string;
  value: number;
  target: number;
  higherIsBetter: boolean;
  unit: "percent" | "days";
};

const toneClass: Record<MeterTone, { text: string; bar: string }> = {
  emerald: { text: "text-emerald-600", bar: "bg-emerald-500" },
  amber: { text: "text-amber-600", bar: "bg-amber-500" },
  rose: { text: "text-rose-600", bar: "bg-rose-500" },
};

function achievement(value: number, target: number, higherIsBetter: boolean) {
  const ratio = higherIsBetter
    ? value / Math.max(target, 0.01)
    : target / Math.max(value, 0.01);
  return Math.round(Math.max(0, Math.min(1, ratio)) * 100);
}

function toneOf(percent: number): MeterTone {
  if (percent >= 100) return "emerald";
  if (percent >= 70) return "amber";
  return "rose";
}

function roundGap(value: number) {
  return Math.round(Math.abs(value) * 10) / 10;
}

export default function KpiTargetMeter({
  label,
  valueLabel,
  targetLabel,
  value,
  target,
  higherIsBetter,
  unit,
}: KpiTargetMeterProps) {
  const { t } = useTranslation();
  const percent = achievement(value, target, higherIsBetter);
  const tone = toneClass[toneOf(percent)];
  const met = higherIsBetter ? value >= target : value <= target;
  const gap = t(`pages.kpi.gapUnit.${unit}`, {
    count: roundGap(value - target),
  });
  const status = met
    ? t("pages.kpi.targetMet")
    : t(
        higherIsBetter ? "pages.kpi.gapBelow" : "pages.kpi.gapAbove",
        { gap },
      );

  return (
    <div>
      <div className="mb-2 flex items-end justify-between gap-3 text-sm">
        <p className="min-w-0 text-slate-600">
          <span className="font-semibold text-slate-900">
            {label}: {valueLabel}
          </span>
          <span className="text-slate-400"> / {targetLabel}</span>
        </p>
        <p
          className={cn("shrink-0 font-bold", tone.text)}
          title={t("pages.kpi.achievedHint")}
        >
          <span className="mr-1 text-xs font-medium opacity-80">
            {t("pages.kpi.achieved")}
          </span>
          {percent}%
        </p>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn("h-full rounded-full transition-all", tone.bar)}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className={cn("mt-2 text-xs font-medium", tone.text)}>{status}</p>
    </div>
  );
}
