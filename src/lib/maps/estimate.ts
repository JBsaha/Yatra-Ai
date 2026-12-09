import { estimateDriveMins, haversineKm, HILL_ROAD_FACTOR } from "@/lib/geo";
import type { LatLng, RouteResult } from "./types";

/** Straight-line fallback: used instantly while OSRM loads, and kept if OSRM fails. */
export function estimateRoute(points: LatLng[]): RouteResult {
  const legs = points.slice(1).map((p, i) => ({
    km: Math.round(haversineKm(points[i], p) * HILL_ROAD_FACTOR * 10) / 10,
    mins: estimateDriveMins(points[i], p),
  }));
  return {
    source: "estimate",
    geometry: points.map((p) => [p.lat, p.lng]),
    km: Math.round(legs.reduce((s, l) => s + l.km, 0) * 10) / 10,
    mins: legs.reduce((s, l) => s + l.mins, 0),
    legs,
  };
}
