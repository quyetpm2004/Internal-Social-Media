import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock3,
  FolderKanban,
  Loader2,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import ActivityList from "@/features/work/components/overview/ActivityList";
import AreaTrendChart from "@/features/work/components/overview/AreaTrendChart";
import DepartmentHeatmap from "@/features/work/components/overview/DepartmentHeatmap";
import OverviewPanel from "@/features/work/components/overview/OverviewPanel";
import PeriodSwitch from "@/features/work/components/overview/PeriodSwitch";
import ProjectHealthChart from "@/features/work/components/overview/ProjectHealthChart";
import RiskGauge from "@/features/work/components/overview/RiskGauge";
import Sparkline from "@/features/work/components/overview/Sparkline";
import WorkloadBars from "@/features/work/components/overview/WorkloadBars";
import { toastApiError } from "@/features/project-template/utils/api-error";
import type { TaskLookupMetric } from "@/features/work/types/work.type";
import { taskLookupPath } from "@/features/work/utils/task-lookup";
import { orgOverviewApi } from "@/features/work/api/org-overview.api";
import {
  calcOrgRisk,
  overviewPath,
  type OverviewSection,
} from "@/features/work/data/org-overview-dashboard";
import type { PeriodKey } from "@/features/work/types/org-overview.type";
import { useOverviewPeriod } from "@/features/work/hooks/use-overview-period";
import type {
  OrgDashboard,
  OrgDashboardCardKey,
} from "@/features/work/types/org-overview.type";
import {
  toActivityItems,
  toDepartmentHeatRows,
  toProjectHealthList,
  toTrendLabels,
  toWorkloadRows,
  trendSeriesMeta,
} from "@/features/work/utils/org-overview.mapper";

type KpiTone = "green" | "blue" | "red" | "amber" | "violet" | "cyan";

const kpiTones: Record<
  KpiTone,
  { card: string; label: string; value: string; hint: string; spark: string }
> = {
  green: {
    card: "bg-[#e9fbf0]",
    label: "text-emerald-800",
    value: "text-emerald-900",
    hint: "text-emerald-600",
    spark: "#10b981",
  },
  blue: {
    card: "bg-[#eaf2ff]",
    label: "text-blue-800",
    value: "text-blue-900",
    hint: "text-blue-600",
    spark: "#2563eb",
  },
  red: {
    card: "bg-[#ffeeee]",
    label: "text-rose-800",
    value: "text-rose-900",
    hint: "text-rose-600",
    spark: "#e11d48",
  },
  amber: {
    card: "bg-[#fff5e0]",
    label: "text-amber-800",
    value: "text-amber-900",
    hint: "text-amber-600",
    spark: "#d97706",
  },
  violet: {
    card: "bg-[#f3ecff]",
    label: "text-violet-800",
    value: "text-violet-900",
    hint: "text-violet-600",
    spark: "#7c3aed",
  },
  cyan: {
    card: "bg-[#e6f6fa]",
    label: "text-cyan-800",
    value: "text-cyan-900",
    hint: "text-cyan-600",
    spark: "#0891b2",
  },
};

type KpiCard = {
  key: OrgDashboardCardKey;
  labelKey: string;
  higherIsBetter: boolean;
  icon: LucideIcon;
  tone: KpiTone;
  section: OverviewSection;
  metric?: TaskLookupMetric;
};

const kpiCards: KpiCard[] = [
  {
    key: "onTime",
    higherIsBetter: true,
    labelKey: "onTime",
    icon: CheckCircle2,
    tone: "green",
    section: "projects",
    metric: "onTime",
  },
  {
    key: "running",
    higherIsBetter: true,
    labelKey: "running",
    icon: FolderKanban,
    tone: "blue",
    section: "projects",
  },
  {
    key: "lateProjects",
    higherIsBetter: false,
    labelKey: "lateProjects",
    icon: AlertTriangle,
    tone: "red",
    section: "projects",
  },
  {
    key: "overdueTasks",
    higherIsBetter: false,
    labelKey: "overdueTasks",
    icon: Clock3,
    tone: "amber",
    section: "risks",
    metric: "overdue",
  },
  {
    key: "slowPeople",
    higherIsBetter: false,
    labelKey: "slowPeople",
    icon: Users,
    tone: "cyan",
    section: "workload",
  },
];

function formatCardValue(key: OrgDashboardCardKey, value: number | null) {
  if (value === null) return "–";
  return key === "onTime" ? `${value}%` : String(value);
}

