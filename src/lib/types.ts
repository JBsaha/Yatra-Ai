import { z } from "zod";

/* ---------------- Region & places ---------------- */

export const TOWNS = ["Darjeeling", "Kalimpong", "Kurseong", "Mirik", "Siliguri"] as const;
export type Town = (typeof TOWNS)[number];

export const CATEGORIES = [
  "viewpoint",
  "monastery",
  "temple",
  "tea-garden",
  "nature",
  "lake",
  "wildlife",
  "heritage",
  "museum",
  "culture",
  "market",
  "food",
  "adventure",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const INTERESTS = [
  "nature",
  "viewpoints",
  "tea",
  "spiritual",
  "heritage",
  "wildlife",
  "adventure",
  "food",
  "shopping",
  "photography",
] as const;
export type Interest = (typeof INTERESTS)[number];

/** A freely licensed photo from Wikimedia Commons, with the credit its licence requires. */
export const PhotoSchema = z.object({
  src: z.string().url(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  credit: z.string(),
  license: z.string(),
  page: z.string().url(),
});
export type Photo = z.infer<typeof PhotoSchema>;

export const PlaceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(2),
  town: z.enum(TOWNS),
  lat: z.number().min(26.5).max(27.4),
  lng: z.number().min(87.9).max(88.9),
  category: z.enum(CATEGORIES),
  setting: z.enum(["indoor", "outdoor"]),
  /** Typical spend per person in ₹. Meaning depends on costType. */
  typicalCost: z.number().int().min(0),
  /** entry = ticket, activity = ride/tour, spend = optional (food/shopping, not counted as a ticket) */
  costType: z.enum(["entry", "activity", "spend"]),
  durationMins: z.number().int().min(15).max(360),
  bestTime: z.enum(["sunrise", "morning", "afternoon", "evening", "any"]),
  hiddenGem: z.boolean(),
  interests: z.array(z.enum(INTERESTS)).min(1),
  description: z.string(),
  sourceUrl: z.string().url(),
  /** the OpenStreetMap object the coordinates were taken from, when there is one */
  mapUrl: z.string().url().optional(),
  /** true only when a person has checked cost, timing and location against a primary source */
  verified: z.boolean(),
  /**
   * "osm" = coordinates of a matching OpenStreetMap object (see mapUrl);
   * "wikipedia" = coordinates published on the place's Wikipedia article;
   * "geotag" = camera position of a geotagged Commons photo taken there (see mapUrl);
   * "approx" = hand-placed, may be off by ~1 km
   */
  coordSource: z.enum(["osm", "wikipedia", "geotag", "approx"]),
  photo: PhotoSchema.optional(),
});
export type Place = z.infer<typeof PlaceSchema>;

/* ---------------- Trip input ---------------- */

export const TRANSPORT_MODES = ["train", "bus", "flight", "car"] as const;
export type TransportMode = (typeof TRANSPORT_MODES)[number];

export const TRAVEL_STYLES = ["budget", "balanced", "comfort"] as const;
export type TravelStyle = (typeof TRAVEL_STYLES)[number];

export const LOCAL_TRANSPORT = ["shared-jeep", "private-cab"] as const;
export type LocalTransport = (typeof LOCAL_TRANSPORT)[number];

export const STAY_TIERS = ["hostel", "homestay", "hotel", "premium"] as const;
export type StayTier = (typeof STAY_TIERS)[number];

export type TripInput = {
  originId: string;
  destination: Town;
  /** ISO dates, yyyy-mm-dd, inclusive */
  startDate: string;
  endDate: string;
  travellers: number;
  /** total budget for the whole group in ₹ */
  budget: number;
  transport: TransportMode;
  interests: Interest[];
  style: TravelStyle;
};

/* ---------------- Itinerary ---------------- */

export type Stop = {
  placeId: string;
  /** short human reason shown under the stop, from the AI or the rule-based planner */
  reason: string;
};

export type DayPlan = {
  day: number; // 1-based
  date: string; // yyyy-mm-dd
  title: string;
  stops: Stop[];
  /** extra rest time added by the user or a rescue, in minutes */
  restMins: number;
  /** who produced this day (a regenerated day can differ from the rest of the trip) */
  source: PlanSource;
};

export type PlanSource = "ai" | "rules" | "sample";

export type Trip = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  input: TripInput;
  days: DayPlan[];
  source: PlanSource;
  localTransport: LocalTransport;
  stayTier: StayTier;
  /** ticket class for the long-distance leg; defaults to input.style */
  fareStyle?: TravelStyle;
  /** how the group eats; defaults to input.style */
  foodStyle?: TravelStyle;
  /** ids of budget swaps already applied, so they are not offered twice */
  appliedSwaps: string[];
  /** append-only log of rescues the user accepted */
  rescues: RescueRecord[];
  /** packing checklist, made on request from the Pack tab */
  packing?: PackingList;
};

/* ---------------- Packing ---------------- */

export const PACK_GROUPS = ["clothing", "rain", "health", "documents", "gadgets", "trip"] as const;
export type PackGroup = (typeof PACK_GROUPS)[number];

export type PackItem = {
  id: string;
  group: PackGroup;
  name: string;
  /** why it's on the list, tied to this trip's weather, altitude or stops */
  reason: string;
  done: boolean;
  /** added by the user */
  custom: boolean;
};

export type PackingList = {
  items: PackItem[];
  source: "ai" | "rules";
  generatedAt: string;
  /** some forecast days were "Simulate rain" overrides */
  weatherSimulated: boolean;
  /** false when the trip is beyond the forecast window */
  weatherKnown: boolean;
};

export type RescueTrigger = "rain" | "road-blocked" | "budget-cut";

export type RescueRecord = {
  id: string;
  trigger: RescueTrigger;
  acceptedAt: string;
  summary: string;
  costDelta: number;
  simulated: boolean;
  /** the AI's plain-language explanation shown in the preview (only when the AI wrote it and it passed the checks) */
  aiSummary?: string;
};
