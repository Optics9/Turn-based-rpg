import { STATUSES } from "../../data/statuses";
import { Grid, Pos, dist, findPath, hasLOS, key, aoeTiles, pushDir, reachable, samePos } from "../grid";
import { Rng } from "../rng/rng";
import type { Ability, DamageType, Effect, Team, Unit } from "../types";
import { agg, apMax, hasFlag, hasStatus, maxHp, statOf } from "../units/derive";
import { DamageEffect, calcDamage, calcHeal, scaleVal } from "./damage";

export interface GameEvent {
  k: "round" | "turn" | "cast" | "move" | "damage" | "miss" | "heal" | "status" | "death" | "info" | "end" | "revive" | "push";
  text: string;
  unit?: string;
  src?: string;
  amount?: number;
  crit?: boolean;
  type?: DamageType;
  from?: Pos;
  to?: Pos;
  ability?: string;
}

export type BattleState = "active" | "victory" | "defeat" | "draw";
export const MAX_ROUNDS = 40;

export interface PreviewHit {
  unit: Unit;
  kind: "damage" | "heal" | "other";
  hit: number;
  crit: number;
  min: number;
  max: number;
  avg: number;
  kills: boolean;
}

interface Ctx {
  stealth: boolean;
  free: boolean;
  counter: boolean;
}

export class Battle {
  round = 0;
  order: Unit[] = [];
  turnIdx = -1;
  state: BattleState = "active";
  log: GameEvent[] = [];
  onEvent?: (e: GameEvent) => void;
  undoSnap: { unit: string; pos: Pos; ap: number } | null = null;

  constructor(
    readonly grid: Grid,
    readonly units: Unit[],
    readonly rng: Rng,
  ) {}

  // ---------- queries ----------
  get active(): Unit | undefined {
    return this.order[this.turnIdx];
  }
  get world() {
    return { grid: this.grid, units: this.units };
  }
  unit(id: string): Unit | undefined {
    return this.units.find((u) => u.id === id);
  }
  living(team?: Team): Unit[] {
    return this.units.filter((u) => u.alive && (!team || u.team === team));
  }
  unitAt(p: Pos, dead = false): Unit | undefined {
    return this.units.find((u) => u.alive === !dead && samePos(u.pos, p));
  }
  foes(u: Unit): Unit[] {
    return this.living().filter((o) => o.team !== u.team);
  }
  friends(u: Unit): Unit[] {
    return this.living(u.team);
  }
  rangeOf(u: Unit, ab: Ability): number {
    return ab.range.max < 0 ? u.weapon.range : ab.range.max;
  }
  hp(u: Unit): number {
    return maxHp(u);
  }

  emit(e: GameEvent): void {
    this.log.push(e);
    this.onEvent?.(e);
  }

  // ---------- turn flow ----------
  start(): void {
    this.startRound();
  }

  private startRound(): void {
    this.round++;
    if (this.round > MAX_ROUNDS) {
      this.state = "draw";
      this.emit({ k: "end", text: "The battle drags on with no victor." });
      return;
    }
    for (const u of this.living()) u.initiative = statOf(u, "spd") + agg(u).init + this.rng.int(1, 10);
    this.order = this.living().sort((a, b) => b.initiative - a.initiative || (a.team === "hero" ? -1 : 1));
    this.turnIdx = 0;
    this.emit({ k: "round", text: `— Round ${this.round} —` });
    this.beginTurn();
  }

  private beginTurn(): void {
    const u = this.active;
    if (!u || this.state !== "active") return;
    if (!u.alive) return this.advance();
    this.undoSnap = null;
    const a = agg(u);
    u.ap = apMax(u, a);
    u.res.cur = Math.max(0, Math.min(u.res.max, u.res.cur + u.res.regen + a.resRegen - u.res.decay));
    for (const k of Object.keys(u.cooldowns)) if ((u.cooldowns[k] = Math.max(0, u.cooldowns[k]! - 1)) === 0) delete u.cooldowns[k];
    this.emit({ k: "turn", unit: u.id, text: `${u.name}'s turn` });
    // Damage / healing over time
    for (const s of [...u.statuses]) {
      const d = STATUSES[s.id];
      if (!d) continue;
      if (d.dot) this.rawDamage(u, s.power * s.stacks, d.dot, undefined, `${d.name}`);
      if (d.hot) this.healUnit(u, s.power * s.stacks, undefined, d.name);
      if (!u.alive) break;
    }
    if (this.state !== "active") return;
    if (u.alive && hasFlag(u, "stunned")) {
      u.ap = 0;
      this.emit({ k: "info", unit: u.id, text: `${u.name} is stunned and loses the turn.` });
      this.endTurn();
    }
  }

