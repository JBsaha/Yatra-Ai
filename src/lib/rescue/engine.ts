import { estimateBudget } from "@/lib/budget/estimate";
import { fixBudget } from "@/lib/budget/swaps";
import { formatINR } from "@/lib/format";
import { haversineKm } from "@/lib/geo";
import { getPlace, PLACES, TOWN_INFO } from "@/lib/places";
import { orderStops } from "@/lib/planner/context";
import type { Place, RescueRecord, RescueTrigger, Stop, Trip } from "@/lib/types";

/**
 * Trip Rescue: when the plan breaks, propose a fixed version and show exactly what changes.
 * Rule-based and instant, so it works offline in the hills. Every change has a reason.
 */

export type RescueChange =
  | { kind: "swap"; day: number; from: Place; to: Place; reason: string }
  | { kind: "drop"; day: number; from: Place; reason: string }
  | { kind: "setting"; label: string; reason: string };

export type RescuePlan = {
  trigger: RescueTrigger;
  title: string;
  summary: string;
  changes: RescueChange[];
  before: Trip;
  after: Trip;
  /** estimated total after minus before (negative = cheaper) */
  costDelta: number;
  simulated: boolean;
  /** true when nothing could be improved */
  empty: boolean;
};

const RAIN_SWAP_RADIUS_KM = 12;
const ROAD_BLOCK_RADIUS_KM = 3;
const ROAD_SAFE_DISTANCE_KM = 5;

const usedIds = (trip: Trip) => new Set(trip.days.flatMap((d) => d.stops.map((s) => s.placeId)));
const overlap = (a: Place, b: Place) => a.interests.filter((i) => b.interests.includes(i)).length;

function withStops(trip: Trip, day: number, stops: Stop[]): Trip {
  const base = TOWN_INFO[trip.input.destination];
  const places = stops.map((s) => getPlace(s.placeId)).filter((p): p is Place => !!p);
  const ordered = orderStops(places, base).map((p) => stops.find((s) => s.placeId === p.id)!);
  return { ...trip, days: trip.days.map((d) => (d.day === day ? { ...d, stops: ordered } : d)) };
}

function finish(
  trigger: RescueTrigger,
  title: string,
  before: Trip,
  after: Trip,
  changes: RescueChange[],
  simulated: boolean,
  summaryWhenEmpty: string,
): RescuePlan {
  const costDelta = estimateBudget(after).total - estimateBudget(before).total;
  const swaps = changes.filter((c) => c.kind === "swap").length;
  const drops = changes.filter((c) => c.kind === "drop").length;
  const settings = changes.filter((c) => c.kind === "setting").length;
  const parts = [
    swaps && `${swaps} ${swaps === 1 ? "stop swapped" : "stops swapped"}`,
    drops && `${drops} ${drops === 1 ? "stop dropped" : "stops dropped"}`,
    settings && `${settings} ${settings === 1 ? "setting changed" : "settings changed"}`,
  ].filter(Boolean);
  const cost = costDelta === 0 ? "same cost" : costDelta < 0 ? `${formatINR(-costDelta)} cheaper` : `${formatINR(costDelta)} more`;
  return {
    trigger,
    title,
    summary: changes.length ? `${parts.join(", ")} · ${cost}` : summaryWhenEmpty,
    changes,
    before,
    after,
    costDelta,
    simulated,
    empty: changes.length === 0,
  };
}

/* ---------------- rain ---------------- */

/** Swap a rainy day's outdoor stops for nearby indoor ones; drop what can't be replaced. */
export function rescueRain(trip: Trip, dayNum: number, simulated: boolean): RescuePlan {
  const day = trip.days.find((d) => d.day === dayNum);
  const title = `Rain on Day ${dayNum}`;
  if (!day) return finish("rain", title, trip, trip, [], simulated, "That day isn't in this trip.");

  const taken = usedIds(trip);
  const changes: RescueChange[] = [];
  const stops: Stop[] = [];
  let extraRest = 0;

  for (const stop of day.stops) {
    const place = getPlace(stop.placeId);
    if (!place || place.setting === "indoor") {
      stops.push(stop);
      continue;
    }
    const best = PLACES.filter((p) => p.setting === "indoor" && !taken.has(p.id))
      .map((p) => ({ p, km: haversineKm(place, p) }))
      .filter((c) => c.km <= RAIN_SWAP_RADIUS_KM)
      .sort((a, b) => overlap(b.p, place) - overlap(a.p, place) || a.km - b.km)[0];
    if (best) {
      taken.add(best.p.id);
      const reason = `Indoors and ${best.km < 1 ? "under 1" : Math.round(best.km)} km away, so the day goes on dry.`;
      stops.push({ placeId: best.p.id, reason: `Rain plan: swapped in for ${place.name}. ${best.p.description}` });
      changes.push({ kind: "swap", day: dayNum, from: place, to: best.p, reason });
    } else {
      extraRest += 60;
      changes.push({ kind: "drop", day: dayNum, from: place, reason: "No covered place nearby, so this hour becomes rest time indoors." });
    }
  }

  let after = withStops(trip, dayNum, stops);
  if (extraRest) after = { ...after, days: after.days.map((d) => (d.day === dayNum ? { ...d, restMins: d.restMins + extraRest } : d)) };
  return finish("rain", title, trip, after, changes, simulated, "Every stop on this day is already indoors. You're covered.");
}

