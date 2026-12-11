import type {
  ActivityItem,
  PeriodKey,
  ProjectRow,
  WorkloadRow,
} from "@/features/work/types/org-overview.type";
import type {
  DepartmentHeatRow,
  HealthLevel,
  ProjectHealth,
} from "@/features/work/data/org-overview-dashboard";
import type {
  OrgDashboardActivity,
  OrgDashboardDepartment,
  OrgDashboardProject,
  OrgDashboardTrend,
  OrgDashboardWorkload,
} from "@/features/work/types/org-overview.type";

type Bilingual = { vi: string; en: string };

type TrendSeriesMeta = { key: string; labelKey: string; color: string };

export const trendSeriesMeta: TrendSeriesMeta[] = [
  { key: "newTasks", labelKey: "seriesNewTasks", color: "#16a34a" },
  { key: "slowTasks", labelKey: "seriesSlowTasks", color: "#e11d48" },
];

const activityTones: Record<string, ActivityItem["tone"]> = {
  "task.created": "emerald",
  "task.status_changed": "blue",
  "task.assigned": "violet",
  "task.commented": "amber",
};

function shortDate(iso: string) {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year.slice(2)}`;
}

function relativeTime(iso: string, now: number): Bilingual {
  const minutes = Math.max(
    0,
    Math.round((now - new Date(iso).getTime()) / 60000),
  );
  if (minutes < 1) return { vi: "Vừa xong", en: "Just now" };
  if (minutes < 60) {
    return {
      vi: `${minutes} phút trước`,
      en: `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`,
    };
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return {
      vi: `${hours} giờ trước`,
      en: `${hours} ${hours === 1 ? "hour" : "hours"} ago`,
    };
  }
  const days = Math.round(hours / 24);
  return {
    vi: `${days} ngày trước`,
    en: `${days} ${days === 1 ? "day" : "days"} ago`,
  };
}

function activityMessage(item: OrgDashboardActivity): Bilingual {
  const title = item.taskTitle || item.taskCode;
  const actorVi = item.actorName || "Hệ thống";
  const actorEn = item.actorName || "System";

  switch (item.action) {
    case "task.created":
      return {
        vi: `${actorVi} đã tạo task “${title}”.`,
        en: `${actorEn} created task “${title}”.`,
      };
    case "task.status_changed":
      return {
        vi: `${actorVi} đổi trạng thái “${title}” từ ${item.fromStatus ?? "—"} sang ${item.toStatus ?? "—"}.`,
        en: `${actorEn} moved “${title}” from ${item.fromStatus ?? "—"} to ${item.toStatus ?? "—"}.`,
      };
    case "task.assigned":
      return {
        vi: `${actorVi} đã giao task “${title}”.`,
        en: `${actorEn} assigned task “${title}”.`,
      };
    default:
      return {
        vi: `${actorVi} đã bình luận trong “${title}”.`,
        en: `${actorEn} commented on “${title}”.`,
      };
  }
}

export function toActivityItems(
  activities: OrgDashboardActivity[],
): ActivityItem[] {
  const now = Date.now();
  return activities.map((item) => ({
    id: item.id,
    message: activityMessage(item),
    time: relativeTime(item.occurredAt, now),
    project: item.scopeName ?? "—",
    actor:
      item.actorId === null
        ? null
        : {
            id: item.actorId,
            name: item.actorName,
            avatarUrl: item.actorAvatarUrl,
            email: item.actorEmail,
            departmentName: item.actorDepartmentName ?? "—",
          },
    tone: activityTones[item.action] ?? "blue",
  }));
}

export function toProjectHealthList(
  projects: OrgDashboardProject[],
): ProjectHealth[] {
  return projects.map((project) => {
    const status: ProjectRow["status"] =
      project.tasksLate > 0 ? "slow" : "onTrack";
    const level: HealthLevel = project.level;
    return {
      id: String(project.id),
      name: project.name,
      sprint: project.sprint ?? "—",
      start: shortDate(project.startDate),
      end: shortDate(project.endDate),
      progress: project.progress,
      tasksDone: project.tasksDone,
      tasksTotal: project.tasksTotal,
      tasksLate: project.tasksLate,
      status,
      elapsed: project.elapsed,
      level,
    };
  });
}

export function toTrendLabels(trend: OrgDashboardTrend, period: PeriodKey) {
  return trend.buckets.map((bucket) => {
    const [year, month, day] = bucket.from.split("-");
    return period === "quarter" ? `${month}/${year}` : `${day}/${month}`;
  });
}

export function toDepartmentHeatRows(
  departments: OrgDashboardDepartment[],
): DepartmentHeatRow[] {
  return departments.map((department) => ({
    ...department,
    id: String(department.id),
  }));
}

export function toWorkloadRows(rows: OrgDashboardWorkload[]): WorkloadRow[] {
  return rows.map((row) => ({ ...row, id: String(row.id) }));
}

export function toShortDayMonth(iso: string) {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}

export function relativeAge(iso: string) {
  const minutes = Math.max(
    0,
    Math.round((Date.now() - new Date(iso).getTime()) / 60000),
  );
  if (minutes < 60) return { unit: "minutesAgo", count: minutes };
  const hours = Math.round(minutes / 60);
  if (hours < 24) return { unit: "hoursAgo", count: hours };
  return { unit: "daysAgo", count: Math.round(hours / 24) };
}
