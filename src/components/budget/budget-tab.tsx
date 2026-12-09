"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  ChevronDown,
  CircleGauge,
  Loader2,
  MapPin,
  PiggyBank,
  TrainFront,
  Bus,
  UtensilsCrossed,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EstimateBadge } from "@/components/common/status-badges";
import { PRICE_TABLE_VERSION } from "@/config/prices";
import { estimateBudget, type BudgetBreakdown } from "@/lib/budget/estimate";
import { findSwaps, fixBudget, type BudgetSwap, type SwapKind } from "@/lib/budget/swaps";
import { formatINR } from "@/lib/format";
import { getTripRepository } from "@/lib/storage";
import type { Trip } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CountUp } from "@/components/common/count-up";
import { BudgetChart } from "./budget-chart";

const SWAP_ICON: Record<SwapKind, LucideIcon> = {
  fare: TrainFront,
  stay: BedDouble,
  local: Bus,
  food: UtensilsCrossed,
  stop: MapPin,
};

const SWAP_TONE: Record<SwapKind, string> = {
  fare: "from-sky-400 to-indigo-500 shadow-sky-500/25",
  stay: "from-violet-500 to-fuchsia-500 shadow-violet-500/25",
  local: "from-amber-400 to-orange-500 shadow-amber-500/25",
  food: "from-rose-400 to-pink-500 shadow-rose-500/25",
  stop: "from-teal-400 to-emerald-500 shadow-teal-500/25",
};

const STATUS = {
  over: { icon: AlertTriangle, tone: "text-destructive", fill: "bg-destructive", track: "bg-destructive/15", chip: "border-destructive/30 bg-destructive/10 text-destructive" },
  tight: { icon: CircleGauge, tone: "text-warning-foreground dark:text-warning", fill: "bg-warning", track: "bg-warning/20", chip: "border-warning/40 bg-warning/15 text-warning-foreground dark:text-warning" },
  comfortable: { icon: CheckCircle2, tone: "text-success", fill: "bg-primary", track: "bg-primary/15", chip: "border-success/30 bg-success/10 text-success" },
} as const;

export function budgetStatusText(b: BudgetBreakdown): string {
  if (b.status === "over") return `${formatINR(b.gap)} over budget`;
  if (b.status === "tight") return `Tight: ${formatINR(-b.gap)} to spare`;
  return `${formatINR(-b.gap)} to spare`;
}

/** Fields a budget change can touch; Undo restores exactly these. */
function budgetFields(t: Trip): Partial<Trip> {
  return {
    days: t.days,
    stayTier: t.stayTier,
    localTransport: t.localTransport,
    fareStyle: t.fareStyle,
    foodStyle: t.foodStyle,
    appliedSwaps: t.appliedSwaps,
    input: t.input,
  };
}

function changedStops(before: Trip, after: Trip): Record<number, string[]> {
  const out: Record<number, string[]> = {};
  for (const d of after.days) {
    const prev = new Set(before.days.find((x) => x.day === d.day)?.stops.map((s) => s.placeId));
    const fresh = d.stops.map((s) => s.placeId).filter((id) => !prev.has(id));
    if (fresh.length) out[d.day] = fresh;
  }
  return out;
}

function Meter({ b }: { b: BudgetBreakdown }) {
  const s = STATUS[b.status];
  const scale = Math.max(b.total, b.budget, 1);
  const fill = (b.total / scale) * 100;
  const mark = (b.budget / scale) * 100;
  return (
    <div className="mt-5">
      <div
        role="meter"
        aria-label="Estimated total against your budget"
        aria-valuemin={0}
        aria-valuemax={b.budget}
        aria-valuenow={b.total}
        aria-valuetext={`${formatINR(b.total)} of ${formatINR(b.budget)}`}
        className={cn("relative h-3 rounded-full", s.track)}
      >
        <div className={cn("h-full rounded-full transition-[width] duration-700 ease-out", s.fill)} style={{ width: `${fill}%` }} />
        {b.status === "over" && (
          <div className="absolute inset-y-[-4px] w-0.5 rounded-full bg-foreground" style={{ left: `calc(${mark}% - 1px)` }} />
        )}
      </div>
      <div className="relative mt-1.5 h-4 text-[11px] text-muted-foreground">
        <span className="absolute left-0">₹0</span>
        <span
          className="tabular absolute -translate-x-full whitespace-nowrap"
          style={{ left: `${Math.max(mark, 30)}%` }}
        >
          Budget {formatINR(b.budget)}
        </span>
      </div>
    </div>
  );
}

