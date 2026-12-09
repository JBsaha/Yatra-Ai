import { z } from "zod";
import { differenceInCalendarDays, isValid, parseISO } from "date-fns";
import { ORIGINS } from "@/config/prices";
import { INTERESTS, TOWNS, TRANSPORT_MODES, TRAVEL_STYLES } from "./types";

export const MAX_TRIP_DAYS = 7;
export const MAX_TRAVELLERS = 12;
export const MIN_BUDGET = 1000;
export const MAX_BUDGET = 1_000_000;
export const MAX_INTERESTS = 5;

const isoDate = z
  .string({ error: "Pick a date" })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
  .refine((s) => isValid(parseISO(s)), "That date isn't valid");

/** Single source of truth for the planner form (client) and the API (server). */
export const TripInputSchema = z
  .object({
    originId: z.enum(ORIGINS.map((o) => o.id) as [string, ...string[]], { error: "Choose where you're starting from" }),
    destination: z.enum(TOWNS, { error: "Choose a destination" }),
    startDate: isoDate,
    endDate: isoDate,
    travellers: z
      .number({ error: "Enter how many people are going" })
      .int("Use a whole number")
      .min(1, "At least 1 traveller")
      .max(MAX_TRAVELLERS, `Up to ${MAX_TRAVELLERS} travellers per trip`),
    budget: z
      .number({ error: "Enter your total budget" })
      .int("Use whole rupees")
      .min(MIN_BUDGET, `Budget must be at least ₹${MIN_BUDGET.toLocaleString("en-IN")}`)
      .max(MAX_BUDGET, "That budget is above what this planner supports"),
    transport: z.enum(TRANSPORT_MODES, { error: "Choose how you'll travel" }),
    interests: z
      .array(z.enum(INTERESTS))
      .min(1, "Pick at least one interest")
      .max(MAX_INTERESTS, `Pick up to ${MAX_INTERESTS} interests`),
    style: z.enum(TRAVEL_STYLES, { error: "Choose a travel style" }),
  })
  .superRefine((v, ctx) => {
    const start = parseISO(v.startDate);
    const end = parseISO(v.endDate);
    if (!isValid(start) || !isValid(end)) return;
    const days = differenceInCalendarDays(end, start) + 1;
    if (days < 1) ctx.addIssue({ code: "custom", path: ["endDate"], message: "End date must be on or after the start date" });
    if (days > MAX_TRIP_DAYS)
      ctx.addIssue({ code: "custom", path: ["endDate"], message: `Trips can be up to ${MAX_TRIP_DAYS} days` });
    if (v.originId === "siliguri" && v.transport === "flight")
      ctx.addIssue({ code: "custom", path: ["transport"], message: "You're already in Siliguri; pick road or rail" });
  });

export function tripDayCount(startDate: string, endDate: string): number {
  const d = differenceInCalendarDays(parseISO(endDate), parseISO(startDate)) + 1;
  return Number.isFinite(d) ? d : 0;
}

/** API request bodies */
/** "rules" skips the AI and uses the instant rule-based planner (the user asked for it). */
const EngineSchema = z.enum(["auto", "rules"]).default("auto");
export const FullPlanRequestSchema = z.object({ mode: z.literal("full"), input: TripInputSchema, engine: EngineSchema });
export const DayPlanRequestSchema = z.object({
  mode: z.literal("day"),
  engine: EngineSchema,
  input: TripInputSchema,
  day: z.number().int().min(1).max(MAX_TRIP_DAYS),
  /** places used on other days; the new day must not repeat them */
  excludeIds: z.array(z.string()).max(60),
  /** the day's current places; the new day should differ */
  currentIds: z.array(z.string()).max(10),
});
export const ItineraryRequestSchema = z.discriminatedUnion("mode", [FullPlanRequestSchema, DayPlanRequestSchema]);
export type ItineraryRequest = z.infer<typeof ItineraryRequestSchema>;
