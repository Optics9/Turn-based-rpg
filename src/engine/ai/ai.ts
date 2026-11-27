import { STATUSES } from "../../data/statuses";
import { Battle } from "../combat/battle";
import { Pos, dist, hasCover, key, reachable } from "../grid";
import type { Ability, Difficulty, Unit } from "../types";
import { hasStatus, maxHp } from "../units/derive";

interface Cfg {
  noise: number;
  posWeight: number;
  tiles: number;
  focus: boolean;
  efficiency: boolean;
  danger: boolean;
  useSupport: number; // probability of considering heals/buffs
}
const CFG: Record<Difficulty, Cfg> = {
  easy: { noise: 0.9, posWeight: 0.2, tiles: 3, focus: false, efficiency: false, danger: false, useSupport: 0.5 },
  normal: { noise: 0.25, posWeight: 1, tiles: 8, focus: true, efficiency: false, danger: false, useSupport: 1 },
  hard: { noise: 0.04, posWeight: 1.6, tiles: 12, focus: true, efficiency: true, danger: true, useSupport: 1 },
};

interface Cand {
  tile: Pos;
  cost: number;
  ab: Ability;
  target: Pos;
  score: number;
}

const STATUS_VALUE = (id: string, enemy: boolean): number => {
  const d = STATUSES[id];
  if (!d) return 0;
  if (d.flags?.includes("stunned")) return 18;
  if (d.flags?.includes("rooted") || d.flags?.includes("silenced")) return 10;
  if (d.dot) return 8;
  return enemy ? 8 : 6;
};

function targetCandidates(b: Battle, u: Unit, ab: Ability): Pos[] {
  switch (ab.target) {
    case "self":
      return [u.pos];
    case "enemy":
      return b.foes(u).map((f) => f.pos);
    case "ally":
      return b.friends(u).map((f) => f.pos);
    case "dead_ally":
      return b.units.filter((x) => !x.alive && x.team === u.team).map((x) => x.pos);
    case "tile":
      return ab.pre === "blink" ? [] : b.foes(u).map((f) => f.pos);
  }
}

function scoreAbility(b: Battle, u: Unit, ab: Ability, target: Pos, cfg: Cfg): number {
  const prev = b.preview(u, ab, target);
  let s = 0;
  for (const h of prev) {
    const t = h.unit;
    if (h.kind === "damage") {
      s += Math.min(h.avg, t.hp);
      if (h.avg >= t.hp * 0.9 || h.kills) s += cfg.focus ? 30 : 5;
      if (cfg.focus) {
        s += (1 - t.hp / maxHp(t)) * 10;
        if (t.role === "healer") s += 6;
        if (t.role === "caster") s += 3;
      }
    } else if (h.kind === "heal") {
      const missing = t.alive ? maxHp(t) - t.hp : maxHp(t) * 0.5;
      s += Math.min(h.avg, missing) * 1.2;
      if (t.alive && t.hp < maxHp(t) * 0.35) s += 10;
      if (!t.alive) s += 40;
    }
  }
  // Status effects
  const list = b.affected(u, ab, target);
  for (const e of [...ab.effects, ...(ab.self ?? [])]) {
    if (e.t !== "status") continue;
    const d = STATUSES[e.id];
    if (!d) continue;
    const isSelf = (ab.self ?? []).includes(e);
    const pool = isSelf ? [u] : list.filter((x) => x.alive && (d.kind === "debuff" ? x.team !== u.team : x.team === u.team));
    for (const x of pool) {
      if (hasStatus(x, e.id) && !d.maxStacks) continue;
      if (d.kind === "debuff" && x.immune.includes(e.id)) continue;
      let v = STATUS_VALUE(e.id, d.kind === "debuff") * (e.chance ?? 1);
      if (isSelf && (e.id === "guard" || e.id === "ironskin" || e.id === "evasive") && u.hp > maxHp(u) * 0.8 && b.foes(u).every((f) => dist(f.pos, u.pos) > 4)) v = 0;
      if (e.id === "taunted") v = 12;
      if (e.id === "stealth") v = b.foes(u).length === 0 || !u.abilities.some((a) => a.id === "r_ambush") ? 0 : 24;
      s += v;
    }
  }
  if (ab.id === "defend") s = u.hp < maxHp(u) * 0.5 ? 8 : 0;
  return s;
}

function posScore(b: Battle, u: Unit, tile: Pos, cfg: Cfg, foeDist: Map<string, number>): number {
  const foes = b.foes(u);
  if (!foes.length) return 0;
  const atk = u.abilities.find((a) => a.id === "attack")!;
  const range = u.weapon.range;
  const near = Math.min(...foes.map((f) => dist(f.pos, tile)));
  let s = 0;
  if (u.role === "melee") {
    s -= (foeDist.get(key(tile)) ?? 30) * 1.5;
  } else {
    // keep at a comfortable distance within weapon range
    const ideal = Math.min(range, 4);
    s -= Math.abs(near - ideal) * 1.2;
    if (near <= 1) s -= 6;
    if (u.role === "healer") {
      const allies = b.friends(u).filter((x) => x !== u);
      if (allies.length) s -= Math.min(...allies.map((a) => dist(a.pos, tile))) * 0.8;
    }
  }
  if (cfg.danger) {
    const h = b.grid.get(tile)?.height ?? 0;
    s += h * 2;
    const nearest = foes.reduce((a, f) => (dist(f.pos, tile) < dist(a.pos, tile) ? f : a));
    if (u.role !== "melee" && dist(nearest.pos, tile) > 1 && hasCover(b.grid, nearest.pos, tile)) s += 3;
    const frac = u.hp / maxHp(u);
    const threats = foes.filter((f) => dist(f.pos, tile) <= 3 + f.weapon.range).length;
    s -= threats * (1.5 - frac) * (u.role === "melee" ? 1 : 3);
  }
  return s * cfg.posWeight;
}

