"use client";

import { useEffect, useMemo, useState } from "react";
import { getPlace, TOWN_INFO } from "@/lib/places";
import type { DayPlan, Place, Town } from "@/lib/types";
import { estimateRoute } from "./estimate";
import { routeKey, type LatLng, type RouteResult } from "./types";

const STORE_KEY = "yatra:routes:v1";
const STORE_MAX = 60;

function readStore(): Record<string, RouteResult> {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}") as Record<string, RouteResult>;
  } catch {
    return {};
  }
}

function writeStore(key: string, value: RouteResult) {
  try {
    const all = readStore();
    delete all[key];
    all[key] = value;
    const keys = Object.keys(all);
    for (const k of keys.slice(0, Math.max(0, keys.length - STORE_MAX))) delete all[k];
    localStorage.setItem(STORE_KEY, JSON.stringify(all));
  } catch {
    // Storage full or blocked: the in-memory result still works for this visit.
  }
}

/** Road route, cached on the device. Only real OSRM routes are cached, so a failure is retried next time. */
async function fetchRoute(points: LatLng[], signal: AbortSignal): Promise<RouteResult> {
  const key = routeKey(points);
  const stored = readStore()[key];
  if (stored) return stored;
  try {
    const res = await fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ points }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
    });
    if (!res.ok) throw new Error(String(res.status));
    const r = (await res.json()) as RouteResult;
    if (r.source === "osrm") writeStore(key, r);
    return r;
  } catch (e) {
    if (signal.aborted) throw e;
    return estimateRoute(points);
  }
}

export type DayRoute = {
  day: number;
  places: Place[];
  points: LatLng[];
  key: string;
  route: RouteResult;
  /** true while the road route is still loading and the straight-line estimate is shown */
  loading: boolean;
};

/** One loop per day: base town → stops → base town. Estimates show at once, road routes replace them. */
export function useDayRoutes(days: DayPlan[], base: Town): DayRoute[] {
  const plans = useMemo(() => {
    const home = TOWN_INFO[base];
    return days.map((d) => {
      const places = d.stops.map((s) => getPlace(s.placeId)).filter((p): p is Place => !!p);
      const points: LatLng[] =
        places.length > 0
          ? [{ lat: home.lat, lng: home.lng }, ...places.map((p) => ({ lat: p.lat, lng: p.lng })), { lat: home.lat, lng: home.lng }]
          : [];
      return { day: d.day, places, points, key: points.length ? routeKey(points) : "" };
    });
  }, [days, base]);

  const [routes, setRoutes] = useState<Record<string, RouteResult>>({});
  const wanted = plans.map((p) => p.key).filter(Boolean).join("|");

  useEffect(() => {
    const ctrl = new AbortController();
    const jobs = plans.filter((p) => p.key);
    for (const p of jobs) {
      fetchRoute(p.points, ctrl.signal)
        .then((r) => setRoutes((prev) => (prev[p.key] === r ? prev : { ...prev, [p.key]: r })))
        .catch(() => {
          /* aborted */
        });
    }
    return () => ctrl.abort();
    // `wanted` captures exactly which routes are needed; plans is derived from the same data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted]);

  return plans.map((p) => {
    const got = p.key ? routes[p.key] : undefined;
    return {
      ...p,
      route: got ?? (p.points.length ? estimateRoute(p.points) : { source: "estimate", geometry: [], km: 0, mins: 0, legs: [] }),
      loading: !!p.key && !got,
    };
  });
}
