import { z } from "zod";
import { addDays, differenceInCalendarDays, format, getDay, isValid, parseISO } from "date-fns";
import { ORIGINS } from "@/config/prices";
import { MAX_BUDGET, MAX_INTERESTS, MAX_TRAVELLERS, MAX_TRIP_DAYS, MIN_BUDGET } from "@/lib/schemas";
import {
  INTERESTS,
  TOWNS,
  TRANSPORT_MODES,
  TRAVEL_STYLES,
  type Interest,
  type Town,
  type TransportMode,
  type TravelStyle,
} from "@/lib/types";

/*
 * "Describe your trip" → planner form fields.
 * Pure module (no server imports): the API route uses it to check the AI's answer, and the
 * planner uses the keyword parser directly when the service can't be reached.
 */

export const MAX_DESCRIPTION = 500;

export const ParseTripRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(8, "Write a little more about your trip")
    .max(MAX_DESCRIPTION, `Keep it under ${MAX_DESCRIPTION} characters`),
});

export type ParsedTrip = {
  originId?: string;
  destination?: Town;
  startDate?: string;
  endDate?: string;
  travellers?: number;
  budget?: number;
  transport?: TransportMode;
  interests?: Interest[];
  style?: TravelStyle;
  /** what couldn't be worked out, in plain words */
  missing: string[];
  /** values the code adjusted, in plain words */
  notes: string[];
  source: "ai" | "rules";
};

/** Today's date in India (yyyy-mm-dd), whatever the server's timezone is. */
export function istToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/* ---------- the raw answer (from the AI or the keyword parser), still untrusted ---------- */

const opt = <T extends z.ZodType>(t: T) => t.nullish().catch(undefined);
export const RawTripSchema = z.object({
  originId: opt(z.string()),
  destination: opt(z.string()),
  startDate: opt(z.string()),
  endDate: opt(z.string()),
  days: opt(z.number()),
  travellers: opt(z.number()),
  budgetTotal: opt(z.number()),
  budgetPerPerson: opt(z.number()),
  transport: opt(z.string()),
  interests: opt(z.array(z.string())),
  style: opt(z.string()),
});
export type RawTrip = z.infer<typeof RawTripSchema>;

/** JSON schema handed to Gemini. Every field is optional: unknown means "leave it out". */
export const RAW_TRIP_JSON_SCHEMA = {
  type: "object",
  properties: {
    originId: { type: "string", enum: ORIGINS.map((o) => o.id), description: "City they start from" },
    destination: { type: "string", enum: [...TOWNS], description: "Hill town they want to stay in" },
    startDate: { type: "string", description: "First day of the trip, yyyy-mm-dd" },
    endDate: { type: "string", description: "Last day of the trip, yyyy-mm-dd, only if they gave one" },
    days: { type: "integer", description: "Trip length in days (nights + 1)" },
    travellers: { type: "integer", description: "Total people going, including the writer" },
    budgetTotal: { type: "integer", description: "Total budget for the whole group in rupees" },
    budgetPerPerson: { type: "integer", description: "Only if they gave a per-person amount, in rupees" },
    transport: { type: "string", enum: [...TRANSPORT_MODES], description: "How they reach the hills" },
    interests: { type: "array", items: { type: "string", enum: [...INTERESTS] }, maxItems: MAX_INTERESTS },
    style: { type: "string", enum: [...TRAVEL_STYLES] },
  },
} as const;

/* ---------- checks and maths, done in code ---------- */

const LABEL = {
  originId: "Starting city",
  destination: "Base town",
  startDate: "Travel dates",
  endDate: "Trip length",
  travellers: "Number of travellers",
  budget: "Budget",
  transport: "How you'll travel",
  interests: "Interests",
} as const;

const inList = <T extends string>(v: unknown, list: readonly T[]): T | undefined =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined;

const isoOk = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && isValid(parseISO(s));
const iso = (d: Date) => format(d, "yyyy-MM-dd");

