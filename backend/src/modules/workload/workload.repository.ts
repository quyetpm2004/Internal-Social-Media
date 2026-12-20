import prisma from "@/shared/utils/prisma";
import { TemplateTaskRole, WorkflowStatusCategory } from "@prisma/client";

export function findOpenAssignedTasks(userIds: number[]) {
  return prisma.task.findMany({
    where: {
      status: {
        category: {
          in: [WorkflowStatusCategory.TODO, WorkflowStatusCategory.IN_PROGRESS],
        },
      },
      members: {
        some: {
          userId: { in: userIds },
          taskRole: TemplateTaskRole.ASSIGNEE,
        },
      },
    },
    select: {
      id: true,
      code: true,
      title: true,
      projectId: true,
      estimatedMinutes: true,
      startDate: true,
      dueDate: true,
      createdAt: true,
      project: { select: { name: true } },
      status: { select: { category: true } },
      members: {
        where: { taskRole: TemplateTaskRole.ASSIGNEE },
        select: { userId: true },
      },
    },
  });
}

export type OpenAssignedTaskRow = Awaited<
  ReturnType<typeof findOpenAssignedTasks>
>[number];

export async function findProjectMemberUsers(projectId: number) {
  const rows = await prisma.projectMember.findMany({
    where: { projectId },
    distinct: ["userId"],
    orderBy: { user: { fullName: "asc" } },
    select: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          department: { select: { name: true } },
          position: { select: { name: true } },
          profile: { select: { avatarKey: true } },
        },
      },
    },
  });
  return rows.map((row) => row.user);
}
