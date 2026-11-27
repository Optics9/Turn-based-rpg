import { Grid, Pos, key } from "./grid";

export interface PathOptions {
  /** Tiles that cannot be entered (e.g. occupied by other units). */
  blocked?: Set<string>;
}

/** Dijkstra flood: cheapest cost to every tile reachable within `maxCost`. */
export function reachable(grid: Grid, start: Pos, maxCost: number, opts: PathOptions = {}): Map<string, number> {
  const costs = new Map<string, number>([[key(start), 0]]);
  const open: Pos[] = [start];
  while (open.length) {
    open.sort((a, b) => costs.get(key(a))! - costs.get(key(b))!);
    const cur = open.shift()!;
    const base = costs.get(key(cur))!;
    for (const n of grid.neighbors(cur)) {
      if (opts.blocked?.has(key(n))) continue;
      const cost = base + grid.stepCost(cur, n);
      if (cost > maxCost) continue;
      if (cost < (costs.get(key(n)) ?? Infinity)) {
        costs.set(key(n), cost);
        open.push(n);
      }
    }
  }
  return costs;
}

/** A* shortest path (inclusive of start and goal), or null if unreachable. */
export function findPath(grid: Grid, start: Pos, goal: Pos, opts: PathOptions = {}): Pos[] | null {
  if (opts.blocked?.has(key(goal)) || !grid.isWalkable(goal)) return null;
  const h = (p: Pos) => Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y);
  const g = new Map<string, number>([[key(start), 0]]);
  const prev = new Map<string, Pos>();
  const open: Pos[] = [start];
  while (open.length) {
    open.sort((a, b) => g.get(key(a))! + h(a) - (g.get(key(b))! + h(b)));
    const cur = open.shift()!;
    if (cur.x === goal.x && cur.y === goal.y) {
      const path: Pos[] = [cur];
      let k = key(cur);
      while (prev.has(k)) {
        const p = prev.get(k)!;
        path.unshift(p);
        k = key(p);
      }
      return path;
    }
    for (const n of grid.neighbors(cur)) {
      if (opts.blocked?.has(key(n))) continue;
      const cost = g.get(key(cur))! + grid.stepCost(cur, n);
      if (cost < (g.get(key(n)) ?? Infinity)) {
        g.set(key(n), cost);
        prev.set(key(n), cur);
        open.push(n);
      }
    }
  }
  return null;
}

export function pathCost(grid: Grid, path: Pos[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += grid.stepCost(path[i - 1]!, path[i]!);
  return total;
}
