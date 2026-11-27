export interface Pos {
  x: number;
  y: number;
}

/** wall blocks movement and sight; cover is a low obstacle that blocks movement but not sight. */
export type TerrainType = "floor" | "wall" | "rough" | "cover";

export interface Tile {
  terrain: TerrainType;
  /** Height level; each level is one step of elevation. */
  height: number;
}

/** Max height difference a unit can climb in a single step. */
export const MAX_STEP_HEIGHT = 1;

export const key = (p: Pos): string => `${p.x},${p.y}`;

const DIRS: Pos[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export class Grid {
  readonly tiles: Tile[];
  constructor(
    readonly width: number,
    readonly height: number,
    tiles?: Tile[],
  ) {
    this.tiles = tiles ?? Array.from({ length: width * height }, () => ({ terrain: "floor", height: 0 }));
  }

  inBounds(p: Pos): boolean {
    return p.x >= 0 && p.y >= 0 && p.x < this.width && p.y < this.height;
  }

  get(p: Pos): Tile | undefined {
    return this.inBounds(p) ? this.tiles[p.y * this.width + p.x] : undefined;
  }

  set(p: Pos, tile: Partial<Tile>): void {
    const t = this.get(p);
    if (t) Object.assign(t, tile);
  }

  isWalkable(p: Pos): boolean {
    const t = this.get(p);
    return !!t && t.terrain !== "wall" && t.terrain !== "cover";
  }

  /** Movement cost to enter a tile from another (1 base, +1 rough, +1 per height climbed). */
  stepCost(from: Pos, to: Pos): number {
    const a = this.get(from);
    const b = this.get(to);
    if (!a || !b || b.terrain === "wall" || b.terrain === "cover") return Infinity;
    const climb = b.height - a.height;
    if (climb > MAX_STEP_HEIGHT) return Infinity;
    return 1 + (b.terrain === "rough" ? 1 : 0) + Math.max(0, climb);
  }

  neighbors(p: Pos): Pos[] {
    return DIRS.map((d) => ({ x: p.x + d.x, y: p.y + d.y })).filter((n) => this.inBounds(n));
  }
}
