import { CLASS_IDS, Difficulty } from "../engine/types";
import { ENCOUNTERS, defaultParty } from "./scenarios";
import { simulate } from "./sim";

const args = process.argv.slice(2);
const n = Number(args[0] ?? 40);
const level = Number(args[1] ?? 10);
const hd = (args[2] ?? "normal") as Difficulty;
const ed = (args[3] ?? "normal") as Difficulty;

console.log(`Simulating ${n} battles per encounter, party level ${level}, hero AI ${hd}, enemy AI ${ed}\n`);
console.log("encounter".padEnd(20), "win%".padStart(6), "rounds".padStart(7), "alive".padStart(6), "hp%".padStart(5));
for (const enc of ENCOUNTERS) {
  const r = simulate({ map: enc.map, party: defaultParty(level), encounter: enc.id }, n, hd, ed);
  console.log(enc.name.padEnd(20), (r.winRate * 100).toFixed(0).padStart(6), r.avgRounds.toFixed(1).padStart(7), r.avgHeroSurvivors.toFixed(1).padStart(6), (r.avgHeroHpLeftPct * 100).toFixed(0).padStart(5));
}
void CLASS_IDS;