/* ---------------- road blocked ---------------- */

/** A landslide or closure near one stop: move every stop near it to places safely away. */
export function rescueRoad(trip: Trip, blockedId: string): RescuePlan {
  const blocked = getPlace(blockedId);
  const title = blocked ? `Road blocked near ${blocked.name}` : "Road blocked";
  if (!blocked) return finish("road-blocked", title, trip, trip, [], false, "That stop isn't in this trip.");

  const base = TOWN_INFO[trip.input.destination];
  const taken = usedIds(trip);
  const changes: RescueChange[] = [];
  let after = trip;

  for (const day of trip.days) {
    const hit = day.stops.filter((s) => {
      const p = getPlace(s.placeId);
      return p && haversineKm(p, blocked) <= ROAD_BLOCK_RADIUS_KM;
    });
    if (!hit.length) continue;
    const stops: Stop[] = [];
    for (const stop of day.stops) {
      const place = getPlace(stop.placeId)!;
      if (!hit.includes(stop)) {
        stops.push(stop);
        continue;
      }
      const best = PLACES.filter((p) => !taken.has(p.id) && haversineKm(p, blocked) >= ROAD_SAFE_DISTANCE_KM)
        .map((p) => ({ p, home: haversineKm(base, p) }))
        .filter((c) => c.home <= 15)
        .sort((a, b) => overlap(b.p, place) - overlap(a.p, place) || a.home - b.home)[0];
      if (best) {
        taken.add(best.p.id);
        stops.push({ placeId: best.p.id, reason: `Road plan: replaces ${place.name} while that road is closed. ${best.p.description}` });
        changes.push({
          kind: "swap",
          day: day.day,
          from: place,
          to: best.p,
          reason: `${Math.round(haversineKm(best.p, blocked))} km from the closure, ${Math.round(best.home)} km from your stay.`,
        });
      } else {
        changes.push({ kind: "drop", day: day.day, from: place, reason: "Nothing similar is reachable while the road is closed." });
      }
    }
    after = withStops(after, day.day, stops);
  }
  return finish("road-blocked", title, trip, after, changes, false, "No stop in this trip uses that road.");
}

/* ---------------- budget cut ---------------- */

/** The budget dropped: lower it and apply the cheapest set of swaps that fits. */
export function rescueBudget(trip: Trip, newBudget: number): RescuePlan {
  const lowered: Trip = { ...trip, input: { ...trip.input, budget: newBudget } };
  const fix = fixBudget(lowered, newBudget);
  const changes: RescueChange[] = [
    { kind: "setting", label: `Budget ${formatINR(trip.input.budget)} → ${formatINR(newBudget)}`, reason: "Your new spending limit." },
  ];
  // fixBudget swaps greedily, so one slot can change several times
  // (A → B, then B → C). Collapse each chain into a single A → C row.
  const chains: { day: number; fromId: string; toId: string; saving: number }[] = [];
  for (const s of fix.applied) {
    if (s.kind === "stop" && s.fromId && s.toId && s.day) {
      const prev = chains.find((c) => c.day === s.day && c.toId === s.fromId);
      if (prev) {
        prev.toId = s.toId;
        prev.saving += s.saving;
      } else {
        chains.push({ day: s.day, fromId: s.fromId, toId: s.toId, saving: s.saving });
      }
      continue;
    }
    changes.push({ kind: "setting", label: s.title, reason: `${s.detail} Saves about ${formatINR(s.saving)}.` });
  }
  for (const c of chains) {
    const from = getPlace(c.fromId);
    const to = getPlace(c.toId);
    if (!from || !to || from.id === to.id) continue;
    const km = Math.max(1, Math.round(haversineKm(from, to)));
    const detail = `${to.typicalCost === 0 ? "Free to visit" : "Cheaper"}, ${km} km away. ${to.description}`;
    changes.push({ kind: "swap", day: c.day, from, to, reason: `${detail} Saves about ${formatINR(c.saving)}.` });
  }
  const plan = finish("budget-cut", `Budget cut to ${formatINR(newBudget)}`, trip, fix.trip, changes, false, "");
  if (!fix.underBudget) {
    plan.summary += ` · still ${formatINR(fix.total - newBudget)} over`;
  }
  return plan;
}

/* ---------------- apply ---------------- */

export function applyRescue(plan: RescuePlan, opts: { aiSummary?: string; now?: Date } = {}): Trip {
  const now = opts.now ?? new Date();
  const record: RescueRecord = {
    id: `${plan.trigger}-${now.getTime().toString(36)}`,
    trigger: plan.trigger,
    acceptedAt: now.toISOString(),
    summary: `${plan.title}: ${plan.summary}`,
    costDelta: plan.costDelta,
    simulated: plan.simulated,
    ...(opts.aiSummary ? { aiSummary: opts.aiSummary } : {}),
  };
  return { ...plan.after, rescues: [...plan.before.rescues, record] };
}
