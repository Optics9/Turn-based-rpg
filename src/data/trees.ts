import type { AbilityPatch, ClassId, Effect, Mods, TalentNode, TalentTree } from "../engine/types";
import { ABILITIES } from "./abilities";

type Passive = [string, Mods];
type Patch = [string, string, AbilityPatch];
interface Branch {
  name: string;
  abilities: [string, string, string, string];
  passives: [Passive, Passive, Passive, Passive];
  patches: [Patch, Patch, Patch];
  keystone: Passive;
}
interface Spec {
  branches: [Branch, Branch, Branch];
  links: [Passive, Passive, Passive, Passive];
}

const wh = (m: number): Effect => ({ t: "damage", power: 0, weapon: true, wmult: m, type: "weapon", scale: ["weapon", m] });

const SPECS: Record<ClassId, Spec> = {
  warrior: {
    branches: [
      { name: "Guardian", abilities: ["w_taunt", "w_shieldwall", "w_guard", "w_laststand"],
        passives: [["Toughness", { hpPct: 0.06, stats: { vit: 2 } }], ["Plate Training", { armor: 4 }], ["Stalwart", { resist: { slash: 6, pierce: 6, blunt: 6 }, stats: { vit: 2 } }], ["Immovable", { takenPct: -0.05, hpPct: 0.05 }]],
        patches: [["Piercing Challenge", "w_taunt", { aoeSize: 1 }], ["Fortified Wall", "w_shieldwall", { ap: -1 }], ["Deep Reserves", "w_laststand", { cooldown: -2, powerPct: 0.2 }]],
        keystone: ["Unbreakable", { armor: 12, hpPct: 0.15, dealtPct: -0.1 }] },
      { name: "Berserker", abilities: ["w_cleave", "w_rend", "w_whirlwind", "w_execute"],
        passives: [["Brute Strength", { stats: { str: 3 } }], ["Savage Blows", { dealtPhysPct: 0.05, crit: 3 }], ["Bloodthirst", { lifesteal: 0.03 }], ["Fury", { dealtPct: 0.05, crit: 4 }]],
        patches: [["Wide Cleave", "w_cleave", { aoeSize: 1 }], ["Deep Wounds", "w_rend", { powerPct: 0.25 }], ["Executioner", "w_execute", { cooldown: -1, powerPct: 0.15 }]],
        keystone: ["Reckless Fury", { dealtPct: 0.25, takenPct: 0.15, armor: -6 }] },
      { name: "Vanguard", abilities: ["w_charge", "w_bash", "w_warcry", "w_hamstring"],
        passives: [["Athletics", { evasion: 4, stats: { spd: 2 } }], ["Shield Mastery", { armor: 3, stats: { str: 2 } }], ["Commander", { dealtPct: 0.04, accuracy: 4 }], ["Tactician", { init: 3, accuracy: 4 }]],
        patches: [["Long Charge", "w_charge", { rangeMax: 2 }], ["Heavy Bash", "w_bash", { powerPct: 0.3, cooldown: -1 }], ["Rallying Cry", "w_warcry", { aoeSize: 1, ap: -1 }]],
        keystone: ["Warlord", { ap: 1, armor: -5, hpPct: -0.05 }] },
    ],
    links: [["Weapon Drills", { accuracy: 4, stats: { str: 1 } }], ["Battle Hardened", { hpPct: 0.04, crit: 2 }], ["Veteran", { armor: 3, dealtPct: 0.03 }], ["Iron Will", { resMax: 10, stats: { vit: 1 } }]],
  },
  rogue: {
    branches: [
      { name: "Assassin", abilities: ["r_vanish", "r_ambush", "r_eviscerate", "r_shadowstep"],
        passives: [["Quick Hands", { stats: { dex: 3 } }], ["Killer Instinct", { crit: 5 }], ["Backstabber", { dealtPhysPct: 0.05, crit: 3 }], ["Cold Blooded", { critMult: 0.15 }]],
        patches: [["Deadly Ambush", "r_ambush", { powerPct: 0.25 }], ["Merciless", "r_eviscerate", { cost: -10 }], ["Lightstep", "r_shadowstep", { cooldown: -1, rangeMax: 1 }]],
        keystone: ["Death's Hand", { critMult: 0.4, crit: 10, hpPct: -0.12 }] },
      { name: "Duelist", abilities: ["r_riposte", "r_flurry", "r_cripple", "r_dance"],
        passives: [["Nimble", { evasion: 5 }], ["Footwork", { stats: { dex: 2, spd: 1 } }], ["Parry Training", { evasion: 4, armor: 2 }], ["Showman", { accuracy: 6, dealtPct: 0.03 }]],
        patches: [["Counter Mastery", "r_riposte", { ap: -1 }], ["Whirling Blades", "r_flurry", { powerPct: 0.2 }], ["Graceful", "r_dance", { cost: -10 }]],
        keystone: ["Untouchable", { evasion: 20, armor: -6, takenPct: 0.05 }] },
      { name: "Venomancer", abilities: ["r_envenom", "r_smoke", "r_lethal", "r_caltrops"],
        passives: [["Toxicology", { stats: { dex: 2 }, dealtPct: 0.02 }], ["Resilient Gut", { resist: { shadow: 10 }, hpPct: 0.04 }], ["Venom Coat", { dealtPct: 0.03 }], ["Plague Doctor", { stats: { dex: 2 }, accuracy: 4 }]],
        patches: [["Potent Venom", "r_envenom", { powerPct: 0.2 }], ["Thick Smoke", "r_smoke", { aoeSize: 1 }], ["Barbed", "r_caltrops", { powerPct: 0.4 }]],
        keystone: ["Master Poisoner", { dealtPct: 0.2, hpPct: -0.1 }] },
    ],
    links: [["Street Smarts", { init: 3, evasion: 3 }], ["Adrenaline", { resRegen: 5 }], ["Opportunist", { crit: 3, accuracy: 3 }], ["Shadow Veil", { evasion: 4, resist: { shadow: 8 } }]],
  },
  ranger: {
    branches: [
      { name: "Marksman", abilities: ["g_aimed", "g_pierce", "g_headshot", "g_steady"],
        passives: [["Keen Eye", { accuracy: 6 }], ["Steady Hands", { stats: { dex: 3 } }], ["Deadeye", { crit: 5, dealtPhysPct: 0.04 }], ["Predator", { critMult: 0.15 }]],
        patches: [["Sharpened Tips", "g_aimed", { powerPct: 0.2 }], ["Long Pierce", "g_pierce", { cost: -10 }], ["Executioner's Aim", "g_headshot", { cooldown: -1 }]],
        keystone: ["Sniper's Perch", { accuracy: 10, crit: 8, evasion: -8 }] },
      { name: "Trapper", abilities: ["g_mark", "g_snare", "g_explosive", "g_net"],
        passives: [["Camouflage", { evasion: 4 }], ["Craftsman", { stats: { int: 1, dex: 2 } }], ["Pyrotechnics", { dealtMagicPct: 0.08 }], ["Survivalist", { hpPct: 0.06 }]],
        patches: [["Far Mark", "g_mark", { rangeMax: 2 }], ["Big Bang", "g_explosive", { powerPct: 0.25 }], ["Wide Nets", "g_net", { aoeSize: 1 }]],
        keystone: ["Master Trapper", { dealtPct: 0.1, resRegen: 5 }] },
      { name: "Skirmisher", abilities: ["g_overwatch", "g_quick", "g_disengage", "g_rain"],
        passives: [["Fleet", { stats: { spd: 2 } }], ["Light Footed", { evasion: 5 }], ["Fluid Motion", { stats: { dex: 2 }, accuracy: 3 }], ["Second Wind", { resRegen: 5 }]],
        patches: [["Hair Trigger", "g_overwatch", { ap: -1 }], ["Triple Tap", "g_quick", { addEffects: [wh(0.6)] }], ["Volley", "g_rain", { aoeSize: 1 }]],
        keystone: ["Wind Walker", { ap: 1, accuracy: -5, hpPct: -0.08 }] },
    ],
    links: [["Woodcraft", { stats: { dex: 1, vit: 1 } }], ["Quiver Drills", { resRegen: 3, accuracy: 3 }], ["Wild Instinct", { crit: 3, init: 2 }], ["Thick Hide", { armor: 3, hpPct: 0.03 }]],
  },
  mage: {
    branches: [
      { name: "Pyromancer", abilities: ["m_fireball", "m_ignite", "m_flamewave", "m_meteor"],
        passives: [["Fire Affinity", { stats: { int: 3 } }], ["Ember Heart", { resist: { fire: 20 } }], ["Combustion", { dealtMagicPct: 0.06 }], ["Inferno", { crit: 4, dealtMagicPct: 0.04 }]],
        patches: [["Hotter Flames", "m_fireball", { powerPct: 0.15 }], ["Searing", "m_ignite", { powerPct: 0.3 }], ["Falling Star", "m_meteor", { cooldown: -1 }]],
        keystone: ["Living Flame", { dealtMagicPct: 0.25, hpPct: -0.15 }] },
      { name: "Cryomancer", abilities: ["m_frostbolt", "m_nova", "m_lance", "m_blizzard"],
        passives: [["Cold Mind", { stats: { int: 3 } }], ["Rime Ward", { resist: { ice: 20 }, armor: 2 }], ["Brittle Frost", { dealtMagicPct: 0.06 }], ["Permafrost", { stats: { int: 2, spi: 2 } }]],
        patches: [["Chilling Bolt", "m_frostbolt", { cost: -8 }], ["Deep Freeze", "m_nova", { aoeSize: 1 }], ["Shatter", "m_lance", { powerPct: 0.25 }]],
        keystone: ["Absolute Zero", { dealtMagicPct: 0.15, resMax: 20, resRegen: 3 }] },
      { name: "Stormcaller", abilities: ["m_bolt", "m_chain", "m_downpour", "m_blink"],
        passives: [["Static Charge", { stats: { int: 3 } }], ["Grounded", { resist: { lightning: 20 } }], ["Conductivity", { dealtMagicPct: 0.06 }], ["Tempest", { init: 3, stats: { spd: 2 } }]],
        patches: [["Storm Surge", "m_bolt", { powerPct: 0.25 }], ["Forked Lightning", "m_chain", { aoeSize: 2 }], ["Heavy Rain", "m_downpour", { aoeSize: 1 }]],
        keystone: ["Tempest Lord", { ap: 1, resMax: -20, hpPct: -0.1 }] },
    ],
    links: [["Arcane Study", { stats: { int: 2 } }], ["Mana Well", { resMax: 20 }], ["Meditation", { resRegen: 3 }], ["Spell Penetration", { dealtMagicPct: 0.04 }]],
  },
  cleric: {
    branches: [
      { name: "Healer", abilities: ["c_heal", "c_massheal", "c_renew", "c_resurrect"],
        passives: [["Devotion", { stats: { spi: 3 } }], ["Healing Hands", { healPct: 0.08 }], ["Pious", { hpPct: 0.05, resRegen: 3 }], ["Beacon", { healPct: 0.1 }]],
        patches: [["Greater Heal", "c_heal", { powerPct: 0.25 }], ["Wider Rain", "c_massheal", { aoeSize: 1 }], ["Swift Renewal", "c_renew", { ap: -1 }]],
        keystone: ["Font of Life", { healPct: 0.25, dealtMagicPct: -0.2 }] },
      { name: "Templar", abilities: ["c_smite", "c_nova", "c_judgment", "c_wrath"],
        passives: [["Zeal", { stats: { spi: 3 } }], ["Holy Armor", { armor: 4, resist: { shadow: 10 } }], ["Righteous", { dealtMagicPct: 0.06 }], ["Crusader", { dealtPct: 0.04, hpPct: 0.04 }]],
        patches: [["Searing Light", "c_smite", { powerPct: 0.25 }], ["Radiant Nova", "c_nova", { aoeSize: 1 }], ["Final Verdict", "c_judgment", { cooldown: -1 }]],
        keystone: ["Avenging Angel", { dealtMagicPct: 0.2, healPct: -0.2, crit: 5 }] },
      { name: "Warden", abilities: ["c_aegis", "c_bless", "c_cleanse", "c_sanctuary"],
        passives: [["Ward", { resist: { fire: 6, ice: 6, lightning: 6, holy: 6, shadow: 6 } }], ["Serene", { stats: { spi: 2, vit: 2 } }], ["Bastion", { armor: 3, hpPct: 0.04 }], ["Providence", { resRegen: 3, init: 2 }]],
        patches: [["Heavy Aegis", "c_aegis", { powerPct: 0.3 }], ["Mass Blessing", "c_bless", { aoeSize: 1 }], ["Quick Cleanse", "c_cleanse", { cost: -5 }]],
        keystone: ["Aegis of Faith", { takenPct: -0.1, hpPct: 0.1, dealtMagicPct: -0.1 }] },
    ],
    links: [["Prayer", { resMax: 15, stats: { spi: 1 } }], ["Mercy", { healPct: 0.05 }], ["Fortitude", { hpPct: 0.04, armor: 2 }], ["Clarity", { resRegen: 3, accuracy: 3 }]],
  },
  monk: {
    branches: [
      { name: "Striker", abilities: ["k_palm", "k_flurry", "k_dragon", "k_chiblast"],
        passives: [["Iron Knuckles", { stats: { dex: 3 } }], ["Conditioning", { hpPct: 0.05, stats: { vit: 2 } }], ["Rapid Strikes", { dealtPhysPct: 0.05, crit: 3 }], ["Harmony", { stats: { spi: 3 } }]],
        patches: [["Stronger Palm", "k_palm", { powerPct: 0.2 }], ["Furious Flurry", "k_flurry", { cost: -1 }], ["Thunder Kick", "k_dragon", { powerPct: 0.25 }]],
        keystone: ["Ten Thousand Fists", { dealtPhysPct: 0.2, armor: -6 }] },
      { name: "Stillness", abilities: ["k_counter", "k_deflect", "k_meditate", "k_ironbody"],
        passives: [["Serenity", { stats: { spi: 3 } }], ["Hardened Body", { armor: 3, resist: { blunt: 8, slash: 8, pierce: 8 } }], ["Inner Peace", { healPct: 0.1, stats: { vit: 2 } }], ["Mindfulness", { evasion: 5, hpPct: 0.04 }]],
        patches: [["Perfect Counter", "k_counter", { cost: -1 }], ["Deep Breath", "k_meditate", { powerPct: 0.35 }], ["Diamond Skin", "k_ironbody", { ap: -1 }]],
        keystone: ["Still Waters", { takenPct: -0.12, dealtPct: -0.1, evasion: 8 }] },
      { name: "Wind", abilities: ["k_leap", "k_pressure", "k_windstep", "k_whirlkick"],
        passives: [["Light Step", { stats: { spd: 2 } }], ["Gale", { evasion: 5 }], ["Tailwind", { stats: { dex: 2 }, accuracy: 4 }], ["Second Breath", { hpPct: 0.04, init: 3 }]],
        patches: [["Soaring Leap", "k_leap", { rangeMax: 2 }], ["Nerve Strike", "k_pressure", { cost: -1 }], ["Cyclone", "k_whirlkick", { aoeSize: 1 }]],
        keystone: ["Windrider", { ap: 1, armor: -5, hpPct: -0.08 }] },
    ],
    links: [["Chi Flow", { resMax: 1 }], ["Discipline", { stats: { vit: 2, spi: 1 } }], ["Focus", { accuracy: 5 }], ["Enlightenment", { dealtPct: 0.04, crit: 3 }]],
  },
};

