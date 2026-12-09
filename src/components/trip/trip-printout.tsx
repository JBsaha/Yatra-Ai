"use client";

import { format, parseISO } from "date-fns";
import { TRAIL_CAMP_MOMENT, TrailStory } from "@/components/brand/trail-story";
import { MountainScene } from "@/components/brand/mountain-scene";
import { googleMapsUrl } from "@/components/places/place-card";
import { STYLE_OPTIONS, TRANSPORT_OPTIONS } from "@/components/planner/options";
import { weatherMeta } from "@/components/weather/weather-meta";
import { dayColor } from "@/config/day-colors";
import { LOCAL_TRANSPORT_RATES, ORIGINS, STAY_RATES } from "@/config/prices";
import { EMERGENCY_NUMBERS } from "@/config/safety";
import { PACK_GROUP_LABEL } from "@/lib/ai/packing";
import { estimateBudget } from "@/lib/budget/estimate";
import { formatDuration, formatINR } from "@/lib/format";
import { estimateDriveMins } from "@/lib/geo";
import { CATEGORY_LABEL, getPlace, INTEREST_LABEL, TOWN_INFO } from "@/lib/places";
import { dayKind } from "@/lib/planner/context";
import { PACK_GROUPS, type DayPlan, type Place, type Trip } from "@/lib/types";
import { cn } from "@/lib/utils";
import { isRainy, type DayWeather } from "@/lib/weather/types";
import { SAFETY_TIPS } from "./safety-panel";

/*
 * The trip as a printable document (A4). Shown on screen as a paper preview; the browser's
 * "Save as PDF" turns it into a file, so it works offline once the page is open.
 * Explicit slate colours, never theme tokens, so it reads the same in light and dark mode.
 */

const BEST_TIME: Record<Place["bestTime"], string> = {
  sunrise: "Best at sunrise",
  morning: "Best in the morning",
  afternoon: "Best in the afternoon",
  evening: "Best in the evening",
  any: "Any time of day",
};
const PIN: Record<Place["coordSource"], string> = {
  osm: "pin checked against OpenStreetMap",
  wikipedia: "pin from Wikipedia",
  geotag: "pin from a geotagged photo",
  approx: "pin is approximate",
};
const SOURCE_TEXT: Record<Trip["source"], string> = {
  ai: "Planned by Gemini AI from the listed places, then checked in code.",
  rules: "Built by the rule-based planner from the listed places.",
  sample: "Sample data, made offline. Re-plan when you are online.",
};

const clock = (mins: number) => {
  const m = Math.round(mins / 5) * 5;
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

type Row = { place: Place; reason: string; drive: number; arrive: number; leave: number };

/** Suggested times for a day (estimates): early start for a sunrise stop, later on arrival day. */
function schedule(day: DayPlan, trip: Trip) {
  const base = TOWN_INFO[trip.input.destination];
  const kind = dayKind(day.day, trip.days.length);
  const stops = day.stops.flatMap((s) => {
    const p = getPlace(s.placeId);
    return p ? [{ place: p, reason: s.reason }] : [];
  });
  const sunrise = stops[0]?.place.bestTime === "sunrise";
  const start = sunrise ? 4 * 60 + 15 : kind === "arrival" ? 13 * 60 + 30 : kind === "departure" ? 8 * 60 : 8 * 60 + 30;
  let t = start;
  let cur: { lat: number; lng: number } = base;
  const rows: Row[] = stops.map(({ place, reason }) => {
    const drive = estimateDriveMins(cur, place);
    t += drive;
    const row = { place, reason, drive, arrive: t, leave: t + place.durationMins };
    t += place.durationMins;
    cur = place;
    return row;
  });
  const backDrive = rows.length ? estimateDriveMins(cur, base) : 0;
  const back = t + backDrive + day.restMins;
  return { rows, start, sunrise, kind, back, backDrive, totalMins: back - start };
}

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("mt-8", className)}>
      <h2 className="mb-3 flex items-center gap-3 font-heading text-lg font-bold text-slate-900 [break-after:avoid]">
        <span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-teal-500 to-sky-500" aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
      <dt className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-slate-900">{value}</dd>
    </div>
  );
}

