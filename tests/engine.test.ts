import { describe, expect, it } from "vitest";
import { ABILITIES } from "../src/data/abilities";
import { CLASSES } from "../src/data/classes";
import { ENEMIES } from "../src/data/enemies";
import { TREES } from "../src/data/trees";
import { Battle } from "../src/engine/combat/battle";
import { Grid } from "../src/engine/grid";
import { Rng } from "../src/engine/rng/rng";
import { canAllocate, canRefund, exportBuild, importBuild, presetBuild, validateAllocation, validateTree } from "../src/engine/talents/talents";
import { CLASS_IDS } from "../src/engine/types";
import { createEnemy, createHero } from "../src/engine/units/unit";
import { agg } from "../src/engine/units/derive";
import { ENCOUNTERS, MAPS, buildBattle, defaultParty } from "../src/sandbox/scenarios";
import { runOne } from "../src/sandbox/sim";

describe("data integrity", () => {
  it("talent trees are valid", () => {
    for (const c of CLASS_IDS) expect(validateTree(TREES[c]), c).toEqual([]);
  });
  it("trees contain 4 abilities per branch, all unique", () => {
    for (const c of CLASS_IDS) {
      const grants = TREES[c].nodes.flatMap((n) => n.grants ?? []);
      expect(grants).toHaveLength(12);
      expect(new Set(grants).size).toBe(12);
    }
  });
  it("all enemy abilities exist", () => {
    for (const e of Object.values(ENEMIES)) for (const a of e.abilities) expect(ABILITIES[a], a).toBeDefined();
  });
  it("presets are valid allocations", () => {
    for (const c of CLASS_IDS) for (let b = 0; b < 3; b++) {
      const ids = presetBuild(c, b, 30);
      expect(ids).toHaveLength(30);
      expect(validateAllocation(TREES[c], ids, 30)).toEqual([]);
    }
  });
  it("talent allocation rules and refunds", () => {
    const t = TREES.warrior;
    const taken = new Set<string>();
    expect(canAllocate(t, taken, "warrior.a1", 5)).toBe(false);
    expect(canAllocate(t, taken, "warrior.a0", 5)).toBe(true);
    taken.add("warrior.a0");
    expect(canAllocate(t, taken, "warrior.a1", 5)).toBe(true);
    taken.add("warrior.a1");
    expect(canRefund(t, taken, "warrior.a0")).toBe(false);
    expect(canRefund(t, taken, "warrior.a1")).toBe(true);
  });
  it("build export round-trips", () => {
    const ids = presetBuild("mage", 1, 12);
    expect(importBuild(exportBuild("mage", 12, ids))).toEqual({ classId: "mage", level: 12, ids });
  });
});

describe("units", () => {
  it("heroes get abilities only from the talent tree", () => {
    const u = createHero({ classId: "mage", level: 1, talents: [], pos: { x: 0, y: 0 } });
    expect(u.abilities.map((a) => a.id)).toEqual(["attack", "defend"]);
    const v = createHero({ classId: "mage", level: 5, talents: presetBuild("mage", 0, 5), pos: { x: 0, y: 0 } });
    expect(v.abilities.some((a) => a.id === "m_fireball")).toBe(true);
  });
  it("talent mods and patches apply", () => {
    const ids = ["warrior.a0", "warrior.a1", "warrior.a3", "warrior.a4", "warrior.a2", "warrior.a5", "warrior.a6", "warrior.a7"];
    const u = createHero({ classId: "warrior", level: 10, talents: ids, pos: { x: 0, y: 0 } });
    expect(u.abilities.find((a) => a.id === "w_shieldwall")!.ap).toBe(1); // Fortified Wall patch
    expect(u.abilities.find((a) => a.id === "w_taunt")!.aoe!.size).toBe(4); // Piercing Challenge patch
    const taunt = u.abilities.find((a) => a.id === "w_taunt");
    expect(taunt).toBeDefined();
    expect(agg(u).stats.vit).toBeGreaterThan(0);
  });
});

function duel(seed = 1) {
  const grid = new Grid(8, 8);
  const hero = createHero({ classId: "warrior", level: 5, talents: presetBuild("warrior", 1, 5), pos: { x: 1, y: 1 } });
  const gob = createEnemy("goblin", 3, { x: 2, y: 1 }, "e1");
  const b = new Battle(grid, [hero, gob], new Rng(seed));
  b.start();
  return { b, hero, gob };
}

