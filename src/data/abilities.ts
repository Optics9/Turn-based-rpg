import type { Ability, DamageType, Effect, StatKey } from "../engine/types";

type DmgEff = Extract<Effect, { t: "damage" }>;
/** Weapon-based damage: `m` multiplies weapon damage, `c` is the weapon-stat coefficient. */
const wd = (m: number, c: number, x: Partial<DmgEff> = {}): Effect => ({ t: "damage", power: 0, weapon: true, wmult: m, type: "weapon", scale: ["weapon", c], ...x });
/** Spell/stat-based damage. */
const sd = (power: number, stat: StatKey, c: number, type: DamageType, x: Partial<DmgEff> = {}): Effect => ({ t: "damage", power, scale: [stat, c], type, ...x });
const st = (id: string, x: Partial<Extract<Effect, { t: "status" }>> = {}): Effect => ({ t: "status", id, ...x });
const heal = (power: number, stat: StatKey, c: number): Effect => ({ t: "heal", power, scale: [stat, c] });

export const ABILITIES: Record<string, Ability> = {};
function reg(a: Ability): void {
  ABILITIES[a.id] = a;
}
const mk = (id: string, name: string, desc: string, ap: number, range: [number, number], target: Ability["target"], effects: Effect[], x: Partial<Ability> = {}) =>
  reg({ id, name, desc, ap, range: { min: range[0], max: range[1] }, target, effects, ...x });

// ---------- universal ----------
mk("attack", "Attack", "A basic weapon attack.", 2, [1, -1], "enemy", [wd(1, 0.9)]);
mk("defend", "Defend", "Brace for impact: take less damage until your next turn.", 1, [0, 0], "self", [], { self: [st("guard", { dur: 2 })] });

// ---------- Warrior ----------
mk("w_taunt", "Challenging Shout", "Taunt enemies within 3 tiles so they must target you. Gain 15 rage.", 2, [0, 0], "self", [st("taunted", { dur: 2 })], { aoe: { shape: "burst", size: 3 }, cooldown: 3, self: [{ t: "res", amount: 15 }] });
mk("w_shieldwall", "Shield Wall", "Gain Iron Skin: +armor and physical resistance.", 2, [0, 0], "self", [], { cost: 20, self: [st("ironskin", { dur: 3 })] });
mk("w_guard", "Rallying Guard", "Grant an ally Guard (-35% damage taken) and guard yourself.", 2, [1, 4], "ally", [st("guard", { dur: 2 })], { cooldown: 2, self: [st("guard", { dur: 2 })] });
mk("w_laststand", "Last Stand", "Heal 30 + 2×VIT and gain a Barrier.", 2, [0, 0], "self", [], { cost: 50, cooldown: 5, self: [heal(30, "vit", 2.5), st("shield", { dur: 3, power: 25, scale: ["vit", 2.5] })] });
mk("w_cleave", "Cleave", "Strike a foe and the enemies adjacent to it.", 3, [1, 1], "enemy", [wd(1, 0.9)], { aoe: { shape: "burst", size: 1 } });
mk("w_rend", "Rending Strike", "Strike for 120% and cause Bleeding.", 2, [1, 1], "enemy", [wd(1.2, 1.0), st("bleeding", { dur: 3, power: 4, scale: ["str", 0.25] })], { cost: 15 });
mk("w_whirlwind", "Whirlwind", "Spin, striking all adjacent enemies.", 3, [0, 0], "self", [wd(1, 0.9)], { cost: 30, aoe: { shape: "burst", size: 1 } });
mk("w_execute", "Execute", "Massive strike. +100% damage against foes below 35% health.", 3, [1, 1], "enemy", [wd(1.5, 1.2, { bonus: [{ if: "hpBelow", v: 0.35, mult: 1 }] })], { cost: 40, cooldown: 2 });
mk("w_charge", "Charge", "Rush a foe 2-5 tiles away and strike; 35% chance to stun.", 3, [2, 5], "enemy", [wd(1.1, 1.0), st("stunned", { chance: 0.35, dur: 1 })], { pre: "dash", cooldown: 3, los: true });
mk("w_bash", "Shield Bash", "Strike, knock the target back 1 tile and 40% stun.", 2, [1, 1], "enemy", [sd(4, "str", 0.9, "blunt"), { t: "push", dist: 1 }, st("stunned", { chance: 0.4, dur: 1 })], { cooldown: 2 });
mk("w_warcry", "War Cry", "Allies within 3 tiles deal +20% damage.", 2, [0, 0], "self", [st("warcry", { dur: 3 })], { cost: 20, aoe: { shape: "burst", size: 3 } });
mk("w_hamstring", "Hamstring", "Strike a foe and cripple it (-2 AP).", 2, [1, 1], "enemy", [wd(0.9, 0.8), st("crippled", { dur: 3 })], { cost: 10 });

