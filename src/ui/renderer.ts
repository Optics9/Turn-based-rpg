import { Grid, Pos } from "../engine/grid";

export interface UnitView {
  id: string;
  pos: { x: number; y: number }; // may be fractional while animating
  color: string;
  label: string;
  hp: number;
  maxHp: number;
  team: "hero" | "enemy";
  alive: boolean;
  flash: number; // 0..1 hit flash
  statuses: string[];
  boss?: boolean;
  active?: boolean;
  selected?: boolean;
}
export type OverlayKind = "move" | "target" | "aoe" | "path" | "hover" | "friendly";
export interface Overlay {
  kind: OverlayKind;
  tiles: Pos[];
}
export interface FloatText {
  pos: Pos;
  text: string;
  color: string;
  born: number;
  big?: boolean;
}

/** Rendering interface so placeholder visuals can later be swapped for realistic isometric art. */
export interface Renderer {
  draw(grid: Grid, units: UnitView[], overlays: Overlay[], floats: FloatText[], now: number): void;
  pick(grid: Grid, sx: number, sy: number): Pos | null;
}

const TW = 64;
const TH = 32;
const LEVEL = 16;
const WALL_H = 2;

const OVERLAY_STYLE: Record<OverlayKind, [string, string]> = {
  move: ["rgba(70,150,255,0.30)", "rgba(130,190,255,0.8)"],
  target: ["rgba(255,80,70,0.38)", "rgba(255,140,120,0.95)"],
  friendly: ["rgba(80,220,120,0.34)", "rgba(140,255,170,0.9)"],
  aoe: ["rgba(255,160,40,0.42)", "rgba(255,200,100,1)"],
  path: ["rgba(255,225,90,0.45)", "rgba(255,235,130,0.95)"],
  hover: ["rgba(255,255,255,0.12)", "rgba(255,255,255,0.8)"],
};

const STATUS_COLOR = (id: string): string => {
  const m: Record<string, string> = { burning: "#ff7a2a", poisoned: "#7ad04a", bleeding: "#d03030", stunned: "#ffe04a", frozen: "#8ae0ff", chilled: "#6ac0ff", shield: "#a0b0ff", guard: "#c0c0c0", stealth: "#555", taunted: "#ff4040", regen: "#50e080", marked: "#ff40c0", rooted: "#a08040", silenced: "#a060d0", blinded: "#303030", wet: "#4080ff", shocked: "#ffee40" };
  return m[id] ?? "#bbb";
};

