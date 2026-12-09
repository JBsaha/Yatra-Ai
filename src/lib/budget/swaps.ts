import { FARE_LABEL, FOOD_LABEL, LOCAL_TRANSPORT_RATES, STAY_RATES } from "@/config/prices";
import { haversineKm } from "@/lib/geo";
import { getPlace, TOWN_INFO } from "@/lib/places";
import { buildContext, orderStops } from "@/lib/planner/context";
import { ruleReason } from "@/lib/planner/reasons";
import type { Place, StayTier, TravelStyle, Trip } from "@/lib/types";
import { estimateBudget, fareStyleOf, foodStyleOf } from "./estimate";

export type SwapKind = "fare" | "stay" | "local" | "food" | "stop";

export type BudgetSwap = {
  id: string;
  kind: SwapKind;
  title: string;
  detail: string;
  /** ₹ saved on the total estimate, worked out by re-running the estimate */
  saving: number;
  /** for stop swaps: the day and places involved */
  day?: number;
  fromId?: string;
  toId?: string;
  apply: (trip: Trip) => Trip;
};

/** Below this a swap isn't worth a card. */
const MIN_SAVING = 100;
/** A free/cheaper stand-in must be this close to the stop it replaces. */
const STOP_SWAP_RADIUS_KM = 6;
const MAX_STOP_SWAPS = 3;

const STYLE_DOWN: Record<TravelStyle, TravelStyle | null> = { comfort: "balanced", balanced: "budget", budget: null };
const STAY_DOWN: Record<StayTier, StayTier | null> = { premium: "hotel", hotel: "homestay", homestay: "hostel", hostel: null };

function mark(trip: Trip, id: string): Trip {
  return { ...trip, appliedSwaps: [...trip.appliedSwaps.filter((s) => s !== id), id] };
}

type Draft = Omit<BudgetSwap, "saving">;

function fareSwaps(trip: Trip): Draft[] {
  const { input } = trip;
  if (input.originId === "siliguri") return [];
  const out: Draft[] = [];
  if (input.transport === "flight" || input.transport === "bus") {
    const fare = fareStyleOf(trip);
    out.push({
      id: `fare:train`,
      kind: "fare",
      title: input.transport === "flight" ? "Take the train instead of flying" : "Take the train instead of the bus",
      detail: `${FARE_LABEL.train[fare]} to New Jalpaiguri (NJP). Slower, but far cheaper.`,
      apply: (t) => mark({ ...t, input: { ...t.input, transport: "train" } }, "fare:train"),
    });
  }
  if (input.transport === "train" || input.transport === "bus") {
    const mode = input.transport;
    const lower = STYLE_DOWN[fareStyleOf(trip)];
    if (lower) {
      out.push({
        id: `fare:${mode}:${lower}`,
        kind: "fare",
        title: `Book ${FARE_LABEL[mode][lower]} instead of ${FARE_LABEL[mode][fareStyleOf(trip)]}`,
        detail: "Same route and timing, simpler seats.",
        apply: (t) => mark({ ...t, fareStyle: lower }, `fare:${mode}:${lower}`),
      });
    }
  }
  return out;
}

function staySwap(trip: Trip): Draft[] {
  if (trip.days.length < 2) return [];
  const lower = STAY_DOWN[trip.stayTier];
  if (!lower) return [];
  const to = STAY_RATES[lower];
  return [
    {
      id: `stay:${lower}`,
      kind: "stay",
      title: `Stay in a ${to.label.toLowerCase()} instead of a ${STAY_RATES[trip.stayTier].label.toLowerCase()}`,
      detail:
        lower === "homestay"
          ? "Family-run homestays are common in the hills and often include home-cooked meals."
          : lower === "hostel"
            ? "Dorm beds suit friends travelling light. Fewer private rooms."
            : "Still comfortable, fewer extras.",
      apply: (t) => mark({ ...t, stayTier: lower }, `stay:${lower}`),
    },
  ];
}

function localSwap(trip: Trip): Draft[] {
  if (trip.input.transport === "car" || trip.localTransport === "shared-jeep") return [];
  return [
    {
      id: "local:shared-jeep",
      kind: "local",
      title: "Use shared jeeps instead of a private cab",
      detail: `Shared jeeps run between towns and to most sights. Less flexible than a ${LOCAL_TRANSPORT_RATES["private-cab"].label.toLowerCase()}.`,
      apply: (t) => mark({ ...t, localTransport: "shared-jeep" }, "local:shared-jeep"),
    },
  ];
}

function foodSwap(trip: Trip): Draft[] {
  const lower = STYLE_DOWN[foodStyleOf(trip)];
  if (!lower) return [];
  return [
    {
      id: `food:${lower}`,
      kind: "food",
      title: lower === "budget" ? "Eat where the locals eat" : "Mix cafés with restaurants",
      detail: `${FOOD_LABEL[lower]}. Thukpa, momos and tea-shop breakfasts are part of the trip.`,
      apply: (t) => mark({ ...t, foodStyle: lower }, `food:${lower}`),
    },
  ];
}

