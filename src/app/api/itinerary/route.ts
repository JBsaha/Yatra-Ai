import { geminiConfigured } from "@/lib/ai/gemini";
import { serverError, unauthorized } from "@/lib/api/respond";
import { currentUid } from "@/lib/auth/server";
import { firestoreConfigured } from "@/lib/firebase/firestore";
import { aiFullPlan, aiSingleDay } from "@/lib/planner/ai-planner";
import { buildRuleDay, buildRulePlan } from "@/lib/planner/rules";
import { ItineraryRequestSchema } from "@/lib/schemas";

/**
 * POST /api/itinerary
 *  { mode: "full", input }                              -> { days, source, notice? }
 *  { mode: "day", input, day, excludeIds, currentIds }  -> { day, source, notice? }
 * AI first (validated with Zod, one retry). If that fails, the rule-based planner answers.
 */
export async function POST(request: Request) {
  // Planning is for signed-in users only.
  if (firestoreConfigured()) {
    try {
      if (!(await currentUid())) return unauthorized();
    } catch (e) {
      return serverError("itinerary/auth", e);
    }
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be JSON" }, { status: 400 });
  }
  const parsed = ItineraryRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid trip details", issues: parsed.error.issues }, { status: 400 });
  }
  const req = parsed.data;
  // The user can ask for the instant planner ({ engine: "rules" }); ?engine=rules does the same in dev.
  const forceRules =
    req.engine === "rules" ||
    (process.env.NODE_ENV !== "production" && new URL(request.url).searchParams.get("engine") === "rules");
  const useAi = geminiConfigured() && !forceRules;
  const fallbackNotice =
    req.engine === "rules"
      ? "Built instantly by the rule-based planner, as you asked."
      : geminiConfigured()
        ? "The AI planner was busy or didn't return a valid plan, so the rule-based planner built this."
        : "AI is not configured, so the rule-based planner built this.";

  if (req.mode === "full") {
    if (useAi) {
      try {
        return Response.json({ days: await aiFullPlan(req.input), source: "ai" });
      } catch (e) {
        console.warn("[itinerary] AI full plan failed:", e instanceof Error ? e.message : e);
      }
    }
    return Response.json({ days: buildRulePlan(req.input), source: "rules", notice: fallbackNotice });
  }

  if (useAi) {
    try {
      return Response.json({ day: await aiSingleDay(req.input, req.day, req.excludeIds, req.currentIds), source: "ai" });
    } catch (e) {
      console.warn("[itinerary] AI day plan failed:", e instanceof Error ? e.message : e);
    }
  }
  return Response.json({
    day: buildRuleDay(req.input, req.day, req.excludeIds, req.currentIds),
    source: "rules",
    notice: fallbackNotice,
  });
}
