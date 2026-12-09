type LatLng = { lat: number; lng: number };

/** Great-circle distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Hill roads wind: straight-line × 1.5 is a fair road-distance guess when OSRM is not used. */
export const HILL_ROAD_FACTOR = 1.5;
/** Average hill driving speed, km/h. */
export const HILL_SPEED_KMH = 22;

/** Rough drive time between two points in the hills, minutes (estimate, used for day planning). */
export function estimateDriveMins(a: LatLng, b: LatLng): number {
  const km = haversineKm(a, b) * HILL_ROAD_FACTOR;
  return Math.round((km / HILL_SPEED_KMH) * 60);
}
