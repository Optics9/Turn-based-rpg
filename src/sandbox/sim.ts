import { playAITurns } from "../engine/ai/ai";
import type { Difficulty } from "../engine/types";
import { BattleSetup, buildBattle } from "./scenarios";

export interface SimResult {
  battles: number;
  winRate: number;
  avgRounds: number;
  avgHeroSurvivors: number;
  avgHeroHpLeftPct: number;
  draws: number;
}

export function runOne(setup: BattleSetup, heroDiff: Difficulty, enemyDiff: Difficulty) {
  const b = buildBattle({ ...setup, difficulty: enemyDiff });
  b.start();
  let guard = 0;
  while (b.state === "active" && guard++ < 5000) playAITurns(b, ["hero", "enemy"], { hero: heroDiff, enemy: enemyDiff });
  return b;
}

export function simulate(setup: Omit<BattleSetup, "seed">, n: number, heroDiff: Difficulty, enemyDiff: Difficulty, seed0 = 1): SimResult {
  let wins = 0, rounds = 0, survivors = 0, hpPct = 0, draws = 0;
  for (let i = 0; i < n; i++) {
    const b = runOne({ ...setup, seed: seed0 + i }, heroDiff, enemyDiff);
    if (b.state === "victory") wins++;
    if (b.state === "draw") draws++;
    rounds += b.round;
    const heroes = b.units.filter((u) => u.team === "hero");
    survivors += heroes.filter((u) => u.alive).length;
    hpPct += heroes.reduce((a, u) => a + (u.alive ? u.hp / b.hp(u) : 0), 0) / heroes.length;
  }
  return { battles: n, winRate: wins / n, avgRounds: rounds / n, avgHeroSurvivors: survivors / n, avgHeroHpLeftPct: hpPct / n, draws };
}
