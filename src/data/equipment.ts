import type { Armor, ClassId, Trinket, Weapon, WeaponClass } from "../engine/types";

const TIER_NAMES = ["", "Iron", "Steel", "Mythril"];
const WDMG = [0, 1, 1.5, 2.0];

type WBase = Omit<Weapon, "id" | "tier" | "name"> & { key: string; label: string };
const WBASES: WBase[] = [
  { key: "longsword", label: "Longsword", wclass: "sword", type: "slash", dmg: 8, range: 1, accuracy: 0, scale: "str", classes: ["warrior"] },
  { key: "battleaxe", label: "Battleaxe", wclass: "axe", type: "slash", dmg: 11, range: 1, accuracy: -8, scale: "str", crit: 3, classes: ["warrior"] },
  { key: "warhammer", label: "Warhammer", wclass: "hammer", type: "blunt", dmg: 10, range: 1, accuracy: -5, scale: "str", classes: ["warrior", "cleric"] },
  { key: "dagger", label: "Dagger", wclass: "dagger", type: "pierce", dmg: 5, range: 1, accuracy: 10, scale: "dex", crit: 8, classes: ["rogue"] },
  { key: "longbow", label: "Longbow", wclass: "bow", type: "pierce", dmg: 7, range: 6, accuracy: 0, scale: "dex", classes: ["ranger"] },
  { key: "crossbow", label: "Crossbow", wclass: "crossbow", type: "pierce", dmg: 9, range: 5, accuracy: 5, scale: "dex", classes: ["ranger", "rogue"] },
  { key: "emberwand", label: "Ember Wand", wclass: "wand", type: "fire", dmg: 5, range: 4, accuracy: 0, scale: "int", classes: ["mage"] },
  { key: "frostwand", label: "Frost Wand", wclass: "wand", type: "ice", dmg: 5, range: 4, accuracy: 0, scale: "int", classes: ["mage"] },
  { key: "sparkwand", label: "Spark Wand", wclass: "wand", type: "lightning", dmg: 5, range: 4, accuracy: 0, scale: "int", classes: ["mage"] },
  { key: "sunrod", label: "Sun Rod", wclass: "sunrod", type: "holy", dmg: 5, range: 4, accuracy: 0, scale: "spi", classes: ["cleric"] },
  { key: "gauntlets", label: "Iron Fists", wclass: "fist", type: "blunt", dmg: 6, range: 1, accuracy: 5, scale: "dex", crit: 4, classes: ["monk"] },
];

export const WEAPONS: Record<string, Weapon> = {};
for (const b of WBASES)
  for (let tier = 1; tier <= 3; tier++) {
    const id = `${b.key}_${tier}`;
    const { key, label, ...rest } = b;
    void key;
    WEAPONS[id] = { ...rest, id, tier, name: `${TIER_NAMES[tier]} ${label}`, dmg: Math.round(b.dmg * WDMG[tier]!) };
  }

/** Natural weapons for enemies. */
export function naturalWeapon(id: string, type: Weapon["type"], dmg: number, range: number, scale: Weapon["scale"], accuracy = 0): Weapon {
  return { id, name: id, wclass: "natural" as WeaponClass, type, dmg, range, accuracy, scale, classes: [], tier: 1 };
}

type ABase = Omit<Armor, "id" | "tier" | "name"> & { key: string; label: string };
const ABASES: ABase[] = [
  { key: "robe", label: "Robe", weight: "robe", armor: 2, evasion: 4, mods: { resist: { fire: 8, ice: 8, lightning: 8, holy: 8, shadow: 8 }, resMax: 0 }, classes: ["mage", "cleric", "monk"] },
  { key: "leather", label: "Leathers", weight: "light", armor: 6, evasion: 8, classes: ["rogue", "ranger", "monk"] },
  { key: "chain", label: "Chainmail", weight: "medium", armor: 12, evasion: 3, classes: ["warrior", "ranger", "rogue", "cleric"] },
  { key: "plate", label: "Plate", weight: "heavy", armor: 20, evasion: -4, mods: { stats: { spd: -1 } }, classes: ["warrior"] },
];
const ADMG = [0, 1, 1.6, 2.3];
export const ARMORS: Record<string, Armor> = {};
for (const b of ABASES)
  for (let tier = 1; tier <= 3; tier++) {
    const id = `${b.key}_${tier}`;
    const { key, label, ...rest } = b;
    void key;
    ARMORS[id] = { ...rest, id, tier, name: `${TIER_NAMES[tier]} ${label}`, armor: Math.round(b.armor * ADMG[tier]!) };
  }

export const TRINKETS: Record<string, Trinket> = {
  none: { id: "none", name: "(none)", mods: {} },
  fire_ring: { id: "fire_ring", name: "Ring of Embers Ward", mods: { resist: { fire: 25 } } },
  frost_ring: { id: "frost_ring", name: "Ring of Rime Ward", mods: { resist: { ice: 25 } } },
  storm_ring: { id: "storm_ring", name: "Ring of Static Ward", mods: { resist: { lightning: 25 } } },
  shadow_ring: { id: "shadow_ring", name: "Ring of Dusk Ward", mods: { resist: { shadow: 25, holy: -5 } } },
  hawk_charm: { id: "hawk_charm", name: "Hawk Charm", mods: { accuracy: 10, crit: 5 } },
  bear_charm: { id: "bear_charm", name: "Bear Charm", mods: { hpPct: 0.12 } },
  fox_charm: { id: "fox_charm", name: "Fox Charm", mods: { evasion: 8, stats: { spd: 1 } } },
  sage_amulet: { id: "sage_amulet", name: "Sage's Amulet", mods: { dealtMagicPct: 0.1, healPct: 0.1 } },
  warlord_band: { id: "warlord_band", name: "Warlord's Band", mods: { dealtPhysPct: 0.1 } },
  vampire_fang: { id: "vampire_fang", name: "Vampire Fang", mods: { lifesteal: 0.08 } },
};

export const weaponsFor = (c: ClassId): Weapon[] => Object.values(WEAPONS).filter((w) => w.classes.includes(c));
export const armorsFor = (c: ClassId): Armor[] => Object.values(ARMORS).filter((a) => a.classes.includes(c));
