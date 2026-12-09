import { addDays, format, parseISO } from "date-fns";
import { MUST_SEE, MUST_SEE_BONUS } from "@/config/planner";
import { PLACES, TOWN_INFO } from "@/lib/places";
import { estimateDriveMins, haversineKm } from "@/lib/geo";
import { tripDayCount } from "@/lib/schemas";
import type { Place, TripInput } from "@/lib/types";

/** Places farther than this (straight line from the base town) are not considered. */
const MAX_RADIUS_KM = 35;
/** Light days (arrival/departure) stay close to the base. */
export const LIGHT_DAY_RADIUS_KM = 8;
export const MAX_STOPS_PER_DAY = 5;

export type Candidate = Place & { score: number; distKm: number; matches: number };

export type DayKind = "arrival" | "departure" | "full" | "single";

export type PlanContext = {
  input: TripInput;
  base: { lat: number; lng: number };
  dayCount: number;
  candidates: Candidate[]; // best first
};

export function dayKind(day: number, dayCount: number): DayKind {
  if (dayCount === 1) return "single";
  if (day === 1) return "arrival";
  if (day === dayCount) return "departure";
  return "full";
}

/** Minutes of sightseeing (stops + driving between them) available on a day. */
export function dayBudgetMins(kind: DayKind, input: TripInput): number {
  if (kind === "arrival") return input.originId === "siliguri" ? 240 : 180;
  if (kind === "departure") return 180;
  if (kind === "single") return 300;
  return 390;
}

export function dayDate(input: TripInput, day: number): string {
  return format(addDays(parseISO(input.startDate), day - 1), "yyyy-MM-dd");
}

function scorePlace(p: Place, input: TripInput, distKm: number): { score: number; matches: number } {
  const matches = p.interests.filter((i) => input.interests.includes(i)).length;
  let score = matches * 3;
  if (matches === 0) score -= 2;
  if (p.hiddenGem) score += 1.2;
  if (MUST_SEE.includes(p.id)) score += MUST_SEE_BONUS;
  // The classic sunrise trip is the highlight for anyone who asked for viewpoints.
  if (p.bestTime === "sunrise" && input.interests.includes("viewpoints")) score += 3;
  if (p.town === input.destination) score += 1;
  if (p.costType === "spend" && !input.interests.some((i) => i === "food" || i === "shopping")) score -= 3;
  if (input.style === "budget") {
    if (p.typicalCost === 0) score += 0.6;
    if (p.typicalCost >= 1000) score -= 1.5;
  }
  if (input.style === "comfort" && p.durationMins > 150 && p.category === "nature") score -= 0.5;
  score -= distKm * 0.08;
  return { score, matches };
}

export function buildContext(input: TripInput): PlanContext {
  const base = TOWN_INFO[input.destination];
  const candidates = PLACES.map((p) => {
    const distKm = haversineKm(base, p);
    return { ...p, distKm, ...scorePlace(p, input, distKm) };
  })
    .filter((c) => c.distKm <= MAX_RADIUS_KM)
    .sort((a, b) => b.score - a.score || a.distKm - b.distKm);
  return { input, base, dayCount: tripDayCount(input.startDate, input.endDate), candidates };
}

/** Time a set of stops takes in order, starting and ending at the base (estimate). */
export function routeMins(stops: Place[], base: { lat: number; lng: number }): number {
  if (stops.length === 0) return 0;
  let mins = estimateDriveMins(base, stops[0]);
  stops.forEach((s, i) => {
    mins += s.durationMins;
    mins += estimateDriveMins(s, stops[i + 1] ?? base);
  });
  return mins;
}

const TIME_ORDER: Record<Place["bestTime"], number> = { sunrise: 0, morning: 1, any: 2, afternoon: 3, evening: 4 };

/** Sunrise first, evening last; nearest-neighbour from the base in between. */
export function orderStops<T extends Place>(stops: T[], base: { lat: number; lng: number }): T[] {
  const fixedStart = stops.filter((s) => s.bestTime === "sunrise");
  const fixedEnd = stops.filter((s) => s.bestTime === "evening");
  const middle = stops.filter((s) => s.bestTime !== "sunrise" && s.bestTime !== "evening");
  const ordered: T[] = [];
  let cur: { lat: number; lng: number } = fixedStart.at(-1) ?? base;
  const pool = [...middle].sort((a, b) => TIME_ORDER[a.bestTime] - TIME_ORDER[b.bestTime]);
  while (pool.length) {
    let bi = 0;
    pool.forEach((p, i) => {
      if (haversineKm(cur, p) < haversineKm(cur, pool[bi])) bi = i;
    });
    const [next] = pool.splice(bi, 1);
    ordered.push(next);
    cur = next;
  }
  return [...fixedStart, ...ordered, ...fixedEnd];
}
