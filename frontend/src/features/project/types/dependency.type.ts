import type { TaskStatusInfo } from "@/features/project/types/task.type";

export type DependencyType = "FS" | "SS" | "FF" | "SF";
export type DependencyLagUnit = "DAY" | "HOUR";

export type DependencyTaskRef = {
  id: number;
  code: string;
  title: string;
  status: TaskStatusInfo;
};

export type TaskDependency = {
  id: number;
  predecessor: DependencyTaskRef;
  relationshipType: DependencyType;
  lag: number;
  lagUnit: DependencyLagUnit;
};

export type TaskSuccessor = {
  id: number;
  successor: DependencyTaskRef;
  relationshipType: DependencyType;
  lag: number;
  lagUnit: DependencyLagUnit;
};

export type TaskDependencyView = {
  canEdit: boolean;
  dependencies: TaskDependency[];
  successors: TaskSuccessor[];
};

export type SaveDependencyPayload = {
  predecessorTaskId: number;
  relationshipType: DependencyType;
  lag: number;
  lagUnit: DependencyLagUnit;
};

export type NewDependencyPayload = SaveDependencyPayload;
