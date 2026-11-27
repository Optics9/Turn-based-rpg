import type { StatusDef } from "../engine/types";

const S = (d: StatusDef): [string, StatusDef] => [d.id, d];

/** Durations count the owner's turn-ends (a self-buff with dur 2 covers the enemy round and your next turn). */
export const STATUSES: Record<string, StatusDef> = Object.fromEntries([
  // Buffs
  S({ id: "guard", name: "Guard", kind: "buff", dur: 2, mods: { takenPct: -0.35, armor: 8 } }),
  S({ id: "shield", name: "Barrier", kind: "buff", dur: 3, absorb: true }),
  S({ id: "regen", name: "Regeneration", kind: "buff", dur: 3, hot: true }),
  S({ id: "bless", name: "Blessed", kind: "buff", dur: 3, mods: { dealtPct: 0.15, accuracy: 10 } }),
  S({ id: "warcry", name: "War Cry", kind: "buff", dur: 3, mods: { dealtPct: 0.2 } }),
  S({ id: "ironskin", name: "Iron Skin", kind: "buff", dur: 3, mods: { armor: 14, resist: { slash: 15, pierce: 15, blunt: 15 } } }),
  S({ id: "evasive", name: "Evasive", kind: "buff", dur: 2, mods: { evasion: 30 } }),
  S({ id: "haste", name: "Haste", kind: "buff", dur: 2, mods: { ap: 2 } }),
  S({ id: "stealth", name: "Stealth", kind: "buff", dur: 4, flags: ["stealth"] }),
  S({ id: "overwatch", name: "Overwatch", kind: "buff", dur: 2, flags: ["overwatch"] }),
  S({ id: "counter", name: "Counter Stance", kind: "buff", dur: 2, flags: ["counter"], mods: { evasion: 10 } }),
  S({ id: "focus", name: "Focused", kind: "buff", dur: 2, mods: { accuracy: 20, crit: 15 } }),
  S({ id: "berserk", name: "Berserk", kind: "buff", dur: 3, mods: { dealtPct: 0.3, takenPct: 0.15 } }),
  S({ id: "sanctuary", name: "Sanctified", kind: "buff", dur: 2, mods: { resist: { fire: 20, ice: 20, lightning: 20, holy: 20, shadow: 20 }, takenPct: -0.1 } }),
  // Debuffs
  S({ id: "taunted", name: "Taunted", kind: "debuff", dur: 2, flags: ["taunted"], category: "control" }),
  S({ id: "burning", name: "Burning", kind: "debuff", dur: 3, dot: "fire", maxStacks: 3, category: "dot" }),
  S({ id: "poisoned", name: "Poisoned", kind: "debuff", dur: 4, dot: "shadow", maxStacks: 5, category: "dot" }),
  S({ id: "bleeding", name: "Bleeding", kind: "debuff", dur: 3, dot: "slash", maxStacks: 3, category: "dot" }),
  S({ id: "stunned", name: "Stunned", kind: "debuff", dur: 1, flags: ["stunned"], category: "control" }),
  S({ id: "frozen", name: "Frozen", kind: "debuff", dur: 1, flags: ["stunned", "frozen"], mods: { resist: { fire: -25, blunt: -25 } }, category: "control" }),
  S({ id: "chilled", name: "Chilled", kind: "debuff", dur: 2, mods: { ap: -1, evasion: -10 } }),
  S({ id: "shocked", name: "Shocked", kind: "debuff", dur: 2, mods: { accuracy: -20 } }),
  S({ id: "wet", name: "Soaked", kind: "debuff", dur: 3, mods: { resist: { lightning: -25, fire: 15 } } }),
  S({ id: "rooted", name: "Rooted", kind: "debuff", dur: 2, flags: ["rooted"], category: "control" }),
  S({ id: "silenced", name: "Silenced", kind: "debuff", dur: 2, flags: ["silenced"], category: "control" }),
  S({ id: "blinded", name: "Blinded", kind: "debuff", dur: 2, mods: { accuracy: -35 } }),
  S({ id: "weakened", name: "Weakened", kind: "debuff", dur: 3, mods: { dealtPct: -0.25 } }),
  S({ id: "marked", name: "Marked", kind: "debuff", dur: 3, mods: { takenPct: 0.2, evasion: -15 } }),
  S({ id: "crippled", name: "Crippled", kind: "debuff", dur: 3, mods: { ap: -2, evasion: -10 } }),
  S({ id: "vulnerable", name: "Exposed", kind: "debuff", dur: 2, mods: { armor: -10, takenPct: 0.1 } }),
  S({ id: "cursed", name: "Cursed", kind: "debuff", dur: 3, mods: { dealtPct: -0.15, healPct: -0.3, resist: { holy: -20 } } }),
]);
