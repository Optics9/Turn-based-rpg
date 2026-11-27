import { STATUSES } from "../../data/statuses";
import type { DamageType, Mods, StatKey, Stats, Unit } from "../types";
import { DAMAGE_TYPES } from "../types";

export interface Agg {
  stats: Stats;
  hpPct: number;
  armor: number;
  evasion: number;
  accuracy: number;
  crit: number;
  critMult: number;
  ap: number;
  resist: Record<DamageType, number>;
  dealtPct: number;
  dealtPhys: number;
  dealtMagic: number;
  takenPct: number;
  healPct: number;
  lifesteal: number;
  resMax: number;
  resRegen: number;
  init: number;
}

function blank(): Agg {
  return {
    stats: { str: 0, dex: 0, int: 0, vit: 0, spi: 0, spd: 0 },
    hpPct: 0, armor: 0, evasion: 0, accuracy: 0, crit: 0, critMult: 0, ap: 0,
    resist: Object.fromEntries(DAMAGE_TYPES.map((t) => [t, 0])) as Record<DamageType, number>,
    dealtPct: 0, dealtPhys: 0, dealtMagic: 0, takenPct: 0, healPct: 0, lifesteal: 0, resMax: 0, resRegen: 0, init: 0,
  };
}

function add(a: Agg, m: Mods, k: number): void {
  for (const [s, v] of Object.entries(m.stats ?? {})) a.stats[s as StatKey] += (v ?? 0) * k;
  for (const [t, v] of Object.entries(m.resist ?? {})) a.resist[t as DamageType] += (v ?? 0) * k;
  a.hpPct += (m.hpPct ?? 0) * k;
  a.armor += (m.armor ?? 0) * k;
  a.evasion += (m.evasion ?? 0) * k;
  a.accuracy += (m.accuracy ?? 0) * k;
  a.crit += (m.crit ?? 0) * k;
  a.critMult += (m.critMult ?? 0) * k;
  a.ap += (m.ap ?? 0) * k;
  a.dealtPct += (m.dealtPct ?? 0) * k;
  a.dealtPhys += (m.dealtPhysPct ?? 0) * k;
  a.dealtMagic += (m.dealtMagicPct ?? 0) * k;
  a.takenPct += (m.takenPct ?? 0) * k;
  a.healPct += (m.healPct ?? 0) * k;
  a.lifesteal += (m.lifesteal ?? 0) * k;
  a.resMax += (m.resMax ?? 0) * k;
  a.resRegen += (m.resRegen ?? 0) * k;
  a.init += (m.init ?? 0) * k;
}

export function agg(u: Unit): Agg {
  const a = blank();
  for (const m of u.staticMods) add(a, m, 1);
  if (u.armor?.mods) add(a, u.armor.mods, 1);
  for (const s of u.statuses) {
    const d = STATUSES[s.id];
    if (d?.mods) add(a, d.mods, s.stacks);
  }
  return a;
}

export const statOf = (u: Unit, k: StatKey, a: Agg = agg(u)): number => u.baseStats[k] + a.stats[k];
export const maxHp = (u: Unit, a: Agg = agg(u)): number => Math.round((30 + statOf(u, "vit", a) * 6 + u.level * 4) * (1 + a.hpPct));
export const armorOf = (u: Unit, a: Agg = agg(u)): number => (u.armor?.armor ?? 0) + a.armor;
export const evasionOf = (u: Unit, a: Agg = agg(u)): number => (u.armor?.evasion ?? 0) + statOf(u, "dex", a) * 0.5 + a.evasion;
export const accuracyOf = (u: Unit, a: Agg = agg(u)): number => u.weapon.accuracy + statOf(u, "dex", a) * 0.3 + a.accuracy;
export const critOf = (u: Unit, a: Agg = agg(u)): number => 5 + statOf(u, "dex", a) * 0.4 + (u.weapon.crit ?? 0) + a.crit;
export const apMax = (u: Unit, a: Agg = agg(u)): number => Math.max(2, 6 + a.ap);
export const hasFlag = (u: Unit, flag: string): boolean => u.statuses.some((s) => STATUSES[s.id]?.flags?.includes(flag));
export const hasStatus = (u: Unit, id: string): boolean => u.statuses.some((s) => s.id === id);
export const resistOf = (a: Agg, t: DamageType): number => Math.max(-100, Math.min(85, a.resist[t]));
