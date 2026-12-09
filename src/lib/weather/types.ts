import { z } from "zod";

export const WeatherRequestSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
});
export type WeatherRequest = z.infer<typeof WeatherRequestSchema>;

export type DayWeather = {
  date: string;
  /** WMO weather code */
  code: number;
  maxC: number;
  minC: number;
  /** 0–100 */
  rainChance: number;
  rainMm: number;
  /** true only for "Simulate rain" overrides; never from the API */
  simulated?: boolean;
};

export type WeatherResponse = {
  /** forecast days that fall inside the trip; days outside the 16-day window are simply missing */
  days: DayWeather[];
  /** first and last date Open-Meteo can forecast today */
  windowStart: string;
  windowEnd: string;
};

/** Rain is worth warning about. */
export function isRainy(w: DayWeather): boolean {
  return w.rainChance >= 60 || w.rainMm >= 5 || (w.code >= 61 && w.code <= 67) || (w.code >= 80 && w.code <= 82) || w.code >= 95;
}

/** What "Simulate rain" puts on a day. */
export function simulatedRain(date: string, base?: DayWeather): DayWeather {
  return {
    date,
    code: 65,
    maxC: base?.maxC ?? 14,
    minC: base?.minC ?? 8,
    rainChance: 90,
    rainMm: 28,
    simulated: true,
  };
}
