import { describe, expect, it } from "vitest";
import { Grid, findPath, pathCost, reachable, key } from "../src/engine/grid";

describe("pathfinding", () => {
  it("finds a straight path", () => {
    const g = new Grid(5, 5);
    const p = findPath(g, { x: 0, y: 0 }, { x: 3, y: 0 })!;
    expect(p).toHaveLength(4);
    expect(pathCost(g, p)).toBe(3);
  });
  it("routes around walls", () => {
    const g = new Grid(5, 5);
    for (let y = 0; y < 4; y++) g.set({ x: 2, y }, { terrain: "wall" });
    const p = findPath(g, { x: 0, y: 0 }, { x: 4, y: 0 })!;
    expect(pathCost(g, p)).toBe(12);
    expect(p.some((t) => t.x === 2 && t.y === 4)).toBe(true);
  });
  it("returns null when fully blocked", () => {
    const g = new Grid(3, 3);
    for (let y = 0; y < 3; y++) g.set({ x: 1, y }, { terrain: "wall" });
    expect(findPath(g, { x: 0, y: 0 }, { x: 2, y: 0 })).toBeNull();
  });
  it("blocks cliffs but allows single steps up, costing extra", () => {
    const g = new Grid(3, 1);
    g.set({ x: 1, y: 0 }, { height: 1 });
    g.set({ x: 2, y: 0 }, { height: 3 });
    expect(g.stepCost({ x: 0, y: 0 }, { x: 1, y: 0 })).toBe(2);
    expect(findPath(g, { x: 0, y: 0 }, { x: 2, y: 0 })).toBeNull();
  });
  it("reachable respects budget and blockers", () => {
    const g = new Grid(5, 1);
    const r = reachable(g, { x: 0, y: 0 }, 2, { blocked: new Set([key({ x: 1, y: 0 })]) });
    expect([...r.keys()]).toEqual(["0,0"]);
    expect(reachable(g, { x: 0, y: 0 }, 2).size).toBe(3);
  });
});
