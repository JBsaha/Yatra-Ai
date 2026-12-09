import {
  EMERGENCY_RESERVE_RATE,
  FARE_LABEL,
  FLIGHT,
  FOOD_LABEL,
  FOOD_PER_DAY,
  LOCAL_TRANSPORT_RATES,
  LONG_DISTANCE_PER_KM,
  MISC_RATE,
  ORIGINS,
  OWN_CAR,
  STAY_RATES,
  TRANSFER_KM,
} from "@/config/prices";
import { HILL_ROAD_FACTOR, haversineKm } from "@/lib/geo";
import { getPlace, TOWN_INFO } from "@/lib/places";
import type { DayPlan, Place, TravelStyle, Trip } from "@/lib/types";

/**
 * Budget Reality Check. Every figure here comes from the price table in
 * src/config/prices.ts. Nothing is produced by the AI. All results are estimates.
 */

export const BUDGET_CATEGORIES = [
  { id: "travel", label: "Getting there", short: "Getting there" },
  { id: "transfer", label: "Hill transfer", short: "Hill transfer" },
  { id: "stay", label: "Stay", short: "Stay" },
  { id: "food", label: "Food", short: "Food" },
  { id: "local", label: "Local transport", short: "Local travel" },
  { id: "tickets", label: "Tickets & activities", short: "Tickets" },
  { id: "misc", label: "Misc & shopping", short: "Misc" },
  { id: "reserve", label: "Emergency reserve", short: "Reserve" },
] as const;
export type BudgetCategoryId = (typeof BUDGET_CATEGORIES)[number]["id"];

export type BudgetLine = { label: string; amount: number };

export type BudgetCategory = {
  id: BudgetCategoryId;
  label: string;
  /** compact label for chart axes */
  short: string;
  amount: number;
  /** one-line explanation of how it was worked out */
  basis: string;
  lines: BudgetLine[];
};

export type BudgetStatus = "comfortable" | "tight" | "over";

export type BudgetBreakdown = {
  categories: BudgetCategory[];
  total: number;
  budget: number;
  perPerson: number;
  perDay: number;
  /** total as a share of the budget, 0–∞ (1 = exactly on budget) */
  shareOfBudget: number;
  /** positive when over budget, negative when under */
  gap: number;
  status: BudgetStatus;
  dayCount: number;
  nights: number;
  travellers: number;
};

/** Round to the nearest ₹10 so estimates don't pretend to be exact. */
const r10 = (n: number) => Math.round(n / 10) * 10;
const sum = (lines: BudgetLine[]) => lines.reduce((s, l) => s + l.amount, 0);
const times = (n: number) => `× ${n}`;

export function fareStyleOf(trip: Trip): TravelStyle {
  return trip.fareStyle ?? trip.input.style;
}
export function foodStyleOf(trip: Trip): TravelStyle {
  return trip.foodStyle ?? trip.input.style;
}

/** Road km for a day: base → stops in order → base (straight line × hill factor). */
export function dayRouteKm(day: DayPlan, base: { lat: number; lng: number }): number {
  const pts = day.stops.map((s) => getPlace(s.placeId)).filter((p): p is Place => !!p);
  if (pts.length === 0) return 0;
  let km = 0;
  let cur = base;
  for (const p of [...pts, base]) {
    km += haversineKm(cur, p);
    cur = p;
  }
  return km * HILL_ROAD_FACTOR;
}

function stopPlaces(trip: Trip): Place[] {
  return trip.days.flatMap((d) => d.stops.map((s) => getPlace(s.placeId)).filter((p): p is Place => !!p));
}

