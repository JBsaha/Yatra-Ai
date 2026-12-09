import { z } from "zod";

export const LatLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type LatLng = z.infer<typeof LatLngSchema>;

/** Base → stops → base. 2 to 12 points keeps us well inside the OSRM demo server's limits. */
export const RouteRequestSchema = z.object({
  points: z.array(LatLngSchema).min(2).max(12),
});

/**
 * "osrm"     = real road route from the OSRM demo server (OpenStreetMap data).
 * "estimate" = OSRM failed: straight lines, distance × hill factor, average hill speed.
 */
export type RouteSource = "osrm" | "estimate";

export type RouteLeg = { km: number; mins: number };

export type RouteResult = {
  source: RouteSource;
  /** [lat, lng] pairs ready for Leaflet */
  geometry: [number, number][];
  km: number;
  mins: number;
  legs: RouteLeg[];
};

/** Same key on server and client, so both caches agree. 5 decimals ≈ 1 m. */
export function routeKey(points: LatLng[]): string {
  return points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(";");
}