// ---------- Rogue ----------
mk("r_vanish", "Vanish", "Become hidden: enemies can't target you from range. The next attack breaks stealth.", 2, [0, 0], "self", [], { cost: 25, cooldown: 4, self: [st("stealth", { dur: 4 })] });
mk("r_ambush", "Ambush", "+100% from stealth and +40% when flanking. Builds a combo point.", 2, [1, 1], "enemy", [wd(1.3, 1.1, { bonus: [{ if: "stealth", mult: 1 }, { if: "flanked", mult: 0.4 }] })], { cost: 25, comboGain: 1 });
mk("r_eviscerate", "Eviscerate", "Finisher: spends all combo points; +40% damage per point.", 3, [1, 1], "enemy", [wd(1, 1.1, { combo: 0.4 })], { cost: 35, comboSpend: true });
mk("r_shadowstep", "Shadowstep", "Blink 2-5 tiles.", 2, [2, 5], "tile", [], { pre: "blink", cost: 20, cooldown: 3, los: false });
mk("r_riposte", "Riposte", "Enter a counter stance: retaliate against melee attackers.", 2, [0, 0], "self", [], { cost: 20, self: [st("counter", { dur: 2 })] });
mk("r_flurry", "Flurry", "Three rapid strikes. Builds a combo point.", 3, [1, 1], "enemy", [wd(0.55, 0.5), wd(0.55, 0.5), wd(0.55, 0.5)], { cost: 30, comboGain: 1 });
mk("r_cripple", "Hamstring Cut", "Strike and cripple the target (-2 AP).", 2, [1, 1], "enemy", [wd(0.8, 0.8), st("crippled", { dur: 3 })], { cost: 20, comboGain: 1 });
mk("r_dance", "Blade Dance", "Gain +30 evasion and 2 combo points.", 2, [0, 0], "self", [], { cost: 25, comboGain: 2, self: [st("evasive", { dur: 2 })] });
mk("r_envenom", "Envenom", "Strike and apply stacking Poison.", 2, [1, 1], "enemy", [wd(0.8, 0.8), st("poisoned", { dur: 4, power: 2, scale: ["dex", 0.15] })], { cost: 20, comboGain: 1 });
mk("r_smoke", "Smoke Bomb", "Blind enemies in a 1-tile radius.", 2, [1, 4], "tile", [st("blinded", { dur: 2 })], { cost: 25, cooldown: 3, aoe: { shape: "burst", size: 1 } });
mk("r_lethal", "Lethal Dose", "Finisher: poison stacks ×3 and combo damage.", 3, [1, 1], "enemy", [wd(0.7, 0.8, { combo: 0.3 }), st("poisoned", { dur: 4, stacks: 2, power: 4, scale: ["dex", 0.25] })], { cost: 35, comboSpend: true });
mk("r_caltrops", "Caltrops", "Scatter spikes: damage and 50% chance to root in a 1-tile radius.", 2, [1, 3], "tile", [sd(4, "dex", 0.6, "pierce", { miss: false }), st("rooted", { chance: 0.5, dur: 2 })], { cost: 20, cooldown: 3, aoe: { shape: "burst", size: 1 } });