export function TripPrintout({ trip, weather, preparedAt }: { trip: Trip; weather: Record<string, DayWeather>; preparedAt: Date }) {
  const { input } = trip;
  const budget = estimateBudget(trip);
  const origin = ORIGINS.find((o) => o.id === input.originId)?.name ?? input.originId;
  const town = TOWN_INFO[input.destination];
  const transport = TRANSPORT_OPTIONS.find((o) => o.value === input.transport);
  const style = STYLE_OPTIONS.find((o) => o.value === input.style);
  const start = parseISO(input.startDate);
  const end = parseISO(input.endDate);
  const forecastDays = trip.days.filter((d) => weather[d.date]);
  const group = input.travellers === 1 ? "traveller" : `all ${input.travellers} of you`;

  return (
    <article className="trip-paper mx-auto w-full max-w-[210mm] rounded-2xl bg-white px-6 py-8 text-slate-800 shadow-2xl sm:px-[14mm] sm:py-[14mm] print:max-w-none print:rounded-none print:p-0 print:shadow-none">
      {/* ---------- Cover ---------- */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[oklch(0.25_0.06_255)] via-[oklch(0.3_0.07_230)] to-[oklch(0.36_0.08_200)] px-6 pt-6 pb-20 text-white">
        <MountainScene className="absolute inset-x-0 bottom-0 h-24 w-full opacity-70" />
        <div className="relative">
          <p className="text-xs font-semibold tracking-[0.18em] text-teal-200 uppercase">YatraAI · Trip plan</p>
          <h1 className="mt-2 font-heading text-3xl font-extrabold">{trip.name}</h1>
          <p className="mt-1 text-sm text-slate-200">
            {format(start, "EEEE d MMMM yyyy")} – {format(end, "EEEE d MMMM yyyy")} · {budget.dayCount} {budget.dayCount === 1 ? "day" : "days"}
            {budget.nights > 0 && `, ${budget.nights} ${budget.nights === 1 ? "night" : "nights"}`}
          </p>
          <p className="mt-0.5 text-xs text-slate-300">
            {origin} → {input.destination} ({town.altitudeM.toLocaleString("en-IN")} m) · Prepared {format(preparedAt, "d MMM yyyy, h:mm a")}
          </p>
        </div>
      </header>

      {/* ---------- At a glance ---------- */}
      <Section title="Trip at a glance">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 print:grid-cols-3">
          <Fact label="Starting from" value={origin} />
          <Fact label="Base town" value={`${input.destination} · ${town.altitudeM.toLocaleString("en-IN")} m`} />
          <Fact label="Travellers" value={`${input.travellers} ${input.travellers === 1 ? "person" : "people"}`} />
          <Fact label="Getting there" value={transport ? `${transport.label} ${transport.hint}` : input.transport} />
          <Fact label="Travel style" value={style?.label ?? input.style} />
          <Fact label="Stay" value={STAY_RATES[trip.stayTier].label} />
          <Fact label="Local transport" value={LOCAL_TRANSPORT_RATES[trip.localTransport].label} />
          <Fact label="Total budget" value={formatINR(input.budget)} />
          <Fact label="Estimated cost" value={`${formatINR(budget.total)} (estimate)`} />
        </dl>
        <p className="mt-3 text-sm">
          <span className="font-semibold text-slate-900">Interests:</span> {input.interests.map((i) => INTEREST_LABEL[i]).join(", ")}.
        </p>
        <p className="mt-1 text-sm">
          <span className="font-semibold text-slate-900">About {input.destination}:</span> {town.blurb}.
        </p>
        <p className="mt-1 text-xs text-slate-500">{SOURCE_TEXT[trip.source]}</p>
        <p
          className={cn(
            "mt-3 rounded-xl px-3 py-2 text-sm font-medium",
            budget.status === "over" ? "bg-rose-50 text-rose-800" : budget.status === "tight" ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800",
          )}
        >
          {budget.status === "over"
            ? `The estimate is ${formatINR(budget.gap)} over your budget. The Budget tab in the app can suggest swaps.`
            : `The estimate is ${formatINR(-budget.gap)} under your budget${budget.status === "tight" ? ", so it's a little tight" : ""}.`}{" "}
          That is about {formatINR(budget.perPerson)} per person and {formatINR(budget.perDay)} per day.
        </p>
      </Section>

      {/* ---------- Weather ---------- */}
      <Section title="Weather on your dates">
        {forecastDays.length === 0 ? (
          <p className="text-sm text-slate-600">
            The forecast covers the next 16 days only, so your dates aren&rsquo;t in it yet. Open the trip in the app a few days before you leave
            and save a fresh copy. At {town.altitudeM.toLocaleString("en-IN")} m, expect cool mornings and evenings in any season.
          </p>
        ) : (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] tracking-wider text-slate-500 uppercase">
                <th className="py-1.5 pr-2 font-semibold">Day</th>
                <th className="py-1.5 pr-2 font-semibold">Sky</th>
                <th className="py-1.5 pr-2 font-semibold">High / low</th>
                <th className="py-1.5 font-semibold">Rain chance</th>
              </tr>
            </thead>
            <tbody>
              {trip.days.map((d) => {
                const w = weather[d.date];
                return (
                  <tr key={d.day} className="border-b border-slate-100">
                    <td className="py-1.5 pr-2 font-medium text-slate-900">
                      Day {d.day} · {format(parseISO(d.date), "EEE d MMM")}
                    </td>
                    <td className="py-1.5 pr-2">{w ? `${weatherMeta(w.code).label}${w.simulated ? " (simulated)" : ""}` : "Not in forecast yet"}</td>
                    <td className="py-1.5 pr-2 tabular-nums">{w ? `${Math.round(w.maxC)}° / ${Math.round(w.minC)}°C` : "—"}</td>
                    <td className="py-1.5 tabular-nums">{w ? `${w.rainChance}%${isRainy(w) ? " · carry rain gear" : ""}` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <p className="mt-1.5 text-[11px] text-slate-400">Forecast by Open-Meteo. Hill weather changes fast; check again on the day.</p>
      </Section>

      {/* ---------- Day by day ---------- */}
      <Section title="Day-by-day itinerary">
        <div className="space-y-6">
          {trip.days.map((d) => {
            const s = schedule(d, trip);
            const color = dayColor(d.day);
            const w = weather[d.date];
            return (
              <div key={d.day} className="overflow-hidden rounded-2xl border border-slate-200">
                <div className="flex items-start gap-3 bg-slate-50 px-4 py-3 [break-after:avoid]">
                  <span className={cn("flex size-11 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br text-white", color.gradient)}>
                    <span className="text-[8px] font-semibold tracking-wider uppercase">Day</span>
                    <span className="font-heading text-lg leading-none font-bold">{d.day}</span>
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">{format(parseISO(d.date), "EEEE, d MMMM yyyy")}</p>
                    <h3 className="font-heading text-base font-bold text-slate-900">{d.title}</h3>
                    <p className="text-xs text-slate-600">
                      {s.rows.length} {s.rows.length === 1 ? "stop" : "stops"}
                      {s.rows.length > 0 && ` · about ${formatDuration(Math.round(s.totalMins / 15) * 15)} including driving`}
                      {w && ` · ${weatherMeta(w.code).label}, ${Math.round(w.maxC)}°/${Math.round(w.minC)}°C, rain ${w.rainChance}%${w.simulated ? " (simulated)" : ""}`}
                    </p>
                  </div>
                </div>

                {s.rows.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-slate-600">A free day: rest, wander the town at your own pace.</p>
                ) : (
                  <ol className="divide-y divide-slate-100">
                    <li className="px-4 py-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900 tabular-nums">{clock(s.start)}</span> ·{" "}
                      {s.sunrise
                        ? `Leave ${input.destination} in the dark for the sunrise. Carry a torch and your warmest layer.`
                        : s.kind === "arrival"
                          ? `After you reach ${input.destination} and check in, set out from your stay.`
                          : `Set out from your stay in ${input.destination}.`}
                    </li>
                    {s.rows.map((r, i) => (
                      <li key={r.place.id} className="break-inside-avoid px-4 py-3">
                        <div className="flex gap-3">
                          <div className="w-[4.75rem] shrink-0 text-right whitespace-nowrap">
                            <p className="text-sm font-bold text-slate-900 tabular-nums">{clock(r.arrive)}</p>
                            <p className="text-[11px] text-slate-500 tabular-nums">to {clock(r.leave)}</p>
                          </div>
                          <span className={cn("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-bold text-white", color.gradient)}>
                            {i + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-slate-900">
                              {r.place.name}
                              {r.place.hiddenGem && <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">Hidden gem</span>}
                            </p>
                            <p className="text-xs text-slate-500">
                              {r.place.town} · {CATEGORY_LABEL[r.place.category]} · {r.place.setting === "indoor" ? "Indoor (rain-safe)" : "Outdoor"} ·{" "}
                              {BEST_TIME[r.place.bestTime]} · {formatDuration(r.place.durationMins)} here
                              {r.drive > 0 && ` · about ${formatDuration(r.drive)} drive to reach`}
                            </p>
                            <p className="mt-1 text-sm text-slate-700">
                              <span className="font-semibold text-teal-700">Why: </span>
                              {r.reason}
                            </p>
                            {!r.reason.includes(r.place.description) && <p className="mt-0.5 text-sm text-slate-600">{r.place.description}</p>}
                            <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
                              <span className="font-medium text-slate-700">
                                {r.place.typicalCost === 0
                                  ? "Free"
                                  : r.place.costType === "spend"
                                    ? `Optional spend about ${formatINR(r.place.typicalCost)} per person (estimate)`
                                    : `${formatINR(r.place.typicalCost)} per person (estimate)`}
                              </span>
                              <a href={googleMapsUrl(r.place)} className="text-sky-700 underline">
                                Map: {r.place.lat.toFixed(4)}, {r.place.lng.toFixed(4)}
                              </a>
                              <span>{PIN[r.place.coordSource]}</span>
                            </p>
                          </div>
                        </div>
                      </li>
                    ))}
                    <li className="px-4 py-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900 tabular-nums">{clock(s.back)}</span> · Back at your stay
                      {s.backDrive > 0 && ` (about ${formatDuration(s.backDrive)} drive)`}
                      {d.restMins > 0 && `, including ${formatDuration(d.restMins)} of extra rest`}.
                      {s.kind === "departure" && " Then head for NJP or Bagdogra; leave plenty of time for the hill road."}
                    </li>
                  </ol>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          Times are suggestions worked out from typical visit lengths and hill driving speeds. Opening hours and roads can change; ask locally.
        </p>
      </Section>

      {/* ---------- Budget ---------- */}
      <Section title="Budget breakdown (estimate)" className="break-before-page">
        <table className="w-full border-collapse text-sm">
          <tbody>
            {budget.categories.map((c) => (
              <tr key={c.id} className="break-inside-avoid border-b border-slate-100 align-top">
                <td className="py-2 pr-3">
                  <p className="font-semibold text-slate-900">{c.label}</p>
                  <p className="text-xs text-slate-500">{c.basis}</p>
                  {c.lines.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
                      {c.lines.map((l) => (
                        <li key={l.label} className="flex justify-between gap-3">
                          <span>{l.label}</span>
                          <span className="tabular-nums">{formatINR(l.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="w-24 py-2 pl-2 text-right font-semibold text-slate-900 tabular-nums">{formatINR(c.amount)}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-slate-300">
              <td className="py-2 font-bold text-slate-900">Estimated total</td>
              <td className="py-2 text-right font-bold text-slate-900 tabular-nums">{formatINR(budget.total)}</td>
            </tr>
            <tr>
              <td className="py-1 text-slate-600">Your budget</td>
              <td className="py-1 text-right text-slate-600 tabular-nums">{formatINR(budget.budget)}</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-2 text-[11px] text-slate-400">
          Every figure comes from a fixed price table in the app, never from the AI. Prices change; check before you pay. No bookings are made
          through YatraAI.
        </p>
      </Section>

      {/* ---------- Rescues ---------- */}
      {trip.rescues.length > 0 && (
        <Section title="Changes made by Trip Rescue">
          <ul className="space-y-2 text-sm">
            {trip.rescues.map((r) => (
              <li key={r.id} className="break-inside-avoid rounded-xl border border-slate-200 px-3 py-2">
                <p className="font-medium text-slate-900">
                  {r.summary}
                  {r.simulated && <span className="ml-1.5 text-xs font-normal text-violet-700">(simulation)</span>}
                </p>
                {r.aiSummary && <p className="mt-0.5 text-slate-600">{r.aiSummary}</p>}
                <p className="text-xs text-slate-400">{format(parseISO(r.acceptedAt), "d MMM yyyy, h:mm a")}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* ---------- Packing ---------- */}
      {trip.packing && (
        <Section title="Packing checklist">
          <div className="columns-1 gap-6 sm:columns-2 print:columns-2">
            {PACK_GROUPS.map((g) => {
              const items = trip.packing!.items.filter((i) => i.group === g);
              if (!items.length) return null;
              return (
                <div key={g} className="mb-4 break-inside-avoid">
                  <h3 className="mb-1 text-xs font-bold tracking-wider text-slate-500 uppercase">{PACK_GROUP_LABEL[g]}</h3>
                  <ul className="space-y-1">
                    {items.map((i) => (
                      <li key={i.id} className="flex gap-2 text-sm">
                        <span className="font-mono text-base leading-5 text-slate-700" aria-hidden>
                          {i.done ? "☑" : "☐"}
                        </span>
                        <span>
                          <span className="font-medium text-slate-900">{i.name}</span>
                          <span className="block text-xs text-slate-500">{i.reason}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {/* ---------- Safety ---------- */}
      <Section title="Safety and useful numbers">
        <div className="grid grid-cols-2 gap-2">
          {EMERGENCY_NUMBERS.map((n) => (
            <div key={n.number} className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2">
              <p className="font-heading text-2xl font-bold text-rose-700 tabular-nums">{n.number}</p>
              <p className="text-xs text-rose-900">{n.label} (India)</p>
            </div>
          ))}
        </div>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
          {SAFETY_TIPS.map((t) => (
            <li key={t}>{t}</li>
          ))}
          <li>Keep a copy of this plan on your phone and one on paper; it works without a signal.</li>
        </ul>
        <p className="mt-3 text-[11px] text-slate-400">
          Map data © OpenStreetMap contributors · Weather by Open-Meteo · Place photos and facts from Wikimedia Commons and Wikipedia.
        </p>
      </Section>

      {/* ---------- Closing page ---------- */}
      <section className="mt-10 break-before-page">
        <div className="relative h-56 overflow-hidden rounded-2xl bg-gradient-to-b from-[oklch(0.22_0.06_270)] to-[oklch(0.3_0.07_235)]">
          <TrailStory still={TRAIL_CAMP_MOMENT} caption={false} className="absolute inset-0" />
        </div>
        <div className="mx-auto mt-8 max-w-xl text-center">
          <p className="text-xs font-semibold tracking-[0.2em] text-teal-700 uppercase">Before you go</p>
          <div className="mt-4 space-y-3 font-heading text-lg leading-relaxed text-slate-700 italic">
            <p>&ldquo;The hills reward the ones who slow down. Leave early, walk a little further, and wait for the clouds to open.&rdquo;</p>
            <p>
              &ldquo;Plans will change: a road closes, the rain arrives, a stranger points you to a better café. That isn&rsquo;t the trip going
              wrong. That is the trip happening.&rdquo;
            </p>
            <p>&ldquo;Talk to the people who live here, taste something new, and carry home more stories than souvenirs.&rdquo;</p>
            <p>&ldquo;Travel light, travel kind, and leave every trail as beautiful as you found it.&rdquo;</p>
          </div>
          <p className="mt-8 bg-gradient-to-r from-teal-600 via-sky-600 to-violet-600 bg-clip-text font-heading text-4xl font-extrabold text-transparent">
            Happy journey, {group}!
          </p>
          <p className="mt-3 text-base text-slate-600">
            May your tea be hot, your roads be clear, and the snow peaks show themselves at sunrise.
          </p>
          <p className="mt-4 text-lg font-semibold text-slate-800">Shubh Yatra · शुभ यात्रा · শুভ যাত্রা · Tashi Delek</p>
          <p className="mt-6 text-sm text-slate-500">With warm wishes from the YatraAI team</p>
        </div>
      </section>
    </article>
  );
}
