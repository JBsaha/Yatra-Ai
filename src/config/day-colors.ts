/**
 * One colour per day, shared by the itinerary (badges, stop numbers) and the map (route lines,
 * markers) so a day looks the same everywhere. Class strings are literal so Tailwind keeps them.
 */
export const DAY_COLORS = [
  { gradient: "from-teal-400 to-sky-500", ring: "ring-teal-400/30", hex: "#0d9488" },
  { gradient: "from-violet-500 to-fuchsia-500", ring: "ring-violet-500/30", hex: "#7c3aed" },
  { gradient: "from-amber-400 to-rose-500", ring: "ring-amber-400/30", hex: "#e11d48" },
  { gradient: "from-sky-400 to-indigo-500", ring: "ring-sky-400/30", hex: "#2563eb" },
  { gradient: "from-emerald-400 to-teal-600", ring: "ring-emerald-400/30", hex: "#059669" },
  { gradient: "from-rose-400 to-orange-400", ring: "ring-rose-400/30", hex: "#ea580c" },
  { gradient: "from-indigo-500 to-violet-600", ring: "ring-indigo-500/30", hex: "#4f46e5" },
] as const;

export function dayColor(day: number) {
  return DAY_COLORS[(day - 1) % DAY_COLORS.length];
}