function Stat({ label, value, format, tone }: { label: string; value: number; format: (n: number) => string; tone: string }) {
  return (
    <div className="lift relative overflow-hidden rounded-2xl border bg-card px-4 py-3">
      <span className={cn("absolute inset-y-0 left-0 w-1 bg-gradient-to-b", tone)} aria-hidden />
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xl font-bold">
        <CountUp value={value} format={format} />
      </p>
    </div>
  );
}

const pct = (n: number) => `${n}%`;

function SwapCard({ swap, busy, disabled, onApply }: { swap: BudgetSwap; busy: boolean; disabled: boolean; onApply: () => void }) {
  const Icon = SWAP_ICON[swap.kind];
  return (
    <li className="lift group flex gap-3 rounded-2xl border bg-card p-3.5 hover:border-primary/40 sm:items-center">
      <span
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-md transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6",
          SWAP_TONE[swap.kind],
        )}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug">{swap.title}</p>
        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{swap.detail}</p>
        <div className="mt-2 flex items-center gap-2 sm:hidden">
          <span className="tabular text-sm font-bold text-success">Save {formatINR(swap.saving)}</span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end justify-center gap-1.5">
        <span className="tabular hidden text-sm font-bold text-success sm:block">Save {formatINR(swap.saving)}</span>
        <Button size="sm" variant="outline" className="rounded-full" onClick={onApply} disabled={disabled} aria-label={`Apply: ${swap.title}, saves ${formatINR(swap.saving)}`}>
          {busy ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
          Apply
        </Button>
      </div>
    </li>
  );
}

