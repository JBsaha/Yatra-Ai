import { z } from "zod";
import { format, parseISO } from "date-fns";
import { getPlace, TOWN_INFO } from "@/lib/places";
import { MAX_TRAVELLERS } from "@/lib/schemas";
import { PACK_GROUPS, TOWNS, TRANSPORT_MODES, TRAVEL_STYLES, type PackGroup, type PackItem, type Trip } from "@/lib/types";
import type { DayWeather } from "@/lib/weather/types";

/*
 * Packing list for one trip. The AI picks items and explains each one from the trip's facts;
 * code checks every item and always keeps the essentials. Rule-based list when the AI is unavailable.
 */

export const MAX_PACK_ITEMS = 25;

export const PACK_GROUP_LABEL: Record<PackGroup, string> = {
  clothing: "Clothing",
  rain: "Rain & weather",
  health: "Health",
  documents: "Documents & money",
  gadgets: "Gadgets",
  trip: "For this trip",
};

const text = (n: number) => z.string().trim().min(1).max(n);

export const PackingRequestSchema = z.object({
  town: z.enum(TOWNS),
  altitudeM: z.number().int().min(0).max(5000),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  month: text(12),
  days: z.number().int().min(1).max(7),
  travellers: z.number().int().min(1).max(MAX_TRAVELLERS),
  style: z.enum(TRAVEL_STYLES),
  transport: z.enum(TRANSPORT_MODES),
  interests: z.array(text(20)).max(10),
  stops: z
    .array(z.object({ name: text(80), setting: z.enum(["indoor", "outdoor"]), bestTime: text(12), category: text(20) }))
    .max(40),
  weather: z
    .array(
      z.object({
        date: z.iso.date(),
        minC: z.number().min(-40).max(50),
        maxC: z.number().min(-40).max(50),
        rainChance: z.number().min(0).max(100),
        simulated: z.boolean(),
      }),
    )
    .max(7),
});
export type PackingRequest = z.infer<typeof PackingRequestSchema>;

export type PackingResponse = { items: Omit<PackItem, "done" | "custom">[]; source: "ai" | "rules" };

