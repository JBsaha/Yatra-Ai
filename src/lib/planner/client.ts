"use client";

import type { DayPlan, PlanSource, TripInput } from "@/lib/types";
import { finalizeTrip, istToday, parseTripRules, type ParsedTrip } from "@/lib/ai/trip-text";
import { buildRuleDay, buildRulePlan } from "./rules";

export type PlanResult = { days: DayPlan[]; source: PlanSource; notice?: string };
export type DayResult = { day: DayPlan; source: PlanSource; notice?: string };
export type Engine = "auto" | "rules";

const OFFLINE_NOTICE = "Couldn't reach the planner service, so you're seeing saved sample data. Try again when you're online.";

async function post<T>(body: unknown, timeoutMs: number): Promise<T> {
  const res = await fetch("/api/itinerary", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Planner responded ${res.status}`);
  return (await res.json()) as T;
}

/** Full plan. Never throws: if the service is unreachable, falls back to local sample data. */
export async function requestPlan(input: TripInput, engine: Engine = "auto"): Promise<PlanResult> {
  try {
    // The server gives up on the AI after ~24 s, so 32 s covers its answer plus the network.
    return await post<PlanResult>({ mode: "full", input, engine }, 32_000);
  } catch {
    return { days: buildRulePlan(input, "sample"), source: "sample", notice: OFFLINE_NOTICE };
  }
}

/**
 * Reads a trip description into form fields. Never throws for network trouble: offline, the
 * keyword parser runs right here. Throws only for a message the user should see (e.g. too short).
 */
export async function requestParse(text: string): Promise<ParsedTrip> {
  let res: Response;
  try {
    res = await fetch("/api/parse-trip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return finalizeTrip(parseTripRules(text, istToday()), istToday(), "rules");
  }
  if (res.status === 400 || res.status === 401 || res.status === 413) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "Couldn't read that description");
  }
  if (!res.ok) return finalizeTrip(parseTripRules(text, istToday()), istToday(), "rules");
  return (await res.json()) as ParsedTrip;
}

export async function requestDay(
  input: TripInput,
  day: number,
  excludeIds: string[],
  currentIds: string[],
  engine: Engine = "auto",
): Promise<DayResult> {
  try {
    return await post<DayResult>({ mode: "day", input, day, excludeIds, currentIds, engine }, 20_000);
  } catch {
    return { day: buildRuleDay(input, day, excludeIds, currentIds, "sample"), source: "sample", notice: OFFLINE_NOTICE };
  }
}
