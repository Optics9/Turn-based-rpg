import { describe, expect, it } from "vitest";
import { Rng } from "../src/engine/rng/rng";

describe("Rng", () => {
  it("is deterministic for a seed", () => {
    const a = new Rng(42);
    const b = new Rng(42);
    expect([a.next(), a.next(), a.int(1, 20)]).toEqual([b.next(), b.next(), b.int(1, 20)]);
  });
  it("int stays in range", () => {
    const r = new Rng(1);
    for (let i = 0; i < 500; i++) {
      const v = r.int(3, 6);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(6);
    }
  });
});
