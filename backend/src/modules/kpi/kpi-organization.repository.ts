import prisma from "@/shared/utils/prisma";
import {
  ProjectPhaseStatus,
  ProjectStatus,
  TemplateTaskRole,
  WorkflowStatusCategory,
} from "@prisma/client";

export function findOrganizationProjects() {
  return prisma.project.findMany({
    where: {
      status: { in: [ProjectStatus.IN_PROGRESS, ProjectStatus.COMPLETED] },
    },
    select: {
      id: true,
      name: true,
      status: true,
      startDate: true,
      endDate: true,
      phases: {
        where: { status: ProjectPhaseStatus.ACTIVE },
        select: { name: true },
        orderBy: { sortOrder: "asc" },
        take: 1,
      },
    },
    orderBy: { id: "asc" },
  });
}

export function findOrganizationTasks(since: Date) {
  return prisma.task.findMany({
    where: {
      OR: [
        {
          project: {
            status: { in: [ProjectStatus.IN_PROGRESS, ProjectStatus.COMPLETED] },
          },
        },
        {
          status: {
            category: {
              in: [
                WorkflowStatusCategory.TODO,
                WorkflowStatusCategory.IN_PROGRESS,
              ],
            },
          },
        },
        { createdAt: { gte: since } },
        { completedAt: { gte: since } },
        { dueDate: { gte: since } },
      ],
    },
    select: {
      id: true,
      projectId: true,
      dueDate: true,
      createdAt: true,
      completedAt: true,
      updatedAt: true,
      taskType: { select: { key: true } },
      status: { select: { category: true } },
      members: {
        where: { taskRole: TemplateTaskRole.ASSIGNEE },
        select: { userId: true },
      },
    },
  });
}

export type OrganizationProjectRow = Awaited<
  ReturnType<typeof findOrganizationProjects>
>[number];

export type OrganizationTaskRow = Awaited<
  ReturnType<typeof findOrganizationTasks>
>[number];

export function findUserNames(userIds: number[]) {
  return prisma.user.findMany({
    where: { id: { in: userIds } },
    select: {
      id: true,
      fullName: true,
      email: true,
      profile: { select: { avatarKey: true } },
      department: { select: { name: true } },
    },
  });
}

export function findTasksForActivity(taskIds: number[]) {
  return prisma.task.findMany({
    where: { id: { in: taskIds } },
    select: {
      id: true,
      code: true,
      title: true,
      projectId: true,
      departmentId: true,
      project: { select: { name: true } },
      department: { select: { name: true } },
    },
  });
}