// ---------- Ranger ----------
const bows: Ability["weapon"] = ["bow", "crossbow"];
mk("g_aimed", "Aimed Shot", "Precise shot that ignores 30% armor and crits more often.", 3, [2, -1], "enemy", [wd(1.4, 1.1, { pen: 0.3, crit: 15 })], { cost: 25, weapon: bows });
mk("g_pierce", "Piercing Shot", "A shot that pierces everything in a line (up to 6 tiles).", 3, [2, 6], "enemy", [wd(0.9, 0.9)], { cost: 30, weapon: bows, aoe: { shape: "line", size: 6 } });
mk("g_headshot", "Headshot", "Devastating shot with +30% crit; marks the target.", 4, [2, -1], "enemy", [wd(2.0, 1.6, { crit: 30 }), st("marked", { dur: 3 })], { cost: 45, cooldown: 2, weapon: bows });
mk("g_steady", "Steady Aim", "Gain +20 accuracy and +15% crit.", 1, [0, 0], "self", [], { cost: 15, self: [st("focus", { dur: 2 })] });
mk("g_mark", "Hunter's Mark", "Mark an enemy: it takes +20% damage and is easier to hit.", 1, [2, 8], "enemy", [st("marked", { dur: 3 })]);
mk("g_snare", "Snaring Shot", "Shot that roots the target.", 2, [2, -1], "enemy", [wd(0.7, 0.7), st("rooted", { dur: 2 })], { cost: 15, weapon: bows });
mk("g_explosive", "Explosive Shot", "Fire damage in a 1-tile radius with a chance to ignite.", 3, [2, 6], "enemy", [sd(6, "dex", 1.0, "fire", { miss: true }), st("burning", { chance: 0.4, dur: 3, power: 3, scale: ["dex", 0.15] })], { cost: 30, weapon: bows, aoe: { shape: "burst", size: 1 } });
mk("g_net", "Net Trap", "Root and chill enemies in a 1-tile radius.", 2, [2, 5], "tile", [st("rooted", { dur: 2 }), st("chilled", { dur: 2 })], { cost: 20, cooldown: 3, aoe: { shape: "burst", size: 1 } });
mk("g_overwatch", "Overwatch", "Fire a free shot at the first enemy to move into range.", 2, [0, 0], "self", [], { cost: 15, weapon: bows, self: [st("overwatch", { dur: 2 })] });
mk("g_quick", "Quick Shot", "Fire two rapid shots.", 2, [2, -1], "enemy", [wd(0.6, 0.6), wd(0.6, 0.6)], { cost: 15, weapon: bows });
mk("g_disengage", "Disengage", "Hop 1-3 tiles away and gain evasion.", 1, [1, 3], "tile", [], { pre: "blink", cooldown: 2, los: false, self: [st("evasive", { dur: 2 })] });
mk("g_rain", "Rain of Arrows", "Volley hitting a 2-tile radius.", 4, [3, 6], "tile", [wd(0.8, 0.8)], { cost: 40, weapon: bows, aoe: { shape: "burst", size: 2 } });

