"use client";

import { useEffect, useRef, useState } from "react";
import {
  Backpack,
  Check,
  CloudRain,
  Cpu,
  FileText,
  HeartPulse,
  Loader2,
  MapPinned,
  Plus,
  RefreshCw,
  Shirt,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { SimulationBadge } from "@/components/common/status-badges";
import { PACK_GROUP_LABEL, packingRequest, rulePacking, type PackingResponse } from "@/lib/ai/packing";
import { PACK_GROUPS, type PackGroup, type PackingList, type PackItem, type Trip } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { DayWeather } from "@/lib/weather/types";

const GROUP_ICON: Record<PackGroup, typeof Shirt> = {
  clothing: Shirt,
  rain: CloudRain,
  health: HeartPulse,
  documents: FileText,
  gadgets: Smartphone,
  trip: MapPinned,
};

/** Asks the server for a list; offline, the rule-based list is built here. */
async function fetchPacking(trip: Trip, weather: Record<string, DayWeather>): Promise<PackingList> {
  const req = packingRequest(trip, weather);
  let res: PackingResponse;
  try {
    const r = await fetch("/api/packing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(30_000),
    });
    if (r.status === 401) throw new Error("Please sign in again to make a packing list.");
    res = r.ok ? ((await r.json()) as PackingResponse) : { items: rulePacking(req), source: "rules" };
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("Please sign in")) throw e;
    res = { items: rulePacking(req), source: "rules" };
  }
  return {
    items: res.items.map((i) => ({ ...i, done: false, custom: false })),
    source: res.source,
    generatedAt: new Date().toISOString(),
    weatherSimulated: req.weather.some((w) => w.simulated),
    weatherKnown: req.weather.length > 0,
  };
}

