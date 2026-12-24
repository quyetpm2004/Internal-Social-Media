import type { ScheduleStatus } from "@/features/project/types/schedule.type";

export type OverviewCategory = "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";

export type OverviewPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type OverviewProgressItem =
  | {
      kind: "category";
      category: OverviewCategory;
      count: number;
    }
  | {
      kind: "status";
      id: number;
      name: string;
      color: string | null;
      count: number;
    };

export type OverviewUser = {
  userId: number;
  name: string;
  email: string;
  avatarUrl: string | null;
  departmentName: string | null;
  positionName: string | null;
};

export type OverviewTimeBudget = {
  startDate: string;
  deadline: string;
  totalDays: number;
  elapsedDays: number;
  remainingDays: number;
  percent: number;
  scheduleStatus: ScheduleStatus;
  forecastFinish: string | null;
  delayDays: number | null;
  criticalCount: number;
};

export type ProjectOverviewData = {
  updatedAt: string;
  summary: {
    total: number;
    todo: number;
    inProgress: number;
    done: number;
    cancelled: number;
    overdue: number;
    urgentOpen: number;
  };
  time: {
    estimatedMinutes: number;
    doneMinutes: number;
    percent: number;
  };
  progress: {
    percent: number;
    mode: "category" | "status";
    items: OverviewProgressItem[];
  };
  priorities: Array<{
    priority: OverviewPriority;
    count: number;
    percent: number;
  }>;
  weekly: Array<{
    weekStart: string;
    completed: number;
    created: number;
  }>;
  members: Array<
    OverviewUser & {
      done: number;
      assigned: number;
      percent: number;
    }
  >;
  upcoming: Array<{
    id: number;
    code: string;
    title: string;
    dueDate: string | null;
    assignees: OverviewUser[];
  }>;
  timeBudget: OverviewTimeBudget | null;
  attention: {
    total: number;
    items: Array<{
      id: number;
      code: string;
      title: string;
      dueDate: string | null;
      priority: OverviewPriority;
      assignees: OverviewUser[];
      reason: "OVERDUE" | "URGENT";
    }>;
  };
};
