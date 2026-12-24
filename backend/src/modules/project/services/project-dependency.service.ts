import { Prisma } from "@prisma/client";
import { AUDIT_ACTIONS, recordEvent } from "@/shared/audit";
import { mapTaskDependencies } from "@/modules/project/project.mapper";
import {
  dependencyBlockers,
  type StatusBlock,
} from "@/modules/project/dependency-gate";
import * as dependencyRepository from "@/modules/project/project-dependency.repository";
import * as projectRepository from "@/modules/project/project.repository";
import * as projectTaskRepository from "@/modules/project/project-task.repository";
import type {
  NewTaskDependencyInput,
  SaveTaskDependencyInput,
} from "@/modules/project/project.schema";
import { findCycle } from "@/modules/project/scheduling/graph";
import type { StatusCategory } from "@/modules/project/scheduling/schedule-builder";
import { AppError } from "@/shared/errors/app-error";
import prisma from "@/shared/utils/prisma";

const FORBIDDEN = "Bạn không có quyền thực hiện thao tác này";
const TASK_NOT_FOUND = "Không tìm thấy công việc";
const DEPENDENCY_NOT_FOUND = "Không tìm thấy quan hệ phụ thuộc";
const DUPLICATE_DEPENDENCY =
  "Quan hệ phụ thuộc giữa hai công việc này đã tồn tại";

type EditableTask = { id: number; createdById: number };

function isUniqueError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

async function assertCanView(projectId: number, userId: number) {
  await projectRepository.findVisibleProject(projectId, userId);
}

async function requireTask(projectId: number, taskId: number) {
  const task = await dependencyRepository.findTaskInProject(
    prisma,
    projectId,
    taskId,
  );
  if (!task) {
    throw new AppError(404, TASK_NOT_FOUND);
  }
  return task;
}

async function canEditDependencies(
  projectId: number,
  userId: number,
  task: EditableTask,
) {
  const membership = await projectTaskRepository.isProjectMember(
    projectId,
    userId,
  );
  if (!membership) return false;
  if (task.createdById === userId) return true;
  return projectRepository.canManageMembers(projectId, userId);
}

async function assertPredecessor(
  tx: Prisma.TransactionClient,
  projectId: number,
  taskId: number,
  predecessorTaskId: number,
) {
  if (predecessorTaskId === taskId) {
    throw new AppError(400, "Công việc không thể phụ thuộc vào chính nó");
  }
  const predecessor = await dependencyRepository.findTaskInProject(
    tx,
    projectId,
    predecessorTaskId,
  );
  if (!predecessor) {
    throw new AppError(400, "Công việc tiền nhiệm không hợp lệ");
  }
}

async function requireDependency(
  tx: Prisma.TransactionClient,
  taskId: number,
  dependencyId: number,
) {
  const dependency = await dependencyRepository.findDependency(tx, dependencyId);
  if (!dependency || dependency.successorTaskId !== taskId) {
    throw new AppError(404, DEPENDENCY_NOT_FOUND);
  }
  return dependency;
}

async function assertNoCycle(tx: Prisma.TransactionClient, projectId: number) {
  const rows = await dependencyRepository.listProjectDependencyEdges(
    tx,
    projectId,
  );
  const cycle = findCycle(
    rows.map((row) => ({ from: row.predecessorTaskId, to: row.successorTaskId })),
  );
  if (!cycle) return;

  const tasks = await dependencyRepository.findTaskCodes(tx, [
    ...new Set(cycle),
  ]);
  const codeById = new Map(tasks.map((task) => [task.id, task.code]));
  const codes = cycle.map((id) => codeById.get(id) ?? `#${id}`);
  throw new AppError(
    400,
    `Quan hệ phụ thuộc tạo thành vòng lặp: ${codes.join(" → ")}`,
  );
}

type DependencyAction =
  | typeof AUDIT_ACTIONS.TASK_DEPENDENCY_ADDED
  | typeof AUDIT_ACTIONS.TASK_DEPENDENCY_UPDATED
  | typeof AUDIT_ACTIONS.TASK_DEPENDENCY_REMOVED;

async function mutate(
  projectId: number,
  taskId: number,
  userId: number,
  action: DependencyAction,
  write: (tx: Prisma.TransactionClient) => Promise<Record<string, unknown>>,
  checkCycle = true,
) {
  await assertCanView(projectId, userId);
  const task = await requireTask(projectId, taskId);
  if (!(await canEditDependencies(projectId, userId, task))) {
    throw new AppError(403, FORBIDDEN);
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const data = await write(tx);
        if (checkCycle) {
          await assertNoCycle(tx, projectId);
        }
        await recordEvent(tx, {
          action,
          actorId: userId,
          entityType: "task",
          entityId: taskId,
          projectId,
          data,
        });
      },
      { timeout: 15000 },
    );
  } catch (error) {
    if (isUniqueError(error)) {
      throw new AppError(400, DUPLICATE_DEPENDENCY);
    }
    throw error;
  }

  return getTaskDependencies(projectId, taskId, userId);
}

