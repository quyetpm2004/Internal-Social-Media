import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";
import WeekPicker from "@/features/workload/components/WeekPicker";
import WorkloadBar from "@/features/workload/components/WorkloadBar";
import { workloadApi } from "@/features/workload/api/workload.api";
import type {
  ProjectMemberWorkload,
  WorkloadSource,
} from "@/features/workload/types/workload.type";
import {
  minutesToHours,
  startOfWeekIso,
} from "@/features/workload/utils/workload-level";

type ProjectWorkloadSectionProps = {
  projectId: number;
};

type Loaded = {
  projectId: number;
  weekStart: string;
  items: ProjectMemberWorkload[];
} | null;

const SOURCES: WorkloadSource[] = [
  "THIS_PROJECT",
  "OTHER_PROJECT",
  "DEPARTMENT",
];

export default function ProjectWorkloadSection({
  projectId,
}: ProjectWorkloadSectionProps) {
  const { t } = useTranslation();
  const [weekStart, setWeekStart] = useState(() => startOfWeekIso(new Date()));
  const [loaded, setLoaded] = useState<Loaded>(null);
  const [failedKey, setFailedKey] = useState("");

  const key = `${projectId}:${weekStart}`;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await workloadApi.getProjectWorkload(
          projectId,
          weekStart,
        );
        if (cancelled) return;
        setLoaded({
          projectId,
          weekStart,
          items: response.data.items,
        });
      } catch {
        if (!cancelled) setFailedKey(`${projectId}:${weekStart}`);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [projectId, weekStart]);

  const ready =
    loaded !== null &&
    loaded.projectId === projectId &&
    loaded.weekStart === weekStart;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900">
          {t("workload.title")}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {ready && (loaded.items[0]?.holidayCount ?? 0) > 0 && (
            <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-600">
              {t("workload.holidays", { count: loaded.items[0].holidayCount })}
            </span>
          )}
          <WeekPicker weekStart={weekStart} onChange={setWeekStart} />
        </div>
      </div>

      <div className="mt-4">
        {failedKey === key && !ready ? (
          <p className="py-6 text-center text-sm text-slate-500">
            {t("workload.loadFailed")}
          </p>
        ) : !ready ? (
          <p className="py-6 text-center text-sm text-slate-500">
            {t("common.processing")}
          </p>
        ) : loaded.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            {t("workload.empty")}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {loaded.items.map((item) => (
              <li
                key={item.userId}
                className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3"
              >
                <div className="flex w-52 min-w-0 items-center gap-2">
                  <MemberAvatarCard
                    userId={item.userId}
                    name={item.fullName}
                    avatarUrl={item.avatarUrl}
                    email={item.email}
                    departmentName={item.departmentName ?? "—"}
                    position={item.positionName ?? undefined}
                    tone={item.userId}
                    className="size-7 shrink-0"
                  />
                  <p className="truncate text-sm font-medium text-slate-800">
                    {item.fullName}
                  </p>
                </div>
                <WorkloadBar
                  percent={item.percent}
                  level={item.level}
                  uncountableCount={item.uncountableCount}
                  overdueMinutes={item.overdueMinutes}
                  showLevel
                />
                <p className="text-xs text-slate-500">
                  {t("workload.hours", {
                    planned: minutesToHours(item.plannedMinutes),
                    capacity: minutesToHours(item.capacityMinutes),
                  })}
                </p>
                <p className="flex flex-wrap gap-x-3 text-xs text-slate-500">
                  {SOURCES.map((source) => (
                    <span key={source}>
                      {t(`workload.breakdown.${source}`)}:{" "}
                      {minutesToHours(item.breakdown[source])}h
                    </span>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
