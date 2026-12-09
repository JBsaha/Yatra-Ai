import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
  type LucideIcon,
} from "lucide-react";

/** WMO weather codes, as used by Open-Meteo, grouped into what a traveller cares about. */
export function weatherMeta(code: number): { label: string; icon: LucideIcon; tone: string } {
  if (code <= 1) return { label: code === 0 ? "Clear" : "Mostly clear", icon: Sun, tone: "from-amber-300 to-orange-400" };
  if (code === 2) return { label: "Partly cloudy", icon: CloudSun, tone: "from-sky-300 to-amber-300" };
  if (code === 3) return { label: "Overcast", icon: Cloud, tone: "from-slate-300 to-slate-500" };
  if (code === 45 || code === 48) return { label: "Fog", icon: CloudFog, tone: "from-slate-300 to-slate-400" };
  if (code >= 51 && code <= 57) return { label: "Drizzle", icon: CloudDrizzle, tone: "from-sky-300 to-sky-500" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82))
    return { label: code >= 65 || code === 82 ? "Heavy rain" : "Rain", icon: CloudRain, tone: "from-sky-400 to-indigo-500" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: "Snow", icon: CloudSnow, tone: "from-sky-100 to-sky-300" };
  if (code >= 95) return { label: "Thunderstorm", icon: CloudLightning, tone: "from-indigo-500 to-violet-600" };
  return { label: "Mixed", icon: CloudSun, tone: "from-sky-300 to-slate-400" };
}
