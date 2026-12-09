import type { LocalTransport, StayTier, TransportMode, TravelStyle } from "@/lib/types";

/**
 * PRICE TABLE — the only source of costs in the app.
 * The AI never produces numbers; every ₹ figure is computed in code from this table
 * and shown with an "Estimate" label.
 *
 * Basis: team estimates for the 2026 season from public fare charts and listing sites,
 * rounded. Not checked with vendors. Update here, nothing else needs to change.
 */
export const PRICE_TABLE_VERSION = "2026-12 estimate v1";

/** Origins with approximate surface distance to Siliguri / NJP in km. */
export const ORIGINS = [
  { id: "siliguri", name: "Siliguri / NJP (local)", kmToNjp: 0 },
  { id: "kolkata", name: "Kolkata", kmToNjp: 570 },
  { id: "patna", name: "Patna", kmToNjp: 470 },
  { id: "guwahati", name: "Guwahati", kmToNjp: 470 },
  { id: "bhubaneswar", name: "Bhubaneswar", kmToNjp: 1010 },
  { id: "lucknow", name: "Lucknow", kmToNjp: 1050 },
  { id: "delhi", name: "Delhi", kmToNjp: 1550 },
  { id: "mumbai", name: "Mumbai", kmToNjp: 2200 },
  { id: "hyderabad", name: "Hyderabad", kmToNjp: 1950 },
  { id: "chennai", name: "Chennai", kmToNjp: 2350 },
  { id: "bengaluru", name: "Bengaluru", kmToNjp: 2600 },
] as const;
export type OriginId = (typeof ORIGINS)[number]["id"];

/** One-way fare per person per km to NJP/Bagdogra, by mode and travel style. */
export const LONG_DISTANCE_PER_KM: Record<Exclude<TransportMode, "flight" | "car">, Record<TravelStyle, number>> = {
  train: { budget: 0.6, balanced: 1.6, comfort: 2.4 }, // sleeper / 3AC / 2AC
  bus: { budget: 1.6, balanced: 2.0, comfort: 2.6 }, // non-AC / AC seater / AC sleeper
};

/** What each style means for the ticket class. */
export const FARE_LABEL: Record<Exclude<TransportMode, "flight" | "car">, Record<TravelStyle, string>> = {
  train: { budget: "Sleeper class", balanced: "3AC", comfort: "2AC" },
  bus: { budget: "Non-AC bus", balanced: "AC seater bus", comfort: "AC sleeper bus" },
};

/** How each style eats. */
export const FOOD_LABEL: Record<TravelStyle, string> = {
  budget: "Local eateries and momo stalls",
  balanced: "Mix of cafés and restaurants",
  comfort: "Restaurants and hotel dining",
};

/** Flights: one-way per person = base + perKm × km. */
export const FLIGHT = { base: 2500, perKm: 3 };

/** Own car: fuel + tolls per vehicle per km; up to 4 travellers per car. */
export const OWN_CAR = { perKm: 9, seats: 4 };

/** Hill transfer from NJP/Siliguri to the base town, km one-way. */
export const TRANSFER_KM: Record<string, number> = {
  Darjeeling: 70,
  Kalimpong: 70,
  Kurseong: 35,
  Mirik: 50,
  Siliguri: 10,
};

/** Getting around in the hills. */
export const LOCAL_TRANSPORT_RATES: Record<
  LocalTransport,
  { label: string; perKmPerPerson?: number; perKmPerVehicle?: number; seats?: number; minPerDay: number }
> = {
  "shared-jeep": { label: "Shared jeep", perKmPerPerson: 5, minPerDay: 150 },
  "private-cab": { label: "Private cab", perKmPerVehicle: 35, seats: 4, minPerDay: 1800 },
};

/** Stay per night. Hostel is per bed; the rest are per room (2 people per room). */
export const STAY_RATES: Record<StayTier, { label: string; perNight: number; per: "person" | "room" }> = {
  hostel: { label: "Hostel dorm", perNight: 650, per: "person" },
  homestay: { label: "Homestay", perNight: 1800, per: "room" },
  hotel: { label: "Mid-range hotel", perNight: 3500, per: "room" },
  premium: { label: "Premium hotel", perNight: 6500, per: "room" },
};

export const DEFAULT_STAY: Record<TravelStyle, StayTier> = {
  budget: "homestay",
  balanced: "hotel",
  comfort: "premium",
};

export const DEFAULT_LOCAL_TRANSPORT: Record<TravelStyle, LocalTransport> = {
  budget: "shared-jeep",
  balanced: "private-cab",
  comfort: "private-cab",
};

/** Meals per person per day. */
export const FOOD_PER_DAY: Record<TravelStyle, number> = {
  budget: 450,
  balanced: 800,
  comfort: 1400,
};

/** Share of the subtotal kept aside. */
export const EMERGENCY_RESERVE_RATE = 0.1;
export const MISC_RATE = 0.05;
