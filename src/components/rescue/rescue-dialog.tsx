"use client";

import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CloudRain,
  Construction,
  Loader2,
  LifeBuoy,
  MinusCircle,
  Settings2,
  Sparkles,
  TrendingDown,
  Umbrella,
} from "lucide-react";
import { factsFromPlan, templateSummary, type RescueSummary } from "@/lib/ai/rescue-summary";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EstimateBadge, SimulationBadge } from "@/components/common/status-badges";
import { dayColor } from "@/config/day-colors";
import { estimateBudget } from "@/lib/budget/estimate";
import { formatINR } from "@/lib/format";
import { getPlace } from "@/lib/places";
import { rescueBudget, rescueRain, rescueRoad, type RescueChange, type RescuePlan } from "@/lib/rescue/engine";
import type { RescueTrigger, Trip } from "@/lib/types";
import { cn } from "@/lib/utils";
import { isRainy, type DayWeather } from "@/lib/weather/types";

type Step = "choose" | "configure" | "preview";

/**
 * Fetches the AI's explanation for a rescue plan. Shows nothing new to the engine: it only
 * gets the plan's facts. Always resolves (the server falls back to a template); offline, the
 * template is built here.
 */
function useRescueSummary(plan: RescuePlan | null): RescueSummary | "loading" | null {
  const [state, setState] = useState<{ plan: RescuePlan; value: RescueSummary } | null>(null);
  useEffect(() => {
    if (!plan || plan.empty) return;
    const facts = factsFromPlan(plan);
    const controller = new AbortController();
    let cancelled = false; // plan changed or dialog closed: drop this answer
    const timer = setTimeout(() => controller.abort(), 15_000);
    fetch("/api/rescue-summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(facts),
      signal: controller.signal,
    })
      .then((r) => (r.ok ? (r.json() as Promise<RescueSummary>) : Promise.reject(new Error(String(r.status)))))
      .catch(() => ({ summary: templateSummary(facts), source: "template" as const }))
      .then((value) => {
        if (!cancelled) setState({ plan, value });
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [plan]);
  if (!plan || plan.empty) return null;
  return state?.plan === plan ? state.value : "loading";
}

export type RescueStart = { trigger: RescueTrigger; day?: number } | null;

const TRIGGERS: { id: RescueTrigger; title: string; detail: string; icon: typeof CloudRain; tone: string }[] = [
  { id: "rain", title: "It's raining", detail: "Swap outdoor stops for covered ones nearby.", icon: CloudRain, tone: "from-sky-400 to-indigo-500" },
  { id: "road-blocked", title: "Road is blocked", detail: "Landslide or closure? Route around it.", icon: Construction, tone: "from-amber-400 to-orange-500" },
  { id: "budget-cut", title: "Budget dropped", detail: "Fit the trip into less money.", icon: TrendingDown, tone: "from-rose-400 to-fuchsia-500" },
];

export function RescueDialog({
  trip,
  weather,
  start,
  onClose,
  onApply,
}: {
  trip: Trip;
  weather: Record<string, DayWeather>;
  /** null = closed */
  start: RescueStart;
  onClose: () => void;
  onApply: (plan: RescuePlan, aiSummary?: string) => Promise<void>;
}) {
  return (
    <Dialog open={start !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="glass-solid max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[1.75rem] p-0 sm:max-w-xl">
        {start && <RescueFlow key={`${start.trigger}-${start.day ?? ""}`} trip={trip} weather={weather} start={start} onClose={onClose} onApply={onApply} />}
      </DialogContent>
    </Dialog>
  );
}

function RescueFlow({
  trip,
  weather,
  start,
  onClose,
  onApply,
}: {
  trip: Trip;
  weather: Record<string, DayWeather>;
  start: NonNullable<RescueStart>;
  onClose: () => void;
  onApply: (plan: RescuePlan, aiSummary?: string) => Promise<void>;
}) {
  // Default to a wet day that actually has outdoor stops to swap; a wet day
  // spent indoors already needs no rescue.
  const hasOutdoor = (d: Trip["days"][number]) => d.stops.some((s) => getPlace(s.placeId)?.setting === "outdoor");
  const wet = (d: Trip["days"][number]) => Boolean(weather[d.date] && isRainy(weather[d.date]));
  const rainyDay = (trip.days.find((d) => wet(d) && hasOutdoor(d)) ?? trip.days.find(hasOutdoor) ?? trip.days.find(wet))?.day;
  const estimate = estimateBudget(trip).total;

  const [trigger, setTrigger] = useState<RescueTrigger | null>(start.trigger === "rain" && start.day ? "rain" : null);
  const [day, setDay] = useState<number>(start.day ?? rainyDay ?? 1);
  const [blockedId, setBlockedId] = useState<string>(trip.days.flatMap((d) => d.stops)[0]?.placeId ?? "");
  const [budget, setBudget] = useState<string>(String(Math.round((trip.input.budget * 0.8) / 500) * 500));
  const [plan, setPlan] = useState<RescuePlan | null>(() =>
    start.trigger === "rain" && start.day ? rescueRain(trip, start.day, Boolean(weather[trip.days.find((d) => d.day === start.day)?.date ?? ""]?.simulated)) : null,
  );
  const [busy, setBusy] = useState(false);
  const step: Step = plan ? "preview" : trigger ? "configure" : "choose";
  const explanation = useRescueSummary(plan);

  const build = () => {
    if (trigger === "rain") {
      const d = trip.days.find((x) => x.day === day);
      setPlan(rescueRain(trip, day, Boolean(d && weather[d.date]?.simulated)));
    } else if (trigger === "road-blocked") {
      setPlan(rescueRoad(trip, blockedId));
    } else if (trigger === "budget-cut") {
      setPlan(rescueBudget(trip, Number(budget)));
    }
  };

  const budgetNum = Number(budget);
  const budgetInvalid = trigger === "budget-cut" && (!budgetNum || budgetNum < 1000 || budgetNum >= trip.input.budget);

  return (
    <div className="relative overflow-clip">
      <div className="aurora-orb top-[-40%] right-[-20%] size-72 bg-violet-500/25" aria-hidden />
      <div className="relative p-6 sm:p-7">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-teal via-sky-400 to-violet-500 text-white shadow-lg shadow-violet-500/25">
            <LifeBuoy className="size-5.5" />
          </span>
          <div className="min-w-0">
            <DialogTitle className="text-xl font-bold">Trip Rescue</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {step === "choose" && "What went wrong? We'll rework the plan and show every change first."}
              {step === "configure" && TRIGGERS.find((t) => t.id === trigger)?.detail}
              {step === "preview" && "Here's the rescued plan. Nothing changes until you apply it."}
            </DialogDescription>
          </div>
        </div>

        {/* ---------- choose ---------- */}
        {step === "choose" && (
          <div className="stagger mt-6 grid gap-3">
            {TRIGGERS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTrigger(t.id)}
                className="lift group flex items-center gap-4 rounded-2xl border bg-card p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-md transition-transform group-hover:-rotate-6", t.tone)}>
                  <t.icon className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t.title}</span>
                  <span className="block text-sm text-muted-foreground">{t.detail}</span>
                </span>
                <ArrowRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </button>
            ))}
          </div>
        )}

        {/* ---------- configure ---------- */}
        {step === "configure" && (
          <div className="mt-6 animate-fade-up">
            {trigger === "rain" && (
              <fieldset>
                <legend className="text-sm font-semibold">Which day is wet?</legend>
                <div className="mt-3 grid gap-2">
                  {trip.days.map((d) => {
                    const w = weather[d.date];
                    const outdoor = d.stops.filter((s) => getPlace(s.placeId)?.setting === "outdoor").length;
                    return (
                      <label
                        key={d.day}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                        )}
                      >
                        <input type="radio" name="rain-day" className="sr-only" checked={day === d.day} onChange={() => setDay(d.day)} />
                        <span className={cn("grid size-9 place-items-center rounded-xl bg-gradient-to-br font-bold text-white", dayColor(d.day).gradient)}>{d.day}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">{format(parseISO(d.date), "EEEE, d MMM")}</span>
                          <span className="block text-xs text-muted-foreground">
                            {outdoor} outdoor {outdoor === 1 ? "stop" : "stops"}
                            {w && isRainy(w) && ` · rain ${w.rainChance}%`}
                          </span>
                        </span>
                        {w?.simulated && <SimulationBadge />}
                        {w && !w.simulated && isRainy(w) && <CloudRain className="size-4 text-sky-600 dark:text-sky-300" aria-label="Rain forecast" />}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {trigger === "road-blocked" && (
              <fieldset>
                <legend className="text-sm font-semibold">Which stop can&apos;t you reach?</legend>
                <p className="mt-1 text-xs text-muted-foreground">Every stop within 3 km of it will be moved somewhere safely away.</p>
                <div className="mt-3 grid max-h-72 gap-2 overflow-y-auto pr-1">
                  {trip.days.flatMap((d) =>
                    d.stops.map((s) => {
                      const p = getPlace(s.placeId);
                      if (!p) return null;
                      return (
                        <label
                          key={`${d.day}-${p.id}`}
                          className="flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
                        >
                          <input type="radio" name="blocked" className="sr-only" checked={blockedId === p.id} onChange={() => setBlockedId(p.id)} />
                          <span className={cn("grid size-7 place-items-center rounded-lg bg-gradient-to-br text-xs font-bold text-white", dayColor(d.day).gradient)}>{d.day}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{p.name}</span>
                            <span className="block text-xs text-muted-foreground">{p.town}</span>
                          </span>
                        </label>
                      );
                    }),
                  )}
                </div>
              </fieldset>
            )}

            {trigger === "budget-cut" && (
              <div>
                <label htmlFor="rescue-budget" className="text-sm font-semibold">
                  Your new total budget
                </label>
                <p className="mt-1 text-xs text-muted-foreground tabular">
                  Now {formatINR(trip.input.budget)} · trip estimate {formatINR(estimate)}
                </p>
                <div className="mt-3 flex h-12 items-center rounded-2xl border-2 bg-background/70 focus-within:border-primary">
                  <span className="px-3.5 font-semibold text-muted-foreground">₹</span>
                  <input
                    id="rescue-budget"
                    inputMode="numeric"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value.replace(/\D/g, "").slice(0, 8))}
                    className="tabular h-full min-w-0 flex-1 bg-transparent pr-3.5 text-lg outline-none"
                    aria-invalid={budgetInvalid || undefined}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[10, 20, 30].map((pct) => {
                    const v = Math.round((trip.input.budget * (1 - pct / 100)) / 500) * 500;
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setBudget(String(v))}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-semibold tabular outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                          budgetNum === v ? "border-transparent bg-primary text-primary-foreground" : "hover:bg-muted",
                        )}
                      >
                        −{pct}% · {formatINR(v)}
                      </button>
                    );
                  })}
                </div>
                {budgetInvalid && budget !== "" && (
                  <p className="mt-2 text-sm text-destructive">Enter an amount below your current budget of {formatINR(trip.input.budget)}.</p>
                )}
              </div>
            )}

            <div className="mt-6 flex items-center gap-2">
              <Button variant="ghost" className="rounded-full" onClick={() => setTrigger(null)}>
                <ArrowLeft data-icon="inline-start" /> Back
              </Button>
              <Button
                className="shine ml-auto h-11 rounded-full bg-gradient-to-r from-teal via-sky-500 to-violet-500 px-6 text-white shadow-lg shadow-sky-500/25 hover:opacity-95"
                onClick={build}
                disabled={budgetInvalid || (trigger === "road-blocked" && !blockedId)}
              >
                See the rescue plan <ArrowRight data-icon="inline-end" />
              </Button>
            </div>
          </div>
        )}

        {/* ---------- preview ---------- */}
        {step === "preview" && plan && (
          <div className="mt-6 animate-fade-up">
            <div className="rounded-2xl border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">{plan.title}</p>
                {plan.simulated && <SimulationBadge />}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{plan.summary}</p>
              {!plan.empty && (
                <p
                  className={cn(
                    "mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular",
                    plan.costDelta <= 0 ? "bg-success/15 text-success" : "bg-warning/20 text-warning-foreground dark:text-warning",
                  )}
                >
                  {plan.costDelta === 0 ? "Same estimated cost" : plan.costDelta < 0 ? `Saves ${formatINR(-plan.costDelta)}` : `Adds ${formatINR(plan.costDelta)}`}
                  <EstimateBadge className="border-0 bg-transparent p-0" />
                </p>
              )}
              {explanation && <ExplanationBlock value={explanation} />}
            </div>

            {plan.empty ? (
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-dashed p-4 text-sm">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
                {plan.summary}
              </div>
            ) : (
              <ol className="stagger mt-4 space-y-2.5" aria-label="Changes">
                {plan.changes.map((c, i) => (
                  <ChangeRow key={i} c={c} />
                ))}
              </ol>
            )}

            <div className="mt-6 flex items-center gap-2">
              <Button
                variant="ghost"
                className="rounded-full"
                onClick={() => {
                  setPlan(null);
                  if (!trigger) setTrigger(plan.trigger);
                }}
              >
                <ArrowLeft data-icon="inline-start" /> Change
              </Button>
              {plan.empty ? (
                <Button className="ml-auto rounded-full" onClick={onClose}>
                  Done
                </Button>
              ) : (
                <Button
                  className="shine ml-auto h-11 rounded-full bg-gradient-to-r from-teal via-sky-500 to-violet-500 px-6 text-white shadow-lg shadow-sky-500/25 hover:opacity-95"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      // Apply never waits for the explanation; it's kept only if the AI wrote it.
                      await onApply(plan, explanation && explanation !== "loading" && explanation.source === "ai" ? explanation.summary : undefined);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {busy ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <LifeBuoy data-icon="inline-start" />}
                  Apply rescue
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ExplanationBlock({ value }: { value: RescueSummary | "loading" }) {
  return (
    <div className="mt-3 rounded-xl border border-violet-500/20 bg-violet-500/6 p-3" aria-live="polite" aria-busy={value === "loading"}>
      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-violet-700 uppercase dark:text-violet-300">
        <Sparkles className="size-3.5" />
        {value === "loading" ? "Writing a summary…" : value.source === "ai" ? "AI summary" : "Summary"}
      </p>
      {value === "loading" ? (
        <div className="space-y-1.5" aria-hidden>
          <div className="h-3 w-full rounded-full skeleton-shimmer" />
          <div className="h-3 w-11/12 rounded-full skeleton-shimmer" />
          <div className="h-3 w-2/3 rounded-full skeleton-shimmer" />
        </div>
      ) : (
        <p className="text-sm leading-relaxed animate-fade-up">{value.summary}</p>
      )}
    </div>
  );
}

function ChangeRow({ c }: { c: RescueChange }) {
  if (c.kind === "setting") {
    return (
      <li className="flex gap-3 rounded-2xl border bg-card p-3.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-rose-400 to-fuchsia-500 text-white">
          <Settings2 className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{c.label}</p>
          <p className="text-xs text-muted-foreground">{c.reason}</p>
        </div>
      </li>
    );
  }
  const color = dayColor(c.day);
  return (
    <li className="rounded-2xl border bg-card p-3.5">
      <div className="flex items-start gap-3">
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-xs font-bold text-white", color.gradient)} aria-label={`Day ${c.day}`}>
          {c.day}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground line-through decoration-destructive/60">{c.from.name}</p>
          {c.kind === "swap" ? (
            <>
              <ArrowDown className="my-0.5 size-3.5 text-primary" aria-label="replaced by" />
              <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                {c.to.name}
                {c.to.setting === "indoor" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                    <Umbrella className="size-3" /> Indoor
                  </span>
                )}
              </p>
            </>
          ) : (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
              <MinusCircle className="size-3.5 text-destructive" /> Dropped
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">{c.reason}</p>
        </div>
      </div>
    </li>
  );
}
