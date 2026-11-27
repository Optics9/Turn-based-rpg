import type { ClassDef, ClassId, ResourceDef } from "../engine/types";

const st = (str: number, dex: number, int: number, vit: number, spi: number, spd: number) => ({ str, dex, int, vit, spi, spd });
const R = (kind: ResourceDef["kind"], max: number, start: number, regen: number, decay = 0, perHitDealt = 0, perHitTaken = 0): ResourceDef => ({ kind, max, start, regen, decay, perHitDealt, perHitTaken });

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    id: "warrior", name: "Warrior", role: "Melee tank / bruiser", color: "#b04a3a",
    base: st(14, 8, 4, 14, 6, 5), growth: st(1.2, 0.4, 0.1, 1.1, 0.2, 0.15),
    resource: R("rage", 100, 0, 0, 5, 8, 12),
    weapons: ["sword", "axe", "hammer"], armorWeights: ["medium", "heavy"], defaultWeapon: "longsword", defaultArmor: "plate",
  },
  rogue: {
    id: "rogue", name: "Rogue", role: "Melee burst / flanker", color: "#7a4aa8",
    base: st(8, 15, 5, 11, 5, 8), growth: st(0.5, 1.3, 0.1, 0.8, 0.1, 0.25),
    resource: R("energy", 100, 100, 30),
    weapons: ["dagger", "crossbow"], armorWeights: ["light", "medium"], defaultWeapon: "dagger", defaultArmor: "leather",
    basicGain: { combo: 1 },
  },
  ranger: {
    id: "ranger", name: "Ranger", role: "Ranged physical", color: "#4a9a4a",
    base: st(8, 15, 6, 10, 6, 7), growth: st(0.4, 1.3, 0.2, 0.7, 0.2, 0.2),
    resource: R("focus", 100, 60, 15),
    weapons: ["bow", "crossbow"], armorWeights: ["light", "medium"], defaultWeapon: "longbow", defaultArmor: "leather",
  },
  mage: {
    id: "mage", name: "Mage", role: "Elemental spellcaster", color: "#4a5ab0",
    base: st(4, 7, 16, 7, 9, 6), growth: st(0.1, 0.3, 1.4, 0.5, 0.5, 0.15),
    resource: R("mana", 100, 100, 12),
    weapons: ["wand"], armorWeights: ["robe"], defaultWeapon: "emberwand", defaultArmor: "robe",
  },
  cleric: {
    id: "cleric", name: "Cleric", role: "Healer / holy support", color: "#d8c24a",
    base: st(8, 6, 8, 11, 15, 5), growth: st(0.4, 0.2, 0.3, 0.8, 1.3, 0.15),
    resource: R("mana", 100, 100, 12),
    weapons: ["sunrod", "hammer"], armorWeights: ["robe", "medium"], defaultWeapon: "sunrod", defaultArmor: "robe",
  },
  monk: {
    id: "monk", name: "Monk", role: "Mobile martial artist", color: "#d08a3a",
    base: st(10, 13, 5, 12, 12, 8), growth: st(0.5, 1.0, 0.1, 1.0, 0.9, 0.2),
    resource: R("chi", 5, 2, 0),
    weapons: ["fist"], armorWeights: ["robe", "light"], defaultWeapon: "gauntlets", defaultArmor: "leather",
    basicGain: { res: 1 },
  },
};
