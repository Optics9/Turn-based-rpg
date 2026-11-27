import type { DamageType, Stats } from "../engine/types";

export interface EnemyTemplate {
  id: string;
  name: string;
  role: "melee" | "ranged" | "caster" | "healer";
  base: Stats;
  growth: Stats;
  weapon: { type: DamageType; dmg: number; range: number; scale: keyof Stats; acc?: number };
  armor: number;
  evasion: number;
  hpPct?: number;
  resist?: Partial<Record<DamageType, number>>;
  immune?: string[];
  abilities: string[];
  color: string;
  boss?: boolean;
  initBonus?: number;
}
const st = (str: number, dex: number, int: number, vit: number, spi: number, spd: number): Stats => ({ str, dex, int, vit, spi, spd });

export const ENEMIES: Record<string, EnemyTemplate> = {
  goblin: { id: "goblin", name: "Goblin", role: "melee", base: st(10, 12, 3, 8, 3, 8), growth: st(0.7, 0.8, 0, 0.5, 0, 0.2), weapon: { type: "slash", dmg: 4, range: 1, scale: "str" }, armor: 3, evasion: 6, abilities: ["e_stab"], color: "#6a8a3a" },
  goblin_archer: { id: "goblin_archer", name: "Goblin Archer", role: "ranged", base: st(7, 13, 3, 7, 3, 8), growth: st(0.4, 0.9, 0, 0.4, 0, 0.2), weapon: { type: "pierce", dmg: 5, range: 5, scale: "dex" }, armor: 2, evasion: 6, abilities: ["e_poisonarrow"], color: "#7a9a4a" },
  wolf: { id: "wolf", name: "Dire Wolf", role: "melee", base: st(11, 13, 2, 9, 2, 11), growth: st(0.8, 0.8, 0, 0.6, 0, 0.25), weapon: { type: "pierce", dmg: 5, range: 1, scale: "str" }, armor: 2, evasion: 10, abilities: ["e_pounce"], color: "#7a7a82" },
  skeleton: { id: "skeleton", name: "Skeleton Warrior", role: "melee", base: st(12, 8, 2, 10, 2, 5), growth: st(0.9, 0.4, 0, 0.7, 0, 0.1), weapon: { type: "slash", dmg: 6, range: 1, scale: "str" }, armor: 8, evasion: 2,
    resist: { pierce: 40, slash: 25, blunt: -30, holy: -50, shadow: 100, ice: 30 }, immune: ["bleeding", "poisoned"], abilities: [], color: "#c8c4b0" },
  orc_brute: { id: "orc_brute", name: "Orc Brute", role: "melee", base: st(16, 7, 2, 15, 3, 4), growth: st(1.1, 0.3, 0, 1.0, 0, 0.1), weapon: { type: "blunt", dmg: 8, range: 1, scale: "str", acc: -5 }, armor: 10, evasion: 0, hpPct: 0.1, abilities: ["e_smash", "e_enrage"], color: "#4a6a2a" },
  dark_mage: { id: "dark_mage", name: "Dark Mage", role: "caster", base: st(4, 8, 15, 8, 8, 6), growth: st(0.1, 0.3, 1.2, 0.5, 0.4, 0.15), weapon: { type: "shadow", dmg: 4, range: 4, scale: "int" }, armor: 1, evasion: 4, resist: { shadow: 30, holy: -25 }, abilities: ["e_shadowbolt", "e_fireball"], color: "#5a3a7a" },
  cult_priest: { id: "cult_priest", name: "Cult Priest", role: "healer", base: st(5, 6, 8, 9, 14, 5), growth: st(0.2, 0.2, 0.3, 0.6, 1.1, 0.1), weapon: { type: "shadow", dmg: 3, range: 4, scale: "spi" }, armor: 2, evasion: 3, resist: { shadow: 20 }, abilities: ["e_heal", "e_smite"], color: "#8a2a4a" },
  fire_elemental: { id: "fire_elemental", name: "Fire Elemental", role: "melee", base: st(6, 8, 14, 10, 4, 7), growth: st(0.3, 0.3, 1.1, 0.7, 0, 0.15), weapon: { type: "fire", dmg: 5, range: 1, scale: "int" }, armor: 0, evasion: 4,
    resist: { fire: 100, ice: -50, lightning: 10, slash: 10, pierce: 10 }, immune: ["burning", "bleeding", "poisoned"], abilities: ["e_flameburst"], color: "#e0602a" },
  frost_wraith: { id: "frost_wraith", name: "Frost Wraith", role: "caster", base: st(4, 9, 14, 8, 6, 8), growth: st(0.1, 0.4, 1.1, 0.5, 0.2, 0.2), weapon: { type: "ice", dmg: 4, range: 4, scale: "int" }, armor: 0, evasion: 12,
    resist: { ice: 100, fire: -40, lightning: -10, slash: 30, pierce: 30, blunt: 10 }, immune: ["chilled", "frozen"], abilities: ["e_icebolt"], color: "#7ac0e0" },
  stone_golem: { id: "stone_golem", name: "Stone Golem", role: "melee", base: st(15, 4, 2, 18, 2, 2), growth: st(1.0, 0.1, 0, 1.2, 0, 0.05), weapon: { type: "blunt", dmg: 8, range: 1, scale: "str", acc: -10 }, armor: 30, evasion: -5, hpPct: 0.2,
    resist: { blunt: 30, slash: 20, lightning: 40, ice: 10, fire: 10 }, immune: ["bleeding", "poisoned", "burning", "stunned"], abilities: ["e_quake"], color: "#8a8478" },
  ogre: { id: "ogre", name: "Ogre Warlord", role: "melee", base: st(18, 8, 3, 18, 4, 5), growth: st(1.2, 0.3, 0, 1.4, 0, 0.1), weapon: { type: "blunt", dmg: 11, range: 1, scale: "str", acc: -3 }, armor: 14, evasion: 0, hpPct: 1.4,
    immune: ["stunned"], abilities: ["e_smash", "e_slam", "e_roar"], color: "#a05a2a", boss: true },
};
