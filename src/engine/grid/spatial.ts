import { Grid, Pos } from "./grid";

export const dist = (a: Pos, b: Pos): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const samePos = (a: Pos, b: Pos): boolean => a.x === b.x && a.y === b.y;

/** Tiles on the straight line from a to b (Bresenham), inclusive of both ends. */
export function lineTiles(a: Pos, b: Pos): Pos[] {
  const out: Pos[] = [];
  let x = a.x;
  let y = a.y;
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1;
  const sy = a.y < b.y ? 1 : -1;
  let err = dx - dy;
  for (;;) {
    out.push({ x, y });
    if (x === b.x && y === b.y) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
  return out;
}

/** Line of sight: walls block; terrain above the sight line (eye = height + 1) blocks. Cover is low and never blocks. */
export function hasLOS(grid: Grid, a: Pos, b: Pos): boolean {
  const line = lineTiles(a, b);
  if (line.length <= 2) return true;
  const ha = grid.get(a)?.height ?? 0;
  const hb = grid.get(b)?.height ?? 0;
  for (let i = 1; i < line.length - 1; i++) {
    const t = grid.get(line[i]!);
    if (!t) return false;
    if (t.terrain === "wall") return false;
    if (t.terrain === "cover") continue;
    const z = ha + 1 + (hb - ha) * (i / (line.length - 1));
    if (t.height > z) return false;
  }
  return true;
}

/** The target has cover from `from` if the last tile before it on the line is a low obstacle or a ledge. */
export function hasCover(grid: Grid, from: Pos, target: Pos): boolean {
  const line = lineTiles(from, target);
  if (line.length < 3) return false;
  const prev = grid.get(line[line.length - 2]!);
  const tgt = grid.get(target);
  if (!prev || !tgt) return false;
  return prev.terrain === "cover" || (prev.terrain !== "wall" && prev.height > tgt.height);
}

function dirOf(from: Pos, to: Pos): Pos {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return { x: Math.sign(dx) || 1, y: 0 };
  return { x: 0, y: Math.sign(dy) };
}
export const pushDir = dirOf;

/** Tiles covered by an area shape. Origin is the caster for line/cone, the target tile for burst. */
export function aoeTiles(grid: Grid, caster: Pos, target: Pos, aoe: { shape: string; size: number }): Pos[] {
  const out: Pos[] = [];
  const add = (p: Pos) => grid.inBounds(p) && out.push(p);
  if (aoe.shape === "burst") {
    for (let x = target.x - aoe.size; x <= target.x + aoe.size; x++)
      for (let y = target.y - aoe.size; y <= target.y + aoe.size; y++)
        if (Math.abs(x - target.x) + Math.abs(y - target.y) <= aoe.size) add({ x, y });
  } else if (aoe.shape === "line") {
    const d = dirOf(caster, target);
    for (let i = 1; i <= aoe.size; i++) add({ x: caster.x + d.x * i, y: caster.y + d.y * i });
  } else if (aoe.shape === "cone") {
    const d = dirOf(caster, target);
    const side = { x: d.y, y: d.x };
    for (let f = 1; f <= aoe.size; f++)
      for (let l = -(f - 1); l <= f - 1; l++) add({ x: caster.x + d.x * f + side.x * l, y: caster.y + d.y * f + side.y * l });
  } else {
    add(target);
  }
  return out;
}

/** A target is flanked when an ally of the attacker stands on the opposite side. */
export function isFlanked(attacker: Pos, target: Pos, allyPositions: Pos[]): boolean {
  const opp = { x: 2 * target.x - attacker.x, y: 2 * target.y - attacker.y };
  return dist(attacker, target) === 1 && allyPositions.some((p) => samePos(p, opp));
}