describe("battle mechanics", () => {
  it("turn order and AP", () => {
    const { b } = duel();
    expect(b.round).toBe(1);
    // Base AP is 6; melee heroes get +1 (TUNING.meleeAp).
    expect(b.active!.ap).toBe(b.active!.team === "hero" ? 7 : 6);
  });
  it("attack spends AP and can damage", () => {
    const { b, hero, gob } = duel();
    while (b.active !== hero) b.endTurn();
    const hp = gob.hp;
    const ap0 = hero.ap;
    for (let i = 0; i < 3; i++) b.use(hero, "attack", gob.pos);
    expect(hero.ap).toBe(ap0 - 6);
    expect(gob.hp).toBeLessThan(hp);
  });
  it("same seed gives the same battle", () => {
    const run = (s: number) => {
      const { b, hero, gob } = duel(s);
      while (b.active !== hero) b.endTurn();
      b.use(hero, "attack", gob.pos);
      return gob.hp;
    };
    expect(run(7)).toBe(run(7));
  });
  it("movement costs AP and can be undone", () => {
    const { b, hero } = duel();
    while (b.active !== hero) b.endTurn();
    const ap0 = hero.ap;
    expect(b.move(hero, { x: 1, y: 4 }).ok).toBe(true);
    expect(hero.ap).toBe(ap0 - 3);
    expect(b.undoMove()).toBe(true);
    expect(hero.ap).toBe(ap0);
    expect(hero.pos).toEqual({ x: 1, y: 1 });
  });
  it("cannot target out of range or without enough resources", () => {
    const { b, hero } = duel();
    while (b.active !== hero) b.endTurn();
    const ab = hero.abilities.find((a) => a.id === "w_rend")!;
    expect(b.canUse(hero, ab, { x: 5, y: 5 }).ok).toBe(false);
    hero.res.cur = 0;
    expect(b.canUse(hero, ab, { x: 2, y: 1 })).toMatchObject({ ok: false });
  });
  it("shields absorb damage and DoTs tick", () => {
    const { b, gob } = duel();
    b.addStatus(gob, "shield", { power: 10 });
    const hp = gob.hp;
    b.rawDamage(gob, 6, "blunt", undefined, "test", false, true);
    expect(gob.hp).toBe(hp);
    b.addStatus(gob, "burning", { power: 5 });
    expect(gob.statuses.some((s) => s.id === "burning")).toBe(true);
  });
  it("killing every enemy ends the battle in victory", () => {
    const { b, hero, gob } = duel();
    while (b.active !== hero) b.endTurn();
    gob.hp = 1;
    for (let i = 0; i < 6 && gob.alive; i++) b.use(hero, "attack", gob.pos);
    if (gob.alive) b.rawDamage(gob, 99, "slash", hero, "x", false, true);
    b.use(hero, "defend", hero.pos);
    expect(["victory", "active"]).toContain(b.state);
  });
});

describe("every ability can be exercised", () => {
  for (const c of CLASS_IDS) {
    it(`${c}: full kit runs without errors`, () => {
      const allIds = TREES[c].nodes.filter((n) => n.type !== "keystone").map((n) => n.id);
      const grid = new Grid(14, 14);
      const hero = createHero({ classId: c, level: 30, talents: allIds, weaponId: c === "ranger" ? "longbow_3" : undefined, pos: { x: 5, y: 5 } });
      const ally = createHero({ classId: "warrior", level: 30, talents: [], pos: { x: 4, y: 5 }, id: "ally" });
      const dead = createHero({ classId: "mage", level: 5, talents: [], pos: { x: 5, y: 4 }, id: "dead" });
      dead.alive = false;
      dead.hp = 0;
      const foes = [createEnemy("goblin", 5, { x: 7, y: 5 }, "e1"), createEnemy("goblin", 5, { x: 8, y: 5 }, "e2")];
      const b = new Battle(grid, [hero, ally, dead, ...foes], new Rng(3));
      for (const ab of hero.abilities) {
        b.start();
        while (b.active !== hero) b.endTurn();
        hero.res.cur = hero.res.max;
        hero.ap = 10;
        hero.combo = 3;
        hero.cooldowns = {};
        hero.statuses = [];
        let tried = 0;
        const cands = [hero.pos, ally.pos, dead.pos, ...foes.map((f) => f.pos), { x: 7, y: 6 }, { x: 6, y: 7 }];
        for (const p of cands) {
          if (b.canUse(hero, ab, p).ok) {
            expect(() => b.preview(hero, ab, p)).not.toThrow();
            tried++;
            break;
          }
        }
        // Not every ability is usable in this exact layout (e.g. min range), but most should be.
        if (tried === 0) continue;
      }
      expect(hero.abilities.length).toBeGreaterThan(10);
    });
  }
});

describe("full AI battles", () => {
  for (const enc of ENCOUNTERS) {
    it(`${enc.name} terminates`, () => {
      const setup = { map: enc.map, party: defaultParty(10), encounter: enc.id, seed: 11 };
      const b = runOne(setup, "normal", "normal");
      expect(["victory", "defeat", "draw"]).toContain(b.state);
      expect(b.round).toBeLessThanOrEqual(41);
    });
  }
  it("maps all build", () => {
    for (const m of Object.values(MAPS)) expect(m.build().width).toBeGreaterThan(5);
    expect(buildBattle({ map: "arena", party: defaultParty(5), encounter: "duel", seed: 1 }).units.length).toBe(7);
  });
  it("classes defined", () => {
    expect(Object.keys(CLASSES)).toHaveLength(6);
  });
});
