import { Prisma, TemplateTaskRole } from "@prisma/client";
import prisma from "@/shared/utils/prisma";

export type TaskLookupFilter = {
  ids: number[];
  keyword?: string;
  assignee?: string;
  from?: Date;
  to?: Date;
};

function buildLookupWhere(filter: TaskLookupFilter): Prisma.TaskWhereInput {
  const and: Prisma.TaskWhereInput[] = [{ id: { in: filter.ids } }];

  if (filter.keyword) {
    and.push({
      OR: [
        { title: { contains: filter.keyword } },
        { code: { contains: filter.keyword } },
      ],
    });
  }

  if (filter.assignee) {
    and.push({
      members: {
        some: {
          taskRole: TemplateTaskRole.ASSIGNEE,
          user: {
            OR: [
              { fullName: { contains: filter.assignee } },
              { email: { contains: filter.assignee } },
            ],
          },
        },
      },
    });
  }

  if (filter.from || filter.to) {
    and.push({
      dueDate: {
        ...(filter.from ? { gte: filter.from } : {}),
        ...(filter.to ? { lte: filter.to } : {}),
      },
    });
  }

  return { AND: and };
}

export function listLookupTasks(
  filter: TaskLookupFilter,
  skip: number,
  take: number,
) {
  return prisma.task.findMany({
    where: buildLookupWhere(filter),
    orderBy: [{ dueDate: "asc" }, { id: "asc" }],
    skip,
    take,
    select: {
      id: true,
      code: true,
      title: true,
      priority: true,
      dueDate: true,
      completedAt: true,
      updatedAt: true,
      project: { select: { id: true, name: true } },
      department: { select: { id: true, name: true } },
      status: { select: { name: true, color: true, category: true } },
      members: {
        where: { taskRole: TemplateTaskRole.ASSIGNEE },
        select: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              department: { select: { id: true, name: true } },
              position: { select: { name: true } },
              profile: { select: { avatarKey: true } },
            },
          },
        },
      },
    },
  });
}

export function countLookupTasks(filter: TaskLookupFilter) {
  return prisma.task.count({ where: buildLookupWhere(filter) });
}

export type LookupTaskRow = Awaited<ReturnType<typeof listLookupTasks>>[number];
