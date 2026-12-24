import {
  computeEarlyStarts,
  dependencyWeight,
  groupDependencies,
  indexTasks,
} from "@/modules/project/scheduling/constraints";
import type { ResolvedGraph, ScheduleDependency } from "@/modules/project/scheduling/scheduling.types";

export const MAX_CRITICAL_PATHS = 100;

export type EarlyTimes = Map<number, { es: number; ef: number }>;
export type LateTimes = Map<number, { ls: number; lf: number }>;

export type TaskSchedule = {
  taskId: number;
  es: number;
  ef: number;
  ls: number;
  lf: number;
  totalFloat: number;
  isCritical: boolean;
};

export type ScheduleResult = {
  projectDuration: number;
  tasks: TaskSchedule[];
  criticalDependencyIds: number[];
  criticalPaths: number[][];
  pathsTruncated: boolean;
};

export function calculateForwardPass(graph: ResolvedGraph): EarlyTimes {
  const earlyStart = computeEarlyStarts(graph.tasks, graph.dependencies, graph.order);
  const result: EarlyTimes = new Map();
  for (const task of graph.tasks) {
    const es = earlyStart.get(task.id)!;
    result.set(task.id, { es, ef: es + task.duration });
  }
  return result;
}

export function calculateProjectDuration(early: EarlyTimes): number {
  let finish = 0;
  for (const { ef } of early.values()) finish = Math.max(finish, ef);
  return finish;
}

export function calculateBackwardPass(
  graph: ResolvedGraph,
  early: EarlyTimes,
  projectDuration: number,
): LateTimes {
  const byId = indexTasks(graph.tasks);
  const outgoing = groupDependencies(graph.dependencies, "predecessorId");
  const late: LateTimes = new Map();

  for (const id of [...graph.order].reverse()) {
    const task = byId.get(id)!;
    let ls = task.pinned ? early.get(id)!.es : projectDuration - task.duration;
    if (!task.pinned) {
      for (const dependency of outgoing.get(id) ?? []) {
        const successor = byId.get(dependency.successorId)!;
        if (successor.pinned) continue;
        const weight = dependencyWeight(dependency, task.duration, successor.duration);
        ls = Math.min(ls, late.get(successor.id)!.ls - weight);
      }
    }
    late.set(id, { ls, lf: ls + task.duration });
  }
  return late;
}

export function calculateFloat(early: EarlyTimes, late: LateTimes): Map<number, number> {
  const result = new Map<number, number>();
  for (const [id, { es }] of early) result.set(id, late.get(id)!.ls - es);
  return result;
}

export function findCriticalTasks(
  graph: ResolvedGraph,
  floats: Map<number, number>,
): Set<number> {
  return new Set(
    graph.tasks
      .filter((task) => !task.pinned && floats.get(task.id) === 0)
      .map((task) => task.id),
  );
}

export function findCriticalDependencies(
  graph: ResolvedGraph,
  early: EarlyTimes,
  critical: ReadonlySet<number>,
): ScheduleDependency[] {
  const byId = indexTasks(graph.tasks);
  return graph.dependencies.filter((dependency) => {
    if (!critical.has(dependency.predecessorId) || !critical.has(dependency.successorId)) {
      return false;
    }
    const weight = dependencyWeight(
      dependency,
      byId.get(dependency.predecessorId)!.duration,
      byId.get(dependency.successorId)!.duration,
    );
    return (
      early.get(dependency.successorId)!.es ===
      early.get(dependency.predecessorId)!.es + weight
    );
  });
}

export function findCriticalPaths(
  critical: ReadonlySet<number>,
  criticalDependencies: ScheduleDependency[],
  maxPaths: number,
): { paths: number[][]; truncated: boolean } {
  const next = new Map<number, number[]>();
  const hasIncoming = new Set<number>();
  for (const dependency of criticalDependencies) {
    if (!next.has(dependency.predecessorId)) next.set(dependency.predecessorId, []);
    next.get(dependency.predecessorId)!.push(dependency.successorId);
    hasIncoming.add(dependency.successorId);
  }
  for (const targets of next.values()) targets.sort((a, b) => a - b);

  const starts = [...critical].filter((id) => !hasIncoming.has(id)).sort((a, b) => a - b);
  const paths: number[][] = [];

  for (const start of starts) {
    const stack: number[][] = [[start]];
    while (stack.length > 0) {
      const path = stack.pop()!;
      const targets = next.get(path[path.length - 1]) ?? [];
      if (targets.length === 0) {
        paths.push(path);
        if (paths.length > maxPaths) return { paths: paths.slice(0, maxPaths), truncated: true };
        continue;
      }
      for (let index = targets.length - 1; index >= 0; index -= 1) {
        stack.push([...path, targets[index]]);
      }
    }
  }
  return { paths, truncated: false };
}

export function calculateSchedule(
  graph: ResolvedGraph,
  maxPaths: number = MAX_CRITICAL_PATHS,
): ScheduleResult {
  const early = calculateForwardPass(graph);
  const projectDuration = calculateProjectDuration(early);
  const late = calculateBackwardPass(graph, early, projectDuration);
  const floats = calculateFloat(early, late);
  const critical = findCriticalTasks(graph, floats);
  const criticalDependencies = findCriticalDependencies(graph, early, critical);
  const { paths, truncated } = findCriticalPaths(critical, criticalDependencies, maxPaths);

  return {
    projectDuration,
    tasks: graph.tasks.map((task) => ({
      taskId: task.id,
      es: early.get(task.id)!.es,
      ef: early.get(task.id)!.ef,
      ls: late.get(task.id)!.ls,
      lf: late.get(task.id)!.lf,
      totalFloat: floats.get(task.id)!,
      isCritical: critical.has(task.id),
    })),
    criticalDependencyIds: criticalDependencies.map((dependency) => dependency.id),
    criticalPaths: paths,
    pathsTruncated: truncated,
  };
}
