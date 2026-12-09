import Link from "next/link";
import { Phone } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { EMERGENCY_NUMBERS } from "@/config/safety";

export function SiteFooter() {
  return (
    <footer className="no-print mt-16 border-t bg-background/65 pb-24 backdrop-blur-[2px] md:pb-0">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <LogoMark className="size-7" />
            <span className="font-heading font-bold">YatraAI</span>
          </div>
          <p className="max-w-sm text-sm text-muted-foreground">
            Budget trip planning for the Darjeeling hills. All costs are estimates calculated from a
            fixed price table; check prices locally before you pay.
          </p>
        </div>
        <div>
          <h2 className="mb-3 font-sans text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            App
          </h2>
          <ul className="space-y-2 text-sm">
            <li><Link className="hover:text-primary" href="/planner">Plan a trip</Link></li>
            <li><Link className="hover:text-primary" href="/explore">Hidden gems</Link></li>
            <li><Link className="hover:text-primary" href="/trips">My trips</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 font-sans text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Emergency (India)
          </h2>
          <ul className="space-y-2 text-sm">
            {EMERGENCY_NUMBERS.map((n) => (
              <li key={n.number}>
                <a
                  href={`tel:${n.number}`}
                  className="inline-flex items-center gap-2 hover:text-primary"
                >
                  <Phone className="size-3.5" />
                  <span className="font-semibold tabular">{n.number}</span>
                  <span className="text-muted-foreground">{n.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-muted-foreground sm:px-6">
          Map data © OpenStreetMap contributors · Weather by Open-Meteo · No bookings are made
          through this app.
        </p>
      </div>
    </footer>
  );
}
