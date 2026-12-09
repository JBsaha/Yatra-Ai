"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Info, Loader2, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { filledCount, MAX_DESCRIPTION, type ParsedTrip } from "@/lib/ai/trip-text";
import { requestParse } from "@/lib/planner/client";
import { cn } from "@/lib/utils";

const EXAMPLE =
  "Me and 3 friends from Kolkata want to see Darjeeling for 3 days from next Friday. Going by train, about ₹25k in total. We love tea gardens, sunrise views and momos.";

/** "Describe your trip": the AI reads a sentence and fills the planner form. It never builds the trip itself. */
export function DescribeTrip({ onFill }: { onFill: (p: ParsedTrip) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ParsedTrip | null>(null);

  const submit = async () => {
    if (busy) return;
    const t = text.trim();
    if (t.length < 8) {
      setError("Write a little more about your trip first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const p = await requestParse(t);
      setResult(p);
      if (filledCount(p) > 0) onFill(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that description");
    } finally {
      setBusy(false);
    }
  };

  const filled = result ? filledCount(result) : 0;

  return (
    <section className="relative overflow-clip rounded-3xl border border-violet-500/25 bg-gradient-to-br from-violet-500/10 via-card to-sky-500/10 p-5 shadow-soft sm:p-6">
      <div className="mb-3 flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-sky-500 text-white shadow-md shadow-violet-500/25">
          <Sparkles className="size-4.5" />
        </span>
        <div>
          <Label htmlFor="describe" className="font-heading text-lg font-semibold">
            Describe your trip
          </Label>
          <p className="text-sm text-muted-foreground">Write it the way you&rsquo;d tell a friend. AI fills in the form below for you to check.</p>
        </div>
      </div>

      <Textarea
        id="describe"
        value={text}
        rows={3}
        maxLength={MAX_DESCRIPTION}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void submit();
          }
        }}
        placeholder={`e.g. "${EXAMPLE}"`}
        aria-invalid={!!error}
        aria-describedby="describe-hint"
        className="min-h-24 resize-none rounded-2xl bg-background/80 text-base sm:text-sm"
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span id="describe-hint" className="mr-auto text-xs text-muted-foreground tabular">
          {text.length}/{MAX_DESCRIPTION}
        </span>
        <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={() => setText(EXAMPLE)} disabled={busy}>
          <Wand2 data-icon="inline-start" /> Try an example
        </Button>
        <Button
          type="button"
          size="sm"
          className="h-9 rounded-full bg-gradient-to-r from-violet-500 to-sky-500 px-4 text-white shadow-md shadow-violet-500/25 hover:opacity-95"
          onClick={() => void submit()}
          disabled={busy || text.trim().length === 0}
        >
          {busy ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Sparkles data-icon="inline-start" />}
          {busy ? "Reading…" : "Fill the form"}
        </Button>
      </div>

      <div aria-live="polite">
        {error && (
          <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-destructive animate-fade-up">
            <AlertCircle className="size-4 shrink-0" /> {error}
          </p>
        )}
        {result && !error && (
          <div
            key={JSON.stringify(result)}
            className={cn(
              "mt-4 space-y-2 rounded-2xl border px-4 py-3 text-sm animate-fade-up",
              filled > 0 ? "border-emerald-500/30 bg-emerald-500/8" : "border-amber-500/30 bg-amber-500/8",
            )}
          >
            <p className="flex items-start gap-2 font-medium">
              {filled > 0 ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Info className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <span>
                {filled > 0 ? "Filled from your description. Check before building." : "Couldn't find trip details in that. Try naming a town, dates or a budget."}
              </span>
            </p>
            <p className="pl-6">
              <span
                className={cn(
                  "inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  result.source === "ai"
                    ? "bg-violet-500/15 text-violet-700 dark:text-violet-300"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                )}
              >
                {result.source === "ai" ? "Read by AI" : "Keyword reader · AI unavailable"}
              </span>
            </p>
            {filled > 0 && result.missing.length > 0 && (
              <p className="pl-6 text-muted-foreground">
                <span className="font-medium text-foreground">Still to choose:</span> {result.missing.join(", ")}.
              </p>
            )}
            {result.notes.map((n) => (
              <p key={n} className="pl-6 text-muted-foreground">
                {n}
              </p>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