// ---------- Mage ----------
const sp = { spell: true } as const;
mk("m_fireball", "Fireball", "Explodes in a 1-tile radius; 40% to ignite.", 3, [2, 6], "enemy", [sd(8, "int", 1.5, "fire"), st("burning", { chance: 0.4, dur: 3, power: 3, scale: ["int", 0.2] })], { cost: 25, aoe: { shape: "burst", size: 1 }, ...sp });
mk("m_ignite", "Ignite", "Set a foe ablaze (2 stacks of burning).", 2, [1, 5], "enemy", [sd(4, "int", 0.6, "fire"), st("burning", { dur: 3, stacks: 2, power: 4, scale: ["int", 0.25] })], { cost: 15, ...sp });
mk("m_flamewave", "Flame Wave", "Cone of fire, 3 tiles deep.", 3, [0, 0], "self", [sd(6, "int", 1.2, "fire"), st("burning", { chance: 0.5, dur: 3, power: 3, scale: ["int", 0.2] })], { cost: 30, aoe: { shape: "cone", size: 3 }, ...sp });
mk("m_meteor", "Meteor", "Call down a meteor in a 2-tile radius.", 4, [3, 7], "tile", [sd(14, "int", 2.2, "fire")], { cost: 45, cooldown: 3, aoe: { shape: "burst", size: 2 }, ...sp });
mk("m_frostbolt", "Frost Bolt", "Chills the target (-1 AP).", 2, [2, 6], "enemy", [sd(6, "int", 1.2, "ice"), st("chilled", { dur: 2 })], { cost: 15, ...sp });
mk("m_nova", "Frost Nova", "Burst of ice around you; may root.", 3, [0, 0], "self", [sd(4, "int", 0.9, "ice"), st("chilled", { dur: 2 }), st("rooted", { chance: 0.6, dur: 1 })], { cost: 25, aoe: { shape: "burst", size: 2 }, ...sp });
mk("m_lance", "Ice Lance", "+50% vs chilled, +100% vs frozen.", 3, [2, 6], "enemy", [sd(8, "int", 1.4, "ice", { bonus: [{ if: "status", v: "chilled", mult: 0.5 }, { if: "status", v: "frozen", mult: 1 }] })], { cost: 25, ...sp });
mk("m_blizzard", "Blizzard", "Freezing storm, 2-tile radius.", 4, [3, 7], "tile", [sd(8, "int", 1.3, "ice"), st("chilled", { dur: 2 })], { cost: 40, cooldown: 3, aoe: { shape: "burst", size: 2 }, ...sp });
mk("m_bolt", "Lightning Bolt", "Strike with lightning; 40% to shock.", 2, [2, 6], "enemy", [sd(9, "int", 1.65, "lightning"), st("shocked", { chance: 0.4, dur: 2 })], { cost: 20, ...sp });
mk("m_chain", "Chain Lightning", "Arcs to up to 3 more foes within 3 tiles.", 3, [2, 6], "enemy", [sd(7, "int", 1.35, "lightning")], { cost: 30, aoe: { shape: "chain", size: 3 }, ...sp });
mk("m_downpour", "Downpour", "Soak enemies (weak to lightning, ice flash-freezes).", 2, [2, 6], "tile", [st("wet", { dur: 3 })], { cost: 20, aoe: { shape: "burst", size: 2 }, ...sp });
mk("m_blink", "Arcane Blink", "Teleport 2-5 tiles.", 2, [2, 5], "tile", [], { pre: "blink", cost: 20, cooldown: 3, los: false, ...sp });