export function finalizeTrip(rawInput: unknown, today: string, source: ParsedTrip["source"]): ParsedTrip {
  const raw = RawTripSchema.parse(rawInput ?? {});
  const out: ParsedTrip = { missing: [], notes: [], source };

  out.originId = inList(raw.originId, ORIGINS.map((o) => o.id));
  out.destination = inList(raw.destination, TOWNS);

  // Travellers
  if (typeof raw.travellers === "number" && Number.isFinite(raw.travellers) && raw.travellers >= 1) {
    const n = Math.round(raw.travellers);
    out.travellers = Math.min(MAX_TRAVELLERS, n);
    if (n > MAX_TRAVELLERS) out.notes.push(`Groups are capped at ${MAX_TRAVELLERS} travellers.`);
  }

  // Dates: start must be today or later and within a year; length is 1–7 days.
  const start = isoOk(raw.startDate) ? parseISO(raw.startDate) : undefined;
  const t = parseISO(today);
  let length: number | undefined;
  if (typeof raw.days === "number" && Number.isFinite(raw.days) && raw.days >= 1) length = Math.round(raw.days);
  if (start && isoOk(raw.endDate)) {
    const d = differenceInCalendarDays(parseISO(raw.endDate), start) + 1;
    if (d >= 1) length = d;
  }
  if (start) {
    const ahead = differenceInCalendarDays(start, t);
    if (ahead < 0) out.notes.push("That start date has already passed, so pick new dates.");
    else if (ahead > 365) out.notes.push("Trips can start up to a year ahead.");
    else out.startDate = iso(start);
  }
  if (length !== undefined && length > MAX_TRIP_DAYS) {
    out.notes.push(`Trips can be up to ${MAX_TRIP_DAYS} days, so we shortened it to ${MAX_TRIP_DAYS}.`);
    length = MAX_TRIP_DAYS;
  }
  if (out.startDate && length) out.endDate = iso(addDays(parseISO(out.startDate), length - 1));
  if (!out.startDate && length) out.notes.push(`Noted ${length} ${length === 1 ? "day" : "days"}. Pick a start date to match.`);

  // Budget: the AI may give a per-person figure; the total is worked out here.
  let budget: number | undefined;
  if (typeof raw.budgetTotal === "number" && raw.budgetTotal > 0) budget = raw.budgetTotal;
  else if (typeof raw.budgetPerPerson === "number" && raw.budgetPerPerson > 0) {
    if (out.travellers) {
      budget = raw.budgetPerPerson * out.travellers;
      out.notes.push(
        `Budget is ₹${Math.round(raw.budgetPerPerson).toLocaleString("en-IN")} per person × ${out.travellers} = ₹${Math.round(budget).toLocaleString("en-IN")} in total.`,
      );
    } else out.notes.push("You gave a per-person budget. Enter the group total once you know how many are going.");
  }
  if (budget !== undefined && Number.isFinite(budget)) {
    const b = Math.round(budget);
    if (b < MIN_BUDGET) out.notes.push(`Budgets start at ₹${MIN_BUDGET.toLocaleString("en-IN")}.`);
    else out.budget = Math.min(MAX_BUDGET, b);
  }

  out.transport = inList(raw.transport, TRANSPORT_MODES);
  if (out.transport === "flight" && out.originId === "siliguri") {
    out.transport = undefined;
    out.notes.push("You're starting in Siliguri, so there's no flight to take. Pick road or rail.");
  }
  const interests = [...new Set((raw.interests ?? []).map((i) => inList(i, INTERESTS)).filter((i): i is Interest => !!i))];
  if (interests.length) out.interests = interests.slice(0, MAX_INTERESTS);
  out.style = inList(raw.style, TRAVEL_STYLES);

  if (!out.originId) out.missing.push(LABEL.originId);
  if (!out.destination) out.missing.push(LABEL.destination);
  if (!out.startDate) out.missing.push(LABEL.startDate);
  else if (!out.endDate) out.missing.push(LABEL.endDate);
  if (!out.travellers) out.missing.push(LABEL.travellers);
  if (!out.budget) out.missing.push(LABEL.budget);
  if (!out.transport) out.missing.push(LABEL.transport);
  if (!out.interests) out.missing.push(LABEL.interests);
  return out;
}

/** How many form fields a parse filled. */
export function filledCount(p: ParsedTrip): number {
  return [p.originId, p.destination, p.startDate, p.travellers, p.budget, p.transport, p.interests, p.style].filter(Boolean).length;
}

/* ---------- the keyword parser (no AI) ---------- */

const ORIGIN_ALIASES: Record<string, string[]> = {
  siliguri: ["siliguri", "njp", "new jalpaiguri", "bagdogra"],
  kolkata: ["kolkata", "calcutta", "howrah", "sealdah"],
  patna: ["patna"],
  guwahati: ["guwahati"],
  bhubaneswar: ["bhubaneswar"],
  lucknow: ["lucknow"],
  delhi: ["delhi"],
  mumbai: ["mumbai", "bombay"],
  hyderabad: ["hyderabad"],
  chennai: ["chennai", "madras"],
  bengaluru: ["bengaluru", "bangalore"],
};
const TOWN_ALIASES: Record<Town, string[]> = {
  Darjeeling: ["darjeeling", "darjiling"],
  Kalimpong: ["kalimpong"],
  Kurseong: ["kurseong"],
  Mirik: ["mirik"],
  Siliguri: ["siliguri"],
};

const WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};
const NUM = "(\\d{1,2}|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const toNum = (s: string) => (/^\d+$/.test(s) ? Number(s) : WORDS[s]);

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*";
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function firstMatch(text: string, aliases: string[]): number {
  let best = -1;
  for (const a of aliases) {
    const m = new RegExp(`\\b${a}\\b`).exec(text);
    if (m && (best < 0 || m.index < best)) best = m.index;
  }
  return best;
}

