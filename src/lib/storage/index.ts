import { LocalTripRepository } from "./local-trip-repository";
import { RemoteTripRepository } from "./remote-trip-repository";
import type { TripRepository } from "./trip-repository";

export type { TripRepository } from "./trip-repository";
export { NotSignedInError } from "./remote-trip-repository";

let instance: RemoteTripRepository | null = null;

/** Trips live in the signed-in user's Firestore account. UI code only talks to this interface. */
export function getTripRepository(): TripRepository {
  if (!instance) instance = new RemoteTripRepository();
  return instance;
}

/** Drop cached trips, e.g. after signing out. */
export function resetTripCache() {
  instance?.clear();
}

/** Trips saved in this browser before accounts existed (for a one-time import). */
export function getDeviceTripRepository(): TripRepository {
  return new LocalTripRepository();
}
