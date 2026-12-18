import {
  NotificationType,
  Prisma,
  Status,
  TemplateTaskRole,
  Role,
} from "@prisma/client";
import prisma from "@/shared/utils/prisma";
import { OPEN_CATEGORIES, overdueWhere } from "@/shared/utils/overdue";

const deadlineTaskSelect = {
  id: true,
  code: true,
  title: true,
  dueDate: true,
  projectId: true,
  departmentId: true,
  members: {
    where: {
      taskRole: { in: [TemplateTaskRole.ASSIGNEE, TemplateTaskRole.REPORTER] },
      user: { status: Status.ACTIVE },
    },
    select: {
      taskRole: true,
      user: {
        select: {
          id: true,
          fullName: true,
          departmentId: true,
          department: { select: { name: true } },
        },
      },
    },
  },
} satisfies Prisma.TaskSelect;

export function findTasksDueOn(day: Date) {
  return prisma.task.findMany({
    where: {
      dueDate: day,
      status: { category: { in: OPEN_CATEGORIES } },
    },
    select: deadlineTaskSelect,
  });
}

export function findOverdueTasks(today: Date) {
  return prisma.task.findMany({
    where: overdueWhere(today),
    select: deadlineTaskSelect,
  });
}

export type DeadlineTaskRow = Awaited<
  ReturnType<typeof findOverdueTasks>
>[number];

// Lấy thông báo đã gửi
export function findSentDeadlineNotifications() {
  return prisma.notification.findMany({
    where: {
      type: {
        in: [
          NotificationType.TASK_DUE_SOON,
          NotificationType.TASK_OVERDUE,
          NotificationType.TASK_OVERDUE_DIGEST,
        ],
      },
    },
    select: { recipientId: true, type: true, metadata: true, createdAt: true },
  });
}

export function findDepartmentsWithManager() {
  return prisma.department.findMany({
    where: { managerId: { not: null } },
    select: { id: true, name: true, managerId: true },
  });
}

export function findDirectors() {
  return prisma.user.findMany({
    where: {
      role: Role.DIRECTOR,
      status: Status.ACTIVE,
    },
    select: { id: true },
  });
}
