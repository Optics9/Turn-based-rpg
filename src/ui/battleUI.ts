import { STATUSES } from "../data/statuses";
import { aiStep } from "../engine/ai/ai";
import { Battle, GameEvent } from "../engine/combat/battle";
import { Pos, aoeTiles, findPath, key, samePos } from "../engine/grid";
import type { Ability, Difficulty, Unit } from "../engine/types";
import { agg, armorOf, evasionOf, maxHp } from "../engine/units/derive";
import { BattleSetup, buildBattle } from "../sandbox/scenarios";
import { abilityLines } from "./describe";
import { clear, h } from "./dom";
import { FloatText, IsoCanvasRenderer, Overlay, UnitView } from "./renderer";
import { Sound } from "./sound";

export interface BattleOptions {
  autoHeroes: boolean;
  enemyDiff: Difficulty;
  heroDiff: Difficulty;
}

const DMG_COLOR: Record<string, string> = { slash: "#ffd0b0", pierce: "#ffd0b0", blunt: "#ffd0b0", fire: "#ff9a4a", ice: "#9ae0ff", lightning: "#fff06a", holy: "#fff6b0", shadow: "#c08aff" };

export class BattleUI {
  private b: Battle;
  private root: HTMLElement;
  private canvas: HTMLCanvasElement;
  private renderer: IsoCanvasRenderer;
  private logEl = h("div", { class: "log" });
  private orderEl = h("div", { class: "order" });
  private panelEl = h("div", { class: "unitpanel" });
  private abilEl = h("div", { class: "abilities" });
  private infoEl = h("div", { class: "info" });
  private tipEl = h("div", { class: "tip hidden" });
  private statusEl = h("div", { class: "statusline" });
  private display = new Map<string, { x: number; y: number }>();
  private flash = new Map<string, number>();
  private floats: FloatText[] = [];
  private hover: Pos | null = null;
  private selAbility: Ability | null = null;
  private inspect: Unit | null = null;
  private raf = 0;
  private aiTimer = 0;
  private disposed = false;
  private ended = false;
  private autoBtn!: HTMLButtonElement;
  private moveCache: { unit: string; ap: number; pos: string; map: Map<string, number> } | null = null;

