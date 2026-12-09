import { z } from "zod";
import { routeKey, type LatLng, type RouteResult } from "./types";

/**
 * Driving routes from the public OSRM demo server.
 * Its usage policy asks for at most 1 request per second and a sensible User-Agent,
 * so every call goes through one queue, and results are cached in memory for a day.
 */
const OSRM_BASE = process.env.OSRM_URL ?? "https://router.project-osrm.org";
const TIMEOUT_MS = 7_000;
const MIN_GAP_MS = 1_100;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 300;

const OsrmSchema = z.object({
  code: z.literal("Ok"),
  routes: z
    .array(
      z.object({
        distance: z.number(),
        duration: z.number(),
        geometry: z.object({ coordinates: z.array(z.tuple([z.number(), z.number()])) }),
        legs: z.array(z.object({ distance: z.number(), duration: z.number() })),
      }),
    )
    .min(1),
});

type CacheEntry = { at: number; value: RouteResult };
const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<RouteResult>>();
let queue: Promise<unknown> = Promise.resolve();
let lastCallAt = 0;

/** Runs `task` after every earlier upstream call, at least MIN_GAP_MS after the previous one started. */
function throttled<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCallAt + MIN_GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastCallAt = Date.now();
    return task();
  });
  queue = run.catch(() => undefined);
  return run;
}

async function callOsrm(points: LatLng[]): Promise<RouteResult> {
  const coords = points.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  const url = `${OSRM_BASE}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`;
  const res = await fetch(url, {
    headers: { "User-Agent": "YatraAI-demo/0.1 (hackathon prototype)" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
  const data = OsrmSchema.parse(await res.json());
  const r = data.routes[0];
  return {
    source: "osrm",
    geometry: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    km: Math.round(r.distance / 100) / 10,
    mins: Math.round(r.duration / 60),
    legs: r.legs.map((l) => ({ km: Math.round(l.distance / 100) / 10, mins: Math.round(l.duration / 60) })),
  };
}

export async function osrmRoute(points: LatLng[]): Promise<RouteResult> {
  const key = routeKey(points);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  const pending = inflight.get(key);
  if (pending) return pending;

  const p = throttled(() => callOsrm(points))
    .then((value) => {
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
      cache.set(key, { at: Date.now(), value });
      return value;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