export default function OrgOverviewDashboardPage() {
  const { t } = useTranslation();
  const { period, setPeriod } = useOverviewPeriod();
  const [result, setResult] = useState<{
    period: PeriodKey;
    data: OrgDashboard | null;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    orgOverviewApi
      .getDashboard(period)
      .then((response) => {
        if (!cancelled) setResult({ period, data: response.data });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setResult({ period, data: null });
        toastApiError(error);
      });
    return () => {
      cancelled = true;
    };
  }, [period]);

  const loading = result?.period !== period;
  const data = loading ? null : result.data;

  const header = (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Building2 className="size-5" />
        </span>
        <h1 className="text-lg font-bold tracking-tight text-slate-900">
          {t("pages.orgDashboard.title")}
        </h1>
      </div>
      <PeriodSwitch period={period} onChange={setPeriod} range={data?.range} />
    </header>
  );

  if (!data) {
    return (
      <main className="flex flex-col gap-3 p-4">
        {header}
        <div className="flex h-64 items-center justify-center text-sm text-slate-400">
          {loading ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            t("pages.kpi.loadFailed")
          )}
        </div>
      </main>
    );
  }

  const projects = toProjectHealthList(data.projects);
  const risk = calcOrgRisk({
    lateProjects: data.cards.lateProjects.value ?? 0,
    overdueTasks: data.cards.overdueTasks.value ?? 0,
  });
  const activities = toActivityItems(data.activities);
  const trendSeries = trendSeriesMeta.map((meta) => ({
    key: meta.key,
    color: meta.color,
    label: t(`pages.workOverview.${meta.labelKey}`),
    values:
      data.trend.series.find((item) => item.key === meta.key)?.values ?? [],
  }));

  return (
    <main className="flex flex-col gap-3 p-4 xl:h-svh xl:overflow-hidden">
      {header}

      <section className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpiCards.map((card) => {
          const { value, series } = data.cards[card.key];
          const diff = (series.at(-1) ?? 0) - (series.at(-2) ?? 0);
          const good = diff === 0 ? null : diff > 0 === card.higherIsBetter;
          const Icon = card.icon;
          const tone = kpiTones[card.tone];

          return (
            <Link
              key={card.key}
              to={
                card.metric
                  ? taskLookupPath(card.metric, { period })
                  : overviewPath(card.section, period)
              }
              className={cn(
                "flex min-w-0 flex-col justify-between gap-2 rounded-2xl p-3 transition-shadow hover:shadow-md",
                tone.card,
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <p
                  className={cn(
                    "truncate text-[11px] font-semibold tracking-wide uppercase",
                    tone.label,
                  )}
                >
                  {t(`pages.orgDashboard.kpi.${card.labelKey}`)}
                </p>
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/90",
                    tone.hint,
                  )}
                >
                  <Icon className="size-4" />
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-3xl leading-none font-bold tracking-tight tabular-nums",
                      tone.value,
                    )}
                  >
                    {formatCardValue(card.key, value)}
                  </p>
                  <p
                    className={cn(
                      "mt-1.5 text-[11px] font-semibold",
                      good === null && tone.hint,
                      good === true && "text-emerald-600",
                      good === false && "text-rose-600",
                    )}
                  >
                    {diff > 0 ? "▲" : diff < 0 ? "▼" : "–"} {Math.abs(diff)}
                  </p>
                </div>
                <Sparkline
                  values={series}
                  color={tone.spark}
                  className="h-9 w-16 shrink-0"
                />
              </div>
            </Link>
          );
        })}
      </section>

      <div className="grid gap-3 xl:min-h-0 xl:flex-1 xl:grid-cols-12 xl:grid-rows-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <OverviewPanel
          title={t("pages.orgDashboard.health.title")}
          to={overviewPath("projects", period)}
          className="min-h-72 xl:col-span-5"
        >
          <ProjectHealthChart projects={projects} />
        </OverviewPanel>

        <OverviewPanel
          title={t("pages.orgDashboard.heat.title")}
          to={overviewPath("departments", period)}
          className="min-h-64 xl:col-span-4"
        >
          <DepartmentHeatmap rows={toDepartmentHeatRows(data.departments)} />
        </OverviewPanel>

        <OverviewPanel
          title={t("pages.orgDashboard.risk.title")}
          to={overviewPath("risks", period)}
          className="min-h-64 xl:col-span-3"
        >
          <RiskGauge risk={risk} />
        </OverviewPanel>

        <OverviewPanel
          title={t("pages.orgDashboard.trend.title")}
          className="min-h-52 xl:col-span-5"
        >
          <AreaTrendChart
            labels={toTrendLabels(data.trend, period)}
            series={trendSeries}
          />
        </OverviewPanel>

        <OverviewPanel
          title={t("pages.orgDashboard.workload.title")}
          to={overviewPath("workload", period)}
          className="min-h-52 xl:col-span-4"
        >
          <WorkloadBars rows={toWorkloadRows(data.workload)} limit={5} />
        </OverviewPanel>

        <OverviewPanel
          title={t("pages.orgDashboard.activity.title")}
          to={overviewPath("activity", period)}
          className="min-h-52 xl:col-span-3"
        >
          <ActivityList items={activities.slice(0, 4)} compact />
        </OverviewPanel>
      </div>
    </main>
  );
}
