import { STATUSES } from "../data/statuses";
import type { Ability, Effect, Unit } from "../engine/types";

const stat = (s: string) => (s === "weapon" ? "weapon stat" : s.toUpperCase());

export function describeEffect(e: Effect): string {
  switch (e.t) {
    case "damage": {
      const parts: string[] = [];
      if (e.weapon) parts.push(`${Math.round((e.wmult ?? 1) * 100)}% weapon`);
      if (e.power) parts.push(`${Math.round(e.power)}`);
      if (e.scale) parts.push(`${Math.round(e.scale[1] * 100)}% ${stat(e.scale[0])}`);
      return `${e.type === "weapon" ? "Weapon" : e.type} damage (${parts.join(" + ")})${e.pen ? `, ignores ${e.pen * 100}% armor` : ""}${e.crit ? `, +${e.crit}% crit` : ""}`;
    }
    case "heal":
      return `Heals (${Math.round(e.power)}${e.scale ? ` + ${Math.round(e.scale[1] * 100)}% ${stat(e.scale[0])}` : ""})`;
    case "status": {
      const d = STATUSES[e.id];
      return `${e.chance !== undefined ? Math.round(e.chance * 100) + "% " : ""}${d?.name ?? e.id}${e.stacks && e.stacks > 1 ? ` ×${e.stacks}` : ""} (${e.dur ?? d?.dur ?? 0}t)`;
    }
    case "push":
      return `Knocks back ${e.dist}`;
    case "cleanse":
      return `Removes ${e.kind}s`;
    case "revive":
      return `Revives at ${Math.round(e.pct * 100)}% HP`;
    case "res":
      return `+${e.amount} resource`;
  }
}

export function abilityRange(u: Unit, ab: Ability): string {
  if (ab.target === "self") return ab.aoe ? `Self (${ab.aoe.shape} ${ab.aoe.size})` : "Self";
  const max = ab.range.max < 0 ? u.weapon.range : ab.range.max;
  return `${ab.range.min === max ? max : `${ab.range.min}-${max}`}${ab.aoe ? `, ${ab.aoe.shape} ${ab.aoe.size}` : ""}`;
}

export function abilityLines(u: Unit, ab: Ability): string[] {
  const l = [ab.desc, ""];
  l.push(`Cost: ${ab.ap} AP${ab.cost ? `, ${ab.cost} ${u.res.kind}` : ""}${ab.cooldown ? `, ${ab.cooldown} turn cooldown` : ""}`);
  l.push(`Range: ${abilityRange(u, ab)}${ab.pre === "dash" ? " (charge)" : ab.pre === "blink" ? " (teleport)" : ""}`);
  for (const e of ab.effects) l.push("• " + describeEffect(e));
  for (const e of ab.self ?? []) l.push("• Self: " + describeEffect(e));
  if (ab.comboGain) l.push(`• +${ab.comboGain} combo point`);
  if (ab.comboSpend) l.push("• Spends all combo points");
  if (ab.resGain) l.push(`• +${ab.resGain} ${u.res.kind}`);
  if (ab.weapon) l.push(`Requires: ${ab.weapon.join("/")}`);
  return l;
}
