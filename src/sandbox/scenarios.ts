import { Battle } from "../engine/combat/battle";
import { Grid, Pos } from "../engine/grid";
import { Rng } from "../engine/rng/rng";
import { presetBuild } from "../engine/talents/talents";
import type { ClassId, Difficulty, Unit } from "../engine/types";
import { HeroSpec, createEnemy, createHero } from "../engine/units/unit";

export interface MapDef {
  id: string;
  name: string;
  desc: string;
  build(): Grid;
  heroSpawns: Pos[];
  enemySpawns: Pos[];
}

function fill(g: Grid, x0: number, y0: number, x1: number, y1: number, t: Partial<{ terrain: "floor" | "wall" | "rough" | "cover"; height: number }>) {
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) g.set({ x, y }, t);
}

export const MAPS: Record<string, MapDef> = {
  clearing: {
    id: "clearing", name: "Forest Clearing", desc: "Open ground with boulders for cover and a small hill.",
    build() {
      const g = new Grid(12, 12);
      fill(g, 5, 5, 7, 7, { height: 1 });
      g.set({ x: 6, y: 6 }, { height: 2 });
      for (const p of [[3, 4], [8, 3], [4, 8], [9, 8], [6, 2], [5, 9]] as const) g.set({ x: p[0], y: p[1] }, { terrain: "cover" });
      fill(g, 1, 6, 2, 7, { terrain: "rough" });
      fill(g, 9, 5, 10, 6, { terrain: "rough" });
      return g;
    },
    heroSpawns: [{ x: 1, y: 10 }, { x: 2, y: 10 }, { x: 1, y: 9 }, { x: 3, y: 10 }],
    enemySpawns: [{ x: 10, y: 1 }, { x: 9, y: 1 }, { x: 10, y: 2 }, { x: 8, y: 1 }, { x: 11, y: 2 }, { x: 9, y: 0 }, { x: 11, y: 1 }, { x: 7, y: 1 }],
  },
  keep: {
    id: "keep", name: "Ruined Keep", desc: "Crumbling walls, raised ramparts and choke points.",
    build() {
      const g = new Grid(12, 12);
      fill(g, 0, 5, 4, 5, { terrain: "wall" });
      fill(g, 7, 5, 11, 5, { terrain: "wall" });
      fill(g, 3, 0, 8, 2, { height: 2 });
      fill(g, 4, 3, 7, 3, { height: 1 });
      for (const p of [[2, 8], [9, 8], [5, 7], [6, 7]] as const) g.set({ x: p[0], y: p[1] }, { terrain: "cover" });
      g.set({ x: 1, y: 2 }, { terrain: "wall" });
      g.set({ x: 10, y: 2 }, { terrain: "wall" });
      return g;
    },
    heroSpawns: [{ x: 5, y: 10 }, { x: 6, y: 10 }, { x: 4, y: 10 }, { x: 7, y: 10 }],
    enemySpawns: [{ x: 5, y: 1 }, { x: 6, y: 1 }, { x: 4, y: 1 }, { x: 7, y: 1 }, { x: 5, y: 0 }, { x: 6, y: 0 }, { x: 3, y: 1 }, { x: 8, y: 1 }],
  },
  pass: {
    id: "pass", name: "Frozen Pass", desc: "A narrow icy gorge with a ridge on one flank.",
    build() {
      const g = new Grid(12, 10);
      fill(g, 0, 0, 3, 9, { terrain: "wall" });
      fill(g, 8, 0, 11, 9, { terrain: "wall" });
      fill(g, 4, 3, 5, 6, { height: 1 });
      g.set({ x: 6, y: 4 }, { terrain: "cover" });
      g.set({ x: 7, y: 6 }, { terrain: "cover" });
      return g;
    },
    heroSpawns: [{ x: 4, y: 9 }, { x: 5, y: 9 }, { x: 6, y: 9 }, { x: 7, y: 9 }],
    enemySpawns: [{ x: 5, y: 0 }, { x: 6, y: 0 }, { x: 4, y: 0 }, { x: 7, y: 0 }, { x: 5, y: 1 }, { x: 6, y: 1 }, { x: 4, y: 1 }, { x: 7, y: 1 }],
  },
  arena: {
    id: "arena", name: "Training Arena", desc: "Flat and open: pure combat testing.",
    build: () => new Grid(10, 10),
    heroSpawns: [{ x: 1, y: 8 }, { x: 2, y: 8 }, { x: 3, y: 8 }, { x: 4, y: 8 }],
    enemySpawns: [{ x: 5, y: 1 }, { x: 6, y: 1 }, { x: 4, y: 1 }, { x: 7, y: 1 }, { x: 3, y: 1 }, { x: 8, y: 1 }, { x: 5, y: 0 }, { x: 6, y: 0 }],
  },
};

