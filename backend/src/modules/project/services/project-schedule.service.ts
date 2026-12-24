import { holidayDaySet } from "@/modules/holiday/holiday.service";
import { utcDate, vietnamIso } from "@/modules/kpi/kpi.service";
import * as projectRepository from "@/modules/project/project.repository";
import * as scheduleRepository from "@/modules/project/project-schedule.repository";
import { calculateSchedule } from "@/modules/project/scheduling/cpm";
import { resolveDependencies } from "@/modules/project/scheduling/resolver";
import {
  buildScheduleDependencies,
  buildScheduleTasks,
  type ScheduleDependencyRow,
  type ScheduleMode,
  type ScheduleTaskRow,
} from "@/modules/project/scheduling/schedule-builder";
import {
  buildIssueView,
  buildScheduleView,
  emptyScheduleView,
  type ProjectScheduleView,
  type ScheduleViewContext,
} from "@/modules/project/scheduling/schedule-view";
import { AppError } from "@/shared/errors/app-error";
import { createWorkCalendar } from "@/shared/utils/work-calendar";

function vietnamDay(date: Date) {
  return utcDate(vietnamIso(date));
}

export async function getProjectSchedule(
  projectId: number,
  userId: number,
  mode: ScheduleMode,
): Promise<ProjectScheduleView> {
  await projectRepository.findVisibleProject(projectId, userId);
  const [project, taskRows, dependencyRows, holidays] = await Promise.all([
    scheduleRepository.findScheduleProject(projectId),
    scheduleRepository.listScheduleTasks(projectId),
    scheduleRepository.listScheduleDependencies(projectId),
    holidayDaySet(),
  ]);
  if (!project) {
    throw new AppError(404, "Không tìm thấy dự án");
  }

  const rows: ScheduleTaskRow[] = taskRows.map((row) => ({
    id: row.id,
    code: row.code,
    title: row.title,
    startDate: row.startDate,
    dueDate: row.dueDate,
    estimatedMinutes: row.estimatedMinutes,
    completedAt: row.completedAt ? vietnamDay(row.completedAt) : null,
    statusCategory: row.status.category,
  }));
  const dependencies: ScheduleDependencyRow[] = dependencyRows.map((row) => ({
    ...row,
    lag: row.lag.toNumber(),
  }));

  const dataDate = vietnamDay(new Date());
  const calendar = createWorkCalendar(project.startDate, holidays);
  const context: ScheduleViewContext = {
    mode,
    dataDate,
    projectStart: project.startDate,
    projectDeadline: project.endDate,
    calendar,
    rows,
  };

  const built = buildScheduleTasks(rows, calendar, mode, dataDate);
  if (built.length === 0) return emptyScheduleView(context, "EMPTY");

  const resolved = resolveDependencies({
    tasks: built,
    dependencies: buildScheduleDependencies(dependencies),
  });
  if (resolved.status !== "OK") return buildIssueView(context, resolved);

  return buildScheduleView(context, built, calculateSchedule(resolved.graph));
}
