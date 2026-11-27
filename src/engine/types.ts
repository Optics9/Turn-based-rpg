import type { Pos } from "./grid";

export type Team = "hero" | "enemy";
export type StatKey = "str" | "dex" | "int" | "vit" | "spi" | "spd";
export type Stats = Record<StatKey, number>;
export type PhysType = "slash" | "pierce" | "blunt";
export type MagicType = "fire" | "ice" | "lightning" | "holy" | "shadow";
export type DamageType = PhysType | MagicType;
export const DAMAGE_TYPES: DamageType[] = ["slash", "pierce", "blunt", "fire", "ice", "lightning", "holy", "shadow"];
export const isPhysical = (t: DamageType): t is PhysType => t === "slash" || t === "pierce" || t === "blunt";
export type ClassId = "warrior" | "rogue" | "ranger" | "mage" | "cleric" | "monk";
export const CLASS_IDS: ClassId[] = ["warrior", "rogue", "ranger", "mage", "cleric", "monk"];
export type ResourceKind = "rage" | "energy" | "focus" | "mana" | "chi";
export type Difficulty = "easy" | "normal" | "hard";
export type WeaponClass = "sword" | "axe" | "hammer" | "dagger" | "bow" | "crossbow" | "wand" | "sunrod" | "fist" | "natural";

/** Numeric modifiers supplied by talents, equipment and statuses. */
export interface Mods {
  stats?: Partial<Stats>;
  hpPct?: number;
  armor?: number;
  evasion?: number;
  accuracy?: number;
  crit?: number;
  critMult?: number;
  ap?: number;
  resist?: Partial<Record<DamageType, number>>;
  dealtPct?: number;
  dealtPhysPct?: number;
  dealtMagicPct?: number;
  takenPct?: number;
  healPct?: number;
  lifesteal?: number;
  resMax?: number;
  resRegen?: number;
  init?: number;
}

export interface ResourceDef {
  kind: ResourceKind;
  max: number;
  start: number;
  regen: number; // gained at turn start
  decay: number; // lost at turn start
  perHitDealt: number;
  perHitTaken: number;
}
export interface ResourceState {
  kind: ResourceKind;
  cur: number;
  max: number;
  regen: number;
  decay: number;
  perHitDealt: number;
  perHitTaken: number;
}

export type Cond =
  | { if: "status"; v: string; mult: number }
  | { if: "hpBelow"; v: number; mult: number }
  | { if: "flanked"; mult: number }
  | { if: "stealth"; mult: number }
  | { if: "higher"; mult: number };

export type Effect =
  | {
      t: "damage";
      power: number;
      scale?: [StatKey | "weapon", number];
      type: DamageType | "weapon";
      weapon?: boolean;
      wmult?: number;
      miss?: boolean;
      crit?: number;
      pen?: number;
      combo?: number;
      bonus?: Cond[];
    }
  | { t: "heal"; power: number; scale?: [StatKey | "weapon", number] }
  | { t: "status"; id: string; chance?: number; dur?: number; stacks?: number; power?: number; scale?: [StatKey | "weapon", number] }
  | { t: "push"; dist: number }
  | { t: "cleanse"; kind: "debuff" | "buff" | "dot" }
  | { t: "revive"; pct: number }
  | { t: "res"; amount: number };

export interface Ability {
  id: string;
  name: string;
  desc: string;
  ap: number;
  cost?: number;
  cooldown?: number;
  range: { min: number; max: number }; // max -1 = weapon range
  target: "enemy" | "ally" | "self" | "tile" | "dead_ally";
  los?: boolean;
  aoe?: { shape: "burst" | "line" | "cone" | "chain"; size: number };
  pre?: "dash" | "blink";
  weapon?: WeaponClass[];
  effects: Effect[];
  self?: Effect[];
  comboGain?: number;
  comboSpend?: boolean;
  resGain?: number;
  spell?: boolean;
}

export interface StatusDef {
  id: string;
  name: string;
  kind: "buff" | "debuff";
  dur: number;
  maxStacks?: number;
  mods?: Mods;
  flags?: string[];
  dot?: DamageType;
  hot?: boolean;
  absorb?: boolean;
  category?: "dot" | "control" | "other";
}
export interface StatusInstance {
  id: string;
  dur: number;
  stacks: number;
  power: number;
  source?: string;
}

export interface Weapon {
  id: string;
  name: string;
  wclass: WeaponClass;
  type: DamageType;
  dmg: number;
  range: number;
  accuracy: number;
  scale: StatKey;
  crit?: number;
  classes: ClassId[];
  tier: number;
}
export interface Armor {
  id: string;
  name: string;
  weight: "robe" | "light" | "medium" | "heavy";
  armor: number;
  evasion: number;
  mods?: Mods;
  classes: ClassId[];
  tier: number;
}
export interface Trinket {
  id: string;
  name: string;
  mods: Mods;
}

export type TalentType = "ability" | "mod" | "passive" | "keystone" | "link";
export interface AbilityPatch {
  ap?: number;
  cost?: number;
  cooldown?: number;
  rangeMax?: number;
  aoeSize?: number;
  powerPct?: number;
  addEffects?: Effect[];
  resGain?: number;
}
export interface TalentNode {
  id: string;
  name: string;
  desc: string;
  type: TalentType;
  /** Adjacent nodes; a node can be taken when any neighbour is taken (or it is an entry node). */
  links: string[];
  entry?: boolean;
  pos: { x: number; y: number };
  grants?: string[];
  mods?: Mods;
  patch?: { ability: string; p: AbilityPatch };
}
export interface TalentTree {
  classId: ClassId;
  nodes: TalentNode[];
}

export interface ClassDef {
  id: ClassId;
  name: string;
  role: string;
  base: Stats;
  growth: Stats;
  resource: ResourceDef;
  weapons: WeaponClass[];
  armorWeights: Armor["weight"][];
  defaultWeapon: string;
  defaultArmor: string;
  basicGain?: { res?: number; combo?: number };
  color: string;
}

export interface Unit {
  id: string;
  name: string;
  team: Team;
  classId?: ClassId;
  enemyId?: string;
  level: number;
  baseStats: Stats;
  staticMods: Mods[];
  hp: number;
  ap: number;
  res: ResourceState;
  combo: number;
  pos: Pos;
  alive: boolean;
  statuses: StatusInstance[];
  cooldowns: Record<string, number>;
  abilities: Ability[];
  weapon: Weapon;
  armor?: Armor;
  trinket?: Trinket;
  talents: string[];
  initiative: number;
  immune: string[];
  role: "melee" | "ranged" | "caster" | "healer";
  color: string;
  boss?: boolean;
}
