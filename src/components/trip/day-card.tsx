"use client";

import { format, parseISO } from "date-fns";
import { Clock, CloudRain, Coffee, Droplets, ExternalLink, LifeBuoy, Loader2, MapPin, RefreshCw, Sparkles, Sun, Umbrella } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlanSourceBadge } from "@/components/common/plan-source-badge";
import { EstimateBadge, SimulationBadge } from "@/components/common/status-badges";
import { weatherMeta } from "@/components/weather/weather-meta";
import { isRainy, type DayWeather } from "@/lib/weather/types";
import { CATEGORY_ICON } from "@/components/places/category-icon";
import { googleMapsUrl } from "@/components/places/place-card";
import { formatDuration, formatINR } from "@/lib/format";
import { getPlace, TOWN_INFO } from "@/lib/places";
import { routeMins } from "@/lib/planner/context";
import type { DayPlan, PlanSource, Place, Town } from "@/lib/types";
import { cn } from "@/lib/utils";
import { dayColor } from "@/config/day-colors";

function WeatherChip({ w, wet }: { w: DayWeather; wet: boolean }) {
  const meta = weatherMeta(w.code);
  const Icon = meta.icon;
  return (
    <p
      className={cn(
        "mt-1.5 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium tabular",
        wet ? "border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-200" : "bg-background/60 text-muted-foreground",
      )}
    >
      <Icon className="size-3.5" />
      {meta.label} · {w.maxC}°/{w.minC}°
      {w.rainChance >= 30 && (
        <span className="inline-flex items-center gap-0.5">
          · <Droplets className="size-3" /> {w.rainChance}%
        </span>
      )}
      {w.simulated && <span className="sr-only">(simulated)</span>}
    </p>
  );
}

