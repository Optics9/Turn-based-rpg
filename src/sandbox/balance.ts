import { TUNING } from "../data/tuning";
import type { Difficulty } from "../engine/types";
import { CLASS_IDS } from "../engine/types";
import { BRANCH_NAMES } from "../data/trees";
import { ENCOUNTERS, PartyMember, defaultParty } from "./scenarios";
import { simulate } from "./sim";
import { presetBuild } from "../engine/talents/talents";

Object.assign(TUNING, JSON.parse(process.env.TUNE ?? "{}")); // e.g. TUNE='{"meleePower":1.15}'
const arg = process.argv.slice(2);
const mode = arg[0] ?? "curve";
const N = Number(arg[1] ?? 40);

const avgWin = (party: PartyMember[], hd: Difficulty, ed: Difficulty, encs = ENCOUNTERS, n = N) => {
  let w = 0, r = 0, hp = 0;
  for (const e of encs) {
    const s = simulate({ map: e.map, party, encounter: e.id }, n, hd, ed);
    w += s.winRate; r += s.avgRounds; hp += s.avgHeroHpLeftPct;
  }
  return { win: w / encs.length, rounds: r / encs.length, hp: hp / encs.length };
};
const pct = (x: number) => `${(x * 100).toFixed(0)}%`.padStart(4);

if (mode === "curve") {
  console.log("Default party (warrior/cleric/ranger/mage), hero AI normal. avg win% over all encounters");
  console.log("level".padEnd(6), "easy".padStart(6), "normal".padStart(7), "hard".padStart(6), " rounds(n)");
  for (const lv of [1, 3, 5, 10, 15, 20, 25, 30]) {
    const row = (["easy", "normal", "hard"] as Difficulty[]).map((d) => avgWin(defaultParty(lv), "normal", d));
    console.log(String(lv).padEnd(6), pct(row[0]!.win).padStart(6), pct(row[1]!.win).padStart(7), pct(row[2]!.win).padStart(6), "  ", row[1]!.rounds.toFixed(1));
  }
}
if (mode === "enc") {
  const lv = Number(arg[2] ?? 10);
  const ed = (arg[3] ?? "normal") as Difficulty;
  for (const e of ENCOUNTERS) {
    const s = simulate({ map: e.map, party: defaultParty(lv), encounter: e.id }, N, "normal", ed);
    console.log(e.name.padEnd(18), pct(s.winRate), s.avgRounds.toFixed(1).padStart(5), s.avgHeroSurvivors.toFixed(1), pct(s.avgHeroHpLeftPct));
  }
}
if (mode === "branches") {
  const lv = Number(arg[2] ?? 12);
  const ed = (arg[3] ?? "normal") as Difficulty;
  console.log(`Mono-party (4x same class+branch), level ${lv}, enemy ${ed}`);
  for (const c of CLASS_IDS)
    for (let b = 0; b < 3; b++) {
      const party: PartyMember[] = Array.from({ length: 4 }, () => ({ classId: c, level: lv, talents: presetBuild(c, b, lv) }));
      const r = avgWin(party, "normal", ed);
      console.log(`${c.padEnd(8)} ${BRANCH_NAMES[c][b]!.padEnd(11)} win ${pct(r.win)}  rounds ${r.rounds.toFixed(1)}  hp ${pct(r.hp)}`);
    }
}

if (mode === "swap") {
  // One candidate (class + branch) plus three fixed teammates: marginal contribution in a balanced team.
  const lv = Number(arg[2] ?? 12);
  const ed = (arg[3] ?? "normal") as Difficulty;
  const only = arg[4]; // optional class filter
  const fixed = (l: number): PartyMember[] => [
    { classId: "cleric", level: l, talents: presetBuild("cleric", 0, l) },
    { classId: "ranger", level: l, talents: presetBuild("ranger", 0, l) },
    { classId: "mage", level: l, talents: presetBuild("mage", 0, l) },
  ];
  for (const c of CLASS_IDS) {
    if (only && c !== only) continue;
    for (let b = 0; b < 3; b++) {
      const party = [{ classId: c, level: lv, talents: presetBuild(c, b, lv) }, ...fixed(lv)];
      const r = avgWin(party, "normal", ed);
      console.log(`${c.padEnd(8)} ${BRANCH_NAMES[c][b]!.padEnd(11)} win ${pct(r.win)}  rounds ${r.rounds.toFixed(1)}  hp ${pct(r.hp)}`);
    }
  }
}
if (mode === "quick") {
  const lv = Number(arg[2] ?? 10);
  const r = (["easy", "normal", "hard"] as Difficulty[]).map((d) => avgWin(defaultParty(lv), "normal", d));
  console.log(`lv${String(lv).padEnd(3)} easy ${pct(r[0]!.win)} normal ${pct(r[1]!.win)} hard ${pct(r[2]!.win)}  rounds(normal) ${r[1]!.rounds.toFixed(1)}  hp(normal) ${pct(r[1]!.hp)}`);
}

if (mode === "gap") {
  // One build per class (first branch unless given): melee vs ranged average win rate in a balanced team.
  const lv = Number(arg[2] ?? 12);
  const br = Number(arg[3] ?? 0);
  const fixed = (l: number): PartyMember[] => (["cleric", "ranger", "mage"] as const).map((k) => ({ classId: k, level: l, talents: presetBuild(k, 0, l) }));
  const res: Record<string, number> = {};
  for (const c of CLASS_IDS) res[c] = avgWin([{ classId: c, level: lv, talents: presetBuild(c, br, lv) }, ...fixed(lv)], "normal", "normal").win;
  const mean = (ks: string[]) => ks.reduce((a, k) => a + res[k]!, 0) / ks.length;
  const m = mean(["warrior", "rogue", "monk"]);
  const r = mean(["ranger", "mage", "cleric"]);
  console.log(`${CLASS_IDS.map((c) => `${c} ${pct(res[c]!)}`).join(" | ")}  => melee ${pct(m)} ranged ${pct(r)} gap ${((r - m) * 100).toFixed(0)}pts`);
}
