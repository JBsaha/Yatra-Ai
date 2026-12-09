"use client";

import { useEffect, useState } from "react";
import { TOWN_INFO } from "@/lib/places";
import type { Town } from "@/lib/types";
import type { DayWeather, WeatherResponse } from "./types";

export type WeatherState =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ok"; byDate: Record<string, DayWeather>; windowStart: string; windowEnd: string };

/** Real forecast for the trip's base town. Never throws: failure becomes "unavailable". */
export function useWeather(town: Town, startDate: string, endDate: string): WeatherState {
  const key = `${town}|${startDate}|${endDate}`;
  const [result, setResult] = useState<{ key: string; state: WeatherState } | null>(null);

  useEffect(() => {
    if (!startDate || !endDate) return; // trip not loaded yet
    const ctrl = new AbortController();
    const { lat, lng } = TOWN_INFO[town];
    const run = async () => {
      let state: WeatherState;
      try {
        const res = await fetch("/api/weather", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lat, lng, startDate, endDate }),
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(10_000)]),
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as WeatherResponse;
        state = {
          status: "ok",
          byDate: Object.fromEntries(data.days.map((d) => [d.date, d])),
          windowStart: data.windowStart,
          windowEnd: data.windowEnd,
        };
      } catch {
        if (ctrl.signal.aborted) return;
        state = { status: "unavailable" };
      }
      setResult({ key, state });
    };
    void run();
    return () => ctrl.abort();
  }, [key, town, startDate, endDate]);

  // A stale result (from other dates) counts as still loading.
  return result && result.key === key ? result.state : { status: "loading" };
}