export interface Encounter {
  id: string;
  name: string;
  desc: string;
  map: string;
  enemies: { id: string; n: number }[];
  /** Enemy level relative to the party level. */
  levelOffset: number;
}

export const ENCOUNTERS: Encounter[] = [
  { id: "goblins", name: "Goblin Ambush", desc: "A swarm of goblins and archers.", map: "clearing", enemies: [{ id: "goblin", n: 4 }, { id: "goblin_archer", n: 2 }], levelOffset: 0 },
  { id: "crypt", name: "Undead Crypt", desc: "Skeletons guarded by a dark mage and a priest.", map: "keep", enemies: [{ id: "skeleton", n: 4 }, { id: "dark_mage", n: 1 }, { id: "cult_priest", n: 1 }], levelOffset: 1 },
  { id: "elements", name: "Elemental Trial", desc: "Fire, ice and stone.", map: "pass", enemies: [{ id: "fire_elemental", n: 2 }, { id: "frost_wraith", n: 2 }, { id: "stone_golem", n: 1 }], levelOffset: 1 },
  { id: "orcs", name: "Orc Warband", desc: "Brutes backed by wolves and a priest.", map: "clearing", enemies: [{ id: "orc_brute", n: 3 }, { id: "wolf", n: 2 }, { id: "cult_priest", n: 1 }], levelOffset: 1 },
  { id: "ogre", name: "Ogre Warlord", desc: "A boss fight with his retinue.", map: "keep", enemies: [{ id: "ogre", n: 1 }, { id: "goblin", n: 2 }, { id: "dark_mage", n: 1 }], levelOffset: 2 },
  { id: "duel", name: "Mini-Skirmish", desc: "Three wolves for quick testing.", map: "arena", enemies: [{ id: "wolf", n: 3 }], levelOffset: 0 },
];

export interface PartyMember {
  classId: ClassId;
  level: number;
  talents: string[];
  weaponId?: string;
  armorId?: string;
  trinketId?: string;
}

export const DEFAULT_PARTY_CLASSES: ClassId[] = ["warrior", "cleric", "ranger", "mage"];

export function defaultParty(level: number, classes: ClassId[] = DEFAULT_PARTY_CLASSES, branches: number[] = [0, 0, 0, 0]): PartyMember[] {
  return classes.map((c, i) => ({ classId: c, level, talents: presetBuild(c, branches[i] ?? 0, level) }));
}

export interface BattleSetup {
  map: string;
  party: PartyMember[];
  encounter: string;
  seed: number;
  partyLevel?: number;
  /** Enemy difficulty: also shifts enemy level (easy -1, normal 0, hard +1). */
  difficulty?: Difficulty;
}

export function buildBattle(s: BattleSetup): Battle {
  const map = MAPS[s.map]!;
  const enc = ENCOUNTERS.find((e) => e.id === s.encounter)!;
  const grid = map.build();
  const units: Unit[] = [];
  s.party.slice(0, 4).forEach((m, i) => {
    const spec: HeroSpec = { ...m, id: `h${i + 1}`, pos: map.heroSpawns[i]! };
    units.push(createHero(spec));
  });
  const avg = Math.round(s.party.reduce((a, m) => a + m.level, 0) / Math.max(1, s.party.length));
  const diffShift = { easy: -1, normal: 0, hard: 1 }[s.difficulty ?? "normal"];
  const level = Math.max(1, Math.min(30, (s.partyLevel ?? avg) + enc.levelOffset + diffShift));
  let n = 0;
  for (const g of enc.enemies)
    for (let i = 0; i < g.n && n < map.enemySpawns.length; i++, n++) units.push(createEnemy(g.id, level, map.enemySpawns[n]!, `e${n + 1}`));
  // Disambiguate duplicate names (Goblin 1, Goblin 2 ...)
  const counts = new Map<string, number>();
  for (const u of units.filter((x) => x.team === "enemy")) counts.set(u.name, (counts.get(u.name) ?? 0) + 1);
  const seen = new Map<string, number>();
  for (const u of units.filter((x) => x.team === "enemy")) if (counts.get(u.name)! > 1) u.name = `${u.name} ${(seen.set(u.name, (seen.get(u.name) ?? 0) + 1), seen.get(u.name))}`;
  const b = new Battle(grid, units, new Rng(s.seed));
  return b;
}
