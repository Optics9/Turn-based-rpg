import { BRANCH_NAMES, TREES } from "../data/trees";
import { canAllocate, canRefund, exportBuild, importBuild, nodeMap, presetBuild } from "../engine/talents/talents";
import type { ClassId, TalentNode } from "../engine/types";
import { clear, h } from "./dom";

const SX = 78;
const SY = 84;
const PAD = 60;
const NS = "http://www.w3.org/2000/svg";
const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

const COLORS = { ability: "#f2c14e", mod: "#6ab8ff", passive: "#9bd36a", keystone: "#e0605a", link: "#c08aff" } as const;

/** Modal talent-tree editor. Calls onChange with the (ordered) list of allocated node ids. */
export function openTalentEditor(root: HTMLElement, classId: ClassId, level: number, initial: string[], onChange: (ids: string[]) => void): void {
  const tree = TREES[classId];
  const map = nodeMap(tree);
  let ids = [...initial];
  const taken = () => new Set(ids);
  const pointsEl = h("span", { class: "pts" });
  const tip = h("div", { class: "nodetip" }, "Hover a node for details. Click to allocate, right-click (or Shift+click) to refund.");
  const stage = h("div", { class: "treestage" });
  const maxX = Math.max(...tree.nodes.map((n) => n.pos.x));
  const maxY = Math.max(...tree.nodes.map((n) => n.pos.y));
  const W = maxX * SX + PAD * 2;
  const H = maxY * SY + PAD * 2 + 30;
  const root$ = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "treesvg" });
  const g = svg("g");
  root$.append(g);
  stage.append(root$);

  let scale = 1, tx = 0, ty = 0;
  const apply = () => g.setAttribute("transform", `translate(${tx} ${ty}) scale(${scale})`);
  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    const k = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    scale = Math.max(0.5, Math.min(3, scale * k));
    apply();
  }, { passive: false });
  let drag: { x: number; y: number } | null = null;
  root$.addEventListener("pointerdown", (e) => {
    if ((e.target as Element).closest(".node")) return;
    drag = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  function onMove(e: PointerEvent) {
    if (!drag) return;
    const r = root$.getBoundingClientRect();
    const k = W / r.width;
    tx += (e.clientX - drag.x) * k;
    ty += (e.clientY - drag.y) * k;
    drag = { x: e.clientX, y: e.clientY };
    apply();
  }
  function onUp() {
    drag = null;
  }

  const px = (n: TalentNode) => PAD + n.pos.x * SX;
  const py = (n: TalentNode) => PAD + 30 + n.pos.y * SY;

  const draw = () => {
    clear(g as unknown as HTMLElement);
    const t = taken();
    const left = level - ids.length;
    pointsEl.textContent = `${ids.length} / ${level} points (${left} left)`;
    BRANCH_NAMES[classId].forEach((name, i) => {
      const lab = svg("text", { x: PAD + i * 5 * SX, y: 28, "text-anchor": "middle", class: "branchlabel" });
      lab.textContent = name;
      g.append(lab);
    });
    for (const n of tree.nodes)
      for (const l of n.links) {
        const o = map.get(l)!;
        if (o.id < n.id) continue;
        const both = t.has(n.id) && t.has(o.id);
        g.append(svg("line", { x1: px(n), y1: py(n), x2: px(o), y2: py(o), class: `edge ${both ? "on" : ""}` }));
      }
    for (const n of tree.nodes) {
      const have = t.has(n.id);
      const avail = !have && canAllocate(tree, t, n.id, left);
      const grp = svg("g", { class: `node ${have ? "taken" : avail ? "avail" : "locked"}`, transform: `translate(${px(n)} ${py(n)})` });
      const col = COLORS[n.type];
      const fill = have ? col : "#1a1d26";
      let shape: SVGElement;
      if (n.type === "ability") shape = svg("rect", { x: -17, y: -17, width: 34, height: 34, transform: "rotate(45)", rx: 4 });
      else if (n.type === "mod") shape = svg("rect", { x: -13, y: -13, width: 26, height: 26, rx: 5 });
      else if (n.type === "keystone") shape = svg("polygon", { points: "0,-24 21,-12 21,12 0,24 -21,12 -21,-12" });
      else if (n.type === "link") shape = svg("rect", { x: -10, y: -10, width: 20, height: 20, transform: "rotate(45)" });
      else shape = svg("circle", { r: n.entry ? 15 : 11 });
      shape.setAttribute("fill", fill);
      shape.setAttribute("stroke", col);
      shape.setAttribute("stroke-width", avail ? "3" : "2");
      grp.append(shape);
      if (n.type === "ability" || n.type === "keystone") {
        const tx2 = svg("text", { y: 38, "text-anchor": "middle", class: "nodelabel" });
        tx2.textContent = n.name;
        grp.append(tx2);
      }
      grp.addEventListener("mouseenter", () => showTip(n, have, avail));
      grp.addEventListener("click", (e) => {
        if ((e as MouseEvent).shiftKey) return refund(n);
        allocate(n);
      });
      grp.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        refund(n);
      });
      g.append(grp);
    }
  };
  const allocate = (n: TalentNode) => {
    if (!canAllocate(tree, taken(), n.id, level - ids.length)) return;
    ids = [...ids, n.id];
    onChange(ids);
    draw();
    showTip(n, true, false);
  };
  const refund = (n: TalentNode) => {
    if (!canRefund(tree, taken(), n.id)) return;
    ids = ids.filter((i) => i !== n.id);
    onChange(ids);
    draw();
  };
  const showTip = (n: TalentNode, have: boolean, avail: boolean) => {
    clear(tip);
    tip.append(
      h("b", { style: { color: COLORS[n.type] } }, n.name),
      h("small", {}, ` ${n.type}${n.entry ? " · entry" : ""}`),
      h("div", {}, n.desc),
      h("div", { class: "muted" }, have ? "Allocated — right-click to refund" : avail ? "Click to allocate (1 point)" : "Locked: allocate an adjacent node first"),
    );
  };

  const setIds = (next: string[]) => {
    ids = next.slice(0, level);
    onChange(ids);
    draw();
  };
  const close = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    overlay.remove();
  };
  const exportEl = h("input", { type: "text", class: "export", placeholder: "Build string (paste to import)", value: "" });
  const overlay = h(
    "div",
    { class: "overlay" },
    h(
      "div",
      { class: "modal wide" },
      h("div", { class: "treehead" }, h("h3", {}, `${classId[0]!.toUpperCase()}${classId.slice(1)} talents`), pointsEl, h("button", { class: "close", onclick: close }, "Done")),
      h(
        "div",
        { class: "treetools" },
        "Presets: ",
        ...BRANCH_NAMES[classId].map((name, i) => h("button", { onclick: () => setIds(presetBuild(classId, i, level)) }, name)),
        h("button", { onclick: () => setIds([]) }, "Reset"),
        h("button", { onclick: () => { exportEl.value = exportBuild(classId, level, ids); exportEl.select(); } }, "Export"),
        h("button", { onclick: () => { const r = importBuild(exportEl.value); if (r && r.classId === classId) setIds(r.ids); else exportEl.value = ""; } }, "Import"),
        exportEl,
      ),
      stage,
      tip,
    ),
  );
  root.append(overlay);
  draw();
}
