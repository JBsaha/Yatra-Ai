import type { Trip } from "@/lib/types";
import type { TripRepository } from "./trip-repository";

export class NotSignedInError extends Error {
  constructor() {
    super("Please sign in to see your trips.");
    this.name = "NotSignedInError";
  }
}

/** Trips saved to the signed-in user's account in Firestore, through /api/trips. */
export class RemoteTripRepository implements TripRepository {
  readonly kind = "firebase" as const;
  private listeners = new Set<() => void>();
  /** Last known copy of each trip, so the UI can re-render instantly after a save. */
  private cache = new Map<string, Trip>();

  private async request<T>(url: string, init?: RequestInit): Promise<T> {
    const res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 401) throw new NotSignedInError();
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
    return data;
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  async list() {
    const { trips } = await this.request<{ trips: Trip[] }>("/api/trips");
    trips.forEach((t) => this.cache.set(t.id, t));
    return trips;
  }

  async get(id: string) {
    const cached = this.cache.get(id);
    if (cached) return cached;
    const res = await fetch(`/api/trips/${encodeURIComponent(id)}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (res.status === 404) return null;
    if (res.status === 401) throw new NotSignedInError();
    if (!res.ok) throw new Error(`Couldn't load the trip (${res.status})`);
    const { trip } = (await res.json()) as { trip: Trip };
    this.cache.set(trip.id, trip);
    return trip;
  }

  async save(trip: Trip) {
    const { trip: saved } = await this.request<{ trip: Trip }>("/api/trips", { method: "PUT", body: JSON.stringify({ trip }) });
    this.cache.set(saved.id, saved);
    this.emit();
    return saved;
  }

  async remove(id: string) {
    await this.request(`/api/trips/${encodeURIComponent(id)}`, { method: "DELETE" });
    this.cache.delete(id);
    this.emit();
  }

  /** Forget cached trips (on sign-out or account switch). */
  clear() {
    this.cache.clear();
    this.emit();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
