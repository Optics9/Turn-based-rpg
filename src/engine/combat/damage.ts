import { STATUSES } from "../../data/statuses";
import { TUNING } from "../../data/tuning";
import { Grid, dist, hasCover, isFlanked } from "../grid";
import type { Ability, DamageType, Effect, Unit } from "../types";
import { isPhysical } from "../types";
import { agg, armorOf, accuracyOf, critOf, evasionOf, maxHp, resistOf, statOf } from "../units/derive";

export interface World {
  grid: Grid;
  units: Unit[];
}
export type DamageEffect = Extract<Effect, { t: "damage" }>;

export interface DmgCalc {
  type: DamageType;
  canMiss: boolean;
  hit: number; // percent
  crit: number; // percent
  critMult: number;
  base: number; // post-mitigation, pre-variance
  min: number;
  max: number;
  avg: number; // expected damage incl. hit and crit chance
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const heightOf = (w: World, u: Unit) => w.grid.get(u.pos)?.height ?? 0;

export function scaleVal(u: Unit, scale: [string, number] | undefined): number {
  if (!scale) return 0;
  const stat = scale[0] === "weapon" ? u.weapon.scale : (scale[0] as "str");
  return statOf(u, stat) * scale[1];
}

export function calcDamage(w: World, src: Unit, tgt: Unit, ab: Ability, eff: DamageEffect, stealth: boolean): DmgCalc {
  const type: DamageType = eff.type === "weapon" ? src.weapon.type : eff.type;
  const phys = isPhysical(type);
  const sa = agg(src);
  const ta = agg(tgt);
  const d = dist(src.pos, tgt.pos);
  const dh = heightOf(w, src) - heightOf(w, tgt);
  const allies = w.units.filter((u) => u.alive && u.team === src.team && u !== src).map((u) => u.pos);
  const flanked = isFlanked(src.pos, tgt.pos, allies);

  let base = eff.power + (eff.weapon ? src.weapon.dmg * (eff.wmult ?? 1) : 0) + scaleVal(src, eff.scale);
  for (const c of eff.bonus ?? []) {
    if (c.if === "status" && tgt.statuses.some((s) => s.id === c.v)) base *= 1 + c.mult;
    else if (c.if === "hpBelow" && tgt.hp / maxHp(tgt, ta) < c.v) base *= 1 + c.mult;
    else if (c.if === "flanked" && flanked) base *= 1 + c.mult;
    else if (c.if === "stealth" && stealth) base *= 1 + c.mult;
    else if (c.if === "higher" && dh > 0) base *= 1 + c.mult;
  }
  if (ab.comboSpend) base *= 1 + (eff.combo ?? 0.3) * src.combo;
  base *= (1 + sa.dealtPct + (phys ? sa.dealtPhys : sa.dealtMagic)) * (phys ? TUNING.physPower : TUNING.spellPower);
  if (phys && d > 1) base *= 1 + 0.05 * clamp(dh, -2, 3);
  if (phys && d <= 1 && src.team === "hero") base *= TUNING.meleePower;

  if (phys) {
    const armor = armorOf(tgt, ta) * (1 - (eff.pen ?? 0));
    base *= armor >= 0 ? 1 - armor / (armor + 80) : 1 + Math.abs(armor) / 100;
  }
  base *= 1 - resistOf(ta, type) / 100;
  base *= Math.max(0.1, 1 + ta.takenPct);
  base = Math.max(1, base);

  const canMiss = eff.miss ?? phys;
  let hit = 100;
  if (canMiss) {
    hit = TUNING.baseHit + accuracyOf(src, sa) - evasionOf(tgt, ta) + 5 * clamp(dh, -3, 3);
    if (d > 1 && hasCover(w.grid, src.pos, tgt.pos)) hit -= 25;
    if (flanked) hit += 15;
    if (tgt.statuses.some((s) => STATUSES[s.id]?.flags?.includes("stunned"))) hit += 25;
    hit = clamp(hit, 5, 95);
  }
  const crit = clamp(critOf(src, sa) + (eff.crit ?? 0) + (flanked ? 10 : 0), 0, 75);
  const critMult = 1.5 + sa.critMult;
  const avg = base * (hit / 100) * (1 + (crit / 100) * (critMult - 1));
  return { type, canMiss, hit, crit, critMult, base, min: Math.round(base * 0.9), max: Math.round(base * 1.1), avg };
}

export function calcHeal(src: Unit, tgt: Unit, eff: Extract<Effect, { t: "heal" }>): number {
  const sa = agg(src);
  const ta = agg(tgt);
  return Math.max(1, (eff.power + scaleVal(src, eff.scale)) * TUNING.healPower * (1 + sa.healPct) * Math.max(0.1, 1 + ta.healPct));
}