/** Human-readable text for a set of modifiers. */
export function describeMods(m: Mods): string {
  const out: string[] = [];
  const pct = (v: number) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`;
  const num = (v: number) => `${v > 0 ? "+" : ""}${v}`;
  for (const [k, v] of Object.entries(m.stats ?? {})) out.push(`${num(v as number)} ${k.toUpperCase()}`);
  if (m.hpPct) out.push(`${pct(m.hpPct)} max HP`);
  if (m.armor) out.push(`${num(m.armor)} armor`);
  if (m.evasion) out.push(`${num(m.evasion)} evasion`);
  if (m.accuracy) out.push(`${num(m.accuracy)} accuracy`);
  if (m.crit) out.push(`${num(m.crit)}% crit`);
  if (m.critMult) out.push(`${pct(m.critMult)} crit damage`);
  if (m.ap) out.push(`${num(m.ap)} AP per turn`);
  for (const [k, v] of Object.entries(m.resist ?? {})) out.push(`${num(v as number)}% ${k} resist`);
  if (m.dealtPct) out.push(`${pct(m.dealtPct)} damage`);
  if (m.dealtPhysPct) out.push(`${pct(m.dealtPhysPct)} physical damage`);
  if (m.dealtMagicPct) out.push(`${pct(m.dealtMagicPct)} magic damage`);
  if (m.takenPct) out.push(`${pct(m.takenPct)} damage taken`);
  if (m.healPct) out.push(`${pct(m.healPct)} healing`);
  if (m.lifesteal) out.push(`${pct(m.lifesteal)} lifesteal`);
  if (m.resMax) out.push(`${num(m.resMax)} max resource`);
  if (m.resRegen) out.push(`${num(m.resRegen)} resource regen`);
  if (m.init) out.push(`${num(m.init)} initiative`);
  return out.join(", ");
}

export function describePatch(abilityId: string, p: AbilityPatch): string {
  const out: string[] = [];
  if (p.ap) out.push(`${p.ap > 0 ? "+" : ""}${p.ap} AP`);
  if (p.cost) out.push(`${p.cost > 0 ? "+" : ""}${p.cost} resource cost`);
  if (p.cooldown) out.push(`${p.cooldown > 0 ? "+" : ""}${p.cooldown} cooldown`);
  if (p.rangeMax) out.push(`+${p.rangeMax} range`);
  if (p.aoeSize) out.push(`+${p.aoeSize} area size`);
  if (p.powerPct) out.push(`+${Math.round(p.powerPct * 100)}% power`);
  if (p.addEffects) out.push(`an extra hit`);
  return `${ABILITIES[abilityId]?.name ?? abilityId}: ${out.join(", ")}`;
}

function build(classId: ClassId, spec: Spec): TalentTree {
  const nodes: TalentNode[] = [];
  const id = (l: string) => `${classId}.${l}`;
  const add = (n: Omit<TalentNode, "id" | "links"> & { local: string; links: string[] }) => {
    nodes.push({ ...n, id: id(n.local), links: n.links.map(id) });
  };
  const L = "abc";
  spec.branches.forEach((b, bi) => {
    const x = bi * 5;
    const p = (i: number): Passive => b.passives[i]!;
    const abil = (i: number) => ABILITIES[b.abilities[i]!]!;
    const pas = (local: string, links: string[], i: number, px: number, py: number, entry = false) =>
      add({ local, links, type: "passive", name: p(i)[0], desc: describeMods(p(i)[1]), mods: p(i)[1], pos: { x: px, y: py }, entry });
    const abn = (local: string, links: string[], i: number, py: number) =>
      add({ local, links, type: "ability", name: abil(i).name, desc: abil(i).desc, grants: [abil(i).id], pos: { x, y: py } });
    const mod = (local: string, links: string[], i: number, px: number, py: number) => {
      const [name, ab, patch] = b.patches[i]!;
      add({ local, links, type: "mod", name, desc: describePatch(ab, patch), patch: { ability: ab, p: patch }, pos: { x: px, y: py } });
    };
    const c = L[bi]!;
    pas(`${c}0`, [`${c}1`], 0, x, 0, true);
    abn(`${c}1`, [`${c}0`, `${c}2`, `${c}3`], 0, 1);
    pas(`${c}2`, [`${c}1`, `${c}4`], 1, x - 1, 2);
    mod(`${c}3`, [`${c}1`, `${c}4`], 0, x + 1, 2);
    abn(`${c}4`, [`${c}2`, `${c}3`, `${c}5`, `${c}6`], 1, 3);
    pas(`${c}5`, [`${c}4`, `${c}7`], 2, x - 1, 4);
    mod(`${c}6`, [`${c}4`, `${c}7`], 1, x + 1, 4);
    abn(`${c}7`, [`${c}5`, `${c}6`, `${c}8`, `${c}9`], 2, 5);
    pas(`${c}8`, [`${c}7`, `${c}10`], 3, x - 1, 6);
    mod(`${c}9`, [`${c}7`, `${c}10`], 2, x + 1, 6);
    abn(`${c}10`, [`${c}8`, `${c}9`, `${c}11`], 3, 7);
    add({ local: `${c}11`, links: [`${c}10`], type: "keystone", name: b.keystone[0], desc: describeMods(b.keystone[1]), mods: b.keystone[1], pos: { x, y: 8.2 } });
  });
  const link = (local: string, a: string, b: string, i: number, px: number, py: number) =>
    add({ local, links: [a, b], type: "link", name: spec.links[i]![0], desc: describeMods(spec.links[i]![1]), mods: spec.links[i]![1], pos: { x: px, y: py } });
  link("ab1", "a4", "b4", 0, 2.5, 3);
  link("bc1", "b4", "c4", 1, 7.5, 3);
  link("ab2", "a7", "b7", 2, 2.5, 5);
  link("bc2", "b7", "c7", 3, 7.5, 5);
  // make links symmetric
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) for (const l of n.links) {
    const o = byId.get(l);
    if (o && !o.links.includes(n.id)) o.links.push(n.id);
  }
  return { classId, nodes };
}

export const TREES: Record<ClassId, TalentTree> = Object.fromEntries((Object.keys(SPECS) as ClassId[]).map((c) => [c, build(c, SPECS[c])])) as Record<ClassId, TalentTree>;
export const BRANCH_NAMES: Record<ClassId, string[]> = Object.fromEntries((Object.keys(SPECS) as ClassId[]).map((c) => [c, SPECS[c].branches.map((b) => b.name)])) as Record<ClassId, string[]>;
