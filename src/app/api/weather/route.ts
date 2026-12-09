import { addDays, format } from "date-fns";
import { z } from "zod";
import { WeatherRequestSchema, type WeatherResponse } from "@/lib/weather/types";

/**
 * POST /api/weather { lat, lng, startDate, endDate } -> WeatherResponse
 * Daily forecast from Open-Meteo (no key needed). Only the part of the trip inside
 * Open-Meteo's 16-day window is asked for. On failure: 502, and the UI shows "Weather unavailable".
 */
const FORECAST_DAYS = 16;
const TTL_MS = 30 * 60 * 1000;
const cache = new Map<string, { at: number; value: WeatherResponse }>();

const OpenMeteoSchema = z.object({
  daily: z.object({
    time: z.array(z.string()),
    weather_code: z.array(z.number().nullable()),
    temperature_2m_max: z.array(z.number().nullable()),
    temperature_2m_min: z.array(z.number().nullable()),
    precipitation_probability_max: z.array(z.number().nullable()),
    precipitation_sum: z.array(z.number().nullable()),
  }),
});

/** Today's date in India, yyyy-mm-dd. */
function todayIST(): Date {
  const now = new Date();
  return new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60_000);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be JSON" }, { status: 400 });
  }
  const parsed = WeatherRequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid weather request" }, { status: 400 });
  const { lat, lng, startDate, endDate } = parsed.data;

  const today = todayIST();
  const windowStart = format(today, "yyyy-MM-dd");
  const windowEnd = format(addDays(today, FORECAST_DAYS - 1), "yyyy-MM-dd");
  // ISO dates compare correctly as strings.
  const from = startDate > windowStart ? startDate : windowStart;
  const to = endDate < windowEnd ? endDate : windowEnd;
  if (from > to) return Response.json({ days: [], windowStart, windowEnd } satisfies WeatherResponse);

  const key = `${lat.toFixed(3)},${lng.toFixed(3)},${from},${to}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return Response.json(hit.value);

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lng.toFixed(4));
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum",
  );
  url.searchParams.set("timezone", "Asia/Kolkata");
  url.searchParams.set("start_date", from);
  url.searchParams.set("end_date", to);

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6_000), cache: "no-store" });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const { daily: d } = OpenMeteoSchema.parse(await res.json());
    const value: WeatherResponse = {
      windowStart,
      windowEnd,
      days: d.time.flatMap((date, i) => {
        const code = d.weather_code[i];
        const maxC = d.temperature_2m_max[i];
        const minC = d.temperature_2m_min[i];
        if (code == null || maxC == null || minC == null) return [];
        return [
          {
            date,
            code,
            maxC: Math.round(maxC),
            minC: Math.round(minC),
            rainChance: d.precipitation_probability_max[i] ?? 0,
            rainMm: Math.round((d.precipitation_sum[i] ?? 0) * 10) / 10,
          },
        ];
      }),
    };
    cache.set(key, { at: Date.now(), value });
    return Response.json(value);
  } catch (e) {
    console.warn("[weather] Open-Meteo failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Weather unavailable" }, { status: 502 });
  }
}
