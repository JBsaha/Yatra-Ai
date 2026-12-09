import { z } from "zod";
import { generateJson } from "@/lib/ai/gemini";
import { haversineKm } from "@/lib/geo";
import { getPlace, INTEREST_LABEL } from "@/lib/places";
import type { DayPlan, TripInput } from "@/lib/types";
import { ORIGINS } from "@/config/prices";
import {
  buildContext,
  type Candidate,
  dayBudgetMins,
  dayDate,
  dayKind,
  LIGHT_DAY_RADIUS_KM,
  MAX_STOPS_PER_DAY,
  orderStops,
  type PlanContext,
  routeMins,
} from "./context";

// Server-only: uses the Gemini client.

/** How many candidates the AI sees. Enough choice, short prompt. */
const AI_CANDIDATE_LIMIT = 28;
/** Total time the AI may take (both attempts) before the rule-based planner answers instead. */
/** Hard ceilings so the user never waits long: after these the rule-based planner answers. */
const AI_TOTAL_BUDGET_MS = 24_000;
const AI_DAY_BUDGET_MS = 12_000;

const AiPlanSchema = z.object({
  days: z
    .array(
      z.object({
        day: z.number().int().min(1),
        title: z.string().trim().min(3).max(60),
        stops: z
          .array(
            z.object({
              placeId: z.string(),
              reason: z
                .string()
                .trim()
                .min(10)
                .max(220)
                // The AI never talks money: costs come from the price table only.
                .refine((r) => !/₹|\brs\.?\s*\d|\binr\b|rupee|\$\d/i.test(r), "Reasons must not mention prices"),
            }),
          )
          .min(1)
          .max(MAX_STOPS_PER_DAY),
      }),
    )
    .min(1),
});

function jsonSchemaFor(ids: string[]) {
  return {
    type: "object",
    properties: {
      days: {
        type: "array",
        items: {
          type: "object",
          properties: {
            day: { type: "integer" },
            title: { type: "string", description: "2-6 word theme for the day, no numbers" },
            stops: {
              type: "array",
              minItems: 1,
              maxItems: MAX_STOPS_PER_DAY,
              items: {
                type: "object",
                properties: {
                  placeId: { type: "string", enum: ids },
                  reason: { type: "string", description: "One sentence: why this stop suits these travellers" },
                },
                required: ["placeId", "reason"],
              },
            },
          },
          required: ["day", "title", "stops"],
        },
      },
    },
    required: ["days"],
  };
}

const SYSTEM = `You are YatraAI's itinerary planner for the Darjeeling hills (India).
Rules you must follow:
- Choose places ONLY by their id from the provided list. Never invent a place.
- Never mention prices, costs, rupees, opening hours or distances. Costs are calculated separately.
- Each reason is one friendly sentence (max 25 words) explaining why the stop fits these travellers' interests and style.
- Do not repeat a place anywhere in the plan.
- Each day must stay in ONE area: stops in the same town, or one nearby town plus places on the way. Use the distance column.
- Respect each day's time limit and notes; 2-4 stops is usually right.
- Prefer indoor places only when the notes ask for it. Put sunrise places first in a day.`;

function candidateTable(cands: Candidate[]): string {
  return cands
    .map(
      (c) =>
        `${c.id} | ${c.name} | ${c.town} | ${c.category} | ${c.setting} | ${c.durationMins}min | best:${c.bestTime} | ${c.interests.join(",")}${c.hiddenGem ? " | hidden-gem" : ""} | ${Math.round(c.distKm)}km from base`,
    )
    .join("\n");
}

function dayLine(ctx: PlanContext, day: number): string {
  const kind = dayKind(day, ctx.dayCount);
  const budget = dayBudgetMins(kind, ctx.input);
  const notes =
    kind === "arrival"
      ? `arrival day: travellers reach ${ctx.input.destination} around midday; light day within ${LIGHT_DAY_RADIUS_KM} km of town, no sunrise trips`
      : kind === "departure"
        ? `departure day: leave by early afternoon; light day within ${LIGHT_DAY_RADIUS_KM} km of town, no sunrise trips`
        : "full day; a day trip to a nearby town is fine";
  return `Day ${day} (${dayDate(ctx.input, day)}): about ${Math.round(budget / 60)} hours for stops plus driving; ${notes}.`;
}

function travellerLine(input: TripInput): string {
  const origin = ORIGINS.find((o) => o.id === input.originId)?.name ?? input.originId;
  return `Travellers: ${input.travellers} people from ${origin}, staying in ${input.destination}, ${input.style} travel style. Interests: ${input.interests
    .map((i) => INTEREST_LABEL[i])
    .join(", ")}.`;
}

type Validated = { ok: true; days: DayPlan[] } | { ok: false; error: string };