  constructor(
    root: HTMLElement,
    private setup: BattleSetup,
    private opts: BattleOptions,
    private onExit: () => void,
  ) {
    this.root = root;
    this.b = buildBattle({ ...setup, difficulty: opts.enemyDiff });
    this.canvas = h("canvas", { class: "game" });
    this.renderer = new IsoCanvasRenderer(this.canvas);
    this.build();
    for (const u of this.b.units) this.display.set(u.id, { ...u.pos });
    this.b.onEvent = (e) => this.onEvent(e);
    this.b.start();
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__tactics = { ui: this, battle: this.b, screenOf: (p: Pos) => this.renderer.screenOf(this.b.grid, p) };
    this.refresh();
    this.raf = requestAnimationFrame(this.frame);
    window.addEventListener("keydown", this.onKey);
    this.schedule();
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.aiTimer);
    window.removeEventListener("keydown", this.onKey);
  }

  // ---------- layout ----------
  private build(): void {
    clear(this.root);
    this.autoBtn = h("button", { onclick: () => this.toggleAuto(), title: "Let the AI play your heroes" }, this.opts.autoHeroes ? "Auto: ON" : "Auto: OFF");
    const top = h(
      "div",
      { class: "topbar" },
      h("button", { onclick: () => this.exit() }, "← Setup"),
      this.orderEl,
      this.autoBtn,
      (() => {
        const m = h("button", { onclick: () => { Sound.muted = !Sound.muted; m.textContent = Sound.muted ? "🔇" : "🔊"; } }, Sound.muted ? "🔇" : "🔊");
        return m;
      })(),
    );
    this.canvas.addEventListener("mousemove", (e) => {
      this.hover = this.renderer.pick(this.b.grid, e.offsetX, e.offsetY);
      this.updateTip(e.offsetX, e.offsetY);
    });
    this.canvas.addEventListener("mouseleave", () => {
      this.hover = null;
      this.tipEl.classList.add("hidden");
    });
    this.canvas.addEventListener("click", () => this.onClick());
    this.canvas.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      this.cancelTarget();
    });
    const endBtn = h("button", { class: "endturn", onclick: () => this.endTurn() }, "End Turn (E)");
    const undoBtn = h("button", { onclick: () => this.undo() }, "Undo Move (U)");
    const bottom = h("div", { class: "bottombar" }, this.panelEl, h("div", { class: "abilwrap" }, this.abilEl, this.infoEl), h("div", { class: "actions" }, undoBtn, endBtn));
    const stage = h("div", { class: "stage" }, this.canvas, this.tipEl, this.statusEl);
    this.root.append(h("div", { class: "battle" }, top, h("div", { class: "mid" }, stage, h("div", { class: "side" }, h("h4", {}, "Combat log"), this.logEl)), bottom));
  }

  private exit(): void {
    this.dispose();
    this.onExit();
  }

  private toggleAuto(): void {
    this.opts.autoHeroes = !this.opts.autoHeroes;
    this.autoBtn.textContent = this.opts.autoHeroes ? "Auto: ON" : "Auto: OFF";
    this.cancelTarget();
    this.schedule();
  }

  // ---------- state helpers ----------
  private get playerTurn(): boolean {
    const a = this.b.active;
    return !!a && a.team === "hero" && !this.opts.autoHeroes && this.b.state === "active" && !this.ended;
  }

  private moveMap(): Map<string, number> {
    const a = this.b.active;
    if (!a || !this.playerTurn) return new Map();
    const pk = key(a.pos);
    if (this.moveCache && this.moveCache.unit === a.id && this.moveCache.ap === a.ap && this.moveCache.pos === pk) return this.moveCache.map;
    const map = this.b.moveRange(a);
    this.moveCache = { unit: a.id, ap: a.ap, pos: pk, map };
    return map;
  }

  private schedule(): void {
    clearTimeout(this.aiTimer);
    if (this.disposed || this.b.state !== "active") return;
    const a = this.b.active;
    if (!a) return;
    if (a.team === "enemy" || this.opts.autoHeroes) {
      this.aiTimer = window.setTimeout(() => {
        if (this.disposed) return;
        const cur = this.b.active;
        if (!cur) return;
        const diff = cur.team === "enemy" ? this.opts.enemyDiff : this.opts.heroDiff;
        const acted = aiStep(this.b, cur, diff);
        if (!acted && this.b.active === cur) this.b.endTurn();
        this.refresh();
        this.schedule();
      }, 650);
    }
  }

  // ---------- actions ----------
  private selectAbility(ab: Ability): void {
    const u = this.b.active;
    if (!u || !this.playerTurn) return;
    Sound.play("click");
    if (this.selAbility?.id === ab.id) return this.cancelTarget();
    if (ab.target !== "self" && this.b.targets(u, ab).length === 0) {
      const r = this.b.canUse(u, ab, u.pos).reason ?? "";
      this.flashStatus(/^(Not enough|Cooldown|Silenced|Wrong)/.test(r) ? `${ab.name}: ${r}` : `${ab.name}: no valid targets in range`);
      return;
    }
    if (ab.target === "self" && !this.b.canUse(u, ab, u.pos).ok) {
      this.flashStatus(`${ab.name}: ${this.b.canUse(u, ab, u.pos).reason}`);
      return;
    }
    if (ab.target === "self" && !ab.aoe) {
      // instant self cast
      if (this.b.use(u, ab.id, u.pos)) this.afterAction();
      return;
    }
    this.selAbility = ab;
    this.refresh();
  }

  private cancelTarget(): void {
    this.selAbility = null;
    this.refresh();
  }

  private onClick(): void {
    const u = this.b.active;
    const t = this.hover;
    if (!t) return;
    const clicked = this.b.unitAt(t) ?? this.b.unitAt(t, true);
    if (!u || !this.playerTurn) {
      this.inspect = clicked ?? null;
      this.refresh();
      return;
    }
    if (this.selAbility) {
      const ab = this.selAbility;
      const centre = ab.target === "self" ? u.pos : t;
      if (this.b.canUse(u, ab, centre).ok) {
        if (this.b.use(u, ab.id, centre)) this.afterAction(ab);
      } else this.flashStatus(this.b.canUse(u, ab, centre).reason ?? "Invalid target");
      return;
    }
    if (clicked && clicked !== u) {
      this.inspect = clicked;
      this.refresh();
      return;
    }
    if (this.moveMap().has(key(t))) {
      const r = this.b.move(u, t);
      if (r.ok) Sound.play("turn");
      this.refresh();
    }
  }

  private afterAction(ab?: Ability): void {
    // keep the same ability selected for repeat use when still affordable and it has targets
    const u = this.b.active;
    if (ab && u && this.b.state === "active" && ab.target !== "self" && u.ap >= ab.ap && this.b.targets(u, ab).length) this.selAbility = ab;
    else this.selAbility = null;
    this.refresh();
    this.checkEnd();
  }

  private endTurn(): void {
    if (!this.playerTurn) return;
    this.selAbility = null;
    this.b.endTurn();
    this.refresh();
    this.schedule();
  }

  private undo(): void {
    if (this.playerTurn && this.b.undoMove()) this.refresh();
  }

  private onKey = (e: KeyboardEvent): void => {
    if ((e.target as HTMLElement)?.tagName === "INPUT") return;
    const u = this.b.active;
    if (e.key === "Escape") this.cancelTarget();
    else if (e.key.toLowerCase() === "e") this.endTurn();
    else if (e.key.toLowerCase() === "u") this.undo();
    else if (u && this.playerTurn && /^[0-9]$/.test(e.key)) {
      const i = e.key === "0" ? 9 : Number(e.key) - 1;
      const ab = u.abilities[i];
      if (ab) this.selectAbility(ab);
    }
  };

  // ---------- events ----------
  private onEvent(e: GameEvent): void {
    const now = performance.now();
    const unit = e.unit ? this.b.unit(e.unit) : undefined;
    const pos = unit?.pos ?? e.to;
    this.log(e);
    switch (e.k) {
      case "damage":
        if (pos) this.floats.push({ pos: { ...pos }, text: `-${e.amount}`, color: e.crit ? "#ffe04a" : DMG_COLOR[e.type ?? ""] ?? "#fff", born: now, big: e.crit });
        if (e.unit) this.flash.set(e.unit, 1);
        Sound.play(e.crit ? "crit" : "hit");
        break;
      case "miss":
        if (pos) this.floats.push({ pos: { ...pos }, text: "Miss", color: "#aaa", born: now });
        Sound.play("miss");
        break;
      case "heal":
        if (pos) this.floats.push({ pos: { ...pos }, text: `+${e.amount}`, color: "#6aff9a", born: now });
        Sound.play("heal");
        break;
      case "status":
        if (pos && e.ability && e.text.includes("gains")) this.floats.push({ pos: { ...pos }, text: STATUSES[e.ability]?.name ?? e.ability, color: STATUSES[e.ability]?.kind === "debuff" ? "#ff9a9a" : "#9ad0ff", born: now + 150 });
        Sound.play("status");
        break;
      case "death":
        Sound.play("death");
        break;
      case "cast":
        Sound.play("cast");
        break;
      case "turn":
        break;
      case "end":
        break;
    }
  }

  private log(e: GameEvent): void {
    const cls = { damage: "dmg", heal: "heal", death: "death", round: "round", end: "round", miss: "miss", status: "status", turn: "turn" }[e.k as string] ?? "";
    const line = h("div", { class: `ll ${cls}` }, e.text);
    this.logEl.append(line);
    while (this.logEl.childElementCount > 300) this.logEl.firstElementChild?.remove();
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  private flashStatus(t: string): void {
    this.statusEl.textContent = t;
    this.statusEl.classList.add("show");
    setTimeout(() => this.statusEl.classList.remove("show"), 1600);
  }

  private checkEnd(): void {
    if (this.b.state === "active" || this.ended) return;
    this.ended = true;
    clearTimeout(this.aiTimer);
    Sound.play(this.b.state === "victory" ? "victory" : "defeat");
    const title = this.b.state === "victory" ? "Victory!" : this.b.state === "defeat" ? "Defeat" : "Stalemate";
    const heroes = this.b.units.filter((u) => u.team === "hero");
    const box = h(
      "div",
      { class: "overlay" },
      h(
        "div",
        { class: "modal" },
        h("h2", {}, title),
        h("p", {}, `${this.b.round} rounds · ${heroes.filter((u) => u.alive).length}/${heroes.length} heroes standing`),
        h("button", { onclick: () => { this.dispose(); this.onExit(); } }, "Back to setup"),
        h("button", { onclick: () => { this.dispose(); new BattleUI(this.root, { ...this.setup, seed: this.setup.seed + 1 }, this.opts, this.onExit); } }, "Fight again (new seed)"),
      ),
    );
    this.root.querySelector(".battle")?.append(box);
  }

  // ---------- rendering ----------
  private refresh(): void {
    if (this.disposed) return;
    this.renderOrder();
    this.renderPanel();
    this.renderAbilities();
    this.checkEnd();
  }

  private renderOrder(): void {
    clear(this.orderEl);
    this.orderEl.append(h("span", { class: "rnd" }, `Round ${this.b.round}`));
    const act = this.b.active;
    this.b.order.forEach((u, i) => {
      if (!u.alive || i < this.b.turnIdx) return;
      const frac = u.hp / maxHp(u);
      this.orderEl.append(
        h("div", { class: `chip ${u.team} ${u === act ? "current" : ""}`, title: `${u.name} — ${u.hp}/${maxHp(u)} HP`, onclick: () => { this.inspect = u; this.refresh(); } }, h("b", {}, u.name.replace(/^(\w{3})\w*/, "$1").slice(0, 4)), h("i", { style: { width: `${Math.round(frac * 100)}%` } })),
      );
    });
  }

  private unitCard(u: Unit): HTMLElement {
    const a = agg(u);
    const mhp = maxHp(u, a);
    const bar = (cur: number, max: number, cls: string) => h("div", { class: `bar ${cls}` }, h("i", { style: { width: `${Math.max(0, Math.min(100, (cur / max) * 100))}%` } }), h("span", {}, `${Math.round(cur)}/${max}`));
    const dots = [];
    for (let i = 0; i < Math.max(u.ap, 6); i++) dots.push(h("span", { class: `pip ${i < u.ap ? "on" : ""}` }));
    return h(
      "div",
      { class: "card" },
      h("div", { class: "name" }, `${u.name} `, h("small", {}, `Lv ${u.level}${u.classId ? " " + u.classId : ""}${u.alive ? "" : " (fallen)"}`)),
      bar(u.hp, mhp, "hp"),
      u.team === "hero" || u === this.b.active ? bar(u.res.cur, u.res.max, `res ${u.res.kind}`) : null,
      h("div", { class: "aprow" }, "AP ", ...dots, u.combo ? h("span", { class: "combo" }, ` ◆${u.combo}`) : null),
      h("div", { class: "stats" }, `STR ${u.baseStats.str + a.stats.str} DEX ${u.baseStats.dex + a.stats.dex} INT ${u.baseStats.int + a.stats.int} VIT ${u.baseStats.vit + a.stats.vit} SPI ${u.baseStats.spi + a.stats.spi} SPD ${u.baseStats.spd + a.stats.spd}`),
      h("div", { class: "stats" }, `Armor ${Math.round(armorOf(u, a))} · Evasion ${Math.round(evasionOf(u, a))} · ${u.weapon.name} (${u.weapon.type}, rng ${u.weapon.range})`),
      h("div", { class: "stats" }, "Resist: " + (Object.entries(a.resist).filter(([, v]) => v !== 0).map(([k, v]) => `${k} ${v > 0 ? "+" : ""}${v}%`).join(", ") || "—")),
      h("div", { class: "chips" }, ...u.statuses.map((s) => h("span", { class: `st ${STATUSES[s.id]?.kind}`, title: `${STATUSES[s.id]?.name}: ${s.dur} turn(s)${s.stacks > 1 ? `, ${s.stacks} stacks` : ""}` }, `${STATUSES[s.id]?.name ?? s.id}${s.stacks > 1 ? ` ×${s.stacks}` : ""} ${s.dur}`))),
    );
  }

  private renderPanel(): void {
    clear(this.panelEl);
    const u = this.inspect ?? this.b.active;
    if (u) this.panelEl.append(this.unitCard(u));
  }

  private renderAbilities(): void {
    clear(this.abilEl);
    clear(this.infoEl);
    const u = this.b.active;
    if (!u || u.team !== "hero") {
      this.abilEl.append(h("div", { class: "hint" }, u ? `${u.name} is acting…` : ""));
      return;
    }
    if (this.opts.autoHeroes) this.abilEl.append(h("div", { class: "hint" }, "Auto-play is on: heroes are AI-controlled."));
    u.abilities.forEach((ab, i) => {
      const ok = this.b.canUse(u, ab, ab.target === "self" ? u.pos : u.pos);
      // For non-self abilities the position-specific reasons are checked on click; here check cost-type reasons.
      const reason = !ok.ok && ["Not enough AP", "Dead", "Silenced", "Wrong weapon"].some((r) => ok.reason?.startsWith(r)) || (ok.reason ?? "").startsWith("Not enough") || (ok.reason ?? "").startsWith("Cooldown") ? ok.reason : undefined;
      const btn = h(
        "button",
        {
          class: `abil ${this.selAbility?.id === ab.id ? "sel" : ""} ${reason ? "off" : ""}`,
          disabled: !!reason || !this.playerTurn,
          onclick: () => this.selectAbility(ab),
          onmouseenter: () => this.showInfo(u, ab, reason),
          onmouseleave: () => clear(this.infoEl),
        },
        h("span", { class: "key" }, String(i + 1 > 9 ? 0 : i + 1)),
        h("span", { class: "an" }, ab.name),
        h("span", { class: "ac" }, `${ab.ap}AP${ab.cost ? ` · ${ab.cost}` : ""}${(u.cooldowns[ab.id] ?? 0) > 0 ? ` · cd${u.cooldowns[ab.id]}` : ""}`),
      );
      this.abilEl.append(btn);
    });
  }

  private showInfo(u: Unit, ab: Ability, reason?: string): void {
    clear(this.infoEl);
    this.infoEl.append(h("b", {}, ab.name), ...abilityLines(u, ab).map((l) => h("div", {}, l)));
    if (reason) this.infoEl.append(h("div", { class: "warn" }, reason));
  }

  private updateTip(mx: number, my: number): void {
    const u = this.b.active;
    const t = this.hover;
    if (!t) return;
    const target = this.b.unitAt(t) ?? this.b.unitAt(t, true);
    clear(this.tipEl);
    let show = false;
    if (target) {
      this.tipEl.append(h("b", {}, `${target.name} `), h("span", {}, `${target.hp}/${maxHp(target)} HP`));
      show = true;
    }
    if (u && this.selAbility && this.playerTurn && this.b.canUse(u, this.selAbility, this.selAbility.target === "self" ? u.pos : t).ok) {
      const ab = this.selAbility;
      for (const p of this.b.preview(u, ab, ab.target === "self" ? u.pos : t)) {
        const line =
          p.kind === "damage"
            ? `${p.unit.name}: ${p.hit}% hit · ${Math.round(p.crit)}% crit · ${p.min}-${p.max}${p.kills ? " ☠" : ""}`
            : p.kind === "heal"
              ? `${p.unit.name}: heals ~${Math.round(p.avg)}`
              : `${p.unit.name}: effect`;
        this.tipEl.append(h("div", { class: p.kind }, line));
      }
      show = true;
    } else if (u && this.playerTurn && target && target !== u && target.team !== u.team) {
      this.tipEl.append(h("div", { class: "hintline" }, "Select an ability to target"));
    }
    this.tipEl.style.left = `${mx + 14}px`;
    this.tipEl.style.top = `${my + 14}px`;
    this.tipEl.classList.toggle("hidden", !show);
  }

  private overlays(): Overlay[] {
    const out: Overlay[] = [];
    const u = this.b.active;
    if (!u || !this.playerTurn) {
      if (this.hover) out.push({ kind: "hover", tiles: [this.hover] });
      return out;
    }
    if (this.selAbility) {
      const ab = this.selAbility;
      if (ab.target === "self") {
        const shape = ab.aoe ? aoeTiles(this.b.grid, u.pos, u.pos, ab.aoe) : [];
        out.push({ kind: "aoe", tiles: [u.pos, ...shape] });
      } else {
        const valid = this.b.targets(u, ab);
        const tgtKind = ab.target === "ally" || ab.target === "dead_ally" ? "friendly" : "target";
        out.push({ kind: tgtKind, tiles: ab.target === "tile" || ab.pre === "blink" ? valid : valid });
        if (this.hover && valid.some((p) => samePos(p, this.hover!))) {
          const centre = this.hover;
          if (ab.aoe) {
            if (ab.aoe.shape === "chain") out.push({ kind: "aoe", tiles: this.b.affected(u, ab, centre).map((x) => x.pos) });
            else out.push({ kind: "aoe", tiles: aoeTiles(this.b.grid, u.pos, centre, ab.aoe) });
          } else out.push({ kind: "aoe", tiles: [centre] });
        }
      }
    } else {
      const m = this.moveMap();
      const tiles = [...m.keys()].map((k) => { const [x, y] = k.split(",").map(Number) as [number, number]; return { x, y }; });
      out.push({ kind: "move", tiles });
      if (this.hover && m.has(key(this.hover))) {
        const p = findPath(this.b.grid, u.pos, this.hover, { blocked: this.b.blocked(u) });
        if (p) out.push({ kind: "path", tiles: p.slice(1) });
      }
    }
    if (this.hover) out.push({ kind: "hover", tiles: [this.hover] });
    return out;
  }

  private frame = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const views: UnitView[] = this.b.units.map((u) => {
      const d = this.display.get(u.id) ?? { ...u.pos };
      const dx = u.pos.x - d.x;
      const dy = u.pos.y - d.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.02) {
        const step = Math.min(dist, 0.22);
        d.x += (dx / dist) * step;
        d.y += (dy / dist) * step;
      } else {
        d.x = u.pos.x;
        d.y = u.pos.y;
      }
      this.display.set(u.id, d);
      const f = Math.max(0, (this.flash.get(u.id) ?? 0) - 0.05);
      this.flash.set(u.id, f);
      return {
        id: u.id, pos: d, color: u.color, label: (u.classId ?? u.enemyId ?? "?").slice(0, 1).toUpperCase(), hp: u.hp, maxHp: maxHp(u), team: u.team, alive: u.alive, flash: f,
        statuses: u.statuses.map((s) => s.id), boss: u.boss, active: u === this.b.active, selected: u === this.inspect,
      };
    });
    this.floats = this.floats.filter((f) => now - f.born < 1200);
    this.renderer.draw(this.b.grid, views, this.overlays(), this.floats, now);
    this.raf = requestAnimationFrame(this.frame);
  };
}
