import { Grid, Pos, findPath, key, reachable } from "./engine/grid";
import { IsoCanvasRenderer, UnitView } from "./ui/renderer";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const renderer = new IsoCanvasRenderer(canvas);

function demoGrid(): Grid {
  const g = new Grid(10, 10);
  for (let x = 4; x <= 6; x++) for (let y = 4; y <= 6; y++) g.set({ x, y }, { height: 1 });
  g.set({ x: 5, y: 5 }, { height: 2 });
  for (let y = 1; y <= 6; y++) g.set({ x: 2, y }, { terrain: "wall" });
  for (let x = 7; x <= 9; x++) g.set({ x, y: 2 }, { terrain: "rough" });
  return g;
}

const grid = demoGrid();
const units: UnitView[] = [
  { id: "warrior", pos: { x: 0, y: 8 }, color: "#b04a3a", label: "W" },
  { id: "ranger", pos: { x: 1, y: 9 }, color: "#4a9a4a", label: "R" },
  { id: "mage", pos: { x: 0, y: 9 }, color: "#4a5ab0", label: "M" },
];
let selected = "warrior";
const MOVE_POINTS = 4;

function blockedFor(id: string) {
  return new Set(units.filter((u) => u.id !== id).map((u) => key(u.pos)));
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  redraw();
}

let hover: Pos | null = null;
function redraw() {
  const unit = units.find((u) => u.id === selected)!;
  const blocked = blockedFor(selected);
  const range = reachable(grid, unit.pos, MOVE_POINTS, { blocked });
  const path = hover && range.has(key(hover)) ? findPath(grid, unit.pos, hover, { blocked }) ?? [] : [];
  renderer.draw(grid, units, { selected, highlight: range, path });
}

canvas.addEventListener("mousemove", (e) => {
  hover = renderer.pick(grid, e.offsetX, e.offsetY);
  redraw();
});
canvas.addEventListener("click", (e) => {
  const tile = renderer.pick(grid, e.offsetX, e.offsetY);
  if (!tile) return;
  const clicked = units.find((u) => u.pos.x === tile.x && u.pos.y === tile.y);
  if (clicked) {
    selected = clicked.id;
  } else {
    const unit = units.find((u) => u.id === selected)!;
    const blocked = blockedFor(selected);
    if (reachable(grid, unit.pos, MOVE_POINTS, { blocked }).has(key(tile))) unit.pos = tile;
  }
  redraw();
});
window.addEventListener("resize", resize);
resize();
