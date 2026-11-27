import { Grid, Pos } from "../engine/grid";

export interface UnitView {
  id: string;
  pos: Pos;
  color: string;
  label: string;
}

/** Rendering interface so placeholder visuals can later be swapped for realistic isometric art. */
export interface Renderer {
  draw(grid: Grid, units: UnitView[], opts: { selected?: string; highlight?: Map<string, number>; path?: Pos[] }): void;
  /** Convert a screen point to the grid tile under it (accounting for elevation), or null. */
  pick(grid: Grid, sx: number, sy: number): Pos | null;
}

const TW = 64; // tile width on screen
const TH = 32; // tile height on screen
const LEVEL = 16; // pixels per height level

export class IsoCanvasRenderer implements Renderer {
  private ctx: CanvasRenderingContext2D;
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
  }

  private origin(grid: Grid) {
    return { ox: this.canvas.width / 2, oy: 80 + (grid.height * 0) };
  }

  /** Screen position of a tile's top-surface center. */
  private project(grid: Grid, p: Pos) {
    const { ox, oy } = this.origin(grid);
    const h = grid.get(p)?.height ?? 0;
    return { x: ox + (p.x - p.y) * (TW / 2), y: oy + (p.x + p.y) * (TH / 2) - h * LEVEL };
  }

  private diamond(cx: number, cy: number, fill: string, stroke = "rgba(0,0,0,0.35)") {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(cx, cy - TH / 2);
    c.lineTo(cx + TW / 2, cy);
    c.lineTo(cx, cy + TH / 2);
    c.lineTo(cx - TW / 2, cy);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = stroke;
    c.stroke();
  }

  draw(grid: Grid, units: UnitView[], opts: { selected?: string; highlight?: Map<string, number>; path?: Pos[] }): void {
    const c = this.ctx;
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const onPath = new Set((opts.path ?? []).map((p) => `${p.x},${p.y}`));
    // Painter's algorithm: back to front.
    for (let sum = 0; sum < grid.width + grid.height - 1; sum++) {
      for (let x = 0; x < grid.width; x++) {
        const y = sum - x;
        if (y < 0 || y >= grid.height) continue;
        const p = { x, y };
        const t = grid.get(p)!;
        const { x: cx, y: cy } = this.project(grid, p);
        const shade = 40 + t.height * 18;
        const base = t.terrain === "wall" ? "#555a66" : t.terrain === "rough" ? `rgb(${shade + 30},${shade + 45},${shade})` : `rgb(${shade + 10},${shade + 40},${shade + 25})`;
        // Side walls give the sense of height.
        const depth = Math.max(1, t.height) * LEVEL + (t.terrain === "wall" ? LEVEL * 2 : 0);
        if (t.height > 0 || t.terrain === "wall") {
          c.fillStyle = "rgba(0,0,0,0.35)";
          c.beginPath();
          c.moveTo(cx - TW / 2, cy);
          c.lineTo(cx, cy + TH / 2);
          c.lineTo(cx, cy + TH / 2 + depth);
          c.lineTo(cx - TW / 2, cy + depth);
          c.fill();
          c.fillStyle = "rgba(0,0,0,0.55)";
          c.beginPath();
          c.moveTo(cx + TW / 2, cy);
          c.lineTo(cx, cy + TH / 2);
          c.lineTo(cx, cy + TH / 2 + depth);
          c.lineTo(cx + TW / 2, cy + depth);
          c.fill();
        }
        this.diamond(cx, cy - (t.terrain === "wall" ? LEVEL * 2 : 0), base);
        const k = `${x},${y}`;
        if (opts.highlight?.has(k)) this.diamond(cx, cy, "rgba(80,160,255,0.35)", "rgba(120,190,255,0.8)");
        if (onPath.has(k)) this.diamond(cx, cy, "rgba(255,220,80,0.45)", "rgba(255,230,120,0.9)");
        const u = units.find((u) => u.pos.x === x && u.pos.y === y);
        if (u) this.drawUnit(cx, cy, u, u.id === opts.selected);
      }
    }
  }

  private drawUnit(cx: number, cy: number, u: UnitView, selected: boolean) {
    const c = this.ctx;
    c.fillStyle = "rgba(0,0,0,0.4)";
    c.beginPath();
    c.ellipse(cx, cy, 16, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = u.color;
    c.strokeStyle = selected ? "#fff" : "#000";
    c.lineWidth = selected ? 3 : 1.5;
    c.beginPath();
    c.roundRect(cx - 11, cy - 38, 22, 38, 8);
    c.fill();
    c.stroke();
    c.lineWidth = 1;
    c.fillStyle = "#fff";
    c.font = "bold 12px sans-serif";
    c.textAlign = "center";
    c.fillText(u.label, cx, cy - 18);
  }

  pick(grid: Grid, sx: number, sy: number): Pos | null {
    let best: Pos | null = null;
    // Check front-to-back so taller/nearer tiles win.
    for (let y = grid.height - 1; y >= 0; y--) {
      for (let x = grid.width - 1; x >= 0; x--) {
        const t = grid.get({ x, y })!;
        const { x: cx, y: cy } = this.project(grid, { x, y });
        const top = cy - (t.terrain === "wall" ? LEVEL * 2 : 0);
        if (Math.abs(sx - cx) / (TW / 2) + Math.abs(sy - top) / (TH / 2) <= 1) {
          best = { x, y };
          return best;
        }
      }
    }
    return best;
  }
}