export function PackTab({
  trip,
  weather,
  save,
}: {
  trip: Trip;
  weather: Record<string, DayWeather>;
  save: (t: Trip) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);

  const make = async () => {
    setBusy(true);
    try {
      const fresh = await fetchPacking(trip, weather);
      // Refresh keeps what you've packed and anything you added yourself.
      const old = trip.packing;
      if (old) {
        const key = (i: PackItem) => i.name.toLowerCase();
        const packed = new Set(old.items.filter((i) => i.done).map(key));
        const names = new Set(fresh.items.map(key));
        const ids = new Set(fresh.items.map((i) => i.id));
        fresh.items = [
          ...fresh.items.map((i) => ({ ...i, done: packed.has(key(i)) })),
          // Things already packed stay, even if the new list words them differently.
          ...old.items.filter((i) => (i.custom || i.done) && !names.has(key(i)) && !ids.has(i.id)),
        ];
      }
      await save({ ...trip, packing: fresh });
      toast.success(old ? "Packing list refreshed" : "Packing list ready", {
        description:
          fresh.source === "ai"
            ? `${fresh.items.length} items, each with a reason for this trip.`
            : "The AI was unavailable, so the rule-based list is shown.",
      });
    } catch (e) {
      toast.error("Couldn't make the packing list", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  if (!trip.packing) {
    return (
      <section className="relative overflow-clip rounded-3xl border bg-card p-6 text-center shadow-soft sm:p-10">
        <div className="aurora-orb -top-20 left-1/2 size-64 -translate-x-1/2 bg-violet-500/20" aria-hidden />
        <div className="relative mx-auto max-w-md">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-sky-500 text-white shadow-lg shadow-violet-500/25">
            <Backpack className="size-7" />
          </span>
          <h2 className="mt-4 text-2xl font-bold">Pack for this trip</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            A checklist made from {trip.input.destination}&rsquo;s altitude, your dates&rsquo; forecast and the stops you&rsquo;ll visit.
            Every item says why it&rsquo;s there.
          </p>
          <Button
            className="shine mt-6 h-11 rounded-full bg-gradient-to-r from-violet-500 to-sky-500 px-6 text-white shadow-lg shadow-violet-500/25 hover:opacity-95"
            onClick={() => void make()}
            disabled={busy}
          >
            {busy ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Sparkles data-icon="inline-start" />}
            {busy ? "Making your list…" : "Make my packing list"}
          </Button>
        </div>
      </section>
    );
  }

  return <PackingChecklist key={trip.packing.generatedAt} trip={trip} save={save} busy={busy} onRefresh={() => void make()} />;
}

function PackingChecklist({
  trip,
  save,
  busy,
  onRefresh,
}: {
  trip: Trip;
  save: (t: Trip) => Promise<unknown>;
  busy: boolean;
  onRefresh: () => void;
}) {
  const list = trip.packing!;
  const [items, setItems] = useState<PackItem[]>(list.items);
  const [draft, setDraft] = useState("");

  // Ticks are saved shortly after the last change, so quick ticking is one write.
  const latest = useRef({ trip, items });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    latest.current.trip = trip;
  }, [trip]);
  const persist = (next: PackItem[]) => {
    latest.current.items = next;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      const t = latest.current.trip;
      save({ ...t, packing: { ...(t.packing ?? list), items: latest.current.items } }).catch(() =>
        toast.error("Couldn't save your packing list"),
      );
    }, 600);
  };
  useEffect(
    () => () => {
      // Leaving the tab: write any pending change now.
      if (timer.current) {
        clearTimeout(timer.current);
        const t = latest.current.trip;
        void save({ ...t, packing: { ...(t.packing ?? list), items: latest.current.items } }).catch(() => {});
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const update = (fn: (items: PackItem[]) => PackItem[]) => {
    const next = fn(items);
    setItems(next);
    persist(next);
  };

  const addItem = () => {
    const name = draft.trim().slice(0, 48);
    if (!name) return;
    if (items.some((i) => i.name.toLowerCase() === name.toLowerCase())) {
      toast("Already on your list");
      return;
    }
    update((prev) => [...prev, { id: `custom-${Date.now().toString(36)}`, group: "trip", name, reason: "Added by you.", done: false, custom: true }]);
    setDraft("");
  };

  const done = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;

  return (
    <section aria-labelledby="pack-title" className="space-y-4">
      <div className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="pack-title" className="flex items-center gap-2 text-2xl font-bold">
              <Backpack className="size-6 text-primary" /> Packing list
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              {list.source === "ai" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-semibold text-primary">
                  <Sparkles className="size-3" /> AI list
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1 rounded-full border bg-muted px-2 py-0.5 font-semibold"
                  title="The AI was unavailable, so this list was built from rules"
                >
                  <Cpu className="size-3" /> Rule-based list
                </span>
              )}
              {list.weatherSimulated && <SimulationBadge />}
              <span>{list.weatherKnown ? "Uses the forecast for your dates." : "No forecast yet for your dates, so it's based on altitude and season."}</span>
            </div>
          </div>
          <Button variant="outline" size="sm" className="rounded-full" onClick={onRefresh} disabled={busy}>
            {busy ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <RefreshCw data-icon="inline-start" />}
            Refresh for new weather
          </Button>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <Progress value={pct} className="h-2.5 flex-1" aria-label="Packed" />
          <span className="text-sm font-semibold tabular" aria-live="polite">
            {done} of {items.length} packed
          </span>
        </div>
        {done === items.length && items.length > 0 && (
          <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-success animate-fade-up">
            <Check className="size-4" /> All packed. Have a great trip!
          </p>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {PACK_GROUPS.map((g) => {
          const groupItems = items.filter((i) => i.group === g);
          if (!groupItems.length) return null;
          const Icon = GROUP_ICON[g];
          return (
            <section key={g} aria-labelledby={`pack-${g}`} className="rounded-3xl border bg-card p-4 shadow-soft sm:p-5">
              <h3 id={`pack-${g}`} className="mb-2 flex items-center gap-2 font-heading font-semibold">
                <span className="grid size-7 place-items-center rounded-lg bg-accent text-accent-foreground">
                  <Icon className="size-4" />
                </span>
                {PACK_GROUP_LABEL[g]}
                <span className="ml-auto text-xs font-medium text-muted-foreground tabular">
                  {groupItems.filter((i) => i.done).length}/{groupItems.length}
                </span>
              </h3>
              <ul className="space-y-1">
                {groupItems.map((i) => (
                  <li key={i.id} className="group/item flex items-start gap-1">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-xl p-2 transition-colors hover:bg-muted/60 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">
                      <input
                        type="checkbox"
                        className="peer sr-only"
                        checked={i.done}
                        onChange={() => update((prev) => prev.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)))}
                      />
                      <span
                        aria-hidden
                        className={cn(
                          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 transition-all",
                          i.done ? "scale-105 border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40",
                        )}
                      >
                        {i.done && <Check className="size-3.5 animate-pop-in" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0">
                        <span className={cn("block text-sm font-medium transition-colors", i.done && "text-muted-foreground line-through")}>
                          {i.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">{i.reason}</span>
                      </span>
                    </label>
                    {i.custom && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="mt-1.5 shrink-0 rounded-full text-muted-foreground"
                        aria-label={`Remove ${i.name}`}
                        onClick={() => update((prev) => prev.filter((x) => x.id !== i.id))}
                      >
                        <X />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <form
        className="flex gap-2 rounded-3xl border bg-card p-3 shadow-soft"
        onSubmit={(e) => {
          e.preventDefault();
          addItem();
        }}
      >
        <label htmlFor="pack-add" className="sr-only">
          Add your own item
        </label>
        <Input
          id="pack-add"
          value={draft}
          maxLength={48}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add your own item, e.g. Kids' snacks"
          className="h-10 flex-1 rounded-full"
        />
        <Button type="submit" className="h-10 rounded-full" disabled={!draft.trim()}>
          <Plus data-icon="inline-start" /> Add
        </Button>
      </form>
    </section>
  );
}
