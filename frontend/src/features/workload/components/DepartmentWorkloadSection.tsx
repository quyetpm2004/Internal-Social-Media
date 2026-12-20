import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";
import WeekPicker from "@/features/workload/components/WeekPicker";
import WorkloadBar from "@/features/workload/components/WorkloadBar";
import { workloadApi } from "@/features/workload/api/workload.api";
import type { DepartmentMemberWorkload } from "@/features/workload/types/workload.type";
import {
  minutesToHours,
  startOfWeekIso,
} from "@/features/workload/utils/workload-level";

type Loaded = {
  weekStart: string;
  items: DepartmentMemberWorkload[];
} | null;

export default function DepartmentWorkloadSection() {
  const { t } = useTranslation();
  const [weekStart, setWeekStart] = useState(() => startOfWeekIso(new Date()));
  const [loaded, setLoaded] = useState<Loaded>(null);
  const [failedWeek, setFailedWeek] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await workloadApi.getDepartmentWorkload(weekStart);
        if (cancelled) return;
        setLoaded({ weekStart, items: response.data.items });
      } catch {
        if (!cancelled) setFailedWeek(weekStart);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [weekStart]);

  const ready = loaded !== null && loaded.weekStart === weekStart;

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
        {failedWeek === weekStart && !ready ? (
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
            {loaded.items.map((item) => {
              const open = expanded === item.userId;
              return (
                <li key={item.userId} className="py-3">
                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : item.userId)}
                    className="flex w-full cursor-pointer flex-wrap items-center gap-x-6 gap-y-2 text-left"
                  >
                    {open ? (
                      <ChevronDown className="size-4 text-slate-400" />
                    ) : (
                      <ChevronRight className="size-4 text-slate-400" />
                    )}
                    <span className="flex w-52 min-w-0 items-center gap-2">
                      <span onClick={(event) => event.stopPropagation()}>
                        <MemberAvatarCard
                          userId={item.userId}
                          name={item.fullName}
                          avatarUrl={item.avatarUrl}
                          email={item.email}
                          departmentName={item.departmentName ?? "—"}
                          position={item.positionName ?? undefined}
                          tone={item.userId}
                          className="size-7"
                        />
                      </span>
                      <span className="truncate text-sm font-medium text-slate-800">
                        {item.fullName}
                      </span>
                    </span>
                    <WorkloadBar
                      percent={item.percent}
                      level={item.level}
                      uncountableCount={item.uncountableCount}
                      overdueMinutes={item.overdueMinutes}
                      showLevel
                    />
                    <span className="text-xs text-slate-500">
                      {t("workload.hours", {
                        planned: minutesToHours(item.plannedMinutes),
                        capacity: minutesToHours(item.capacityMinutes),
                      })}
                    </span>
                  </button>
                  {open && (
                    <div className="mt-3 ml-8">
                      <p className="mb-2 text-xs font-semibold text-slate-500">
                        {t("workload.tasksInWeek")}
                      </p>
                      {item.tasks.length === 0 ? (
                        <p className="text-sm text-slate-400">
                          {t("workload.noTasks")}
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {item.tasks.map((task) => (
                            <li
                              key={task.taskId}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm"
                            >
                              <span className="min-w-0 truncate text-slate-700">
                                <span className="font-mono text-xs text-slate-500">
                                  {task.code}
                                </span>{" "}
                                {task.title}
                                {task.projectName
                                  ? ` · ${task.projectName}`
                                  : ""}
                              </span>
                              <span className="flex items-center gap-2 text-xs text-slate-500">
                                {task.overdue && (
                                  <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-600">
                                    {t("workload.overdueTag")}
                                  </span>
                                )}
                                {minutesToHours(task.minutes)}h
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
