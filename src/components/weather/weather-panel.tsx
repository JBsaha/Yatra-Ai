"use client";

import { format, parseISO, subDays } from "date-fns";
import { CloudRain, CloudSunRain, Droplets, X } from "lucide-react";
import { SimulationBadge, WeatherUnavailableBadge } from "@/components/common/status-badges";
import { dayColor } from "@/config/day-colors";
import { getPlace } from "@/lib/places";
import type { DayPlan, Town } from "@/lib/types";
import { cn } from "@/lib/utils";
import { isRainy, type DayWeather } from "@/lib/weather/types";
import type { WeatherState } from "@/lib/weather/use-weather";
import { weatherMeta } from "./weather-meta";

export function WeatherPanel({
  town,
  days,
  state,
  effective,
  simDays,
  onToggleSim,
  onClearSim,
}: {
  town: Town;
  days: DayPlan[];
  state: WeatherState;
  /** forecast with any simulated rain applied, by date */
  effective: Record<string, DayWeather>;
  simDays: number[];
  onToggleSim: (day: number) => void;
  onClearSim: () => void;
}) {
  return (
    <section aria-labelledby="weather-title" className="relative overflow-clip rounded-3xl border bg-card p-5 shadow-soft">
      <span className="pointer-events-none absolute -top-14 -right-14 size-36 rounded-full bg-gradient-to-br from-sky-400 to-violet-500 opacity-20 blur-3xl" aria-hidden />
      <div className="relative">
        <div className="flex items-start justify-between gap-2">
          <h2 id="weather-title" className="flex items-center gap-2 font-heading text-lg font-semibold">
            <span className="flex size-8 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-white shadow-md">
              <CloudSunRain className="size-4.5" />
            </span>
            Weather
          </h2>
          {state.status === "unavailable" && <WeatherUnavailableBadge />}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {town} · daily forecast from{" "}
          <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
            Open-Meteo
          </a>
        </p>

        {state.status === "loading" ? (
          <ul className="mt-4 space-y-2" aria-label="Loading forecast">
            {days.map((d) => (
              <li key={d.day} className="h-12 rounded-2xl skeleton-shimmer" />
            ))}
          </ul>
        ) : (
          <>
            {state.status === "unavailable" && simDays.length === 0 && (
              <p className="mt-3 rounded-2xl border border-dashed p-3 text-sm text-muted-foreground">
                The forecast service didn&apos;t respond. Hill weather turns fast, so pack a rain layer and a warm one anyway.
              </p>
            )}
            <ul className="mt-4 space-y-2">
              {days.map((d) => {
                const w = effective[d.date];
                const color = dayColor(d.day);
                const outdoor = d.stops.filter((s) => getPlace(s.placeId)?.setting === "outdoor").length;
                const opens = format(subDays(parseISO(d.date), 15), "d MMM");
                const beyond = state.status === "ok" && d.date > state.windowEnd;
                if (!w) {
                  if (state.status === "unavailable") return null;
                  return (
                    <li key={d.day} className="flex items-center gap-3 rounded-2xl border bg-background/60 px-3 py-2.5 text-sm">
                      <DayDot day={d.day} gradient={color.gradient} />
                      <span className="text-muted-foreground">
                        {format(parseISO(d.date), "EEE d MMM")} ·{" "}
                        {beyond ? `forecast opens ${opens}` : "no forecast for this date"}
                      </span>
                    </li>
                  );
                }
                const meta = weatherMeta(w.code);
                const Icon = meta.icon;
                const wet = isRainy(w);
                return (
                  <li
                    key={d.day}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition-colors",
                      wet ? "border-sky-500/30 bg-sky-500/10" : "bg-background/60",
                    )}
                  >
                    <DayDot day={d.day} gradient={color.gradient} />
                    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm", meta.tone)}>
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                        {meta.label}
                        {w.simulated && <SimulationBadge />}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(d.date), "EEE d MMM")}
                        {outdoor > 0 && wet && " · plan may need changes"}
                      </p>
                    </div>
                    <div className="text-right text-sm tabular">
                      <p className="font-semibold">
                        {w.maxC}° <span className="font-normal text-muted-foreground">/ {w.minC}°</span>
                      </p>
                      <p className={cn("inline-flex items-center gap-0.5 text-xs", wet ? "font-semibold text-sky-700 dark:text-sky-300" : "text-muted-foreground")}>
                        <Droplets className="size-3" /> {w.rainChance}%
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <div className="no-print mt-5 rounded-2xl border border-dashed border-chart-4/40 bg-chart-4/5 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <CloudRain className="size-4 text-chart-4" /> Simulate rain
            </p>
            <SimulationBadge />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Pretend a day gets heavy rain to see how the plan copes. This is not a real forecast.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Simulate rain on a day">
            {days.map((d) => {
              const on = simDays.includes(d.day);
              return (
                <button
                  key={d.day}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggleSim(d.day)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-semibold outline-none transition-all focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
                    on
                      ? "border-transparent bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-md"
                      : "bg-background/70 hover:bg-muted",
                  )}
                >
                  {on && <CloudRain className="size-3.5" />}
                  Day {d.day}
                </button>
              );
            })}
            {simDays.length > 0 && (
              <button
                type="button"
                onClick={onClearSim}
                className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <X className="size-3.5" /> Clear
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function DayDot({ day, gradient }: { day: number; gradient: string }) {
  return (
    <span
      className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-xs font-bold text-white", gradient)}
      aria-label={`Day ${day}`}
    >
      {day}
    </span>
  );
}
