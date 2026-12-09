import { z } from "zod";
import raw from "@/data/places.json";
import townPhotosRaw from "@/data/town-photos.json";
import { type Category, type Interest, type Photo, PhotoSchema, type Place, PlaceSchema, type Town, TOWNS } from "./types";

/** Parsed once at import. A malformed places.json fails loudly in dev and at build. */
export const PLACES: readonly Place[] = z.array(PlaceSchema).parse(raw);

/** Cover photo for each base town (Wikimedia Commons, credited). */
export const TOWN_PHOTO: Record<Town, Photo> = z.record(z.enum(TOWNS), PhotoSchema).parse(townPhotosRaw) as Record<Town, Photo>;

const byId = new Map(PLACES.map((p) => [p.id, p]));

export const PLACE_IDS = PLACES.map((p) => p.id) as [string, ...string[]];

export function getPlace(id: string): Place | undefined {
  return byId.get(id);
}

export function isKnownPlace(id: string): boolean {
  return byId.has(id);
}

export const CATEGORY_LABEL: Record<Category, string> = {
  viewpoint: "Viewpoint",
  monastery: "Monastery",
  temple: "Temple",
  "tea-garden": "Tea garden",
  nature: "Nature",
  lake: "Lake",
  wildlife: "Wildlife",
  heritage: "Heritage",
  museum: "Museum",
  culture: "Culture",
  market: "Market",
  food: "Food & café",
  adventure: "Adventure",
};

export const INTEREST_LABEL: Record<Interest, string> = {
  nature: "Nature",
  viewpoints: "Viewpoints",
  tea: "Tea gardens",
  spiritual: "Monasteries & temples",
  heritage: "Heritage",
  wildlife: "Wildlife",
  adventure: "Adventure",
  food: "Food & cafés",
  shopping: "Shopping",
  photography: "Photography",
};

/** Rough town centres, used for map framing and distance fallbacks. */
export const TOWN_INFO: Record<Town, { lat: number; lng: number; altitudeM: number; blurb: string }> = {
  Darjeeling: { lat: 27.041, lng: 88.2663, altitudeM: 2042, blurb: "Tea, toy train and Kangchenjunga sunrises" },
  Kalimpong: { lat: 27.0594, lng: 88.4695, altitudeM: 1247, blurb: "Monasteries, nurseries and Teesta views" },
  Kurseong: { lat: 26.8814, lng: 88.2777, altitudeM: 1458, blurb: "The land of white orchids and old forests" },
  Mirik: { lat: 26.887, lng: 88.187, altitudeM: 1495, blurb: "A pine-ringed lake and quiet tea slopes" },
  Siliguri: { lat: 26.7271, lng: 88.3953, altitudeM: 122, blurb: "Gateway city at the foot of the hills" },
};