export function BudgetTab({
  trip,
  save,
  onStopsChanged,
}: {
  trip: Trip;
  save: (t: Trip) => Promise<unknown>;
  onStopsChanged: (changes: Record<number, string[]>) => void;
}) {
  const b = useMemo(() => estimateBudget(trip), [trip]);
  const swaps = useMemo(() => findSwaps(trip), [trip]);
  const [busy, setBusy] = useState<string | null>(null);
  const s = STATUS[b.status];
  const StatusIcon = s.icon;

  /** Apply a change to the freshest copy of the trip, save it, and offer Undo. */
  const commit = async (key: string, change: (t: Trip) => Trip, message: (after: BudgetBreakdown, saved: number) => string) => {
    setBusy(key);
    const repo = getTripRepository();
    const latest = (await repo.get(trip.id)) ?? trip;
    const before = estimateBudget(latest);
    const next = change(latest);
    try {
      await save(next);
    } catch {
      setBusy(null);
      toast.error("Couldn't save the change to your account");
      return;
    }
    setBusy(null);
    const after = estimateBudget(next);
    onStopsChanged(changedStops(latest, next));
    const snapshot = budgetFields(latest);
    toast.success(message(after, before.total - after.total), {
      description: `New estimate ${formatINR(after.total)} of ${formatINR(after.budget)}.`,
      duration: 10_000,
      action: {
        label: "Undo",
        onClick: async () => {
          const now = (await repo.get(trip.id)) ?? next;
          await save({ ...now, ...snapshot });
          onStopsChanged({});
          toast("Change undone");
        },
      },
    });
  };

  const applySwap = (swap: BudgetSwap) =>
    commit(swap.id, (t) => findSwaps(t).find((x) => x.id === swap.id)?.apply(t) ?? swap.apply(t), (_, saved) => `Saved ${formatINR(saved)}`);

  const fixAll = () => {
    const preview = fixBudget(trip);
    if (preview.applied.length === 0) return;
    commit("fix", (t) => fixBudget(t).trip, (after) =>
      after.status === "over"
        ? `${preview.applied.length} changes applied, still ${formatINR(after.gap)} over`
        : `Back within budget with ${preview.applied.length} ${preview.applied.length === 1 ? "change" : "changes"}`,
    );
  };

  const fixPreview = useMemo(() => (b.status === "over" ? fixBudget(trip) : null), [b.status, trip]);

  return (
    <div className="space-y-6">
      {/* Summary */}
      <section aria-labelledby="budget-title" className="rounded-3xl border bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="budget-title" className="text-sm font-medium text-muted-foreground">
              Budget reality check
            </h2>
            <p className="mt-1 text-5xl font-extrabold tracking-tight">
              <CountUp value={b.total} format={formatINR} />
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Estimated total for {b.travellers} {b.travellers === 1 ? "person" : "people"}, {b.dayCount} {b.dayCount === 1 ? "day" : "days"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
            <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold", s.chip)}>
              <StatusIcon className="size-4" /> <span className="tabular">{budgetStatusText(b)}</span>
            </span>
            <EstimateBadge />
          </div>
        </div>
        <Meter b={b} />
        <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-3">
          <Stat label="Per person" value={b.perPerson} format={formatINR} tone="from-teal-400 to-sky-500" />
          <Stat label="Per day" value={b.perDay} format={formatINR} tone="from-violet-500 to-fuchsia-500" />
          <Stat label="Of budget" value={Math.round(b.shareOfBudget * 100)} format={pct} tone="from-amber-400 to-rose-500" />
        </div>
      </section>

      {/* Swaps */}
      <section aria-labelledby="swaps-title" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="swaps-title" className="text-xl font-bold">
              {b.status === "over" ? "Ways to get back on budget" : "Ways to save"}
            </h2>
            <p className="text-sm text-muted-foreground">Each saving is worked out by re-running the estimate. One tap applies it.</p>
          </div>
          {fixPreview && fixPreview.applied.length > 0 && (
            <Button
              className="shine rounded-full bg-gradient-to-r from-teal-500 via-sky-500 to-violet-500 text-white shadow-lg shadow-sky-500/25 hover:opacity-95"
              onClick={fixAll}
              disabled={busy !== null}
            >
              {busy === "fix" ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <WandSparkles data-icon="inline-start" />}
              {fixPreview.underBudget
                ? `Fit my budget (${fixPreview.applied.length} ${fixPreview.applied.length === 1 ? "change" : "changes"})`
                : `Apply all ${fixPreview.applied.length} savings`}
            </Button>
          )}
        </div>
        {fixPreview && !fixPreview.underBudget && (
          <p className="rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
            {fixPreview.applied.length > 0 ? "Even with every swap this trip is about " : "There are no cheaper swaps left, and this trip is about "}
            <strong className="tabular">{formatINR(fixPreview.total - b.budget)}</strong> over.
            Consider a bigger budget, fewer days or fewer travellers.
          </p>
        )}
        {swaps.length > 0 ? (
          <ul className="stagger grid gap-2.5">
            {swaps.map((sw) => (
              <SwapCard key={sw.id} swap={sw} busy={busy === sw.id} disabled={busy !== null} onApply={() => applySwap(sw)} />
            ))}
          </ul>
        ) : b.status === "over" ? null : (
          <div className="flex items-center gap-3 rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
            <PiggyBank className="size-5 shrink-0 text-primary" />
            This plan already uses the cheapest options in the price table.
          </div>
        )}
      </section>

      {/* Breakdown */}
      <section aria-labelledby="breakdown-title" className="rounded-3xl border bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="breakdown-title" className="text-xl font-bold">Where the money goes</h2>
            <p className="text-sm text-muted-foreground">8 categories, largest first. Hover a bar for its share.</p>
          </div>
        </div>
        <div className="mt-4">
          <BudgetChart categories={b.categories} total={b.total} />
        </div>
        <ul className="mt-4 divide-y border-t">
          {b.categories.map((c) => (
            <li key={c.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                  <span className="flex-1 text-sm font-medium">{c.label}</span>
                  <span className="tabular text-xs text-muted-foreground">{b.total ? Math.round((c.amount / b.total) * 100) : 0}%</span>
                  <span className="tabular w-24 text-right text-sm font-semibold">{formatINR(c.amount)}</span>
                  <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <div className="pb-3 pl-0.5 text-sm">
                  <p className="text-xs text-muted-foreground">{c.basis}</p>
                  {c.lines.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {c.lines.map((l, i) => (
                        <li key={i} className="flex justify-between gap-3 text-xs">
                          <span className="text-muted-foreground">{l.label}</span>
                          <span className="tabular">{formatINR(l.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </details>
            </li>
          ))}
          <li className="flex items-center gap-3 py-3">
            <span className="flex-1 text-sm font-bold">Total</span>
            <span className="tabular w-24 text-right text-sm font-bold">{formatINR(b.total)}</span>
            <span className="size-4" />
          </li>
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          Every figure is an estimate calculated in code from YatraAI&rsquo;s price table ({PRICE_TABLE_VERSION}), rounded to ₹10.
          Real prices change with the season. Nothing here is a booking or a quote.
        </p>
      </section>
    </div>
  );
}
