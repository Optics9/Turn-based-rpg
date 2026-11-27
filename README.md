# Tactics Sandbox

A grid-based, turn-based tactical RPG combat sandbox built with TypeScript, Vite and Canvas.

```bash
npm install
npm run dev        # play in the browser
npm test           # unit + integration tests
npm run typecheck
npm run build
npm run sim -- 50 10 normal hard   # headless balance sim: battles, party level, hero AI, enemy AI
```

## What's in it

- **Six classes** (Warrior, Rogue, Ranger, Mage, Cleric, Monk), each with its own resource (rage, energy and combo points, focus, mana, chi) and a branching talent tree where the abilities live.
- **Action-point combat** on an isometric grid with elevation, line of sight, cover, flanking, knockback and fall damage.
- **Eight damage types** with armor, resistances, weaknesses and a few elemental reactions.
- **Status effects:** damage over time, control, buffs, shields, stealth, overwatch and counter stances.
- **Equipment:** weapons, armor and trinkets.
- **Enemies:** 10 types including a boss, and an AI with easy / normal / hard difficulty.
- **Sandbox tools:** party builder, talent editor (with export/import strings), encounter picker, auto-play and a balance simulator.

Controls: click a tile to move, `1`-`9`/`0` choose abilities, click a highlighted target to cast, `Esc`/right-click cancels, `U` undoes a move, `E` ends the turn.

## Layout

```
src/engine   pure game logic (no DOM): grid, combat, AI, talents, units, RNG
src/data     classes, abilities, talent trees, enemies, equipment, statuses
src/sandbox  maps, encounters, battle setup, balance simulator
src/ui       canvas renderer, HUD, talent editor, setup screen, sound hooks
tests        engine tests (data integrity, mechanics, full AI battles)
```

See `PLAN.md` for the design and the implementation notes.
