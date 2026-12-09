"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Gem, Search, SearchX, Umbrella, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/common/states";
import { CATEGORY_LABEL, PLACES } from "@/lib/places";
import { CATEGORIES, TOWNS, type Category, type Town } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PlaceCard } from "./place-card";

type Filters = { q: string; town: Town | "all"; category: Category | "all"; gemsOnly: boolean; indoorOnly: boolean };

export function ExploreView({ initialTown }: { initialTown: Town | null }) {
  const defaults: Filters = {
    q: "",
    town: initialTown ?? "all",
    category: "all",
    // Arriving from a town link means "show me that town"; otherwise lead with hidden gems.
    gemsOnly: initialTown === null,
    indoorOnly: false,
  };
  const [f, setF] = useState<Filters>(defaults);
  const q = useDeferredValue(f.q.trim().toLowerCase());

  const results = useMemo(
    () =>
      PLACES.filter(
        (p) =>
          (f.town === "all" || p.town === f.town) &&
          (f.category === "all" || p.category === f.category) &&
          (!f.gemsOnly || p.hiddenGem) &&
          (!f.indoorOnly || p.setting === "indoor") &&
          (!q || `${p.name} ${p.town} ${p.description} ${CATEGORY_LABEL[p.category]}`.toLowerCase().includes(q)),
      ).sort((a, b) => Number(b.hiddenGem) - Number(a.hiddenGem) || a.name.localeCompare(b.name)),
    [f.town, f.category, f.gemsOnly, f.indoorOnly, q],
  );

  const isFiltered =
    f.q !== "" || f.town !== "all" || f.category !== "all" || f.gemsOnly || f.indoorOnly;
  const clearAll = () => setF({ q: "", town: "all", category: "all", gemsOnly: false, indoorOnly: false });
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-3xl border bg-card p-4 shadow-soft sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={f.q}
              onChange={(e) => set("q", e.target.value)}
              placeholder="Search places, e.g. tea, lake, sunrise"
              aria-label="Search places"
              className="h-11 rounded-full pl-10 text-base sm:text-sm"
            />
            {f.q && (
              <button
                type="button"
                onClick={() => set("q", "")}
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          <Select value={f.category} onValueChange={(v) => set("category", v as Filters["category"])}>
            <SelectTrigger className="h-11! w-full rounded-full px-4 sm:w-52" aria-label="Category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label="Town">
          {(["all", ...TOWNS] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={f.town === t}
              onClick={() => set("town", t)}
              className={cn(
                "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                f.town === t
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              {t === "all" ? "All towns" : t}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-4">
          <div className="flex items-center gap-2.5">
            <Switch id="gems" checked={f.gemsOnly} onCheckedChange={(v) => set("gemsOnly", v)} />
            <Label htmlFor="gems" className="flex items-center gap-1.5">
              <Gem className="size-4 text-primary" /> Hidden gems only
            </Label>
          </div>
          <div className="flex items-center gap-2.5">
            <Switch id="indoor" checked={f.indoorOnly} onCheckedChange={(v) => set("indoorOnly", v)} />
            <Label htmlFor="indoor" className="flex items-center gap-1.5">
              <Umbrella className="size-4 text-primary" /> Rain-safe (indoor)
            </Label>
          </div>
          <p className="ml-auto text-sm text-muted-foreground" aria-live="polite">
            <span className="font-semibold text-foreground tabular">{results.length}</span> of {PLACES.length} places
          </p>
        </div>
      </div>

      {results.length > 0 ? (
        <ul className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((p, i) => (
            <li key={p.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}>
              <PlaceCard place={p} className="h-full" />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={SearchX}
          title="No places match these filters"
          description="Try another town, or switch off “Hidden gems only” to see every place."
          action={
            isFiltered && (
              <Button variant="outline" className="rounded-full" onClick={clearAll}>
                Clear all filters
              </Button>
            )
          }
        />
      )}
    </div>
  );
}
