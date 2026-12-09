"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Car, ExternalLink, Home, Loader2, MapPin, Navigation, Route, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SampleDataBadge } from "@/components/common/status-badges";
import { googleMapsUrl } from "@/components/places/place-card";
import { dayColor } from "@/config/day-colors";
import { formatDuration } from "@/lib/format";
import { TOWN_INFO } from "@/lib/places";
import { useDayRoutes, type DayRoute } from "@/lib/maps/use-routes";
import type { DayPlan, Town } from "@/lib/types";
import { cn } from "@/lib/utils";

const TripMap = dynamic(() => import("./trip-map"), {
  ssr: false,
  loading: () => (
    <div className="flex size-full items-center justify-center skeleton-shimmer text-sm text-muted-foreground">
      <Loader2 className="mr-2 size-4 animate-spin" /> Loading map…
    </div>
  ),
});

function directionsUrl(r: DayRoute) {
  const [origin, ...rest] = r.points;
  const destination = rest.pop()!;
  const fmt = (p: { lat: number; lng: number }) => `${p.lat},${p.lng}`;
  const params = new URLSearchParams({
    api: "1",
    origin: fmt(origin),
    destination: fmt(destination),
    waypoints: rest.map(fmt).join("|"),
    travelmode: "driving",
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function driveText(km: number, mins: number) {
  return `${km.toLocaleString("en-IN", { maximumFractionDigits: 1 })} km · ${formatDuration(Math.max(5, Math.round(mins / 5) * 5))}`;
}

export function MapTab({
  days,
  base,
  onRemoveStop,
}: {
  days: DayPlan[];
  base: Town;
  onRemoveStop: (day: number, placeId: string) => void;
}) {
  const routes = useDayRoutes(days, base);
  const [selected, setSelected] = useState<number | "all">("all");
  const visible = selected === "all" ? routes : routes.filter((r) => r.day === selected);
  const loading = visible.some((r) => r.loading);
  const fellBack = visible.some((r) => !r.loading && r.route.source === "estimate" && r.points.length > 0);
  const home = TOWN_INFO[base];

  return (
    <section aria-labelledby="map-title" className="space-y-4">
      <div>
        <h2 id="map-title" className="text-2xl font-bold">Map</h2>
        <p className="text-sm text-muted-foreground">
          Each day is a loop from your stay in {base}. Road routes come from OpenStreetMap.
        </p>
      </div>

      <div className="no-print flex flex-wrap gap-1.5" role="group" aria-label="Show days on the map">
        <FilterChip active={selected === "all"} onClick={() => setSelected("all")}>
          All days
        </FilterChip>
        {routes.map((r) => (
          <FilterChip key={r.day} active={selected === r.day} onClick={() => setSelected(r.day)}>
            <span className={cn("size-2.5 rounded-full bg-gradient-to-br", dayColor(r.day).gradient)} aria-hidden />
            Day {r.day}
          </FilterChip>
        ))}
      </div>

      <div className="relative isolate h-[340px] overflow-clip rounded-3xl border bg-card shadow-soft sm:h-[460px]">
        <TripMap routes={visible} base={{ lat: home.lat, lng: home.lng, name: base }} />
        <div className="pointer-events-none absolute top-3 right-3 z-[500] flex flex-col items-end gap-1.5">
          {loading && (
            <span className="glass-panel inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Loading road routes…
            </span>
          )}
          {!loading && fellBack && <SampleDataBadge className="pointer-events-auto bg-card" />}
        </div>
      </div>

      {fellBack && (
        <p className="text-sm text-muted-foreground">
          Road routing didn&apos;t respond, so dotted straight lines and estimated drive times are shown for some days.
        </p>
      )}

      <div className="stagger space-y-3">
        {visible.map((r) => (
          <DayRouteCard key={r.day} r={r} date={days.find((d) => d.day === r.day)?.date} base={base} onRemoveStop={onRemoveStop} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Drive times from routing assume clear roads. Hill traffic, toy-train crossings and weather often make them slower.
      </p>
    </section>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium outline-none transition-all focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
        active ? "border-transparent bg-primary text-primary-foreground shadow-md" : "bg-card hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

function DayRouteCard({
  r,
  date,
  base,
  onRemoveStop,
}: {
  r: DayRoute;
  date?: string;
  base: Town;
  onRemoveStop: (day: number, placeId: string) => void;
}) {
  const c = dayColor(r.day);
  const legs = r.route.legs;
  const stopMins = r.places.reduce((s, p) => s + p.durationMins, 0);

  return (
    <article className="relative overflow-clip rounded-3xl border bg-card shadow-soft">
      <span className={cn("absolute inset-y-0 left-0 w-1 bg-gradient-to-b", c.gradient)} aria-hidden />
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className={cn("flex size-10 items-center justify-center rounded-xl bg-gradient-to-br font-heading font-bold text-white shadow-md", c.gradient)}>
            {r.day}
          </span>
          <div>
            <p className="text-xs text-muted-foreground">{date ? format(parseISO(date), "EEEE, d MMM") : `Day ${r.day}`}</p>
            {r.places.length > 0 ? (
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold tabular">
                <Car className="size-4 text-primary" />
                {driveText(r.route.km, r.route.mins)} driving
                <span className="font-normal text-muted-foreground">· {formatDuration(stopMins)} at stops</span>
                {r.loading ? (
                  <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-label="Loading road route" />
                ) : (
                  r.route.source === "estimate" && <SampleDataBadge />
                )}
              </p>
            ) : (
              <p className="text-sm font-semibold">Free day, no driving</p>
            )}
          </div>
        </div>
        {r.places.length > 0 && (
          <Button asChild variant="outline" size="sm" className="no-print rounded-full">
            <a href={directionsUrl(r)} target="_blank" rel="noopener noreferrer">
              <Navigation data-icon="inline-start" /> Directions
              <ExternalLink className="size-3" />
            </a>
          </Button>
        )}
      </header>

      {r.places.length > 0 && (
        <ol className="px-5 py-3">
          <LegRow icon={<Home className="size-3.5" />} label={`Start at your stay in ${base}`} />
          {r.places.map((p, i) => (
            <li key={p.id} className="group/stop">
              {legs[i] && <LegLine km={legs[i].km} mins={legs[i].mins} />}
              <div className="flex items-center gap-3 rounded-2xl py-1.5 pr-1 transition-colors hover:bg-muted/60">
                <span
                  className={cn("flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-bold text-white shadow-sm", c.gradient)}
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.town} · {formatDuration(p.durationMins)}
                  </p>
                </div>
                <a
                  href={googleMapsUrl(p)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="no-print inline-flex size-8 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                  aria-label={`Open ${p.name} in Google Maps`}
                >
                  <MapPin className="size-4" />
                </a>
                <button
                  type="button"
                  onClick={() => onRemoveStop(r.day, p.id)}
                  className="no-print inline-flex size-8 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-destructive/10 hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50"
                  aria-label={`Remove ${p.name} from day ${r.day}`}
                  title="Remove stop"
                >
                  <X className="size-4" />
                </button>
              </div>
            </li>
          ))}
          {legs[r.places.length] && (
            <li>
              <LegLine km={legs[r.places.length].km} mins={legs[r.places.length].mins} />
            </li>
          )}
          <LegRow icon={<Home className="size-3.5" />} label="Back to your stay" />
        </ol>
      )}
    </article>
  );
}

function LegRow({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <li className="flex items-center gap-3 py-1 text-xs font-medium text-muted-foreground">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-background">{icon}</span>
      {label}
    </li>
  );
}

function LegLine({ km, mins }: { km: number; mins: number }) {
  return (
    <div className="flex items-center gap-3 py-0.5 text-[11px] text-muted-foreground tabular" aria-label={`Drive ${driveText(km, mins)}`}>
      <span className="flex w-7 justify-center" aria-hidden>
        <span className="h-5 w-px border-l border-dashed border-muted-foreground/50" />
      </span>
      <Route className="size-3" aria-hidden /> {driveText(km, mins)}
    </div>
  );
}
