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

import { hasLOS, hasCover, aoeTiles, isFlanked } from "../src/engine/grid";
describe("spatial", () => {
  it("walls block LOS, cover does not but grants cover", () => {
    const g = new Grid(7, 1);
    expect(hasLOS(g, { x: 0, y: 0 }, { x: 6, y: 0 })).toBe(true);
    g.set({ x: 3, y: 0 }, { terrain: "wall" });
    expect(hasLOS(g, { x: 0, y: 0 }, { x: 6, y: 0 })).toBe(false);
    g.set({ x: 3, y: 0 }, { terrain: "cover" });
    expect(hasLOS(g, { x: 0, y: 0 }, { x: 6, y: 0 })).toBe(true);
    g.set({ x: 5, y: 0 }, { terrain: "cover" });
    expect(hasCover(g, { x: 0, y: 0 }, { x: 6, y: 0 })).toBe(true);
  });
  it("high ground sees over hills", () => {
    const g = new Grid(5, 1);
    g.set({ x: 2, y: 0 }, { height: 2 });
    expect(hasLOS(g, { x: 0, y: 0 }, { x: 4, y: 0 })).toBe(false);
    g.set({ x: 0, y: 0 }, { height: 3 });
    expect(hasLOS(g, { x: 0, y: 0 }, { x: 4, y: 0 })).toBe(true);
  });
  it("shapes", () => {
    const g = new Grid(9, 9);
    expect(aoeTiles(g, { x: 0, y: 0 }, { x: 4, y: 4 }, { shape: "burst", size: 1 })).toHaveLength(5);
    expect(aoeTiles(g, { x: 4, y: 4 }, { x: 8, y: 4 }, { shape: "line", size: 3 })).toHaveLength(3);
    expect(aoeTiles(g, { x: 4, y: 4 }, { x: 8, y: 4 }, { shape: "cone", size: 3 })).toHaveLength(9);
  });
  it("flanking", () => {
    expect(isFlanked({ x: 0, y: 0 }, { x: 1, y: 0 }, [{ x: 2, y: 0 }])).toBe(true);
    expect(isFlanked({ x: 0, y: 0 }, { x: 1, y: 0 }, [{ x: 1, y: 1 }])).toBe(false);
  });
});