  endTurn(): void {
    const u = this.active;
    if (!u || this.state !== "active") return;
    for (const s of [...u.statuses]) {
      s.dur--;
      if (s.dur <= 0) this.removeStatus(u, s.id, true);
    }
    this.undoSnap = null;
    this.advance();
  }

  private advance(): void {
    if (this.checkEnd()) return;
    this.turnIdx++;
    while (this.turnIdx < this.order.length && !this.order[this.turnIdx]!.alive) this.turnIdx++;
    if (this.turnIdx >= this.order.length) this.startRound();
    else this.beginTurn();
  }

  private checkEnd(): boolean {
    if (this.state !== "active") return true;
    if (this.living("enemy").length === 0) this.state = "victory";
    else if (this.living("hero").length === 0) this.state = "defeat";
    else return false;
    this.emit({ k: "end", text: this.state === "victory" ? "Victory!" : "Defeat..." });
    return true;
  }

  // ---------- movement ----------
  blocked(except?: Unit): Set<string> {
    return new Set(this.living().filter((u) => u !== except).map((u) => key(u.pos)));
  }
  moveRange(u: Unit): Map<string, number> {
    if (!u.alive || hasFlag(u, "rooted") || u.ap <= 0) return new Map();
    const m = reachable(this.grid, u.pos, u.ap, { blocked: this.blocked(u) });
    m.delete(key(u.pos));
    return m;
  }

  move(u: Unit, dest: Pos): { ok: boolean; interrupted: boolean } {
    if (this.active !== u || !u.alive || hasFlag(u, "rooted")) return { ok: false, interrupted: false };
    const path = findPath(this.grid, u.pos, dest, { blocked: this.blocked(u) });
    if (!path || path.length < 2) return { ok: false, interrupted: false };
    let cost = 0;
    for (let i = 1; i < path.length; i++) cost += this.grid.stepCost(path[i - 1]!, path[i]!);
    if (cost > u.ap) return { ok: false, interrupted: false };
    const snap = this.undoSnap ?? { unit: u.id, pos: { ...u.pos }, ap: u.ap };
    let interrupted = false;
    for (let i = 1; i < path.length; i++) {
      const from = u.pos;
      u.ap -= this.grid.stepCost(path[i - 1]!, path[i]!);
      u.pos = { ...path[i]! };
      this.emit({ k: "move", unit: u.id, from, to: u.pos, text: `${u.name} moves.` });
      if (this.checkOverwatch(u)) interrupted = true;
      if (!u.alive || this.state !== "active") break;
    }
    this.undoSnap = interrupted ? null : snap;
    this.checkEnd();
    return { ok: true, interrupted };
  }

  undoMove(): boolean {
    const s = this.undoSnap;
    const u = this.active;
    if (!s || !u || u.id !== s.unit || this.unitAt(s.pos)) return false;
    u.pos = { ...s.pos };
    u.ap = s.ap;
    this.undoSnap = null;
    this.emit({ k: "info", text: `${u.name} retraces their steps.` });
    return true;
  }

  private checkOverwatch(mover: Unit): boolean {
    let fired = false;
    for (const o of this.foes(mover)) {
      if (!hasFlag(o, "overwatch") || !mover.alive) continue;
      const atk = o.abilities.find((a) => a.id === "attack");
      if (!atk) continue;
      const d = dist(o.pos, mover.pos);
      if (d < atk.range.min || d > this.rangeOf(o, atk) || (d > 1 && !hasLOS(this.grid, o.pos, mover.pos))) continue;
      this.removeStatus(o, "overwatch", false);
      this.emit({ k: "info", unit: o.id, text: `${o.name} fires from overwatch!` });
      this.resolve(o, atk, mover.pos, { stealth: false, free: true, counter: true });
      fired = true;
    }
    return fired;
  }