export function packingRequest(trip: Trip, weather: Record<string, DayWeather>): PackingRequest {
  const stops = trip.days.flatMap((d) =>
    d.stops.flatMap((s) => {
      const p = getPlace(s.placeId);
      return p ? [{ name: p.name, setting: p.setting, bestTime: p.bestTime, category: p.category }] : [];
    }),
  );
  return {
    town: trip.input.destination,
    altitudeM: TOWN_INFO[trip.input.destination].altitudeM,
    startDate: trip.input.startDate,
    endDate: trip.input.endDate,
    month: format(parseISO(trip.input.startDate), "MMMM"),
    days: Math.min(7, trip.days.length),
    travellers: trip.input.travellers,
    style: trip.input.style,
    transport: trip.input.transport,
    interests: trip.input.interests,
    stops: stops.slice(0, 40),
    weather: trip.days
      .map((d) => weather[d.date])
      .filter((w): w is DayWeather => !!w)
      .slice(0, 7)
      .map((w) => ({
        date: w.date,
        minC: Math.round(w.minC),
        maxC: Math.round(w.maxC),
        rainChance: Math.round(w.rainChance),
        simulated: Boolean(w.simulated),
      })),
  };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const item = (group: PackGroup, name: string, reason: string) => ({ id: `${group}-${slug(name)}`, group, name, reason });

/* ---------- the rule-based list ---------- */

export function rulePacking(r: PackingRequest): PackingResponse["items"] {
  const out: PackingResponse["items"] = [];
  const known = r.weather.length > 0;
  const minC = known ? Math.min(...r.weather.map((w) => w.minC)) : undefined;
  const maxC = known ? Math.max(...r.weather.map((w) => w.maxC)) : undefined;
  const wettest = known ? Math.max(...r.weather.map((w) => w.rainChance)) : 0;
  const monsoon = ["June", "July", "August", "September"].includes(r.month);
  const winter = ["November", "December", "January", "February"].includes(r.month);
  const high = r.altitudeM > 1500;
  const sunrise = r.stops.filter((s) => s.bestTime === "sunrise");
  const sacred = r.stops.filter((s) => s.category === "monastery" || s.category === "temple");

  // Clothing
  if ((minC !== undefined && minC < 8) || (minC === undefined && high && winter)) {
    const why = minC !== undefined ? `Nights drop to about ${minC} °C.` : `${r.town} sits at ${r.altitudeM.toLocaleString("en-IN")} m and ${r.month} nights are cold.`;
    out.push(item("clothing", "Warm jacket", why));
    out.push(item("clothing", "Thermal inner wear", "Light to carry and keeps you warm early and late in the day."));
    out.push(item("clothing", "Woollen cap and gloves", "Hands and ears get cold first in the hills."));
  } else if (high || (minC !== undefined && minC < 15)) {
    out.push(item("clothing", "Fleece or light jacket", `Mornings and evenings are cool at ${r.altitudeM.toLocaleString("en-IN")} m.`));
  }
  out.push(item("clothing", "Comfortable walking shoes", "Hill towns mean steep lanes and lots of steps."));
  out.push(item("clothing", `Clothes for ${r.days} ${r.days === 1 ? "day" : "days"}`, "Layers work better than one heavy outfit."));

  // Rain & weather
  if (wettest > 50 || (!known && monsoon)) {
    const why = wettest > 50 ? `Up to ${wettest}% chance of rain on your dates.` : `${r.month} is monsoon season in the hills.`;
    out.push(item("rain", "Compact umbrella", why));
    out.push(item("rain", "Rain jacket or poncho", "Keeps your hands free on wet, slippery paths."));
    out.push(item("rain", "Spare socks and a plastic bag", "Dry socks for the evening; the bag keeps wet things apart."));
  }
  if (high || (maxC !== undefined && maxC > 25)) out.push(item("rain", "Sunscreen and sunglasses", "Sun is stronger at altitude, even when it feels cool."));

  // Health
  out.push(item("health", "Your regular medicines", "Carry enough for the whole trip; pharmacies can be far from viewpoints."));
  out.push(item("health", "Small first-aid kit", "Plasters and antiseptic for blisters and scrapes."));
  if (r.transport === "car" || r.stops.length > 3) out.push(item("health", "Motion-sickness remedy you already use", "Hill roads are long and winding."));
  if (high) out.push(item("health", "Lip balm and moisturiser", "Cold, dry mountain air chaps skin quickly."));
  out.push(item("health", "Refillable water bottle", "Stay hydrated on long sightseeing days."));

  // Documents & money
  out.push(item("documents", "Photo ID for every traveller", "Needed at hotel check-in and some entry gates."));
  out.push(item("documents", "Cash in small notes", "Shared jeeps and small stalls may not take cards, and the network can drop."));
  out.push(item("documents", "Tickets and bookings saved offline", "Mobile signal is patchy on hill roads."));
  out.push(item("documents", "Emergency numbers: 112 and 1363", "112 is the all-India emergency number; 1363 is the tourist helpline."));

  // Gadgets
  out.push(item("gadgets", "Power bank", "Cold weather drains phone batteries faster."));
  out.push(item("gadgets", "Phone charger and cable", "Easy to forget, hard to find on the way."));
  if (sunrise.length) out.push(item("gadgets", "Torch or headlamp", `You leave before dawn for ${sunrise[0].name}.`));
  if (r.interests.includes("photography")) out.push(item("gadgets", "Camera with a spare battery", "You picked photography, and the views deserve it."));

  // For this trip
  if (sunrise.length) out.push(item("trip", "Extra warm layer for sunrise", `${sunrise[0].name} is best at sunrise, the coldest hour of the day.`));
  if (sacred.length) out.push(item("trip", "Clothes that cover shoulders and knees", `Respectful dress for ${sacred[0].name}.`));
  if (r.transport === "train") out.push(item("trip", "Small lock and chain for luggage", "Handy on the long train journey."));
  if (r.stops.some((s) => s.category === "tea-garden")) out.push(item("trip", "Cap or hat", "Tea garden walks have little shade."));
  out.push(item("trip", "Day bag", "For water, snacks and layers while you're out."));

  // Over the limit? Drop the most obvious items first, so trip-specific ones survive.
  const list = dedupe(out);
  for (const low of ["clothes-for", "phone-charger", "day-bag", "refillable-water"]) {
    if (list.length <= MAX_PACK_ITEMS) break;
    const i = list.findIndex((x) => x.id.includes(low));
    if (i >= 0) list.splice(i, 1);
  }
  return list.slice(0, MAX_PACK_ITEMS);
}

function dedupe<T extends { name: string }>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((i) => {
    const k = slug(i.name);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/* ---------- checking the AI's list ---------- */

export const PACKING_JSON_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      maxItems: MAX_PACK_ITEMS,
      items: {
        type: "object",
        properties: {
          group: { type: "string", enum: [...PACK_GROUPS] },
          name: { type: "string", description: "Short item name, 2-5 words" },
          reason: { type: "string", description: "One short sentence tied to this trip's weather, altitude or stops" },
        },
        required: ["group", "name", "reason"],
      },
    },
  },
  required: ["items"],
} as const;

const AiPackingSchema = z.object({
  items: z
    .array(z.object({ group: z.enum(PACK_GROUPS), name: z.string().trim().min(2).max(48), reason: z.string().trim().min(8).max(160) }))
    .min(8),
});

const ALLOWED_NUMBERS = new Set(["112", "1363"]);

/** True when an item says something the app must not: prices, doses, brand-like dosing or phone numbers. */
function unsafe(s: string, factsJson: string): boolean {
  if (/₹|\brs\.?\s*\d|\binr\b|rupee/i.test(s)) return true;
  if (/\d+\s*(mg|ml|mcg|tablets?|pills?|capsules?|drops?)\b|\bdos(e|age)\b/i.test(s)) return true;
  for (const m of s.matchAll(/\d{3,}/g)) if (!ALLOWED_NUMBERS.has(m[0]) && !factsJson.includes(m[0])) return true;
  return false;
}

/** Validates the AI's list and adds back any essential it left out. Throws when the list is unusable. */
export function finalizePacking(raw: unknown, r: PackingRequest): PackingResponse["items"] {
  const parsed = AiPackingSchema.parse(raw);
  const facts = JSON.stringify(r);
  const items = dedupe(
    parsed.items.filter((i) => !unsafe(i.name, facts) && !unsafe(i.reason, facts)).map((i) => item(i.group, i.name, i.reason)),
  );
  if (items.length < 8) throw new Error("Too few usable packing items");

  // Essentials the AI must not drop: ID, cash, the two emergency numbers.
  const rules = rulePacking(r);
  const has = (re: RegExp) => items.some((i) => re.test(`${i.name} ${i.reason}`));
  const must = [
    [/\bid\b|identity|aadhaar|passport|licen[cs]e/i, "photo-id"],
    [/\bcash\b/i, "cash"],
    [/112/, "emergency"],
  ] as const;
  const extra = must.filter(([re]) => !has(re)).flatMap(([, key]) => rules.filter((x) => x.id.includes(key)));
  return dedupe([...items.slice(0, MAX_PACK_ITEMS - extra.length), ...extra]);
}
