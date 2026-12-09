import type { Trip } from "@/lib/types";

/**
 * All trip persistence goes through this interface. UI code only uses the hooks in
 * ./use-trips, so swapping localStorage for Firebase (Auth + Firestore) is a change
 * in ./index.ts and nowhere else.
 */
export interface TripRepository {
  readonly kind: "local" | "firebase";
  list(): Promise<Trip[]>;
  get(id: string): Promise<Trip | null>;
  save(trip: Trip): Promise<Trip>;
  remove(id: string): Promise<void>;
  /** Called whenever stored trips change (this tab or another). Returns unsubscribe. */
  subscribe(listener: () => void): () => void;
}

export class StorageUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("Trip storage is unavailable in this browser (private mode or storage full).");
    this.name = "StorageUnavailableError";
    this.cause = cause;
  }
}
