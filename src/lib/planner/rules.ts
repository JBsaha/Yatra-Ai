import { estimateDriveMins, haversineKm } from "@/lib/geo";
import type { DayPlan, PlanSource, TripInput } from "@/lib/types";
import {
  buildContext,
  type Candidate,
  dayBudgetMins,
  dayDate,
  dayKind,
  LIGHT_DAY_RADIUS_KM,
  MAX_STOPS_PER_DAY,
  orderStops,
  type PlanContext,
  routeMins,
} from "./context";
import { ruleDayTitle, ruleReason } from "./reasons";

/** Max straight-line km between a day's first pick and any other stop that day. */
const DAY_AREA_KM = 9;

/**
 * Deterministic planner. Used when the AI is unavailable or its output fails validation,
 * and as the offline "sample data" fallback. Same input → same plan.
 */
function pickDay(ctx: PlanContext, day: number, used: Set<string>, avoid: Set<string> = new Set()): Candidate[] {
  const kind = dayKind(day, ctx.dayCount);
  const budget = dayBudgetMins(kind, ctx.input);
  const light = kind === "arrival" || kind === "departure";
  // Light days and one-day trips stay near the base; light days also skip 4 am sunrise trips.
  const local = light || kind === "single";
  const pool = ctx.candidates.filter(
    (c) =>
      !used.has(c.id) &&
      (!local || c.distKm <= LIGHT_DAY_RADIUS_KM) &&
      (!light || c.bestTime !== "sunrise"),
  );
  // Prefer places not in `avoid` (used when regenerating, so the new day differs).
  // Light days start close to town so the rest of the day can cluster around it.
  const seedValue = (c: Candidate) => c.score - (light ? c.distKm * 0.6 : 0);
  const ranked = [...pool].sort(
    (a, b) => Number(avoid.has(a.id)) - Number(avoid.has(b.id)) || seedValue(b) - seedValue(a),
  );
  const penalty = (c: Candidate) => (avoid.has(c.id) ? 4 : 0);

  const grow = (seed: Candidate): Candidate[] => {
    const picked: Candidate[] = [seed];
    let spendStops = seed.costType === "spend" ? 1 : 0;
    while (picked.length < MAX_STOPS_PER_DAY) {
      const last = picked.at(-1)!;
      let best: Candidate | null = null;
      let bestValue = -Infinity;
      for (const c of ranked) {
        if (picked.includes(c)) continue;
        // keep a full day in one area: everything within reach of the day's first pick
        if (!local && haversineKm(seed, c) > DAY_AREA_KM) continue;
        if (c.costType === "spend" && spendStops >= 1) continue;
        if (c.bestTime === "sunrise" && picked.some((p) => p.bestTime === "sunrise")) continue;
        if (routeMins(orderStops([...picked, c], ctx.base), ctx.base) > budget) continue;
        const value = c.score - estimateDriveMins(last, c) / 8 - c.durationMins / 150 - penalty(c);
        if (value > bestValue) {
          bestValue = value;
          best = c;
        }
      }
      // Weak matches are still worth a visit when the day would otherwise be nearly empty.
      if (!best || (bestValue < -1 && picked.length >= 2)) break;
      picked.push(best);
      if (best.costType === "spend") spendStops++;
    }
    return picked;
  };

  // Try the strongest few starting points and keep the best whole day, so one great but
  // isolated stop doesn't leave the day thin.
  const seeds = ranked.filter((c) => routeMins([c], ctx.base) <= budget).slice(0, 8);
  let bestDay: Candidate[] = [];
  let bestTotal = -Infinity;
  for (const seed of seeds) {
    const day = grow(seed);
    const total = day.reduce((s, c) => s + c.score - penalty(c), 0) + day.length * 0.5;
    if (total > bestTotal) {
      bestTotal = total;
      bestDay = day;
    }
  }
  return orderStops(bestDay, ctx.base);
}

function toDayPlan(ctx: PlanContext, day: number, stops: Candidate[], source: PlanSource): DayPlan {
  const kind = dayKind(day, ctx.dayCount);
  return {
    day,
    date: dayDate(ctx.input, day),
    title: ruleDayTitle(stops, kind, ctx.input.destination),
    stops: stops.map((s) => ({ placeId: s.id, reason: ruleReason(s, ctx.input) })),
    restMins: 0,
    source,
  };
}

export function buildRulePlan(input: TripInput, source: PlanSource = "rules"): DayPlan[] {
  const ctx = buildContext(input);
  const used = new Set<string>();
  // Arrival/departure days can only use places near town, so they choose first;
  // full days can then range further (sunrise trips, day trips to nearby towns).
  const order = Array.from({ length: ctx.dayCount }, (_, i) => i + 1).sort((a, b) => {
    const w = (d: number) => (["full", "single"].includes(dayKind(d, ctx.dayCount)) ? 1 : 0);
    return w(a) - w(b) || a - b;
  });
  const byDay = new Map<number, Candidate[]>();
  for (const d of order) {
    const stops = pickDay(ctx, d, used);
    stops.forEach((s) => used.add(s.id));
    byDay.set(d, stops);
  }
  return Array.from({ length: ctx.dayCount }, (_, i) => toDayPlan(ctx, i + 1, byDay.get(i + 1) ?? [], source));
}

export function buildRuleDay(
  input: TripInput,
  day: number,
  excludeIds: string[],
  currentIds: string[],
  source: PlanSource = "rules",
): DayPlan {
  const ctx = buildContext(input);
  const stops = pickDay(ctx, day, new Set(excludeIds), new Set(currentIds));
  return toDayPlan(ctx, day, stops, source);
}
