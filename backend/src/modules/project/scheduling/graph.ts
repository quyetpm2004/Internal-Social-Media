export type GraphEdge = { from: number; to: number };

const VISITING = 1;
const VISITED = 2;

function adjacency(edges: GraphEdge[]) {
  const next = new Map<number, number[]>();
  for (const edge of edges) {
    if (!next.has(edge.from)) next.set(edge.from, []);
    if (!next.has(edge.to)) next.set(edge.to, []);
    next.get(edge.from)!.push(edge.to);
  }
  for (const targets of next.values()) targets.sort((a, b) => a - b);
  return next;
}

export function findCycle(edges: GraphEdge[]): number[] | null {
  const next = adjacency(edges);
  const state = new Map<number, number>();
  const nodes = [...next.keys()].sort((a, b) => a - b);

  for (const start of nodes) {
    if (state.has(start)) continue;

    const path: number[] = [start];
    const cursor: number[] = [0];
    state.set(start, VISITING);

    while (path.length > 0) {
      const node = path[path.length - 1];
      const targets = next.get(node)!;
      const index = cursor[cursor.length - 1];

      if (index >= targets.length) {
        state.set(node, VISITED);
        path.pop();
        cursor.pop();
        continue;
      }

      cursor[cursor.length - 1] = index + 1;
      const target = targets[index];
      const targetState = state.get(target);

      if (targetState === VISITING) {
        return [...path.slice(path.indexOf(target)), target];
      }
      if (targetState === VISITED) continue;

      state.set(target, VISITING);
      path.push(target);
      cursor.push(0);
    }
  }

  return null;
}

function insertSorted(list: number[], value: number) {
  const index = list.findIndex((item) => item > value);
  if (index === -1) list.push(value);
  else list.splice(index, 0, value);
}

export type TopologicalResult = {
  order: number[];
  remaining: number[];
};

export function topologicalSort(
  nodes: number[],
  edges: GraphEdge[],
): TopologicalResult {
  const indegree = new Map<number, number>();
  const next = new Map<number, number[]>();
  for (const node of nodes) {
    indegree.set(node, 0);
    next.set(node, []);
  }
  for (const edge of edges) {
    if (!indegree.has(edge.from) || !indegree.has(edge.to)) continue;
    next.get(edge.from)!.push(edge.to);
    indegree.set(edge.to, indegree.get(edge.to)! + 1);
  }

  const ready = nodes
    .filter((node) => indegree.get(node) === 0)
    .sort((a, b) => a - b);
  const order: number[] = [];

  while (ready.length > 0) {
    const node = ready.shift()!;
    order.push(node);
    for (const target of next.get(node)!) {
      const left = indegree.get(target)! - 1;
      indegree.set(target, left);
      if (left === 0) insertSorted(ready, target);
    }
  }

  const placed = new Set(order);
  const remaining = nodes
    .filter((node) => !placed.has(node))
    .sort((a, b) => a - b);
  return { order, remaining };
}
