import prisma from "@/shared/utils/prisma";

export function findScheduleProject(projectId: number) {
  return prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, startDate: true, endDate: true },
  });
}

export function listScheduleTasks(projectId: number) {
  return prisma.task.findMany({
    where: { projectId },
    orderBy: { id: "asc" },
    select: {
      id: true,
      code: true,
      title: true,
      startDate: true,
      dueDate: true,
      estimatedMinutes: true,
      completedAt: true,
      status: { select: { category: true } },
    },
  });
}

export function listScheduleDependencies(projectId: number) {
  return prisma.taskDependency.findMany({
    where: { successor: { projectId } },
    orderBy: { id: "asc" },
    select: {
      id: true,
      predecessorTaskId: true,
      successorTaskId: true,
      relationshipType: true,
      lag: true,
      lagUnit: true,
    },
  });
}
