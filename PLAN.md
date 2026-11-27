# Turn-Based Tactical RPG: Combat Sandbox Plan

> **Status: all 8 milestones are implemented.** See [Implementation notes](#8-implementation-notes-and-deviations) at the end for what changed from this plan.

## 1. Decisions made (all confirmed by you)

| Area | Decision |
|---|---|
| Stack | TypeScript, browser-based |
| Scope (v1) | Combat sandbox first: full combat engine, test battles, no story or overworld |
| Battle layout | Grid-based tactical, square grid with elevation, line of sight and cover |
| Turn system | Action-point (AP) system |
| Party | 4 heroes vs 3-8 enemies |
| Classes | Warrior, Rogue, Ranger, Mage, Cleric, Monk |
| Damage model | Multi-type: physical (slash/pierce/blunt) and magical (fire/ice/lightning/holy/shadow), with armor, resistances and weaknesses |
| Randomness | Hit chance (accuracy vs evasion), crits, damage variance |
| Resources | AP plus a per-class resource |
| Talents | One large branching node-graph tree per class |
| Abilities | Unlocked as talent-tree nodes, so the tree defines the skill bar |
| Initiative | One unit at a time, ordered by a per-unit initiative roll each round |
| Talent points | Level-based, 1 point per level; the sandbox lets you set hero level (1-30) with free respec |
| Equipment | Included in the sandbox (weapons and armor) |
| Art style | Realistic 2D, isometric tiles and character sprites |
| Persistence | None for now (no saving) |
| Enemy AI | Player-selectable difficulty |
| Repo layout | Single package; engine and UI separated by folder |

## 2. Architecture

Keep the **combat engine a pure, headless TypeScript library** with no DOM dependencies. The UI is a thin layer on top. This makes the system unit-testable and lets us simulate thousands of battles to balance it.

```
src/
  engine/        # pure logic, no rendering
    grid/        # tiles, elevation, pathfinding (A*), line of sight, cover, AoE shapes
    combat/      # battle state, turn/AP loop, action resolution, hit/crit/damage pipeline
    effects/     # status effects, buffs/debuffs, DoT/HoT, terrain effects
    abilities/   # ability definitions (data-driven) + targeting
    talents/     # node graph, prerequisites, point allocation, stat/ability grants
    units/       # stats, classes, resources, equipment
    ai/          # enemy AI (utility scoring)
    rng/         # seedable RNG for reproducible battles and tests
  data/          # JSON/TS data: classes, abilities, talent trees, enemies, items
  ui/            # Canvas/HTML renderer, input, HUD, talent tree screen
  sandbox/       # test-battle setup, scenario loader, balance simulator
tests/
```

**Tooling:** Vite + TypeScript (strict), Vitest for tests, a seeded PRNG for deterministic replays. Rendering is HTML Canvas with an isometric projection (realistic 2D tiles and sprites) for the grid, and DOM for menus and the talent tree. Elevation maps naturally onto isometric depth, and the renderer sits behind an interface so art can be swapped without touching the engine.

## 3. Core combat systems

### Turn and AP
- At the start of each round every unit rolls initiative (speed stat + dice). Units then act one at a time in that order, shown on a turn-order bar, and each gets its AP (base 4, modified by stats and effects) on its turn.
- Actions cost AP: move (1 AP per tile, or per terrain cost), attack, ability, item, defend. Unspent AP can be banked, and **Overwatch/Reaction** abilities spend it on the enemy's turn.

### Grid
- Square grid with height levels. Climbing costs extra movement, and fall damage applies above a threshold.
- Height gives ranged and attack bonuses. Facing and flanking are optional extensions.
- Line of sight is blocked by walls and tall terrain, and cover gives a defense bonus.
- AoE shapes: cone, line, burst, ring, and chain.

### Damage pipeline
1. Hit roll: accuracy vs evasion, modified by height, cover and flanking.
2. Base damage from weapon or ability power, scaled by stats.
3. Crit roll, then variance.
4. Mitigation: armor for physical types, resistances per element, and weakness/immunity multipliers.
5. Apply shields, then HP, then trigger on-hit effects and reactions.

### Status effects
Burn, freeze, shock, poison, bleed, stun, root, slow, blind, silence, taunt, regen, shield, haste and others. They are data-driven, with stacking rules, duration, and dispel categories. Elemental **reactions** (e.g. wet + lightning) come after the base system works.

## 4. Classes and resources

| Class | Role | Range | Resource | Identity |
|---|---|---|---|---|
| Warrior | Tank / frontline | Melee | **Rage** (builds when hit or attacking) | Taunts, guard/shield, stances, controlling space |
| Rogue | Burst / flanker | Melee | **Energy + Combo Points** | Flanking and backstab bonuses, stealth, poisons |
| Ranger | Ranged physical | Ranged | **Focus** | Height and range bonuses, traps, overwatch, marking targets |
| Mage | Offensive magic | Ranged | **Mana** | Elemental AoE, spell combos and reactions |
| Cleric | Support / healer | Ranged | **Mana (holy)** | Heals, buffs, cleanse, resurrection, holy damage |
| Monk | Mobile melee hybrid | Melee | **Chi** (generated by strikes, spent on techniques) | Unarmed combos, mobility, counters, self-sustain |

Each class defines base stats, growth, weapon proficiencies, armor type and resource rules.

## 5. Talent trees
- One branching node graph per class, with a few start points (so builds diverge early) and several converging paths.
- Node types: **ability unlock**, **ability modifier** (e.g. +radius, adds burn), **passive stat**, **keystone** (build-defining, with a drawback), and **hub** nodes.
- Prerequisites by adjacency. Points are level-based (1 per level), and the sandbox sets hero level 1-30 with free respec.
- The tree data is JSON, and a validator checks for unreachable nodes and cycles.
- The talent-tree screen lets you pan and zoom, with tooltips and a build-export string.

## 5b. Equipment and enemy AI
- **Equipment:** weapon and armor slots with damage type, weapon range, armor class (light/medium/heavy), resistances and stat bonuses. Weapons gate some abilities (e.g. bows for Ranger shots).
- **Enemy AI difficulty (selectable):** Easy picks simple scripted actions, Normal uses utility scoring (damage, kills, safety), and Hard adds focus-fire, cover and height use, and resource-aware play.

## 6. Milestones

1. **M1: Foundation.** Vite/TS/Vitest setup, seeded RNG, grid and pathfinding, basic renderer showing a map with units.
2. **M2: Core loop.** AP turn loop, move/attack, damage pipeline with hit/crit/variance, win/lose, minimal HUD.
3. **M3: Abilities and resources.** Data-driven ability system, targeting and AoE previews, per-class resources, status effects.
4. **M4: Classes.** All six classes with starter kits and test battles for each.
5. **M5: Talent trees.** Node graph engine, tree data for all classes, talent UI, and abilities granted through the tree.
6. **M6: Enemies and AI.** Enemy types, resistances and weaknesses, utility-based AI, 3-8 enemy encounters.
7. **M7: Sandbox and balance.** Scenario picker, build editor, headless battle simulator for balance, combat log and replays.
8. **M8: Polish.** Animations, damage numbers, sound hooks, undo/preview of actions.

## 7. Open decisions

None outstanding. Art assets still need to be sourced or created: a realistic isometric tileset and character sprites for the six classes and enemies. Use placeholders until then.

## 8. Implementation notes and deviations

All milestones (M1-M8) are built. `npm run dev` runs the game, `npm test` runs the tests, and `npm run sim` runs the headless balance simulator.

Judgement calls I made while implementing (please tell me if you want any changed):

- **Base AP is 6, not 4** (melee heroes get +1, see section 9). Movement costs 1 AP per tile (more for rough ground or climbing), so 4 AP would leave no room to act after moving. A basic attack costs 2 AP, abilities cost 1-4.
- **No AP banking.** Unspent AP does not carry over. Reactions are handled by the Overwatch and Counter Stance abilities instead.
- **Spells auto-hit; physical attacks roll to hit.** Hit chance uses accuracy vs evasion with height, cover and flanking modifiers. Everything can crit and has +-10% damage variance.
- **Difficulty** changes both the enemy AI (easy: noisy and short-sighted, normal: utility scoring, hard: focus fire, cover, height and danger awareness) and enemy level (easy -1, normal +0, hard +2).
- **Starting kit:** every hero begins with only Attack and Defend. All other abilities are unlocked through the talent tree (12 abilities per class, 4 per branch).
- **Talent trees:** 40 nodes per class: 3 branches of 12 (entry passive, 4 abilities, 3 ability modifiers, 4 passives and a keystone with a drawback) plus 4 cross-links. One point per level, level cap 30, refunds are free and can't disconnect a build.
- **Elemental reactions** (small set): Soaked + lightning = extra damage, Soaked + ice = flash freeze, blunt shatters Frozen, fire thaws Frozen.
- **Equipment:** 11 weapon types and 4 armor types in 3 tiers (default tier follows level), plus 10 trinkets.
- **Art:** placeholder isometric shapes behind a `Renderer` interface. No realistic art assets have been sourced yet.
- **Persistence:** none, as requested. A build can be copied as an export string from the talent screen.

## 9. Balance pass

Measured with `npm run balance` (modes: `curve`, `quick <n> <level>`, `swap <n> <level> <difficulty> [class]`, `branches`). All global knobs live in `src/data/tuning.ts`.

**Problems found:** heroes outscaled enemies (the default party went from 47% wins at level 1 to about 100% by level 15, finishing in under 3 rounds), and spellcasters and healers were far stronger than melee (mono-parties: Mage/Cleric/Ranger 92-100%, Warrior/Rogue/Monk 26-58%).

**Changes:** spell damage x0.8, healing x0.7, physical damage x1.2, base hit chance 80 -> 88, enemy stat growth x1.5 plus a level-based enemy HP curve (softer at low levels, steeper at high), small ability tweaks (Ambush, Palm Strike, Flurry of Blows, Dragon Kick up; Smite, Holy Nova, Judgment, Aimed Shot, Lethal Dose, Envenom down; Lightning Bolt, Chain Lightning, Aegis up), more HP for Rogue and Monk, Monk starts with 2 chi, daggers hit harder, hard difficulty is +1 enemy level instead of +2, and the AI now values Vanish.

**Result (default party, normal enemies):** 55% at level 1, 67% at 5, 69% at 12, 76% at 20, 57% at 30. Easy is about 70-90% and hard about 50-58% from level 5 up (level 1 hard is still about 27%). In a balanced team, builds now fall between about 67% and 86% instead of 26% and 100%.

**Venomancer fix:** ablation runs (`src/sandbox/ablate.ts`, removing one ability at a time) showed that no poison ability was the cause. Caltrops was: an area root with a 60% chance per target and no cooldown, which stops melee enemies reaching the party. Removing it dropped the build from 86% to 74%. Caltrops now has a 3-turn cooldown and a 50% root chance, and the Ranger's Net Trap cooldown went from 2 to 3 turns. Venomancer is now about 72%, level with the other rogue and warrior builds.

**Still open:** ranged builds (Mage, Cleric, Ranger, about 83-88%) still sit roughly 10 points above melee builds (about 71-77%) in a balanced team. Hard barely differs from normal at level 30. Level 1-3 is tough because heroes have only Attack and Defend. Results use about 100-300 battles per figure, so differences of a few points are noise.

**Ranged vs melee fix.** The gap was structural: melee heroes spend AP walking to targets while ranged heroes and spells attack from where they stand. Two changes in `src/data/tuning.ts` close it: `meleeAp: 1` (Warrior, Rogue and Monk get 7 AP instead of 6) and `meleePower: 1.05` (adjacent physical attacks by heroes deal 5% more; enemies are unaffected). A first attempt applied the melee bonus to enemies too, which just made the whole game harder, so it is now hero-only. After that the Mage was still 10+ points ahead at high level. Ablation showed Fireball was the cause, specifically the "Wide Blast" talent that widened its burst from radius 1 to 2 and hit most of an enemy group per cast. It is now "Hotter Flames" (+15% power).

**Result** (one build per class plus three fixed teammates, normal enemies): melee minus ranged average win rate is -2, -1 and +2 points at levels 6, 12 and 24 (it was 11 points at level 12). Default party on normal: 62% at level 1, 75% at levels 12 and 24. Easy is about 80-87% and hard about 38-58%. Individual builds still vary by roughly +-5 points, which is partly measurement noise (about 100-300 battles per figure).

**Still open:** hard is noticeably tougher at low and mid levels than at 24+, and Rogue/Assassin is the lowest build at level 24 (about 68%).
