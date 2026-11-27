import { ARMORS, TRINKETS, WEAPONS, armorsFor, weaponsFor } from "../data/equipment";
import { CLASSES } from "../data/classes";
import { BRANCH_NAMES, TREES } from "../data/trees";
import { presetBuild } from "../engine/talents/talents";
import { CLASS_IDS, ClassId, Difficulty } from "../engine/types";
import { defaultEquipment } from "../engine/units/unit";
import { DEFAULT_PARTY_CLASSES, ENCOUNTERS, MAPS, PartyMember, defaultParty } from "../sandbox/scenarios";
import { simulate } from "../sandbox/sim";
import { BattleOptions } from "./battleUI";
import { clear, h } from "./dom";
import { openTalentEditor } from "./talentUI";

export interface SetupState {
  party: PartyMember[];
  encounter: string;
  map: string;
  seed: number;
  enemyDiff: Difficulty;
  heroDiff: Difficulty;
  autoHeroes: boolean;
}

export function initialSetup(): SetupState {
  return { party: defaultParty(10), encounter: "goblins", map: "clearing", seed: 1, enemyDiff: "normal", heroDiff: "normal", autoHeroes: false };
}

export function renderSetup(root: HTMLElement, st: SetupState, start: (s: SetupState, o: BattleOptions) => void): void {
  clear(root);
  const rerender = () => renderSetup(root, st, start);
  const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

  const slot = (m: PartyMember, i: number) => {
    const eq = { ...defaultEquipment(m.classId, m.level), ...Object.fromEntries(Object.entries({ weaponId: m.weaponId, armorId: m.armorId, trinketId: m.trinketId }).filter(([, v]) => v)) };
    const cd = CLASSES[m.classId];
    return h(
      "div",
      { class: "slot", style: { borderColor: cd.color } },
      h("div", { class: "slothead" }, h("b", { style: { color: cd.color } }, `Hero ${i + 1}`), h("small", {}, cd.role)),
      h("label", {}, "Class", h("select", { onchange: (e: Event) => { const c = (e.target as HTMLSelectElement).value as ClassId; st.party[i] = { classId: c, level: m.level, talents: presetBuild(c, 0, m.level) }; rerender(); } }, ...CLASS_IDS.map((c) => h("option", { value: c, selected: c === m.classId }, cap(c))))),
      h("label", {}, "Level", h("input", { type: "number", min: 1, max: 30, value: m.level, onchange: (e: Event) => { const v = Math.max(1, Math.min(30, Number((e.target as HTMLInputElement).value) || 1)); m.level = v; m.talents = m.talents.slice(0, v); if (!m.weaponId) delete m.weaponId; rerender(); } })),
      h("label", {}, "Weapon", h("select", { onchange: (e: Event) => { m.weaponId = (e.target as HTMLSelectElement).value; rerender(); } }, ...weaponsFor(m.classId).map((w) => h("option", { value: w.id, selected: w.id === eq.weaponId }, `${w.name} (${w.type}, ${w.dmg} dmg, rng ${w.range})`)))),
      h("label", {}, "Armor", h("select", { onchange: (e: Event) => { m.armorId = (e.target as HTMLSelectElement).value; rerender(); } }, ...armorsFor(m.classId).map((a) => h("option", { value: a.id, selected: a.id === eq.armorId }, `${a.name} (${a.armor} armor, ${a.evasion} eva)`)))),
      h("label", {}, "Trinket", h("select", { onchange: (e: Event) => { m.trinketId = (e.target as HTMLSelectElement).value; rerender(); } }, ...Object.values(TRINKETS).map((t) => h("option", { value: t.id, selected: t.id === eq.trinketId }, t.name)))),
      h("div", { class: "talentrow" }, h("span", {}, `Talents: ${m.talents.length}/${m.level}`), h("button", { onclick: () => openTalentEditor(root, m.classId, m.level, m.talents, (ids) => { m.talents = ids; }) }, "Edit talent tree")),
      h("div", { class: "presets" }, "Quick build: ", ...BRANCH_NAMES[m.classId].map((name, bi) => h("button", { onclick: () => { m.talents = presetBuild(m.classId, bi, m.level); rerender(); } }, name))),
      h("div", { class: "abilist" }, "Abilities: ", (() => { const names = m.talents.flatMap((id) => TREES[m.classId].nodes.find((n) => n.id === id)?.grants ?? []); return names.length ? `${names.length} unlocked` : "none (basic attack & defend only)"; })()),
    );
  };

  const resultsEl = h("div", { class: "simresults" });
  const nInput = h("input", { type: "number", min: 5, max: 300, value: 30 });
  const runSim = (all: boolean) => {
    clear(resultsEl);
    resultsEl.append(h("div", {}, "Running…"));
    const n = Math.max(5, Math.min(300, Number(nInput.value) || 30));
    const encs = all ? ENCOUNTERS : ENCOUNTERS.filter((e) => e.id === st.encounter);
    const rows: HTMLElement[] = [];
    let i = 0;
    const step = () => {
      if (i >= encs.length) {
        clear(resultsEl);
        resultsEl.append(h("table", {}, h("tr", {}, ...["Encounter", "Win %", "Avg rounds", "Heroes alive", "HP left"].map((x) => h("th", {}, x))), ...rows));
        return;
      }
      const enc = encs[i++]!;
      const r = simulate({ map: enc.map, party: st.party, encounter: enc.id }, n, st.heroDiff, st.enemyDiff);
      rows.push(h("tr", {}, h("td", {}, enc.name), h("td", {}, `${Math.round(r.winRate * 100)}%`), h("td", {}, r.avgRounds.toFixed(1)), h("td", {}, r.avgHeroSurvivors.toFixed(1)), h("td", {}, `${Math.round(r.avgHeroHpLeftPct * 100)}%`)));
      setTimeout(step, 10);
    };
    setTimeout(step, 10);
  };

  const diffSel = (label: string, get: () => Difficulty, set: (d: Difficulty) => void) =>
    h("label", {}, label, h("select", { onchange: (e: Event) => set((e.target as HTMLSelectElement).value as Difficulty) }, ...(["easy", "normal", "hard"] as Difficulty[]).map((d) => h("option", { value: d, selected: d === get() }, cap(d)))));
  const enc = ENCOUNTERS.find((e) => e.id === st.encounter)!;

  root.append(
    h(
      "div",
      { class: "setup" },
      h("h1", {}, "Tactics Sandbox"),
      h("p", { class: "muted" }, "Build a party of four, pick an encounter and difficulty, then fight it yourself or let the AI play. Each hero's abilities come from their talent tree."),
      h("div", { class: "slots" }, ...st.party.map(slot)),
      h(
        "div",
        { class: "controls" },
        h("label", {}, "Encounter", h("select", { onchange: (e: Event) => { st.encounter = (e.target as HTMLSelectElement).value; st.map = ENCOUNTERS.find((x) => x.id === st.encounter)!.map; rerender(); } }, ...ENCOUNTERS.map((x) => h("option", { value: x.id, selected: x.id === st.encounter }, x.name)))),
        h("label", {}, "Map", h("select", { onchange: (e: Event) => { st.map = (e.target as HTMLSelectElement).value; rerender(); } }, ...Object.values(MAPS).map((m) => h("option", { value: m.id, selected: m.id === st.map }, m.name)))),
        diffSel("Enemy difficulty", () => st.enemyDiff, (d) => { st.enemyDiff = d; }),
        diffSel("Hero AI (auto-play / sim)", () => st.heroDiff, (d) => { st.heroDiff = d; }),
        h("label", {}, "Seed", h("input", { type: "number", value: st.seed, onchange: (e: Event) => { st.seed = Number((e.target as HTMLInputElement).value) || 1; } })),
        h("label", { class: "chk" }, h("input", { type: "checkbox", checked: st.autoHeroes, onchange: (e: Event) => { st.autoHeroes = (e.target as HTMLInputElement).checked; } }), "Auto-play my heroes"),
      ),
      h("p", { class: "muted" }, `${enc.desc} Enemies: ${enc.enemies.map((e) => `${e.n}× ${e.id.replace("_", " ")}`).join(", ")}. Map: ${MAPS[st.map]!.desc}`),
      h("div", { class: "startrow" }, h("button", { class: "primary", onclick: () => start(st, { autoHeroes: st.autoHeroes, enemyDiff: st.enemyDiff, heroDiff: st.heroDiff }) }, "Start battle")),
      h("details", { open: true }, h("summary", {}, "Balance simulator"), h("div", { class: "simbar" }, "Battles per encounter: ", nInput, h("button", { onclick: () => runSim(false) }, "Simulate selected"), h("button", { onclick: () => runSim(true) }, "Simulate all encounters")), resultsEl),
    ),
  );
  void DEFAULT_PARTY_CLASSES;
  void WEAPONS;
  void ARMORS;
}
