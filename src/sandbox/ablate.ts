import { TUNING } from "../data/tuning";
import { TREES } from "../data/trees";
import { canRefund, presetBuild } from "../engine/talents/talents";
import type { ClassId, Difficulty } from "../engine/types";
import { ENCOUNTERS, PartyMember } from "./scenarios";
import { simulate } from "./sim";

Object.assign(TUNING, JSON.parse(process.env.TUNE ?? "{}"));
// usage: ablate <class> <branch> <abilityId|none> <n> <level> <difficulty>
const [cls, br, drop, n, lv, diff] = process.argv.slice(2);
const c = cls as ClassId;
const level = Number(lv ?? 12);
const tree = TREES[c];
let ids = presetBuild(c, Number(br), level);
if (drop && drop !== "none") {
  const node = tree.nodes.find((x) => x.grants?.includes(drop));
  if (node) {
    // remove the ability node (and anything that depended only on it) but keep the rest connected
    const keep = new Set(ids);
    keep.delete(node.id);
    ids = ids.filter((i) => keep.has(i) && (tree.nodes.find((x) => x.id === i)!.entry || tree.nodes.find((x) => x.id === i)!.links.some((l) => keep.has(l))));
  }
  void canRefund;
}
const fixed = (l: number): PartyMember[] => (["cleric", "ranger", "mage"] as ClassId[]).map((k) => ({ classId: k, level: l, talents: presetBuild(k, 0, l) }));
const party: PartyMember[] = [{ classId: c, level, talents: ids }, ...fixed(level)];
let w = 0, r = 0;
for (const e of ENCOUNTERS) {
  const s = simulate({ map: e.map, party, encounter: e.id }, Number(n ?? 20), "normal", (diff ?? "normal") as Difficulty);
  w += s.winRate; r += s.avgRounds;
}
console.log(`${cls}/${br} without ${drop}: win ${(w / ENCOUNTERS.length * 100).toFixed(0)}%  rounds ${(r / ENCOUNTERS.length).toFixed(1)}  (${ids.length} talents)`);