export function estimateBudget(trip: Trip): BudgetBreakdown {
  const { input } = trip;
  const n = input.travellers;
  const dayCount = trip.days.length;
  const nights = Math.max(0, dayCount - 1);
  const origin = ORIGINS.find((o) => o.id === input.originId);
  const longKm = origin?.kmToNjp ?? 0;
  const transferKm = TRANSFER_KM[input.destination] ?? 0;
  const cars = Math.ceil(n / OWN_CAR.seats);
  const ownCar = input.transport === "car";
  const fare = fareStyleOf(trip);
  const local = LOCAL_TRANSPORT_RATES[trip.localTransport];
  const vehicles = Math.ceil(n / (local.seats ?? 4));

  /* 1. Getting there */
  const travel: BudgetLine[] = [];
  let travelBasis: string;
  if (ownCar) {
    // The car does the whole drive, hills included.
    travel.push({ label: `Fuel & tolls, ${cars} ${cars === 1 ? "car" : "cars"}, return`, amount: r10((longKm + transferKm) * 2 * OWN_CAR.perKm * cars) });
    travelBasis = `${longKm + transferKm} km each way at ₹${OWN_CAR.perKm}/km per car.`;
  } else if (longKm === 0) {
    travelBasis = "You start in Siliguri, so there is no long-distance leg.";
  } else if (input.transport === "flight") {
    const oneWay = FLIGHT.base + FLIGHT.perKm * longKm;
    travel.push({ label: `Return flights to Bagdogra ${times(n)}`, amount: r10(oneWay * 2 * n) });
    travelBasis = `About ₹${r10(oneWay).toLocaleString("en-IN")} one-way per person.`;
  } else {
    const mode = input.transport as "train" | "bus";
    const perKm = LONG_DISTANCE_PER_KM[mode][fare];
    travel.push({ label: `${FARE_LABEL[mode][fare]}, return ${times(n)}`, amount: r10(perKm * longKm * 2 * n) });
    travelBasis = `${longKm} km each way to NJP at about ₹${perKm}/km per person.`;
  }

  /* 2. Hill transfer (NJP/Bagdogra ↔ base town) */
  const transfer: BudgetLine[] = [];
  let transferBasis: string;
  if (ownCar) {
    transferBasis = "Included in your car's fuel above.";
  } else if (local.perKmPerPerson) {
    transfer.push({ label: `${local.label}, both ways ${times(n)}`, amount: r10(local.perKmPerPerson * transferKm * 2 * n) });
    transferBasis = `${transferKm} km each way to ${input.destination}.`;
  } else {
    transfer.push({ label: `${local.label}, both ways, ${vehicles} ${vehicles === 1 ? "cab" : "cabs"}`, amount: r10((local.perKmPerVehicle ?? 0) * transferKm * 2 * vehicles) });
    transferBasis = `${transferKm} km each way to ${input.destination}.`;
  }

  /* 3. Stay */
  const stay: BudgetLine[] = [];
  const rate = STAY_RATES[trip.stayTier];
  const units = rate.per === "person" ? n : Math.ceil(n / 2);
  if (nights > 0) {
    stay.push({
      label: `${rate.label}, ${nights} ${nights === 1 ? "night" : "nights"} × ${units} ${rate.per === "person" ? (units === 1 ? "bed" : "beds") : units === 1 ? "room" : "rooms"}`,
      amount: r10(rate.perNight * units * nights),
    });
  }
  const stayBasis = nights > 0 ? `₹${rate.perNight.toLocaleString("en-IN")} per ${rate.per === "person" ? "bed" : "room"} per night${rate.per === "room" ? ", 2 people per room" : ""}.` : "A day trip, so no night's stay.";

  /* 4. Food */
  const foodStyle = foodStyleOf(trip);
  const food: BudgetLine[] = [
    { label: `${FOOD_LABEL[foodStyle]}, ${dayCount} ${dayCount === 1 ? "day" : "days"} ${times(n)}`, amount: r10(FOOD_PER_DAY[foodStyle] * dayCount * n) },
  ];
  const places = stopPlaces(trip);
  for (const p of places.filter((p) => p.costType === "spend" && p.category === "food" && p.typicalCost > 0)) {
    food.push({ label: `${p.name} ${times(n)}`, amount: r10(p.typicalCost * n) });
  }
  const foodBasis = `About ₹${FOOD_PER_DAY[foodStyle]} per person per day.`;

  /* 5. Local transport (sightseeing days) */
  const localLines: BudgetLine[] = [];
  const base = TOWN_INFO[input.destination];
  for (const d of trip.days) {
    const km = dayRouteKm(d, base);
    if (km === 0) continue;
    let amount: number;
    if (ownCar) amount = km * OWN_CAR.perKm * cars;
    else if (local.perKmPerPerson) amount = Math.max(local.minPerDay, km * local.perKmPerPerson) * n;
    else amount = Math.max(local.minPerDay, km * (local.perKmPerVehicle ?? 0)) * vehicles;
    localLines.push({ label: `Day ${d.day}, about ${Math.round(km)} km`, amount: r10(amount) });
  }
  const localBasis = ownCar
    ? `Your own car at ₹${OWN_CAR.perKm}/km.`
    : local.perKmPerPerson
      ? `${local.label}: ₹${local.perKmPerPerson}/km per person, at least ₹${local.minPerDay} a day.`
      : `${local.label}: ₹${local.perKmPerVehicle}/km per cab, at least ₹${local.minPerDay.toLocaleString("en-IN")} a day.`;

  /* 6. Tickets & activities */
  const tickets: BudgetLine[] = [];
  for (const p of places.filter((p) => p.costType !== "spend" && p.typicalCost > 0)) {
    tickets.push({ label: `${p.name} ${times(n)}`, amount: r10(p.typicalCost * n) });
  }
  const freeCount = places.filter((p) => p.typicalCost === 0).length;
  const ticketsBasis = `Typical prices per person from the place list.${freeCount ? ` ${freeCount} ${freeCount === 1 ? "stop is" : "stops are"} free.` : ""}`;

  const subtotal = [travel, transfer, stay, food, localLines, tickets].reduce((s, l) => s + sum(l), 0);

  /* 7. Misc & shopping */
  const misc: BudgetLine[] = [{ label: `Tips, snacks, small extras (${Math.round(MISC_RATE * 100)}%)`, amount: r10(subtotal * MISC_RATE) }];
  for (const p of places.filter((p) => p.costType === "spend" && p.category !== "food" && p.typicalCost > 0)) {
    misc.push({ label: `${p.name} ${times(n)}`, amount: r10(p.typicalCost * n) });
  }

  /* 8. Emergency reserve */
  const reserve: BudgetLine[] = [{ label: `${Math.round(EMERGENCY_RESERVE_RATE * 100)}% of the trip cost`, amount: r10(subtotal * EMERGENCY_RESERVE_RATE) }];

  const byId: Record<BudgetCategoryId, { lines: BudgetLine[]; basis: string }> = {
    travel: { lines: travel, basis: travelBasis },
    transfer: { lines: transfer, basis: transferBasis },
    stay: { lines: stay, basis: stayBasis },
    food: { lines: food, basis: foodBasis },
    local: { lines: localLines, basis: localBasis },
    tickets: { lines: tickets, basis: ticketsBasis },
    misc: { lines: misc, basis: "A small buffer, plus planned shopping stops." },
    reserve: { lines: reserve, basis: "Kept aside for landslide delays, a missed train or a doctor's visit." },
  };
  const categories: BudgetCategory[] = BUDGET_CATEGORIES.map((c) => ({
    ...c,
    ...byId[c.id],
    amount: sum(byId[c.id].lines),
  }));

  const total = categories.reduce((s, c) => s + c.amount, 0);
  const share = input.budget > 0 ? total / input.budget : Infinity;
  return {
    categories,
    total,
    budget: input.budget,
    perPerson: r10(total / n),
    perDay: r10(total / Math.max(1, dayCount)),
    shareOfBudget: share,
    gap: total - input.budget,
    status: share > 1 ? "over" : share > 0.9 ? "tight" : "comfortable",
    dayCount,
    nights,
    travellers: n,
  };
}
