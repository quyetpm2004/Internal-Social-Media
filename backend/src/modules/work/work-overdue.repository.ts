import { Prisma, TemplateTaskRole } from "@prisma/client";
import prisma from "@/shared/utils/prisma";
import { overdueWhere } from "@/shared/utils/overdue";

export type OverdueTaskFilter = {
  today: Date;
  keyword?: string;
  assignee?: string;
  from?: Date;
  to?: Date;
  departmentId?: number;
};

function buildOverdueWhere(filter: OverdueTaskFilter): Prisma.TaskWhereInput {
  const and: Prisma.TaskWhereInput[] = [overdueWhere(filter.today)];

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

  if (filter.departmentId) {
    and.push({
      members: {
        some: {
          taskRole: TemplateTaskRole.ASSIGNEE,
          user: { departmentId: filter.departmentId },
        },
      },
    });
  }

  return { AND: and };
}

export function listOverdueTasks(
  filter: OverdueTaskFilter,
  skip: number,
  take: number,
) {
  return prisma.task.findMany({
    where: buildOverdueWhere(filter),
    orderBy: [{ dueDate: "asc" }, { id: "asc" }],
    skip,
    take,
    select: {
      id: true,
      code: true,
      title: true,
      priority: true,
      dueDate: true,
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

export function countOverdueTasks(filter: OverdueTaskFilter) {
  return prisma.task.count({ where: buildOverdueWhere(filter) });
}

export function findDepartments(departmentId?: number) {
  return prisma.department.findMany({
    where: departmentId ? { id: departmentId } : {},
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

export type OverdueTaskRow = Awaited<
  ReturnType<typeof listOverdueTasks>
>[number];
