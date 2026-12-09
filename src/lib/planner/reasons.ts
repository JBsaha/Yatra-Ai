import { CATEGORY_LABEL, INTEREST_LABEL } from "@/lib/places";
import type { DayPlan, Place, TripInput } from "@/lib/types";
import type { DayKind } from "./context";

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** Plain-language reason for a stop, used by the rule-based planner. No numbers, no prices. */
export function ruleReason(p: Place, input: TripInput): string {
  const matched = p.interests.filter((i) => input.interests.includes(i)).map((i) => INTEREST_LABEL[i].toLowerCase());
  // Deterministic variety so a rule-built plan doesn't read like a form letter.
  const v = [...p.id].reduce((s, ch) => s + ch.charCodeAt(0), 0) % 3;
  const what = joinList(matched.slice(0, 2));
  const lead = matched.length
    ? [`Fits your interest in ${what}`, `Picked for your love of ${what}`, `A strong match for ${what}`][v]
    : `A well-loved ${CATEGORY_LABEL[p.category].toLowerCase()} stop in ${p.town}`;
  const extras: string[] = [];
  if (p.hiddenGem) extras.push("a hidden gem most visitors skip");
  if (p.bestTime === "sunrise") extras.push("go early for the sunrise");
  else if (p.bestTime === "evening") extras.push("best in the evening light");
  if (p.setting === "indoor") extras.push("indoors, so it works in any weather");
  if (p.typicalCost === 0 && input.style === "budget") extras.push("free to visit");
  const tail = extras.slice(0, 2).join("; ");
  return tail ? `${lead}. ${tail[0].toUpperCase()}${tail.slice(1)}.` : `${lead}.`;
}

export function ruleDayTitle(stops: Place[], kind: DayKind, base: DayPlan["title"]): string {
  if (kind === "arrival") return "Arrive and ease in";
  if (kind === "departure") return "Last sights, then home";
  if (stops.length === 0) return "Free day to explore";
  const townCounts = new Map<string, number>();
  stops.forEach((s) => townCounts.set(s.town, (townCounts.get(s.town) ?? 0) + 1));
  const topTown = [...townCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  if (topTown !== base) return `Day trip to ${topTown}`;
  const cats: string[] = [];
  for (const s of stops) {
    const label = CATEGORY_LABEL[s.category];
    if (!cats.includes(label)) cats.push(label);
  }
  return cats.length === 1 ? `${cats[0]} day in ${base}` : `${cats[0]} & ${cats[1].toLowerCase()}`;
}
