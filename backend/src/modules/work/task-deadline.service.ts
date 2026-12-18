import { NotificationType, Prisma, TemplateTaskRole } from "@prisma/client";
import {
  addDays,
  diffDays,
  utcDate,
  vietnamIso,
} from "@/modules/kpi/kpi.service";
import {
  notifyOrganizationOverdueDigest,
  notifyTaskDueSoon,
  notifyTaskOverdue,
  notifyTaskOverdueDigest,
  type TaskDeadlineInfo,
} from "@/modules/notification/notification.service";
import * as deadlineRepository from "@/modules/work/task-deadline.repository";
import type { DeadlineTaskRow } from "@/modules/work/task-deadline.repository";

const OVERDUE_STAGES = [7, 3, 1];

type SentNotification = {
  recipientId: number;
  type: NotificationType;
  metadata: Prisma.JsonValue;
};

function metadataOf(value: Prisma.JsonValue) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function taskKey(
  type: NotificationType,
  recipientId: number,
  taskId: unknown,
  stage: unknown,
) {
  return `${type}|${recipientId}|${String(taskId)}|${String(stage)}`;
}

function digestKey(recipientId: number, departmentId: unknown, date: unknown) {
  return `${NotificationType.TASK_OVERDUE_DIGEST}|${recipientId}|${String(departmentId)}|${String(date)}`;
}

function sentKeyOf(notification: SentNotification) {
  const data = metadataOf(notification.metadata);
  if (notification.type === NotificationType.TASK_OVERDUE_DIGEST) {
    if (data.scope === "ORGANIZATION") {
      return digestKey(notification.recipientId, "ORGANIZATION", data.date);
    }
    return digestKey(notification.recipientId, data.departmentId, data.date);
  }
  return taskKey(
    notification.type,
    notification.recipientId,
    data.taskId,
    data.stage,
  );
}

function infoOf(task: DeadlineTaskRow): TaskDeadlineInfo {
  return {
    taskId: task.id,
    taskCode: task.code,
    taskTitle: task.title,
    dueDate: task.dueDate!.toISOString().slice(0, 10),
    projectId: task.projectId,
    departmentId: task.departmentId,
  };
}

function membersOf(task: DeadlineTaskRow, role: TemplateTaskRole) {
  return task.members
    .filter((member) => member.taskRole === role)
    .map((member) => member.user);
}

export async function runTaskDeadlineScan(
  todayIso: string = vietnamIso(new Date()),
) {
  const [dueSoon, overdue, sent, departments, directors] = await Promise.all([
    deadlineRepository.findTasksDueOn(utcDate(addDays(todayIso, 1))),
    deadlineRepository.findOverdueTasks(utcDate(todayIso)),
    deadlineRepository.findSentDeadlineNotifications(),
    deadlineRepository.findDepartmentsWithManager(),
    deadlineRepository.findDirectors(),
  ]);
  const sentKeys = new Set(sent.map(sentKeyOf));
  const noticedToday = new Set(
    sent
      .filter(
        (notification) =>
          notification.type === NotificationType.TASK_OVERDUE &&
          metadataOf(notification.metadata).stage === 1 &&
          vietnamIso(notification.createdAt) === todayIso,
      )
      .map((notification) => metadataOf(notification.metadata).taskId),
  );
  const result = { dueSoon: 0, overdue: 0, digest: 0 };

  for (const task of dueSoon) {
    for (const assignee of membersOf(task, TemplateTaskRole.ASSIGNEE)) {
      const key = taskKey(
        NotificationType.TASK_DUE_SOON,
        assignee.id,
        task.id,
        "DUE_SOON",
      );
      if (sentKeys.has(key)) continue;
      await notifyTaskDueSoon(assignee.id, infoOf(task));
      sentKeys.add(key);
      result.dueSoon += 1;
    }
  }

  const newByDepartment = new Map<number, number>();
  const totalByDepartment = new Map<number, number>();
  const departmentNames = new Map<number, string>();

  let orgNewCount = 0;
  const orgTotalCount = overdue.length;

  for (const task of overdue) {
    const info = infoOf(task);
    const lateDays = diffDays(todayIso, info.dueDate);
    const stage =
      OVERDUE_STAGES.find((value) => lateDays >= value) ?? OVERDUE_STAGES[2];
    const assignees = membersOf(task, TemplateTaskRole.ASSIGNEE);
    const assigneeIds = new Set(assignees.map((user) => user.id));
    const reporters = membersOf(task, TemplateTaskRole.REPORTER).filter(
      (user) => !assigneeIds.has(user.id),
    );
    const recipients = [
      ...assignees.map((user) => ({ user, role: "ASSIGNEE" as const })),
      ...reporters.map((user) => ({ user, role: "REPORTER" as const })),
    ];
    const departmentIds = new Set<number>();
    for (const user of assignees) {
      if (user.departmentId === null) continue;
      departmentIds.add(user.departmentId);
      if (user.department) {
        departmentNames.set(user.departmentId, user.department.name);
      }
    }

    let firstNotice = false;
    for (const { user, role } of recipients) {
      const key = taskKey(
        NotificationType.TASK_OVERDUE,
        user.id,
        task.id,
        stage,
      );
      if (sentKeys.has(key)) continue;
      await notifyTaskOverdue(user.id, info, {
        stage,
        lateDays,
        recipientRole: role,
        assigneeNames: assignees.map((assignee) => assignee.fullName),
      });
      sentKeys.add(key);
      result.overdue += 1;
      firstNotice = true;
    }
    const isNewToday =
      stage === 1 && (firstNotice || noticedToday.has(task.id));

    for (const departmentId of departmentIds) {
      totalByDepartment.set(
        departmentId,
        (totalByDepartment.get(departmentId) ?? 0) + 1,
      );
      if (isNewToday) {
        newByDepartment.set(
          departmentId,
          (newByDepartment.get(departmentId) ?? 0) + 1,
        );
      }
    }
    if (isNewToday) orgNewCount += 1;
  }

  for (const department of departments) {
    const newCount = newByDepartment.get(department.id) ?? 0;
    const managerId = department.managerId!;
    const key = digestKey(managerId, department.id, todayIso);
    if (newCount === 0 || sentKeys.has(key)) continue;
    await notifyTaskOverdueDigest(managerId, {
      departmentId: department.id,
      departmentName: department.name,
      newCount,
      totalCount: totalByDepartment.get(department.id) ?? newCount,
      date: todayIso,
    });
    sentKeys.add(key);
    result.digest += 1;
  }

  const statistics = [...newByDepartment]
    .map(([departmentId, count]) => ({
      departmentId,
      departmentName: departmentNames.get(departmentId) ?? "",
      count,
    }))
    .sort((a, b) => b.count - a.count);

  for (const director of directors) {
    const key = digestKey(director.id, "ORGANIZATION", todayIso);
    if (orgNewCount === 0 || sentKeys.has(key)) continue;

    await notifyOrganizationOverdueDigest(director.id, {
      scope: "ORGANIZATION",
      newCount: orgNewCount,
      totalCount: orgTotalCount,
      date: todayIso,
      statistic: statistics,
    });
    sentKeys.add(key);
    result.digest += 1;
  }

  return result;
}
