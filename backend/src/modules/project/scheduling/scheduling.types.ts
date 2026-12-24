export type RelationshipType = "FS" | "SS" | "FF" | "SF";

export type ScheduleTask = {
  id: number;
  duration: number;
  minStart: number;
  pinned: boolean;
};

export type ScheduleDependency = {
  id: number;
  predecessorId: number;
  successorId: number;
  type: RelationshipType;
  lag: number;
};

export type ResolverInput = {
  tasks: ScheduleTask[];
  dependencies: ScheduleDependency[];
};

export type ResolvedGraph = {
  tasks: ScheduleTask[];
  dependencies: ScheduleDependency[];
  order: number[];
};

export type ResolveResult =
  | { status: "OK"; graph: ResolvedGraph }
  | { status: "CYCLE"; taskIds: number[] };