function stopSwaps(trip: Trip): Draft[] {
  const { input } = trip;
  const n = input.travellers;
  const used = new Set(trip.days.flatMap((d) => d.stops.map((s) => s.placeId)));
  const scores = new Map(buildContext(input).candidates.map((c) => [c.id, c.score]));
  const base = TOWN_INFO[input.destination];

  const options: (Draft & { rough: number })[] = [];
  for (const d of trip.days) {
    for (const s of d.stops) {
      const from = getPlace(s.placeId);
      if (!from || from.typicalCost * n < MIN_SAVING) continue;
      // Best nearby stand-in that costs less and isn't already in the trip.
      let best: { p: Place; value: number } | null = null;
      for (const [id, score] of scores) {
        if (used.has(id)) continue;
        const p = getPlace(id);
        if (!p || p.typicalCost >= from.typicalCost) continue;
        if (p.bestTime === "sunrise" && from.bestTime !== "sunrise") continue;
        const dist = haversineKm(from, p);
        if (dist > STOP_SWAP_RADIUS_KM) continue;
        const value = score - dist * 0.3 + (p.setting === from.setting ? 0.5 : 0) + (p.typicalCost === 0 ? 0.5 : 0);
        if (!best || value > best.value) best = { p, value };
      }
      if (!best) continue;
      const to = best.p;
      const id = `stop:${d.day}:${from.id}>${to.id}`;
      const dayNum = d.day;
      options.push({
        id,
        kind: "stop",
        day: dayNum,
        fromId: from.id,
        toId: to.id,
        rough: (from.typicalCost - to.typicalCost) * n,
        title: `Day ${dayNum}: ${to.name} instead of ${from.name}`,
        detail: `${to.typicalCost === 0 ? "Free to visit" : "Cheaper"}, ${Math.max(1, Math.round(haversineKm(from, to)))} km away. ${to.description}`,
        apply: (t) =>
          mark(
            {
              ...t,
              days: t.days.map((day) => {
                if (day.day !== dayNum) return day;
                const stops = day.stops.map((st) =>
                  st.placeId === from.id
                    ? { placeId: to.id, reason: `${ruleReason(to, t.input)} Swapped in for ${from.name} to keep the budget on track.` }
                    : st,
                );
                const placed = stops.map((st) => ({ ...getPlace(st.placeId)!, reason: st.reason }));
                const ordered = orderStops(placed, base);
                return { ...day, stops: ordered.map((p) => ({ placeId: p.id, reason: p.reason })) };
              }),
            },
            id,
          ),
      });
    }
  }
  // One card per replaced place, biggest savings first, and never the same stand-in twice.
  const seen = new Set<string>();
  return options
    .sort((a, b) => b.rough - a.rough)
    .filter((o) => {
      if (seen.has(o.toId!)) return false;
      seen.add(o.toId!);
      return true;
    })
    .slice(0, MAX_STOP_SWAPS);
}

/** All cheaper swaps for a trip, each with its saving worked out by re-estimating. */
export function findSwaps(trip: Trip): BudgetSwap[] {
  const before = estimateBudget(trip).total;
  return [...fareSwaps(trip), ...staySwap(trip), ...localSwap(trip), ...foodSwap(trip), ...stopSwaps(trip)]
    .filter((d) => !trip.appliedSwaps.includes(d.id))
    .map((d) => ({ ...d, saving: before - estimateBudget(d.apply(trip)).total }))
    .filter((s) => s.saving >= MIN_SAVING)
    .sort((a, b) => b.saving - a.saving);
}

export type FixResult = { trip: Trip; applied: BudgetSwap[]; total: number; underBudget: boolean };

/**
 * Apply swaps until the trip fits the budget. At each step, if one swap is enough,
 * take the smallest one that does it (least disruption); otherwise take the biggest.
 */
export function fixBudget(trip: Trip, budget = trip.input.budget): FixResult {
  let cur = trip;
  const applied: BudgetSwap[] = [];
  for (let i = 0; i < 10; i++) {
    const total = estimateBudget(cur).total;
    if (total <= budget) break;
    const swaps = findSwaps(cur);
    if (swaps.length === 0) break;
    const gap = total - budget;
    const enough = swaps.filter((s) => s.saving >= gap).sort((a, b) => a.saving - b.saving)[0];
    const pick = enough ?? swaps[0];
    cur = pick.apply(cur);
    applied.push(pick);
  }
  const total = estimateBudget(cur).total;
  return { trip: cur, applied, total, underBudget: total <= budget };
}
