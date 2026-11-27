import { ABILITIES } from "../../data/abilities";
import { CLASSES } from "../../data/classes";
import { ENEMIES } from "../../data/enemies";
import { ARMORS, TRINKETS, WEAPONS, naturalWeapon } from "../../data/equipment";
import { TREES } from "../../data/trees";
import { TUNING } from "../../data/tuning";
import type { Pos } from "../grid";
import type { Ability, AbilityPatch, Armor, ClassId, Mods, Stats, Unit } from "../types";
import { nodeMap, patchAbility } from "../talents/talents";
import { agg, maxHp } from "./derive";

export interface HeroSpec {
  id?: string;
  name?: string;
  classId: ClassId;
  level: number;
  talents: string[];
  weaponId?: string;
  armorId?: string;
  trinketId?: string;
  pos: Pos;
}

export const MAX_LEVEL = 30;
const tierFor = (level: number) => (level < 10 ? 1 : level < 20 ? 2 : 3);

function statsAt(base: Stats, growth: Stats, level: number): Stats {
  const out = { ...base };
  for (const k of Object.keys(out) as (keyof Stats)[]) out[k] = base[k] + Math.floor(growth[k] * (level - 1));
  return out;
}

/** Builds the basic attack for a unit, including class-specific resource/combo gain. */
function basicAttack(gain?: { res?: number; combo?: number }): Ability {
  const a: Ability = JSON.parse(JSON.stringify(ABILITIES.attack));
  if (gain?.res) a.resGain = gain.res;
  if (gain?.combo) a.comboGain = gain.combo;
  return a;
}

export function defaultEquipment(classId: ClassId, level: number) {
  const c = CLASSES[classId];
  const t = tierFor(level);
  return { weaponId: `${c.defaultWeapon}_${t}`, armorId: `${c.defaultArmor}_${t}`, trinketId: "none" };
}

export function createHero(spec: HeroSpec): Unit {
  const c = CLASSES[spec.classId];
  const tree = TREES[spec.classId];
  const map = nodeMap(tree);
  const eq = { ...defaultEquipment(spec.classId, spec.level), ...Object.fromEntries(Object.entries({ weaponId: spec.weaponId, armorId: spec.armorId, trinketId: spec.trinketId }).filter(([, v]) => v)) };
  const weapon = WEAPONS[eq.weaponId] ?? WEAPONS[defaultEquipment(spec.classId, spec.level).weaponId]!;
  const armor = ARMORS[eq.armorId];
  const trinket = TRINKETS[eq.trinketId] ?? TRINKETS.none!;
  const talents = spec.talents.slice(0, spec.level);
  const mods: Mods[] = [trinket.mods];
  if (TUNING.meleeAp && (spec.classId === "warrior" || spec.classId === "rogue" || spec.classId === "monk")) mods.push({ ap: TUNING.meleeAp });
  const patches: { ability: string; p: AbilityPatch }[] = [];
  const granted: string[] = [];
  for (const id of talents) {
    const n = map.get(id);
    if (!n) continue;
    if (n.mods) mods.push(n.mods);
    if (n.grants) granted.push(...n.grants);
    if (n.patch) patches.push({ ability: n.patch.ability, p: n.patch.p });
  }
  const abilities: Ability[] = [basicAttack(c.basicGain), JSON.parse(JSON.stringify(ABILITIES.defend))];
  for (const g of granted) {
    let ab = ABILITIES[g]!;
    for (const pt of patches) if (pt.ability === g) ab = patchAbility(ab, pt.p);
    abilities.push(ab);
  }
  const r = c.resource;
  const u: Unit = {
    id: spec.id ?? `h_${spec.classId}`,
    name: spec.name ?? c.name,
    team: "hero",
    classId: spec.classId,
    level: spec.level,
    baseStats: statsAt(c.base, c.growth, spec.level),
    staticMods: mods,
    hp: 1,
    ap: 0,
    res: { kind: r.kind, cur: r.start, max: r.max, regen: r.regen, decay: r.decay, perHitDealt: r.perHitDealt, perHitTaken: r.perHitTaken },
    combo: 0,
    pos: { ...spec.pos },
    alive: true,
    statuses: [],
    cooldowns: {},
    abilities,
    weapon,
    armor: armor as Armor | undefined,
    trinket,
    talents,
    initiative: 0,
    immune: [],
    role: c.id === "cleric" ? "healer" : c.id === "mage" ? "caster" : c.id === "ranger" ? "ranged" : "melee",
    color: c.color,
  };
  const a = agg(u);
  u.res.max += a.resMax;
  u.res.cur = Math.min(u.res.max, r.start + (r.kind === "mana" || r.kind === "energy" ? a.resMax : 0));
  u.hp = maxHp(u, a);
  return u;
}

function scaledGrowth(g: Stats): Stats {
  const out = { ...g };
  for (const k of Object.keys(out) as (keyof Stats)[]) out[k] = g[k] * TUNING.enemyGrowthMult;
  return out;
}

export function createEnemy(templateId: string, level: number, pos: Pos, uid: string): Unit {
  const t = ENEMIES[templateId];
  if (!t) throw new Error(`Unknown enemy ${templateId}`);
  const weapon = naturalWeapon(t.id, t.weapon.type, Math.round(t.weapon.dmg + level * (0.6 + TUNING.enemyDmgPerLevel)), t.weapon.range, t.weapon.scale, t.weapon.acc ?? 0);
  const armor: Armor = { id: "natural", name: "Hide", weight: "light", armor: Math.round(t.armor + level * 0.8), evasion: t.evasion, classes: [], tier: 1, mods: { resist: t.resist } };
  const abilities: Ability[] = [JSON.parse(JSON.stringify(ABILITIES.attack)), ...t.abilities.map((a) => ABILITIES[a]!)];
  const u: Unit = {
    id: uid,
    name: t.name,
    team: "enemy",
    enemyId: t.id,
    level,
    baseStats: statsAt(t.base, scaledGrowth(t.growth), level),
    staticMods: [{ hpPct: (t.hpPct ?? 0) + TUNING.enemyHpBase + TUNING.enemyHpPerLevel * level }],
    hp: 1,
    ap: 0,
    res: { kind: "mana", cur: 100, max: 100, regen: 20, decay: 0, perHitDealt: 0, perHitTaken: 0 },
    combo: 0,
    pos: { ...pos },
    alive: true,
    statuses: [],
    cooldowns: {},
    abilities,
    weapon,
    armor,
    talents: [],
    initiative: 0,
    immune: t.immune ?? [],
    role: t.role,
    color: t.color,
    boss: t.boss,
  };
  u.hp = maxHp(u);
  return u;
}