export function DayCard({
  day,
  base,
  tripSource,
  busy,
  highlightIds,
  onRegenerate,
  disabled,
  weather,
  onRescue,
}: {
  onRescue?: () => void;
  day: DayPlan;
  base: Town;
  tripSource: PlanSource;
  busy: boolean;
  highlightIds: string[];
  onRegenerate: () => void;
  disabled: boolean;
  weather?: DayWeather;
}) {
  const places = day.stops.map((s) => ({ stop: s, place: getPlace(s.placeId) })).filter((x): x is { stop: typeof x.stop; place: Place } => !!x.place);
  const mins = routeMins(places.map((p) => p.place), TOWN_INFO[base]) + day.restMins;
  const color = dayColor(day.day);
  const wet = weather ? isRainy(weather) : false;
  const outdoorCount = places.filter((p) => p.place.setting === "outdoor").length;

  return (
    <article
      id={`day-${day.day}`}
      aria-busy={busy}
      className="print-avoid-break scroll-mt-32 group/day relative overflow-hidden rounded-3xl border bg-card shadow-soft transition-shadow duration-500 hover:shadow-lift"
    >
      <span className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r", color.gradient)} aria-hidden />
      <span
        className={cn("pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-gradient-to-br opacity-15 blur-3xl transition-opacity duration-700 group-hover/day:opacity-30", color.gradient)}
        aria-hidden
      />
      <header className="relative flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3.5">
          <div
            className={cn(
              "flex size-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition-transform duration-500 group-hover/day:-rotate-6 group-hover/day:scale-105",
              color.gradient,
            )}
          >
            <span className="text-[9px] font-semibold tracking-wider text-white/80 uppercase">Day</span>
            <span className="font-heading text-lg leading-none font-bold">{day.day}</span>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">{format(parseISO(day.date), "EEEE, d MMMM")}</p>
            <h3 className="text-lg leading-snug font-semibold">{day.title}</h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span>
                {places.length} {places.length === 1 ? "stop" : "stops"}
                {places.length > 0 && ` · about ${formatDuration(Math.round(mins / 15) * 15)} with driving`}
              </span>
              {day.source !== tripSource && <PlanSourceBadge source={day.source} />}
            </p>
            {weather && <WeatherChip w={weather} wet={wet} />}
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="no-print rounded-full"
          onClick={onRegenerate}
          disabled={busy || disabled}
          aria-label={`Regenerate day ${day.day}`}
        >
          {busy ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <RefreshCw data-icon="inline-start" />}
          {busy ? "Re-planning…" : "Regenerate day"}
        </Button>
      </header>

      {!busy && wet && outdoorCount > 0 && (
        <div
          role="status"
          className="relative flex flex-wrap items-start gap-3 border-b border-sky-500/20 bg-gradient-to-r from-sky-500/12 to-indigo-500/10 px-5 py-3 text-sm sm:px-6"
        >
          <CloudRain className="mt-0.5 size-5 shrink-0 text-sky-600 dark:text-sky-300" />
          <div className="min-w-0 flex-1 basis-56">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {weather?.simulated ? "Heavy rain (simulated)" : "Rain likely"}
              {weather?.simulated && <SimulationBadge />}
            </p>
            <p className="text-muted-foreground">
              {outdoorCount} of {places.length} {places.length === 1 ? "stop is" : "stops are"} outdoors. Let Trip Rescue swap them for covered
              places nearby.
            </p>
          </div>
          {onRescue && (
            <Button
              size="sm"
              onClick={onRescue}
              className="no-print shine ml-auto shrink-0 self-center rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-md shadow-sky-500/25 hover:opacity-95"
            >
              <LifeBuoy data-icon="inline-start" /> Rescue this day
            </Button>
          )}
        </div>
      )}

      {busy ? (
        <div className="space-y-3 p-5 sm:p-6" aria-label={`Re-planning day ${day.day}`}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-4">
              <div className="size-8 shrink-0 rounded-full skeleton-shimmer" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/2 rounded skeleton-shimmer" />
                <div className="h-3 w-5/6 rounded skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : places.length === 0 ? (
        <div className="flex items-center gap-3 p-6 text-sm text-muted-foreground">
          <Coffee className="size-5 text-primary" />
          A free day. Rest, wander the town, or try regenerating for new ideas.
        </div>
      ) : (
        <ol className="relative px-5 py-5 sm:px-6">
          {places.map(({ stop, place }, i) => {
            const Icon = CATEGORY_ICON[place.category];
            const isNew = highlightIds.includes(place.id);
            return (
              <li
                key={place.id}
                className={cn("relative flex gap-4 pb-6 last:pb-0", isNew && "animate-fade-up")}
                style={isNew ? { animationDelay: `${i * 60}ms` } : undefined}
              >
                {/* timeline rail */}
                {i < places.length - 1 && (
                  <span className="absolute top-9 bottom-0 left-4 w-px -translate-x-1/2 bg-border" aria-hidden />
                )}
                <span
                  className={cn(
                    "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white shadow-md tabular",
                    color.gradient,
                    isNew && cn("ring-4", color.ring),
                  )}
                >
                  {i + 1}
                </span>
                <div className={cn("min-w-0 flex-1 rounded-2xl transition-colors", isNew && "-m-2 bg-accent/50 p-2")}>
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <div className="min-w-0">
                      <h4 className="font-semibold leading-snug">
                        {place.name}
                        {isNew && (
                          <span className="ml-2 rounded-full bg-primary px-1.5 py-0.5 align-middle text-[10px] font-bold text-primary-foreground uppercase">
                            New
                          </span>
                        )}
                      </h4>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Icon className="size-3.5" /> {place.town}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" /> {formatDuration(place.durationMins)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {place.setting === "indoor" ? <Umbrella className="size-3.5" /> : <Sun className="size-3.5" />}
                          {place.setting === "indoor" ? "Indoor" : "Outdoor"}
                        </span>
                        {place.costType !== "spend" && (
                          <span className="inline-flex items-center gap-1.5 tabular">
                            {place.typicalCost > 0 ? `${formatINR(place.typicalCost)}/person` : "Free"}
                            {place.typicalCost > 0 && <EstimateBadge />}
                          </span>
                        )}
                      </p>
                    </div>
                    <a
                      href={googleMapsUrl(place)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="no-print inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                      aria-label={`Open ${place.name} in Google Maps`}
                    >
                      <MapPin className="size-3.5" /> Map <ExternalLink className="size-3" />
                    </a>
                  </div>
                  <p className="mt-2 flex gap-2 text-sm leading-relaxed">
                    <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-label="Why this stop" />
                    <span>{stop.reason}</span>
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </article>
  );
}
