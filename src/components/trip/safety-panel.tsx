import { LifeBuoy, Phone } from "lucide-react";
import { EMERGENCY_NUMBERS } from "@/config/safety";

export const SAFETY_TIPS = [
  "Hill roads can close after heavy rain or landslides. Check with your driver before setting out.",
  "Mornings are cold at altitude, even in summer. Carry a warm layer.",
  "Mobile signal is patchy between towns. Save this plan as a PDF before you leave.",
  "Keep some cash: small shops and shared jeeps may not take cards.",
];

export function SafetyPanel() {
  return (
    <section aria-labelledby="safety-title" className="rounded-3xl border bg-card p-5 shadow-soft">
      <h2 id="safety-title" className="flex items-center gap-2 font-heading text-lg font-semibold">
        <LifeBuoy className="size-5 text-primary" /> Safety
      </h2>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {EMERGENCY_NUMBERS.map((n) => (
          <a
            key={n.number}
            href={`tel:${n.number}`}
            className="group flex flex-col rounded-2xl border bg-background p-3 transition-colors hover:border-destructive/40 hover:bg-destructive/5"
          >
            <span className="flex items-center gap-1.5 font-heading text-2xl font-bold tabular">
              <Phone className="size-4 text-destructive" /> {n.number}
            </span>
            <span className="text-xs text-muted-foreground">{n.label}</span>
          </a>
        ))}
      </div>
      <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
        {SAFETY_TIPS.map((t) => (
          <li key={t} className="flex gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
            {t}
          </li>
        ))}
      </ul>
    </section>
  );
}
