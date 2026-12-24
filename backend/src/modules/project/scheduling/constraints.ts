import type { ScheduleDependency, ScheduleTask } from "@/modules/project/scheduling/scheduling.types";

export function dependencyWeight(
  dependency: ScheduleDependency,
  predecessorDuration: number,
  successorDuration: number,
): number {
  switch (dependency.type) {
    case "FS":
      return predecessorDuration + dependency.lag;
    case "SS":
      return dependency.lag;
    case "FF":
      return predecessorDuration - successorDuration + dependency.lag;
    case "SF":
      return -successorDuration + dependency.lag;
  }
}

export function indexTasks(tasks: ScheduleTask[]) {
  return new Map(tasks.map((task) => [task.id, task]));
}

export function groupDependencies(
  dependencies: ScheduleDependency[],
  key: "successorId" | "predecessorId",
) {
  const result = new Map<number, ScheduleDependency[]>();
  for (const dependency of dependencies) {
    const id = dependency[key];
    if (!result.has(id)) result.set(id, []);
    result.get(id)!.push(dependency);
  }
  return result;
}

export function computeEarlyStarts(
  tasks: ScheduleTask[],
  dependencies: ScheduleDependency[],
  order: number[],
): Map<number, number> {
  const byId = indexTasks(tasks);
  const incoming = groupDependencies(dependencies, "successorId");
  const earlyStart = new Map<number, number>();

  for (const id of order) {
    const task = byId.get(id)!;
    if (task.pinned) {
      earlyStart.set(id, task.minStart);
      continue;
    }
    let start = task.minStart;
    for (const dependency of incoming.get(id) ?? []) {
      const predecessor = byId.get(dependency.predecessorId)!;
      const candidate =
        earlyStart.get(predecessor.id)! +
        dependencyWeight(dependency, predecessor.duration, task.duration);
      start = Math.max(start, candidate);
    }
    earlyStart.set(id, start);
  }
  return earlyStart;
}
