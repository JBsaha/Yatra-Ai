import type { Trip } from "@/lib/types";
import { StorageUnavailableError, type TripRepository } from "./trip-repository";

const KEY = "yatra:trips:v1";

export class LocalTripRepository implements TripRepository {
  readonly kind = "local" as const;
  private listeners = new Set<() => void>();

  private read(): Trip[] {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Trip[]) : [];
    } catch (e) {
      if (e instanceof SyntaxError) return []; // corrupted value: start fresh rather than crash
      throw new StorageUnavailableError(e);
    }
  }

  private write(trips: Trip[]) {
    try {
      localStorage.setItem(KEY, JSON.stringify(trips));
    } catch (e) {
      throw new StorageUnavailableError(e);
    }
    this.listeners.forEach((l) => l());
  }

  async list() {
    return this.read().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string) {
    return this.read().find((t) => t.id === id) ?? null;
  }

  async save(trip: Trip) {
    const next: Trip = { ...trip, updatedAt: new Date().toISOString() };
    const trips = this.read();
    const i = trips.findIndex((t) => t.id === trip.id);
    if (i === -1) trips.push(next);
    else trips[i] = next;
    this.write(trips);
    return next;
  }

  async remove(id: string) {
    this.write(this.read().filter((t) => t.id !== id));
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      this.listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
}