function dateOn(day: number, monthIdx: number, today: Date): Date | undefined {
  let d = new Date(today.getFullYear(), monthIdx, day);
  if (d.getMonth() !== monthIdx) return undefined;
  if (differenceInCalendarDays(d, today) < 0) d = new Date(today.getFullYear() + 1, monthIdx, day);
  return d;
}

export function parseTripRules(input: string, todayIso: string): RawTrip {
  const text = ` ${input.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ")} `;
  const today = parseISO(todayIso);
  const raw: RawTrip = {};

  // Where: "from X" is the start; a hill town (not after "from") is the base.
  const fromIdx = (aliases: string[]) => aliases.some((a) => new RegExp(`\\bfrom (?:the )?${a}\\b`).test(text));
  for (const [id, aliases] of Object.entries(ORIGIN_ALIASES)) if (fromIdx(aliases)) raw.originId = id;
  let bestTown = -1;
  for (const [town, aliases] of Object.entries(TOWN_ALIASES) as [Town, string[]][]) {
    if (raw.originId === "siliguri" && town === "Siliguri") continue;
    const i = firstMatch(text, aliases);
    if (i >= 0 && (bestTown < 0 || i < bestTown)) {
      bestTown = i;
      raw.destination = town;
    }
  }
  if (!raw.originId) {
    let best = -1;
    for (const [id, aliases] of Object.entries(ORIGIN_ALIASES)) {
      if (id === "siliguri" && raw.destination === "Siliguri") continue;
      const i = firstMatch(text, aliases);
      if (i >= 0 && (best < 0 || i < best)) {
        best = i;
        raw.originId = id;
      }
    }
  }

  // When
  let start: Date | undefined;
  let m: RegExpExecArray | null;
  if ((m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|to|till|until)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?${MONTH}`).exec(text))) {
    const mi = MONTHS.indexOf(m[3].slice(0, 3));
    start = dateOn(Number(m[1]), mi, today);
    if (start) raw.days = Number(m[2]) - Number(m[1]) + 1;
  } else if ((m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?${MONTH}`).exec(text))) {
    start = dateOn(Number(m[1]), MONTHS.indexOf(m[2].slice(0, 3)), today);
  } else if ((m = new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`).exec(text))) {
    start = dateOn(Number(m[2]), MONTHS.indexOf(m[1].slice(0, 3)), today);
  } else if (/\bday after tomorrow\b/.test(text)) start = addDays(today, 2);
  else if (/\btomorrow\b/.test(text)) start = addDays(today, 1);
  else if (/\btoday\b|\btonight\b/.test(text)) start = today;
  else if ((m = new RegExp(`\\bin ${NUM} days?\\b`).exec(text))) start = addDays(today, toNum(m[1]));
  else if ((m = /\b(this|next|coming)? ?weekend\b/.exec(text))) {
    let ahead = (6 - getDay(today) + 7) % 7; // the coming Saturday (today, if it is one)
    if (m[1] === "next" && ahead === 0) ahead = 7;
    start = addDays(today, ahead);
    raw.days ??= 2;
  } else if ((m = /\b(next|this|coming|on)? ?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/.exec(text))) {
    const target = WEEKDAYS.indexOf(m[2]);
    const ahead = (target - getDay(today) + 7) % 7 || 7;
    start = addDays(today, ahead);
  } else if (/\bnext week\b/.test(text)) start = addDays(today, ((1 - getDay(today) + 7) % 7) || 7);
  if (start) raw.startDate = iso(start);

  // How long
  if ((m = new RegExp(`(?<!in )\\b${NUM}[ -](day|night)s?\\b`).exec(text))) {
    const n = toNum(m[1]);
    raw.days = m[2] === "night" ? n + 1 : n;
  } else if (/\ba week\b|\bone week\b/.test(text)) raw.days = 7;

  // Who
  if ((m = new RegExp(`\\b(?:me|i) (?:and|with|\\+) (?:my )?${NUM} (?:friends|others|colleagues|classmates|buddies|kids|children)\\b`).exec(text)))
    raw.travellers = toNum(m[1]) + 1;
  else if ((m = new RegExp(`\\b(?:family|group|team|gang) of ${NUM}\\b`).exec(text))) raw.travellers = toNum(m[1]);
  else if ((m = new RegExp(`\\bwe(?: are|'re)? ${NUM}\\b`).exec(text))) raw.travellers = toNum(m[1]);
  else if ((m = new RegExp(`\\b${NUM} (?:of us|people|persons|pax|adults|friends|travell?ers|students|members|guys|girls|colleagues|ppl)\\b`).exec(text)))
    raw.travellers = toNum(m[1]);
  else if (/\b(solo|alone|by myself|just me)\b/.test(text)) raw.travellers = 1;
  else if (/\b(couple|honeymoon|my (?:wife|husband|partner|girlfriend|boyfriend))\b/.test(text)) raw.travellers = 2;

  // Money
  const money = (amount: string, unit = "") => {
    const n = Number(amount.replace(/,/g, ""));
    const u = unit.trim();
    if (!Number.isFinite(n)) return undefined;
    if (u === "k" || u.startsWith("thousand")) return n * 1000;
    if (u === "l" || u.startsWith("lakh") || u.startsWith("lac")) return n * 100_000;
    return n;
  };
  const UNIT = "(k|thousand|lakhs?|lacs?|l)?\\b";
  const budgetMatch =
    new RegExp(`(?:₹|\\brs\\.?|\\binr)\\s*([\\d,]+(?:\\.\\d+)?)\\s*${UNIT}`).exec(text) ??
    new RegExp(`\\bbudget(?: is| of| around| about|:)?\\s*(?:around |about |of )?([\\d,]+(?:\\.\\d+)?)\\s*${UNIT}`).exec(text) ??
    new RegExp(`\\b([\\d,]+(?:\\.\\d+)?)\\s*(k|thousand|lakhs?|lacs?)\\b`).exec(text) ??
    /\b([\d,]{4,})\s*(?:rupees|rs|inr|\/-)/.exec(text) ??
    /\b([\d,]{4,})()(?=\s*(?:per person|per head|each|pp\b|a head))/.exec(text);
  if (budgetMatch) {
    const value = money(budgetMatch[1], budgetMatch[2] ?? "");
    const after = text.slice(budgetMatch.index + budgetMatch[0].length, budgetMatch.index + budgetMatch[0].length + 16);
    if (value) {
      if (/^\s*(?:per person|per head|each|pp\b|a head)/.test(after)) raw.budgetPerPerson = value;
      else raw.budgetTotal = value;
    }
  }

  // How
  const modes: [TransportMode, RegExp][] = [
    ["flight", /\b(fly|flying|flight|plane|airport|bagdogra)\b/],
    ["train", /\b(train|rail|express|toy train journey)\b/],
    ["bus", /\b(bus|volvo|coach)\b/],
    ["car", /\b(car|drive|driving|road ?trip|cab|taxi|self-drive)\b/],
  ];
  let modeAt = -1;
  for (const [mode, re] of modes) {
    const hit = re.exec(text);
    // "toy train" is a sight, not a way to get there
    if (mode === "train" && hit && /toy train/.test(text) && !/\b(by train|train from|train to|overnight train|rail)\b/.test(text)) continue;
    if (hit && (modeAt < 0 || hit.index < modeAt)) {
      modeAt = hit.index;
      raw.transport = mode;
    }
  }

  // Style
  if (/\b(luxury|luxurious|premium|comfort|comfortable|splurge|fancy|5[- ]star)\b/.test(text)) raw.style = "comfort";
  else if (/\b(mid-range|midrange|balanced|moderate)\b/.test(text)) raw.style = "balanced";
  else if (/\b(cheap|student|students|backpack\w*|shoestring|affordable|low[- ]cost|on a budget|budget[- ](?:trip|travel|friendly|style))\b/.test(text))
    raw.style = "budget";

  // What they like
  const LIKES: [Interest, RegExp][] = [
    ["tea", /\btea\b|\bchai\b/],
    ["viewpoints", /\b(views?|viewpoints?|sunrise|sunset|kanchenjunga|kangchenjunga|tiger hill|peaks?|mountains?)\b/],
    ["spiritual", /\b(monaster\w*|temples?|spiritual|gompa|buddhis\w*|church\w*|peaceful)\b/],
    ["heritage", /\b(heritage|history|historic\w*|toy train|colonial|museums?)\b/],
    ["nature", /\b(nature|lakes?|forests?|waterfalls?|gardens?|parks?|greenery|flowers?|orchids?)\b/],
    ["adventure", /\b(adventure|trek\w*|hik\w*|paraglid\w*|raft\w*|ropeway|zipline)\b/],
    ["food", /\b(food|foodie|momos?|thukpa|cafes?|cafés?|eat\w*|cuisine)\b/],
    ["shopping", /\b(shop\w*|markets?|souvenirs?|bazaar)\b/],
    ["photography", /\b(photo\w*|camera|instagram\w*|pictures?)\b/],
    ["wildlife", /\b(wildlife|zoo|animals?|birds?|birding|safari|red panda)\b/],
  ];
  const likes = LIKES.filter(([, re]) => re.test(text)).map(([i]) => i);
  if (likes.length) raw.interests = likes.slice(0, MAX_INTERESTS);

  return raw;
}