// ---------- Cleric ----------
mk("c_heal", "Heal", "Restore health to an ally.", 2, [0, 5], "ally", [heal(10, "spi", 1.4)], { cost: 20, ...sp });
mk("c_massheal", "Healing Rain", "Heal all allies in a 1-tile radius.", 3, [0, 5], "ally", [heal(6, "spi", 0.9)], { cost: 35, aoe: { shape: "burst", size: 1 }, ...sp });
mk("c_renew", "Renew", "Heal over time for 3 turns.", 2, [0, 5], "ally", [st("regen", { dur: 3, power: 4, scale: ["spi", 0.4] })], { cost: 15, ...sp });
mk("c_resurrect", "Resurrection", "Return a fallen ally with 40% health.", 4, [1, 3], "dead_ally", [{ t: "revive", pct: 0.4 }], { cost: 50, cooldown: 4, ...sp });
mk("c_smite", "Smite", "Holy damage, +50% vs shadow-touched (cursed).", 2, [1, 5], "enemy", [sd(6, "spi", 1.2, "holy")], { cost: 15, ...sp });
mk("c_nova", "Holy Nova", "Burst of light: damages enemies and heals allies within 2 tiles.", 3, [0, 0], "self", [sd(5, "spi", 0.9, "holy"), heal(4, "spi", 0.5)], { cost: 30, aoe: { shape: "burst", size: 2 }, ...sp });
mk("c_judgment", "Judgment", "Heavy holy damage and silences the target.", 3, [1, 4], "enemy", [sd(9, "spi", 1.3, "holy"), st("silenced", { dur: 2 })], { cost: 30, cooldown: 2, ...sp });
mk("c_wrath", "Divine Wrath", "Smite a 2-tile area and blind survivors.", 4, [3, 6], "tile", [sd(10, "spi", 1.6, "holy"), st("blinded", { dur: 2 })], { cost: 45, cooldown: 3, aoe: { shape: "burst", size: 2 }, ...sp });
mk("c_aegis", "Aegis", "Shield an ally with a barrier.", 2, [0, 5], "ally", [st("shield", { dur: 3, power: 14, scale: ["spi", 1.9] })], { cost: 20, ...sp });
mk("c_bless", "Blessing", "Allies in a 1-tile radius deal +15% damage and have better accuracy.", 2, [0, 5], "ally", [st("bless", { dur: 3 })], { cost: 20, aoe: { shape: "burst", size: 1 }, ...sp });
mk("c_cleanse", "Cleanse", "Remove debuffs from an ally and heal a little.", 1, [0, 5], "ally", [{ t: "cleanse", kind: "debuff" }, heal(4, "spi", 0.4)], { cost: 10, ...sp });
mk("c_sanctuary", "Sanctuary", "Allies within 2 tiles gain resistances and take less damage.", 3, [0, 0], "self", [st("sanctuary", { dur: 2 })], { cost: 30, cooldown: 3, aoe: { shape: "burst", size: 2 }, ...sp });

// ---------- Monk ----------
mk("k_palm", "Palm Strike", "A focused strike (130%) with 15% stun. Builds chi.", 2, [1, 1], "enemy", [wd(1.4, 1.2), st("stunned", { chance: 0.15, dur: 1 })], { resGain: 1 });
mk("k_flurry", "Flurry of Blows", "Four rapid strikes. Costs 2 chi.", 3, [1, 1], "enemy", [wd(0.65, 0.6), wd(0.65, 0.6), wd(0.65, 0.6), wd(0.65, 0.6)], { cost: 2 });
mk("k_dragon", "Dragon Kick", "Powerful kick that knocks the target back 2 tiles. Costs 2 chi.", 3, [1, 1], "enemy", [wd(1.7, 1.4), { t: "push", dist: 2 }], { cost: 2 });
mk("k_chiblast", "Chi Blast", "Ranged burst of holy energy. Costs 3 chi.", 3, [2, 5], "enemy", [sd(8, "spi", 1.6, "holy")], { cost: 3 });
mk("k_counter", "Counter Stance", "Retaliate against melee attackers. Costs 1 chi.", 2, [0, 0], "self", [], { cost: 1, self: [st("counter", { dur: 2 })] });
mk("k_deflect", "Deflecting Palm", "Guard: -35% damage taken.", 1, [0, 0], "self", [], { self: [st("guard", { dur: 2 })] });
mk("k_meditate", "Meditate", "Heal yourself, cleanse damage-over-time and gain 2 chi.", 2, [0, 0], "self", [], { self: [heal(8, "spi", 1.4), { t: "cleanse", kind: "dot" }, { t: "res", amount: 2 }] });
mk("k_ironbody", "Iron Body", "Gain Iron Skin. Costs 2 chi.", 2, [0, 0], "self", [], { cost: 2, self: [st("ironskin", { dur: 3 })] });
mk("k_leap", "Leaping Strike", "Leap 2-5 tiles to strike a foe.", 3, [2, 5], "enemy", [wd(1.1, 1.0)], { pre: "dash", cooldown: 2, resGain: 1 });
mk("k_pressure", "Pressure Point", "Strike a nerve: silenced and weakened. Costs 1 chi.", 2, [1, 1], "enemy", [wd(0.7, 0.8), st("silenced", { dur: 2 }), st("weakened", { dur: 3 })], { cost: 1 });
mk("k_windstep", "Wind Step", "Dash 1-4 tiles and gain evasion.", 1, [1, 4], "tile", [], { pre: "blink", cooldown: 3, los: false, self: [st("evasive", { dur: 2 })] });
mk("k_whirlkick", "Whirlwind Kick", "Kick all adjacent foes away. Costs 2 chi.", 3, [0, 0], "self", [wd(1.0, 0.9), { t: "push", dist: 1 }], { cost: 2, aoe: { shape: "burst", size: 1 } });

