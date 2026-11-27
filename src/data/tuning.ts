/** Global balance knobs. Tweak these first; `npm run balance` measures the effect. */
export const TUNING = {
  /** Multipliers on final damage by category. */
  physPower: 1.2,
  spellPower: 0.8,
  healPower: 0.7,
  /** Base hit chance before accuracy/evasion. */
  baseHit: 88,
  /** Enemy scaling per level on top of template growth. */
  enemyGrowthMult: 1.5,
  enemyHpBase: -0.38,
  enemyHpPerLevel: 0.045,
  enemyDmgPerLevel: 0.4,
};