function foeDistanceMap(b: Battle, u: Unit): Map<string, number> {
  const foes = b.foes(u);
  const out = new Map<string, number>();
  if (!foes.length) return out;
  // distance field from the nearest foe through terrain (ignoring units)
  const target = foes.reduce((a, f) => (dist(f.pos, u.pos) < dist(a.pos, u.pos) ? f : a));
  for (const [k, v] of reachable(b.grid, target.pos, 40)) out.set(k, v);
  return out;
}

function chooseAction(b: Battle, u: Unit, cfg: Cfg): Cand | null {
  const foeDist = foeDistanceMap(b, u);
  const range = b.moveRange(u);
  let tiles: { tile: Pos; cost: number; ps: number }[] = [{ tile: u.pos, cost: 0, ps: posScore(b, u, u.pos, cfg, foeDist) }];
  for (const [k, cost] of range) {
    const [x, y] = k.split(",").map(Number) as [number, number];
    tiles.push({ tile: { x, y }, cost, ps: 0 });
  }
  for (const t of tiles) if (t.cost > 0) t.ps = posScore(b, u, t.tile, cfg, foeDist);
  tiles.sort((a, c) => c.ps - a.ps);
  const keep = tiles.slice(0, cfg.tiles);
  if (!keep.some((t) => t.cost === 0)) keep.push(tiles.find((t) => t.cost === 0)!);
  tiles = keep;

  const origPos = u.pos;
  const origAp = u.ap;
  let best: Cand | null = null;
  try {
    for (const t of tiles) {
      u.pos = t.tile;
      u.ap = origAp - t.cost;
      for (const ab of u.abilities) {
        if (ab.id === "defend" && t.cost > 0) continue;
        const isSupport = !b.isHostile(ab);
        if (isSupport && b.rng.next() > cfg.useSupport) continue;
        if (u.ap < ab.ap) continue;
        for (const target of targetCandidates(b, u, ab)) {
          if (!b.canUse(u, ab, target).ok) continue;
          let score = scoreAbility(b, u, ab, target, cfg);
          if (score <= 0.5) continue;
          if (cfg.efficiency) score /= 0.6 + ab.ap * 0.4;
          if (ab.cost) score -= ab.cost * (u.res.kind === "chi" ? 1.5 : 0.12);
          score += t.ps - t.cost * 0.6;
          score *= 1 + (b.rng.next() - 0.5) * cfg.noise;
          if (!best || score > best.score) best = { tile: { ...t.tile }, cost: t.cost, ab, target: { ...target }, score };
        }
      }
    }
  } finally {
    u.pos = origPos;
    u.ap = origAp;
  }
  return best;
}

function approach(b: Battle, u: Unit, cfg: Cfg): boolean {
  const foeDist = foeDistanceMap(b, u);
  if (!foeDist.size) return false;
  const here = posScore(b, u, u.pos, cfg, foeDist);
  let best: { tile: Pos; s: number } | null = null;
  for (const k of b.moveRange(u).keys()) {
    const [x, y] = k.split(",").map(Number) as [number, number];
    const s = posScore(b, u, { x, y }, { ...cfg, posWeight: Math.max(cfg.posWeight, 1) }, foeDist);
    if (!best || s > best.s) best = { tile: { x, y }, s };
  }
  if (!best || best.s <= here + 0.01) return false;
  return b.move(u, best.tile).ok;
}

/**
 * Performs a single AI action (move and/or ability). Returns false when the unit has nothing more
 * to do, in which case the caller should end the turn. Lets a UI pace enemy turns step by step.
 */
export function aiStep(b: Battle, u: Unit, diff: Difficulty): boolean {
  const cfg = CFG[diff];
  if (b.active !== u || !u.alive || b.state !== "active") return false;
  const c = chooseAction(b, u, cfg);
  if (!c) return approach(b, u, cfg);
  if (c.cost > 0) {
    const r = b.move(u, c.tile);
    if (!r.ok || !u.alive) return false;
    if (r.interrupted && !b.canUse(u, c.ab, c.target).ok) return true;
  }
  return b.use(u, c.ab.id, c.target);
}

/** Plays out a full turn for the given unit using utility scoring. */
export function takeTurn(b: Battle, u: Unit, diff: Difficulty): void {
  for (let i = 0; i < 12 && aiStep(b, u, diff); i++);
  if (b.active === u && b.state === "active") b.endTurn();
}

/** Run AI for every unit on a team until the active unit isn't on that team (or the battle ends). */
export function playAITurns(b: Battle, teams: ("hero" | "enemy")[], diff: Record<"hero" | "enemy", Difficulty>): void {
  let guard = 0;
  while (b.state === "active" && b.active && teams.includes(b.active.team) && guard++ < 200) takeTurn(b, b.active, diff[b.active.team]);
}
