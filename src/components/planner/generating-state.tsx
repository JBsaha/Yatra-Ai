"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/logo";
import { PLACES } from "@/lib/places";
import { cn } from "@/lib/utils";

const STEPS = [
  "Reading your dates, budget and interests",
  `Choosing from ${PLACES.length} real, listed places`,
  "Grouping nearby stops into easy days",
  "Checking every stop against the place list",
];

/** After this long, offer the instant rule-based planner. */
const SLOW_AFTER_MS = 8_000;

/** Shown while the itinerary is generated. Steps advance on a timer; the last one waits for the result. */
export function GeneratingState({
  destination,
  onCancel,
  onQuick,
}: {
  destination: string;
  onCancel: () => void;
  onQuick: () => void;
}) {
  const [step, setStep] = useState(0);
  const [slow, setSlow] = useState(false);
  const [quick, setQuick] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1800);
    const slowTimer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      clearInterval(id);
      clearTimeout(slowTimer);
    };
  }, []);

  return (
    <div className="mx-auto max-w-xl animate-fade-up" role="status" aria-live="polite">
      <div className="surface-navy relative overflow-clip rounded-3xl p-6 shadow-lift sm:p-8">
        <div className="aurora-orb left-[-20%] top-[-30%] size-72 bg-teal/40" aria-hidden />
        <div className="aurora-orb right-[-25%] bottom-[-40%] size-80 bg-violet-500/30 [animation-delay:-6s]" aria-hidden />
        <div className="grain absolute inset-0 opacity-50" aria-hidden />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="relative flex size-12 items-center justify-center">
              <span className="absolute inset-0 animate-ping rounded-2xl bg-teal/30 [animation-duration:2s]" />
              <LogoMark className="relative size-12" />
            </span>
            <div>
              <p className="font-heading text-xl font-bold">Planning your {destination} trip</p>
              <p className="text-sm text-navy-muted">Usually takes 5–15 seconds</p>
            </div>
          </div>
          <ol className="mt-7 space-y-3.5">
            {STEPS.map((label, i) => {
              const done = i < step;
              const active = i === step;
              return (
                <li key={label} className={cn("flex items-center gap-3 text-sm transition-opacity duration-500", i > step && "opacity-40")}>
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border border-white/20 transition-colors duration-500",
                      done && "border-teal bg-teal text-navy",
                    )}
                  >
                    {done ? <Check className="size-3.5" /> : active ? <Loader2 className="size-3.5 animate-spin text-teal" /> : null}
                  </span>
                  {label}
                </li>
              );
            })}
          </ol>

          {slow && (
            <div className="mt-6 animate-fade-up rounded-2xl border border-white/15 bg-white/8 p-4 text-sm backdrop-blur">
              {quick ? (
                <p className="flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin text-teal" /> Building with the quick planner…
                </p>
              ) : (
                <>
                  <p className="font-medium">The AI is busier than usual.</p>
                  <p className="mt-0.5 text-navy-muted">
                    Keep waiting, or get an instant plan from our rule-based planner. It uses the same place list.
                  </p>
                  <Button
                    size="sm"
                    className="mt-3 rounded-full bg-teal text-navy hover:bg-teal/90"
                    onClick={() => {
                      setQuick(true);
                      onQuick();
                    }}
                  >
                    <Zap data-icon="inline-start" /> Use the quick planner
                  </Button>
                </>
              )}
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <Button variant="ghost" className="text-navy-muted hover:bg-white/10 hover:text-navy-foreground" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
      <div className="mt-6 space-y-3" aria-hidden>
        {[0, 1].map((i) => (
          <div key={i} className="rounded-3xl border bg-card p-5">
            <div className="h-4 w-32 rounded skeleton-shimmer" />
            <div className="mt-4 space-y-2.5">
              <div className="h-14 rounded-2xl skeleton-shimmer" />
              <div className="h-14 rounded-2xl skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