  // ---------- targeting ----------
  canUse(u: Unit, ab: Ability, pos: Pos): { ok: boolean; reason?: string } {
    if (!u.alive) return { ok: false, reason: "Dead" };
    if (u.ap < ab.ap) return { ok: false, reason: "Not enough AP" };
    if (ab.cost && u.res.cur < ab.cost) return { ok: false, reason: `Not enough ${u.res.kind}` };
    if ((u.cooldowns[ab.id] ?? 0) > 0) return { ok: false, reason: `Cooldown (${u.cooldowns[ab.id]})` };
    if (ab.spell && hasFlag(u, "silenced")) return { ok: false, reason: "Silenced" };
    if (ab.weapon && !ab.weapon.includes(u.weapon.wclass)) return { ok: false, reason: "Wrong weapon" };
    if (ab.target === "self") return { ok: true };
    const d = dist(u.pos, pos);
    const max = this.rangeOf(u, ab);
    if (!this.grid.inBounds(pos)) return { ok: false, reason: "Out of bounds" };
    if (d < ab.range.min || d > max) return { ok: false, reason: "Out of range" };
    const needLos = ab.los ?? max > 1;
    if (needLos && d > 1 && !hasLOS(this.grid, u.pos, pos)) return { ok: false, reason: "No line of sight" };
    if (ab.target === "tile") {
      if (ab.pre === "blink" && (!this.grid.isWalkable(pos) || this.unitAt(pos))) return { ok: false, reason: "Blocked" };
      return { ok: true };
    }
    if (ab.target === "dead_ally") {
      const t = this.unitAt(pos, true);
      if (!t || t.team !== u.team || this.unitAt(pos)) return { ok: false, reason: "No fallen ally" };
      return { ok: true };
    }
    const t = this.unitAt(pos);
    if (!t) return { ok: false, reason: "No target" };
    if (ab.target === "enemy") {
      if (t.team === u.team) return { ok: false, reason: "Not an enemy" };
      if (hasFlag(t, "stealth") && d > 1) return { ok: false, reason: "Target is hidden" };
      const ts = u.statuses.find((s) => s.id === "taunted");
      const taunter = ts?.source ? this.unit(ts.source) : undefined;
      if (taunter?.alive && taunter !== t) {
        const td = dist(u.pos, taunter.pos);
        if (td >= ab.range.min && td <= max && (td <= 1 || hasLOS(this.grid, u.pos, taunter.pos))) return { ok: false, reason: "Taunted" };
      }
      if (ab.pre === "dash" && !this.dashDestination(u, t.pos)) return { ok: false, reason: "No path" };
    } else if (t.team !== u.team) return { ok: false, reason: "Not an ally" };
    return { ok: true };
  }

  /** All valid target tiles for an ability from the unit's current position. */
  targets(u: Unit, ab: Ability): Pos[] {
    if (ab.target === "self") return this.canUse(u, ab, u.pos).ok ? [u.pos] : [];
    const out: Pos[] = [];
    const max = this.rangeOf(u, ab);
    for (let x = u.pos.x - max; x <= u.pos.x + max; x++)
      for (let y = u.pos.y - max; y <= u.pos.y + max; y++) {
        const p = { x, y };
        if (this.canUse(u, ab, p).ok) out.push(p);
      }
    return out;
  }

  dashDestination(u: Unit, targetPos: Pos): Pos | null {
    if (dist(u.pos, targetPos) === 1) return u.pos;
    const path = findPath(this.grid, u.pos, targetPos, { blocked: new Set([...this.blocked(u)].filter((k) => k !== key(targetPos))) });
    if (!path || path.length < 3) return null;
    const dest = path[path.length - 2]!;
    return this.unitAt(dest) ? null : dest;
  }

  affected(u: Unit, ab: Ability, pos: Pos): Unit[] {
    const centre = ab.target === "self" ? u.pos : pos;
    if (ab.target === "dead_ally") {
      const t = this.unitAt(pos, true);
      return t ? [t] : [];
    }
    if (!ab.aoe) {
      if (ab.target === "self") return [u];
      const t = this.unitAt(pos);
      return t ? [t] : [];
    }
    if (ab.aoe.shape === "chain") {
      const hit: Unit[] = [];
      const first = this.unitAt(pos);
      if (!first) return hit;
      hit.push(first);
      let cur = first;
      for (let i = 0; i < ab.aoe.size; i++) {
        const next = this.living()
          .filter((o) => o.team === first.team && !hit.includes(o) && dist(o.pos, cur.pos) <= 3 && hasLOS(this.grid, cur.pos, o.pos))
          .sort((a, b) => dist(a.pos, cur.pos) - dist(b.pos, cur.pos))[0];
        if (!next) break;
        hit.push(next);
        cur = next;
      }
      return hit;
    }
    const origin = ab.aoe.shape === "burst" ? centre : u.pos;
    return aoeTiles(this.grid, u.pos, centre, ab.aoe)
      .filter((t) => samePos(t, origin) || hasLOS(this.grid, origin, t))
      .map((t) => this.unitAt(t))
      .filter((x): x is Unit => !!x);
  }

