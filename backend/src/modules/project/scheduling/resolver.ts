import { findCycle, topologicalSort } from "@/modules/project/scheduling/graph";
import type {
  ResolveResult,
  ResolverInput,
} from "@/modules/project/scheduling/scheduling.types";

export function resolveDependencies(input: ResolverInput): ResolveResult {
  const tasks = [...input.tasks].sort((a, b) => a.id - b.id);
  const taskIds = new Set(tasks.map((task) => task.id));

  const dependencies = input.dependencies
    .filter(
      (dependency) =>
        taskIds.has(dependency.predecessorId) && taskIds.has(dependency.successorId),
    )
    .sort((a, b) => a.id - b.id);
  const edges = dependencies.map((dependency) => ({
    from: dependency.predecessorId,
    to: dependency.successorId,
  }));

  const { order, remaining } = topologicalSort(
    tasks.map((task) => task.id),
    edges,
  );
  if (remaining.length > 0) {
    return { status: "CYCLE", taskIds: findCycle(edges) ?? remaining };
  }
  return { status: "OK", graph: { tasks, dependencies, order } };
}