// ---------- Enemy abilities ----------
mk("e_stab", "Dirty Stab", "A cheap shot that causes bleeding.", 2, [1, 1], "enemy", [wd(1, 0.8), st("bleeding", { dur: 3, power: 3 })], { cooldown: 2 });
mk("e_poisonarrow", "Poison Arrow", "Poisoned shot.", 2, [2, -1], "enemy", [wd(0.9, 0.8), st("poisoned", { dur: 3, power: 3 })], { cooldown: 2 });
mk("e_pounce", "Pounce", "Leap upon a foe.", 3, [2, 4], "enemy", [wd(1.2, 1.0), st("bleeding", { chance: 0.5, dur: 3, power: 3 })], { pre: "dash", cooldown: 3, los: true });
mk("e_smash", "Crushing Smash", "Heavy blow that knocks back and may stun.", 3, [1, 1], "enemy", [wd(1.5, 1.3), { t: "push", dist: 1 }, st("stunned", { chance: 0.3, dur: 1 })], { cooldown: 3 });
mk("e_enrage", "Enrage", "Fly into a berserk fury.", 1, [0, 0], "self", [], { cooldown: 5, self: [st("berserk", { dur: 3 })] });
mk("e_shadowbolt", "Shadow Bolt", "Shadow damage and a curse.", 2, [2, 5], "enemy", [sd(7, "int", 1.3, "shadow"), st("cursed", { chance: 0.5, dur: 3 })], { ...sp });
mk("e_fireball", "Fire Bolt", "Fire damage in a small area.", 3, [2, 5], "enemy", [sd(6, "int", 1.2, "fire")], { cooldown: 2, aoe: { shape: "burst", size: 1 }, ...sp });
mk("e_flameburst", "Flame Burst", "Erupt in flames, burning adjacent foes.", 3, [0, 0], "self", [sd(5, "int", 1.0, "fire"), st("burning", { dur: 3, power: 4 })], { cooldown: 2, aoe: { shape: "burst", size: 1 } });
mk("e_heal", "Mend", "Heal an ally.", 2, [0, 5], "ally", [heal(10, "spi", 1.3)], { cooldown: 1, ...sp });
mk("e_smite", "Dark Rebuke", "Shadow bolt.", 2, [1, 5], "enemy", [sd(6, "spi", 1.2, "shadow")], { ...sp });
mk("e_slam", "Ground Slam", "Slam the ground, damaging and stunning those nearby.", 3, [0, 0], "self", [wd(1.2, 1.0), st("stunned", { chance: 0.5, dur: 1 })], { cooldown: 3, aoe: { shape: "burst", size: 2 } });
mk("e_roar", "Terrifying Roar", "Weaken nearby foes.", 2, [0, 0], "self", [st("weakened", { dur: 3 })], { cooldown: 4, aoe: { shape: "burst", size: 3 } });
mk("e_icebolt", "Frost Shard", "Ice bolt that chills.", 2, [2, 5], "enemy", [sd(6, "int", 1.2, "ice"), st("chilled", { dur: 2 })], { ...sp });
mk("e_quake", "Stone Fist", "Crushing fist; knocks back.", 3, [1, 1], "enemy", [wd(1.5, 1.2), { t: "push", dist: 2 }], { cooldown: 3 });
