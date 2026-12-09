import { DEFAULT_LOCAL_TRANSPORT, DEFAULT_STAY } from "@/config/prices";
import type { DayPlan, PlanSource, Trip, TripInput } from "@/lib/types";

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID().slice(0, 8);
  return Math.random().toString(36).slice(2, 10);
}

export function createTrip(input: TripInput, days: DayPlan[], source: PlanSource): Trip {
  const now = new Date().toISOString();
  return {
    id: newId(),
    name: `${input.destination} · ${days.length} ${days.length === 1 ? "day" : "days"}`,
    createdAt: now,
    updatedAt: now,
    input,
    days,
    source,
    localTransport: DEFAULT_LOCAL_TRANSPORT[input.style],
    stayTier: DEFAULT_STAY[input.style],
    appliedSwaps: [],
    rescues: [],
  };
}
