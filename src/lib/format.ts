const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** ₹1,23,456 — Indian digit grouping, no paise. */
export function formatINR(amount: number): string {
  return inr.format(Math.round(amount));
}

/** "+₹120" / "−₹120" for cost differences. Uses a real minus sign. */
export function formatINRDelta(amount: number): string {
  const r = Math.round(amount);
  if (r === 0) return "₹0";
  return `${r > 0 ? "+" : "−"}${inr.format(Math.abs(r))}`;
}

export function formatDuration(mins: number): string {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function formatKm(km: number): string {
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}