  private recipients(u: Unit, eff: Effect, list: Unit[]): Unit[] {
    switch (eff.t) {
      case "damage":
      case "push":
        return list.filter((x) => x.team !== u.team && x.alive);
      case "heal":
      case "cleanse":
      case "res":
        return list.filter((x) => x.team === u.team && x.alive);
      case "revive":
        return list.filter((x) => x.team === u.team && !x.alive);
      case "status": {
        const d = STATUSES[eff.id];
        return list.filter((x) => x.alive && (d?.kind === "debuff" ? x.team !== u.team : x.team === u.team));
      }
    }
  }

  isHostile(ab: Ability): boolean {
    return ab.effects.some((e) => e.t === "damage" || e.t === "push" || (e.t === "status" && STATUSES[e.id]?.kind === "debuff"));
  }

  preview(u: Unit, ab: Ability, pos: Pos): PreviewHit[] {
    const list = this.affected(u, ab, pos);
    const out: PreviewHit[] = [];
    const stealth = hasFlag(u, "stealth");
    for (const eff of ab.effects) {
      for (const t of this.recipients(u, eff, list)) {
        if (eff.t === "damage") {
          const c = calcDamage(this.world, u, t, ab, eff, stealth);
          out.push({ unit: t, kind: "damage", hit: c.hit, crit: c.crit, min: c.min, max: c.max, avg: c.avg, kills: c.min >= t.hp });
        } else if (eff.t === "heal") {
          const h = calcHeal(u, t, eff);
          out.push({ unit: t, kind: "heal", hit: 100, crit: 0, min: Math.round(h * 0.95), max: Math.round(h * 1.05), avg: Math.min(h, maxHp(t) - t.hp), kills: false });
        } else if (eff.t === "revive") {
          out.push({ unit: t, kind: "heal", hit: 100, crit: 0, min: 0, max: 0, avg: maxHp(t) * eff.pct, kills: false });
        } else out.push({ unit: t, kind: "other", hit: 100, crit: 0, min: 0, max: 0, avg: 0, kills: false });
      }
    }
    return out;
  }

  // ---------- acting ----------
  use(u: Unit, abilityId: string, pos: Pos): boolean {
    if (this.active !== u || this.state !== "active") return false;
    const ab = u.abilities.find((a) => a.id === abilityId);
    if (!ab || !this.canUse(u, ab, pos).ok) return false;
    u.ap -= ab.ap;
    if (ab.cost) u.res.cur -= ab.cost;
    if (ab.cooldown) u.cooldowns[ab.id] = ab.cooldown + 1;
    this.undoSnap = null;
    this.resolve(u, ab, pos, { stealth: hasFlag(u, "stealth"), free: false, counter: false });
    this.checkEnd();
    return true;
  }

  private resolve(u: Unit, ab: Ability, pos: Pos, ctx: Ctx): void {
    this.emit({ k: "cast", unit: u.id, ability: ab.id, to: pos, text: `${u.name} uses ${ab.name}.` });
    // Movement component
    if (ab.pre === "dash") {
      const t = this.unitAt(pos);
      const dest = t ? this.dashDestination(u, t.pos) : null;
      if (dest && !samePos(dest, u.pos)) {
        const from = u.pos;
        u.pos = { ...dest };
        this.emit({ k: "move", unit: u.id, from, to: dest, text: `${u.name} charges forward.` });
      }
    } else if (ab.pre === "blink") {
      const from = u.pos;
      u.pos = { ...pos };
      this.emit({ k: "move", unit: u.id, from, to: pos, text: `${u.name} blinks away.` });
    }
    for (const e of ab.self ?? []) this.applySelfEffect(u, ab, e);
    const list = this.affected(u, ab, ab.pre === "dash" ? pos : pos);
    const landed = new Map<Unit, boolean>();
    for (const eff of ab.effects) {
      for (const t of this.recipients(u, eff, list)) {
        if (!t.alive && eff.t !== "revive") continue;
        if (eff.t === "damage") {
          landed.set(t, this.dealDamage(u, t, ab, eff, ctx));
        } else if (landed.get(t) === false) {
          continue; // on-hit effects skipped when the attack missed
        } else if (eff.t === "heal") {
          this.healUnit(t, calcHeal(u, t, eff) * (0.95 + this.rng.next() * 0.1), u, ab.name);
        } else if (eff.t === "status") {
          this.tryStatus(u, t, eff);
        } else if (eff.t === "push") {
          this.pushUnit(u, t, eff.dist);
        } else if (eff.t === "cleanse") {
          for (const s of [...t.statuses]) {
            const d = STATUSES[s.id];
            if (!d) continue;
            if ((eff.kind === "debuff" && d.kind === "debuff") || (eff.kind === "buff" && d.kind === "buff") || (eff.kind === "dot" && d.dot)) this.removeStatus(t, s.id, true);
          }
        } else if (eff.t === "revive") {
          t.alive = true;
          t.hp = Math.max(1, Math.round(maxHp(t) * eff.pct));
          t.ap = 0;
          t.statuses = [];
          this.emit({ k: "revive", unit: t.id, text: `${t.name} is revived with ${t.hp} HP!` });
        } else if (eff.t === "res") {
          t.res.cur = Math.min(t.res.max, t.res.cur + eff.amount);
        }
      }
    }
    if (ab.comboSpend) u.combo = 0;
    if (ab.comboGain) u.combo = Math.min(5, u.combo + ab.comboGain);
    if (ab.resGain && u.alive) u.res.cur = Math.min(u.res.max, u.res.cur + ab.resGain);
    if (ctx.stealth && this.isHostile(ab) && u.alive) this.removeStatus(u, "stealth", true);
  }