export class IsoCanvasRenderer implements Renderer {
  private ctx: CanvasRenderingContext2D;
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
  }

  private origin(grid: Grid) {
    const w = this.canvas.clientWidth || this.canvas.width;
    const h = this.canvas.clientHeight || this.canvas.height;
    const mapW = (grid.width + grid.height) * (TW / 2);
    const mapH = (grid.width + grid.height) * (TH / 2) + 120;
    const scale = Math.min(1, w / (mapW + 40), h / (mapH + 20));
    return { ox: w / 2, oy: Math.max(70, (h - mapH * scale) / 2 + 60 * scale), scale };
  }

  private project(grid: Grid, p: { x: number; y: number }, extraH = 0) {
    const { ox, oy, scale } = this.origin(grid);
    const t = grid.get({ x: Math.round(p.x), y: Math.round(p.y) });
    const h = (t?.height ?? 0) + extraH;
    const lift = t?.terrain === "wall" ? WALL_H : 0;
    return { x: ox + (p.x - p.y) * (TW / 2) * scale, y: oy + (p.x + p.y) * (TH / 2) * scale - (h + lift) * LEVEL * scale, scale };
  }

  private diamond(cx: number, cy: number, s: number, fill: string, stroke?: string) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(cx, cy - (TH / 2) * s);
    c.lineTo(cx + (TW / 2) * s, cy);
    c.lineTo(cx, cy + (TH / 2) * s);
    c.lineTo(cx - (TW / 2) * s, cy);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.stroke();
    }
  }

  draw(grid: Grid, units: UnitView[], overlays: Overlay[], floats: FloatText[], now: number): void {
    const c = this.ctx;
    const dpr = window.devicePixelRatio || 1;
    const cw = this.canvas.clientWidth;
    const ch = this.canvas.clientHeight;
    if (this.canvas.width !== cw * dpr || this.canvas.height !== ch * dpr) {
      this.canvas.width = cw * dpr;
      this.canvas.height = ch * dpr;
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, cw, ch);
    const ov = new Map<string, OverlayKind[]>();
    for (const o of overlays) for (const t of o.tiles) {
      const k = `${t.x},${t.y}`;
      ov.set(k, [...(ov.get(k) ?? []), o.kind]);
    }
    const byTile = new Map<string, UnitView[]>();
    for (const u of units) {
      const k = `${Math.round(u.pos.x)},${Math.round(u.pos.y)}`;
      byTile.set(k, [...(byTile.get(k) ?? []), u]);
    }
    for (let sum = 0; sum < grid.width + grid.height - 1; sum++) {
      for (let x = 0; x < grid.width; x++) {
        const y = sum - x;
        if (y < 0 || y >= grid.height) continue;
        const t = grid.get({ x, y })!;
        const { x: cx, y: cy0, scale: s } = this.project(grid, { x, y });
        const cy = cy0;
        const tint = 38 + t.height * 18 + ((x + y) % 2 ? 4 : 0);
        const top =
          t.terrain === "wall" ? "#5a5f6c" : t.terrain === "rough" ? `rgb(${tint + 34},${tint + 46},${tint + 6})` : t.terrain === "cover" ? "#6a5c46" : `rgb(${tint + 10},${tint + 40},${tint + 24})`;
        const base = t.height + (t.terrain === "wall" ? WALL_H : 0);
        const depth = Math.max(0, base) * LEVEL * s + (base === 0 ? 0 : 0);
        if (depth > 0) {
          c.fillStyle = "rgba(0,0,0,0.38)";
          c.beginPath();
          c.moveTo(cx - (TW / 2) * s, cy);
          c.lineTo(cx, cy + (TH / 2) * s);
          c.lineTo(cx, cy + (TH / 2) * s + depth);
          c.lineTo(cx - (TW / 2) * s, cy + depth);
          c.fill();
          c.fillStyle = "rgba(0,0,0,0.58)";
          c.beginPath();
          c.moveTo(cx + (TW / 2) * s, cy);
          c.lineTo(cx, cy + (TH / 2) * s);
          c.lineTo(cx, cy + (TH / 2) * s + depth);
          c.lineTo(cx + (TW / 2) * s, cy + depth);
          c.fill();
        }
        this.diamond(cx, cy, s, top, "rgba(0,0,0,0.3)");
        if (t.terrain === "cover") {
          c.fillStyle = "#8a7a5e";
          c.fillRect(cx - 10 * s, cy - 10 * s, 20 * s, 10 * s);
          c.strokeStyle = "#000";
          c.strokeRect(cx - 10 * s, cy - 10 * s, 20 * s, 10 * s);
        }
        for (const kind of ov.get(`${x},${y}`) ?? []) {
          const [f, st] = OVERLAY_STYLE[kind];
          this.diamond(cx, cy, s * 0.96, f, st);
        }
        for (const u of byTile.get(`${x},${y}`) ?? []) this.drawUnit(grid, u, now);
      }
    }
    for (const f of floats) {
      const age = (now - f.born) / 1100;
      if (age < 0 || age > 1) continue;
      const p = this.project(grid, f.pos);
      c.globalAlpha = 1 - age * age;
      c.font = `bold ${f.big ? 22 : 16}px sans-serif`;
      c.textAlign = "center";
      c.lineWidth = 3;
      c.strokeStyle = "rgba(0,0,0,0.85)";
      c.fillStyle = f.color;
      const y = p.y - 52 * p.scale - age * 30;
      c.strokeText(f.text, p.x, y);
      c.fillText(f.text, p.x, y);
      c.globalAlpha = 1;
    }
  }

  private drawUnit(grid: Grid, u: UnitView, now: number) {
    const c = this.ctx;
    const { x: cx, y: cy, scale: s } = this.project(grid, u.pos);
    const k = (u.boss ? 1.35 : 1) * s;
    c.globalAlpha = u.alive ? 1 : 0.35;
    c.fillStyle = "rgba(0,0,0,0.4)";
    c.beginPath();
    c.ellipse(cx, cy, 17 * k, 8 * k, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = u.active ? "#fff" : u.team === "hero" ? "#6ab8ff" : "#ff6a5a";
    c.lineWidth = (u.active ? 3 : 2) * s;
    c.beginPath();
    c.ellipse(cx, cy, 17 * k, 8 * k, 0, 0, Math.PI * 2);
    c.stroke();
    if (!u.alive) {
      c.globalAlpha = 0.5;
      c.fillStyle = "#ccc";
      c.font = `bold ${16 * k}px sans-serif`;
      c.textAlign = "center";
      c.fillText("†", cx, cy - 2 * k);
      c.globalAlpha = 1;
      return;
    }
    const bob = u.active ? Math.sin(now / 180) * 2 * s : 0;
    c.fillStyle = u.flash > 0 ? `rgb(255,${Math.round(255 * (1 - u.flash))},${Math.round(255 * (1 - u.flash))})` : u.color;
    if (u.statuses.includes("stealth")) c.globalAlpha = 0.45;
    c.strokeStyle = u.selected ? "#fff" : "#000";
    c.lineWidth = (u.selected ? 3 : 1.5) * s;
    c.beginPath();
    c.roundRect(cx - 11 * k, cy - 40 * k + bob, 22 * k, 38 * k, 8 * k);
    c.fill();
    c.stroke();
    c.globalAlpha = 1;
    c.fillStyle = "#fff";
    c.font = `bold ${12 * k}px sans-serif`;
    c.textAlign = "center";
    c.fillText(u.label, cx, cy - 18 * k + bob);
    // HP bar
    const bw = 30 * k;
    const by = cy - 47 * k + bob;
    c.fillStyle = "rgba(0,0,0,0.7)";
    c.fillRect(cx - bw / 2, by, bw, 5 * s);
    const frac = Math.max(0, u.hp / u.maxHp);
    c.fillStyle = frac > 0.5 ? "#4acb5a" : frac > 0.25 ? "#e0c040" : "#e04a3a";
    c.fillRect(cx - bw / 2, by, bw * frac, 5 * s);
    // status pips
    u.statuses.slice(0, 6).forEach((id, i) => {
      c.fillStyle = STATUS_COLOR(id);
      c.beginPath();
      c.arc(cx - bw / 2 + 4 * s + i * 7 * s, by - 5 * s, 2.8 * s, 0, Math.PI * 2);
      c.fill();
    });
  }

  /** Screen position of a tile centre (for tests and tooltips). */
  screenOf(grid: Grid, p: Pos): { x: number; y: number } {
    const { x, y } = this.project(grid, p);
    return { x, y };
  }

  pick(grid: Grid, sx: number, sy: number): Pos | null {
    for (let sum = grid.width + grid.height - 2; sum >= 0; sum--) {
      for (let x = grid.width - 1; x >= 0; x--) {
        const y = sum - x;
        if (y < 0 || y >= grid.height) continue;
        const { x: cx, y: cy, scale: s } = this.project(grid, { x, y });
        if (Math.abs(sx - cx) / ((TW / 2) * s) + Math.abs(sy - cy) / ((TH / 2) * s) <= 1) return { x, y };
      }
    }
    return null;
  }
}
