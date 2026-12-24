import prisma from "@/shared/utils/prisma";
import {
  Prisma,
  TaskDependencyLagUnit,
  TaskDependencyType,
} from "@prisma/client";
import type { GateDependency } from "@/modules/project/dependency-gate";

const dependencyTaskSelect = {
  id: true,
  code: true,
  title: true,
  status: {
    select: {
      id: true,
      name: true,
      key: true,
      color: true,
      category: true,
    },
  },
} satisfies Prisma.TaskSelect;

const dependencyFieldsSelect = {
  id: true,
  relationshipType: true,
  lag: true,
  lagUnit: true,
} satisfies Prisma.TaskDependencySelect;

export const dependencyPredecessorSelect = {
  ...dependencyFieldsSelect,
  predecessor: { select: dependencyTaskSelect },
} satisfies Prisma.TaskDependencySelect;

export const dependencySuccessorSelect = {
  ...dependencyFieldsSelect,
  successor: { select: dependencyTaskSelect },
} satisfies Prisma.TaskDependencySelect;

export type DependencyPredecessorRow = Prisma.TaskDependencyGetPayload<{
  select: typeof dependencyPredecessorSelect;
}>;

export type DependencySuccessorRow = Prisma.TaskDependencyGetPayload<{
  select: typeof dependencySuccessorSelect;
}>;

export function listTaskPredecessors(taskId: number) {
  return prisma.taskDependency.findMany({
    where: { successorTaskId: taskId },
    orderBy: { id: "asc" },
    select: dependencyPredecessorSelect,
  });
}

export async function listGateDependencies(
  client: Prisma.TransactionClient,
  taskId: number,
): Promise<GateDependency[]> {
  const rows = await client.taskDependency.findMany({
    where: { successorTaskId: taskId },
    orderBy: { id: "asc" },
    select: {
      relationshipType: true,
      predecessor: {
        select: {
          id: true,
          code: true,
          title: true,
          status: { select: { category: true } },
        },
      },
    },
  });
  return rows.map((row) => ({
    predecessorTaskId: row.predecessor.id,
    code: row.predecessor.code,
    title: row.predecessor.title,
    relationshipType: row.relationshipType,
    predecessorCategory: row.predecessor.status.category,
  }));
}

export function listTaskSuccessors(taskId: number) {
  return prisma.taskDependency.findMany({
    where: { predecessorTaskId: taskId },
    orderBy: { id: "asc" },
    select: dependencySuccessorSelect,
  });
}

export function findTaskInProject(
  tx: Prisma.TransactionClient,
  projectId: number,
  taskId: number,
) {
  return tx.task.findFirst({
    where: { id: taskId, projectId },
    select: { id: true, createdById: true },
  });
}

export function findDependency(
  tx: Prisma.TransactionClient,
  dependencyId: number,
) {
  return tx.taskDependency.findUnique({
    where: { id: dependencyId },
    select: { id: true, successorTaskId: true },
  });
}

export type DependencyWrite = {
  predecessorTaskId: number;
  relationshipType: TaskDependencyType;
  lag: number;
  lagUnit: TaskDependencyLagUnit;
};

export function createDependency(
  tx: Prisma.TransactionClient,
  data: DependencyWrite & { successorTaskId: number },
) {
  return tx.taskDependency.create({ data, select: { id: true } });
}

export function updateDependency(
  tx: Prisma.TransactionClient,
  dependencyId: number,
  data: DependencyWrite,
) {
  return tx.taskDependency.update({
    where: { id: dependencyId },
    data,
    select: { id: true },
  });
}

export function deleteDependency(
  tx: Prisma.TransactionClient,
  dependencyId: number,
) {
  return tx.taskDependency.delete({ where: { id: dependencyId } });
}

export function listProjectDependencyEdges(
  tx: Prisma.TransactionClient,
  projectId: number,
) {
  return tx.taskDependency.findMany({
    where: { successor: { projectId } },
    select: {
      predecessorTaskId: true,
      successorTaskId: true,
    },
  });
}

export function findTaskCodes(tx: Prisma.TransactionClient, taskIds: number[]) {
  return tx.task.findMany({
    where: { id: { in: taskIds } },
    select: { id: true, code: true },
  });
}