function validate(raw: unknown, ctx: PlanContext, dayNumbers: number[], allowed: Set<string>, exclude: Set<string>): Validated {
  const parsed = AiPlanSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };

  const got = parsed.data.days.map((d) => d.day).sort((a, b) => a - b);
  if (got.join(",") !== [...dayNumbers].sort((a, b) => a - b).join(","))
    return { ok: false, error: `Expected exactly days ${dayNumbers.join(", ")}` };

  const seen = new Set<string>();
  const days: DayPlan[] = [];
  for (const d of parsed.data.days) {
    const places = [];
    for (const s of d.stops) {
      if (!allowed.has(s.placeId)) return { ok: false, error: `Unknown place id ${s.placeId}` };
      if (exclude.has(s.placeId)) return { ok: false, error: `${s.placeId} is already used on another day` };
      if (seen.has(s.placeId)) return { ok: false, error: `${s.placeId} appears twice` };
      seen.add(s.placeId);
      places.push({ place: getPlace(s.placeId)!, reason: s.reason });
    }
    const kind = dayKind(d.day, ctx.dayCount);
    if ((kind === "arrival" || kind === "departure") && places.some((p) => haversineKm(ctx.base, p.place) > LIGHT_DAY_RADIUS_KM + 4))
      return { ok: false, error: `Day ${d.day} is a light day; keep stops near ${ctx.input.destination}` };
    const ordered = orderStops(places.map((p) => p.place), ctx.base);
    if (routeMins(ordered, ctx.base) > dayBudgetMins(kind, ctx.input) + 30)
      return { ok: false, error: `Day ${d.day} has too much driving for one day; pick stops in one area (fewer or closer stops)` };
    const reasonById = new Map(places.map((p) => [p.place.id, p.reason]));
    days.push({
      day: d.day,
      date: dayDate(ctx.input, d.day),
      title: d.title.replace(/\s+/g, " "),
      stops: ordered.map((p) => ({ placeId: p.id, reason: reasonById.get(p.id)! })),
      restMins: 0,
      source: "ai",
    });
  }
  return { ok: true, days: days.sort((a, b) => a.day - b.day) };
}

/** Ask, validate, retry once with the validation error as feedback. Throws if both fail. */
async function askWithRetry(
  ctx: PlanContext,
  prompt: string,
  dayNumbers: number[],
  allowedCands: Candidate[],
  exclude: Set<string>,
  budgetMs = AI_TOTAL_BUDGET_MS,
): Promise<DayPlan[]> {
  const ids = allowedCands.map((c) => c.id);
  const allowed = new Set(ids);
  let feedback = "";
  let lastError = "";
  const deadline = Date.now() + budgetMs;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (deadline - Date.now() < 5_000) break;
    const t = Date.now();
    const raw = await generateJson({ system: SYSTEM, prompt: prompt + feedback, jsonSchema: jsonSchemaFor(ids), deadline });
    const v = validate(raw, ctx, dayNumbers, allowed, exclude);
    console.info(`[itinerary] attempt ${attempt + 1}: ${v.ok ? "valid" : `rejected (${v.error})`} in ${Date.now() - t} ms`);
    if (v.ok) return v.days;
    lastError = v.error;
    feedback = `\n\nYour previous answer was rejected: ${v.error}. Fix this and answer again.`;
  }
  throw new Error(`AI plan failed validation: ${lastError || "out of time"}`);
}

export async function aiFullPlan(input: TripInput): Promise<DayPlan[]> {
  const ctx = buildContext(input);
  const cands = ctx.candidates.slice(0, AI_CANDIDATE_LIMIT);
  const dayNumbers = Array.from({ length: ctx.dayCount }, (_, i) => i + 1);
  const prompt = `${travellerLine(input)}

Plan these days:
${dayNumbers.map((d) => dayLine(ctx, d)).join("\n")}

Places you may use (id | name | town | category | setting | time needed | best time | interests | flags | distance):
${candidateTable(cands)}`;
  return askWithRetry(ctx, prompt, dayNumbers, cands, new Set());
}

export async function aiSingleDay(input: TripInput, day: number, excludeIds: string[], currentIds: string[]): Promise<DayPlan> {
  const ctx = buildContext(input);
  const exclude = new Set(excludeIds);
  const cands = ctx.candidates.filter((c) => !exclude.has(c.id)).slice(0, AI_CANDIDATE_LIMIT);
  const current = currentIds.map((id) => getPlace(id)?.name).filter(Boolean);
  const prompt = `${travellerLine(input)}

Re-plan ONLY this day with a fresh set of stops:
${dayLine(ctx, day)}
The current plan for this day is: ${current.join(", ") || "empty"}. Make the new day noticeably different (swap at least half the stops).

Places you may use (id | name | town | category | setting | time needed | best time | interests | flags | distance):
${candidateTable(cands)}`;
  // A single day should feel quick: give up sooner and let the rule planner answer.
  const [plan] = await askWithRetry(ctx, prompt, [day], cands, exclude, AI_DAY_BUDGET_MS);
  return plan;
}