  private applySelfEffect(u: Unit, ab: Ability, e: Effect): void {
    if (e.t === "status") this.tryStatus(u, u, e);
    else if (e.t === "res") u.res.cur = Math.min(u.res.max, u.res.cur + e.amount);
    else if (e.t === "heal") this.healUnit(u, calcHeal(u, u, e), u, ab.name);
    else if (e.t === "cleanse") for (const s of [...u.statuses]) if (STATUSES[s.id]?.kind === (e.kind === "buff" ? "buff" : "debuff")) this.removeStatus(u, s.id, true);
  }

  private dealDamage(u: Unit, t: Unit, ab: Ability, eff: DamageEffect, ctx: Ctx): boolean {
    const c = calcDamage(this.world, u, t, ab, eff, ctx.stealth);
    if (c.canMiss && !this.rng.chance(c.hit / 100)) {
      this.emit({ k: "miss", unit: t.id, src: u.id, text: `${u.name}'s ${ab.name} misses ${t.name}.` });
      return false;
    }
    const crit = this.rng.chance(c.crit / 100);
    let amount = c.base * (0.9 + this.rng.next() * 0.2) * (crit ? c.critMult : 1);
    const dealt = this.rawDamage(t, amount, c.type, u, ab.name, crit, true);
    // Elemental reactions
    if (t.alive) {
      if (c.type === "ice" && hasStatus(t, "wet")) {
        this.removeStatus(t, "wet", true);
        this.addStatus(t, "frozen", { dur: 1, power: 0, source: u.id });
        this.emit({ k: "info", unit: t.id, text: `${t.name} is flash-frozen!` });
      } else if (c.type === "blunt" && hasStatus(t, "frozen")) {
        this.removeStatus(t, "frozen", true);
        this.emit({ k: "info", unit: t.id, text: `The ice shatters!` });
      } else if (c.type === "fire" && hasStatus(t, "frozen")) this.removeStatus(t, "frozen", true);
      else if (c.type === "fire" && hasStatus(t, "wet")) this.removeStatus(t, "wet", true);
    }
    const ua = agg(u);
    if (ua.lifesteal > 0 && dealt > 0) this.healUnit(u, dealt * ua.lifesteal, u, "Lifesteal");
    if (u.res.perHitDealt && u.alive) u.res.cur = Math.min(u.res.max, u.res.cur + u.res.perHitDealt);
    amount = 0;
    // Counter stance
    if (t.alive && u.alive && !ctx.counter && hasFlag(t, "counter") && dist(t.pos, u.pos) === 1) {
      const atk = t.abilities.find((a) => a.id === "attack");
      if (atk) {
        this.emit({ k: "info", unit: t.id, text: `${t.name} counters!` });
        this.resolve(t, atk, u.pos, { stealth: false, free: true, counter: true });
      }
    }
    return true;
  }

