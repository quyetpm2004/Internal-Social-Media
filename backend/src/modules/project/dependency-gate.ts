import type { StatusCategory } from "@/modules/project/scheduling/schedule-builder";
import type { RelationshipType } from "@/modules/project/scheduling/scheduling.types";

export type GateDependency = {
  predecessorTaskId: number;
  code: string;
  title: string;
  relationshipType: RelationshipType;
  predecessorCategory: StatusCategory;
};

export type DependencyBlocker = {
  taskId: number;
  code: string;
  title: string;
  relationshipType: RelationshipType;
};

export type StatusBlock = {
  category: StatusCategory;
  blockers: DependencyBlocker[];
};

const PROGRESS_RANK: Record<StatusCategory, number> = {
  TODO: 0,
  CANCELLED: 0,
  IN_PROGRESS: 1,
  DONE: 2,
};

function hasStarted(category: StatusCategory) {
  return category !== "TODO";
}

function hasFinished(category: StatusCategory) {
  return category === "DONE" || category === "CANCELLED";
}

function isSatisfied(dependency: GateDependency, toCategory: StatusCategory) {
  const predecessor = dependency.predecessorCategory;
  switch (dependency.relationshipType) {
    case "FS":
      return hasFinished(predecessor);
    case "SS":
      return hasStarted(predecessor);
    case "FF":
      return toCategory !== "DONE" || hasFinished(predecessor);
    case "SF":
      return toCategory !== "DONE" || hasStarted(predecessor);
  }
}

export function dependencyBlockers(
  dependencies: GateDependency[],
  fromCategory: StatusCategory,
  toCategory: StatusCategory,
): DependencyBlocker[] {
  if (toCategory === "CANCELLED") return [];
  if (PROGRESS_RANK[toCategory] <= PROGRESS_RANK[fromCategory]) return [];
  return dependencies
    .filter((dependency) => !isSatisfied(dependency, toCategory))
    .map((dependency) => ({
      taskId: dependency.predecessorTaskId,
      code: dependency.code,
      title: dependency.title,
      relationshipType: dependency.relationshipType,
    }))
    .sort((a, b) => a.taskId - b.taskId);
}
