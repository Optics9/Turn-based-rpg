import type { Ability, AbilityPatch, ClassId, Mods, TalentNode, TalentTree } from "../types";
import { ABILITIES } from "../../data/abilities";
import { TREES } from "../../data/trees";

export const nodeMap = (t: TalentTree): Map<string, TalentNode> => new Map(t.nodes.map((n) => [n.id, n]));

export function canAllocate(tree: TalentTree, taken: Set<string>, id: string, pointsLeft: number): boolean {
  const n = nodeMap(tree).get(id);
  if (!n || taken.has(id) || pointsLeft < 1) return false;
  return !!n.entry || n.links.some((l) => taken.has(l));
}

/** Can this node be removed without disconnecting any remaining node from an entry? */
export function canRefund(tree: TalentTree, taken: Set<string>, id: string): boolean {
  if (!taken.has(id)) return false;
  const rest = new Set(taken);
  rest.delete(id);
  const map = nodeMap(tree);
  const seen = new Set<string>();
  const stack = [...rest].filter((i) => map.get(i)?.entry);
  while (stack.length) {
    const cur = stack.pop()!;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const l of map.get(cur)!.links) if (rest.has(l) && !seen.has(l)) stack.push(l);
  }
  return seen.size === rest.size;
}

export function validateAllocation(tree: TalentTree, ids: string[], points: number): string[] {
  const errs: string[] = [];
  if (ids.length > points) errs.push(`Uses ${ids.length} points but only ${points} available`);
  const taken = new Set<string>();
  const map = nodeMap(tree);
  let progress = true;
  const rest = new Set(ids);
  while (progress && rest.size) {
    progress = false;
    for (const id of [...rest]) {
      const n = map.get(id);
      if (!n) {
        errs.push(`Unknown node ${id}`);
        rest.delete(id);
        continue;
      }
      if (n.entry || n.links.some((l) => taken.has(l))) {
        taken.add(id);
        rest.delete(id);
        progress = true;
      }
    }
  }
  for (const id of rest) errs.push(`Node ${id} is not connected`);
  return errs;
}

/** Structural checks for tree data. */
export function validateTree(tree: TalentTree): string[] {
  const errs: string[] = [];
  const map = nodeMap(tree);
  if (map.size !== tree.nodes.length) errs.push("Duplicate node ids");
  for (const n of tree.nodes) {
    for (const l of n.links) {
      const o = map.get(l);
      if (!o) errs.push(`${n.id} links to missing ${l}`);
      else if (!o.links.includes(n.id)) errs.push(`${n.id}<->${l} not symmetric`);
    }
    for (const g of n.grants ?? []) if (!ABILITIES[g]) errs.push(`${n.id} grants unknown ability ${g}`);
    if (n.patch && !ABILITIES[n.patch.ability]) errs.push(`${n.id} patches unknown ability`);
  }
  const seen = new Set<string>();
  const stack = tree.nodes.filter((n) => n.entry).map((n) => n.id);
  while (stack.length) {
    const c = stack.pop()!;
    if (seen.has(c)) continue;
    seen.add(c);
    for (const l of map.get(c)?.links ?? []) stack.push(l);
  }
  for (const n of tree.nodes) if (!seen.has(n.id)) errs.push(`${n.id} unreachable`);
  return errs;
}

/** Greedy preset: fill a branch (0-2) first, abilities first, keystone last. */
export function presetBuild(classId: ClassId, branch: number, points: number): string[] {
  const tree = TREES[classId];
  const letter = "abc"[branch]!;
  const taken = new Set<string>();
  const order = [];
  while (taken.size < points) {
    const cands = tree.nodes.filter((n) => canAllocate(tree, taken, n.id, 1));
    if (!cands.length) break;
    const score = (n: TalentNode) => {
      const inBranch = n.id.startsWith(`${classId}.${letter}`) ? 100 : 0;
      const w = { ability: 30, mod: 20, passive: 12, link: 8, keystone: n.pos.y > 7 ? 2 : 2 }[n.type] ?? 0;
      return inBranch + w - n.pos.y * 0.5;
    };
    cands.sort((a, b) => score(b) - score(a));
    taken.add(cands[0]!.id);
    order.push(cands[0]!.id);
  }
  return order;
}

export function exportBuild(classId: ClassId, level: number, ids: string[]): string {
  const tree = TREES[classId];
  const idx = ids.map((i) => tree.nodes.findIndex((n) => n.id === i)).filter((i) => i >= 0);
  return btoa(JSON.stringify({ c: classId, l: level, n: idx }));
}
export function importBuild(s: string): { classId: ClassId; level: number; ids: string[] } | null {
  try {
    const o = JSON.parse(atob(s.trim()));
    const tree = TREES[o.c as ClassId];
    if (!tree) return null;
    return { classId: o.c, level: o.l, ids: (o.n as number[]).map((i) => tree.nodes[i]!.id).filter(Boolean) };
  } catch {
    return null;
  }
}

export function sumTalentMods(tree: TalentTree, ids: string[]): Mods[] {
  const map = nodeMap(tree);
  return ids.map((i) => map.get(i)?.mods).filter((m): m is Mods => !!m);
}

/** Apply a talent patch to an ability, returning a modified copy. */
export function patchAbility(ab: Ability, p: AbilityPatch): Ability {
  const out: Ability = JSON.parse(JSON.stringify(ab));
  if (p.ap) out.ap = Math.max(1, out.ap + p.ap);
  if (p.cost && out.cost !== undefined) out.cost = Math.max(0, out.cost + p.cost);
  if (p.cooldown && out.cooldown !== undefined) out.cooldown = Math.max(0, out.cooldown + p.cooldown) || undefined;
  if (p.rangeMax && out.range.max > 0) out.range.max += p.rangeMax;
  if (p.aoeSize && out.aoe) out.aoe.size += p.aoeSize;
  if (p.resGain) out.resGain = (out.resGain ?? 0) + p.resGain;
  if (p.powerPct) {
    const k = 1 + p.powerPct;
    for (const e of out.effects) {
      if (e.t === "damage") {
        e.power *= k;
        if (e.wmult) e.wmult *= k;
        if (e.scale) e.scale[1] *= k;
      } else if (e.t === "heal" || e.t === "status") {
        if (e.t === "heal" || e.power) e.power = (e.power ?? 0) * k;
        if (e.scale) e.scale[1] *= k;
      }
    }
    for (const e of out.self ?? []) if (e.t === "heal") (e.power *= k), e.scale && (e.scale[1] *= k);
  }
  if (p.addEffects) out.effects.splice(out.effects.findIndex((e) => e.t !== "damage") < 0 ? out.effects.length : out.effects.findIndex((e) => e.t !== "damage"), 0, ...JSON.parse(JSON.stringify(p.addEffects)));
  return out;
}