  /** Apply mitigated damage (resist/shield already considered for non-direct damage via flag). */
  rawDamage(t: Unit, amount: number, type: DamageType, src?: Unit, label = "", crit = false, direct = false): number {
    if (!t.alive) return 0;
    if (!direct) {
      const ta = agg(t);
      amount *= (1 - Math.max(-100, Math.min(85, ta.resist[type])) / 100) * Math.max(0.1, 1 + ta.takenPct);
    }
    amount = Math.max(1, Math.round(amount));
    let absorbed = 0;
    const sh = t.statuses.find((s) => s.id === "shield");
    if (sh) {
      absorbed = Math.min(sh.power, amount);
      sh.power -= absorbed;
      amount -= absorbed;
      if (sh.power <= 0) this.removeStatus(t, "shield", true);
    }
    t.hp -= amount;
    this.emit({
      k: "damage", unit: t.id, src: src?.id, amount, crit, type,
      text: `${src ? src.name + "'s " : ""}${label} hits ${t.name} for ${amount} ${type}${crit ? " (CRIT)" : ""}${absorbed ? ` (${absorbed} absorbed)` : ""}.`,
    });
    if (t.res.perHitTaken) t.res.cur = Math.min(t.res.max, t.res.cur + t.res.perHitTaken);
    if (t.hp <= 0) {
      t.hp = 0;
      t.alive = false;
      t.statuses = [];
      this.emit({ k: "death", unit: t.id, text: `${t.name} falls!` });
    }
    return amount;
  }

  healUnit(t: Unit, amount: number, src: Unit | undefined, label: string): void {
    if (!t.alive) return;
    const cap = maxHp(t);
    const n = Math.max(0, Math.min(Math.round(amount), cap - t.hp));
    t.hp += n;
    if (n > 0) this.emit({ k: "heal", unit: t.id, src: src?.id, amount: n, text: `${label} heals ${t.name} for ${n}.` });
  }

  // ---------- statuses ----------
  private tryStatus(src: Unit, t: Unit, eff: Extract<Effect, { t: "status" }>): void {
    if (eff.chance !== undefined && !this.rng.chance(eff.chance)) return;
    if (t.immune.includes(eff.id)) {
      this.emit({ k: "info", unit: t.id, text: `${t.name} is immune to ${STATUSES[eff.id]?.name}.` });
      return;
    }
    const power = (eff.power ?? 0) + scaleVal(src, eff.scale);
    this.addStatus(t, eff.id, { dur: eff.dur, stacks: eff.stacks, power, source: src.id });
  }

  addStatus(t: Unit, id: string, o: { dur?: number; stacks?: number; power: number; source?: string }): void {
    const d = STATUSES[id];
    if (!d || !t.alive) return;
    const ex = t.statuses.find((s) => s.id === id);
    const dur = o.dur ?? d.dur;
    if (ex) {
      ex.dur = Math.max(ex.dur, dur);
      ex.power = d.absorb ? Math.max(ex.power, o.power) : Math.max(ex.power, o.power);
      if (d.maxStacks) ex.stacks = Math.min(d.maxStacks, ex.stacks + (o.stacks ?? 1));
      ex.source = o.source ?? ex.source;
    } else {
      t.statuses.push({ id, dur, stacks: o.stacks ?? 1, power: o.power, source: o.source });
      this.emit({ k: "status", unit: t.id, ability: id, text: `${t.name} gains ${d.name}.` });
    }
  }

  removeStatus(t: Unit, id: string, announce: boolean): void {
    const i = t.statuses.findIndex((s) => s.id === id);
    if (i < 0) return;
    t.statuses.splice(i, 1);
    if (announce) this.emit({ k: "status", unit: t.id, ability: id, text: `${t.name} loses ${STATUSES[id]?.name ?? id}.` });
  }

  // ---------- forced movement ----------
  private pushUnit(src: Unit, t: Unit, dst: number): void {
    const d = pushDir(src.pos, t.pos);
    for (let i = 0; i < dst; i++) {
      const next = { x: t.pos.x + d.x, y: t.pos.y + d.y };
      const tile = this.grid.get(next);
      const cur = this.grid.get(t.pos)!;
      if (!tile || !this.grid.isWalkable(next) || this.unitAt(next) || tile.height - cur.height > 1) {
        this.rawDamage(t, 4 + t.level, "blunt", src, "Collision", false, false);
        this.emit({ k: "push", unit: t.id, text: `${t.name} slams into an obstacle.` });
        return;
      }
      const from = t.pos;
      t.pos = next;
      this.emit({ k: "push", unit: t.id, from, to: next, text: `${t.name} is knocked back.` });
      const fall = cur.height - tile.height;
      if (fall >= 2) {
        this.rawDamage(t, fall * 6, "blunt", src, "Fall", false, false);
        if (!t.alive) return;
      }
    }
  }
}