export async function createInitialDependencies(
  tx: Prisma.TransactionClient,
  projectId: number,
  taskId: number,
  dependencies: NewTaskDependencyInput[],
) {
  const predecessorIds = dependencies.map((item) => item.predecessorTaskId);
  if (new Set(predecessorIds).size !== predecessorIds.length) {
    throw new AppError(400, DUPLICATE_DEPENDENCY);
  }

  for (const item of dependencies) {
    await assertPredecessor(tx, projectId, taskId, item.predecessorTaskId);
    await dependencyRepository.createDependency(tx, {
      predecessorTaskId: item.predecessorTaskId,
      successorTaskId: taskId,
      relationshipType: item.relationshipType,
      lag: item.lag,
      lagUnit: item.lagUnit,
    });
  }
}

export async function assertDependenciesSatisfied(
  client: Prisma.TransactionClient,
  taskId: number,
  fromCategory: StatusCategory,
  toCategory: StatusCategory,
) {
  const blockers = dependencyBlockers(
    await dependencyRepository.listGateDependencies(client, taskId),
    fromCategory,
    toCategory,
  );
  if (blockers.length === 0) return;
  const list = blockers
    .map((blocker) => `${blocker.code} (${blocker.relationshipType})`)
    .join(", ");
  throw new AppError(400, `Chưa thể chuyển trạng thái vì đang chờ: ${list}`);
}

const TARGET_CATEGORIES: StatusCategory[] = ["IN_PROGRESS", "DONE"];

export async function dependencyStatusBlocks(
  taskId: number,
  fromCategory: StatusCategory,
): Promise<StatusBlock[]> {
  const dependencies = await dependencyRepository.listGateDependencies(
    prisma,
    taskId,
  );
  if (dependencies.length === 0) return [];
  return TARGET_CATEGORIES.map((category) => ({
    category,
    blockers: dependencyBlockers(dependencies, fromCategory, category),
  })).filter((block) => block.blockers.length > 0);
}

export async function getTaskDependencies(
  projectId: number,
  taskId: number,
  userId: number,
) {
  await assertCanView(projectId, userId);
  const task = await requireTask(projectId, taskId);
  const [predecessors, successors, canEdit] = await Promise.all([
    dependencyRepository.listTaskPredecessors(taskId),
    dependencyRepository.listTaskSuccessors(taskId),
    canEditDependencies(projectId, userId, task),
  ]);
  return mapTaskDependencies({ canEdit, predecessors, successors });
}

export async function createTaskDependency(
  projectId: number,
  taskId: number,
  userId: number,
  input: SaveTaskDependencyInput,
) {
  return mutate(
    projectId,
    taskId,
    userId,
    AUDIT_ACTIONS.TASK_DEPENDENCY_ADDED,
    async (tx) => {
      await assertPredecessor(tx, projectId, taskId, input.predecessorTaskId);
      await dependencyRepository.createDependency(tx, {
        predecessorTaskId: input.predecessorTaskId,
        successorTaskId: taskId,
        relationshipType: input.relationshipType,
        lag: input.lag,
        lagUnit: input.lagUnit,
      });
      return {
        predecessorTaskId: input.predecessorTaskId,
        relationshipType: input.relationshipType,
        lag: input.lag,
        lagUnit: input.lagUnit,
      };
    },
  );
}

export async function updateTaskDependency(
  projectId: number,
  taskId: number,
  dependencyId: number,
  userId: number,
  input: SaveTaskDependencyInput,
) {
  return mutate(
    projectId,
    taskId,
    userId,
    AUDIT_ACTIONS.TASK_DEPENDENCY_UPDATED,
    async (tx) => {
      await requireDependency(tx, taskId, dependencyId);
      await assertPredecessor(tx, projectId, taskId, input.predecessorTaskId);
      await dependencyRepository.updateDependency(tx, dependencyId, {
        predecessorTaskId: input.predecessorTaskId,
        relationshipType: input.relationshipType,
        lag: input.lag,
        lagUnit: input.lagUnit,
      });
      return {
        dependencyId,
        predecessorTaskId: input.predecessorTaskId,
        relationshipType: input.relationshipType,
        lag: input.lag,
        lagUnit: input.lagUnit,
      };
    },
  );
}

export async function deleteTaskDependency(
  projectId: number,
  taskId: number,
  dependencyId: number,
  userId: number,
) {
  return mutate(
    projectId,
    taskId,
    userId,
    AUDIT_ACTIONS.TASK_DEPENDENCY_REMOVED,
    async (tx) => {
      await requireDependency(tx, taskId, dependencyId);
      await dependencyRepository.deleteDependency(tx, dependencyId);
      return { dependencyId };
    },
    false,
  );
}
