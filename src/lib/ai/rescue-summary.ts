import { z } from "zod";
import { formatINR } from "@/lib/format";
import { PLACES } from "@/lib/places";
import type { RescuePlan } from "@/lib/rescue/engine";
import { TOWNS } from "@/lib/types";

/*
 * AI explanation of a rescue. The rule-based engine decides every change; the AI only gets those
 * facts and writes 2–3 friendly sentences. Code checks the reply: no new prices, no new places.
 */

const short = (n: number) => z.string().trim().min(1).max(n);

export const RescueFactsSchema = z.object({
  trigger: z.enum(["rain", "road-blocked", "budget-cut"]),
  title: short(120),
  town: z.enum(TOWNS),
  simulated: z.boolean(),
  /** cost change, already formatted by code, e.g. "saves ₹1,200 (estimate)" */
  cost: short(80),
  changes: z
    .array(
      z.object({
        kind: z.enum(["swap", "drop", "setting"]),
        day: z.number().int().min(1).max(7).optional(),
        from: short(80).optional(),
        to: short(80).optional(),
        indoor: z.boolean().optional(),
        label: short(120).optional(),
        reason: short(240),
      }),
    )
    .min(1)
    .max(20),
});
export type RescueFacts = z.infer<typeof RescueFactsSchema>;

export type RescueSummary = { summary: string; source: "ai" | "template" };

export function costText(delta: number): string {
  if (delta === 0) return "same estimated cost";
  return delta < 0 ? `saves about ${formatINR(-delta)} (estimate)` : `adds about ${formatINR(delta)} (estimate)`;
}

export function factsFromPlan(plan: RescuePlan): RescueFacts {
  return {
    trigger: plan.trigger,
    title: plan.title,
    town: plan.before.input.destination,
    simulated: plan.simulated,
    cost: costText(plan.costDelta),
    changes: plan.changes.slice(0, 20).map((c) =>
      c.kind === "setting"
        ? { kind: c.kind, label: c.label, reason: c.reason }
        : c.kind === "swap"
          ? { kind: c.kind, day: c.day, from: c.from.name, to: c.to.name, indoor: c.to.setting === "indoor", reason: c.reason }
          : { kind: c.kind, day: c.day, from: c.from.name, reason: c.reason },
    ),
  };
}

/** Plain summary written by code, used when the AI is unavailable or its reply fails the checks. */
export function templateSummary(f: RescueFacts): string {
  const swaps = f.changes.filter((c) => c.kind === "swap");
  const drops = f.changes.filter((c) => c.kind === "drop");
  const days = [...new Set(f.changes.map((c) => c.day).filter(Boolean))].sort();
  const dayText = days.length === 1 ? `Day ${days[0]}` : days.length ? `Days ${days.join(", ")}` : "your trip";
  const parts: string[] = [];
  const what = [swaps.length && `${swaps.length} ${swaps.length === 1 ? "stop is" : "stops are"} swapped`, drops.length && `${drops.length} dropped`]
    .filter(Boolean)
    .join(" and ");
  if (f.trigger === "rain") parts.push(`${what || "Nothing needs to change"} on ${dayText} so you spend the wet hours under a roof.`);
  else if (f.trigger === "road-blocked") parts.push(`${what || "Nothing needs to change"} on ${dayText} to keep you away from the blocked road.`);
  else parts.push(`${what ? `${what[0].toUpperCase()}${what.slice(1)}` : "Settings are adjusted"} on ${dayText} to fit the new budget.`);
  parts.push(`Overall this ${f.cost}.`);
  if (f.simulated) parts.push("This is a simulation; the real forecast is unchanged.");
  return parts.join(" ");
}

const ALL_NAMES = [...PLACES.map((p) => p.name), ...TOWNS];
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9₹ ]+/g, " ").replace(/\s+/g, " ");

/**
 * Accepts the AI's text only if it adds nothing the facts don't contain: every ₹ amount and every
 * number of 3+ digits must appear in the facts, and so must every place or town it names.
 */
export function checkSummary(text: string, f: RescueFacts): string | null {
  const t = text.trim().replace(/\s+/g, " ");
  if (t.length < 40 || t.length > 480) return null;
  const sentences = t.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (sentences.length > 4) return null;
  const source = JSON.stringify(f);
  const factsNorm = norm(source);
  for (const m of t.matchAll(/(?:₹|rs\.?|inr)\s*[\d,]+/gi)) {
    if (!source.includes(m[0].replace(/^(rs\.?|inr)\s*/i, "₹").replace(/\s+/g, ""))) return null;
  }
  for (const m of t.matchAll(/\d[\d,]{2,}/g)) if (!source.includes(m[0])) return null;
  const tn = norm(t);
  for (const name of ALL_NAMES) {
    const n = norm(name).trim();
    if (n.length > 3 && tn.includes(n) && !factsNorm.includes(n)) return null;
  }
  return t;
}
