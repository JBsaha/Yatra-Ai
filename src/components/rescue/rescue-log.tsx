import { format, parseISO } from "date-fns";
import { CloudRain, Construction, History, Sparkles, TrendingDown } from "lucide-react";
import { SimulationBadge } from "@/components/common/status-badges";
import type { RescueRecord, RescueTrigger } from "@/lib/types";
import { cn } from "@/lib/utils";

const META: Record<RescueTrigger, { icon: typeof CloudRain; tone: string }> = {
  rain: { icon: CloudRain, tone: "from-sky-400 to-indigo-500" },
  "road-blocked": { icon: Construction, tone: "from-amber-400 to-orange-500" },
  "budget-cut": { icon: TrendingDown, tone: "from-rose-400 to-fuchsia-500" },
};

/** Append-only history of rescues the user accepted. */
export function RescueLog({ rescues }: { rescues: RescueRecord[] }) {
  if (!rescues.length) return null;
  return (
    <section aria-labelledby="rescue-log-title" className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
      <h3 id="rescue-log-title" className="flex items-center gap-2 font-heading text-lg font-semibold">
        <History className="size-5 text-primary" /> Rescue log
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary tabular">{rescues.length}</span>
      </h3>
      <ol className="mt-4 space-y-3">
        {[...rescues].reverse().map((r) => {
          const m = META[r.trigger];
          return (
            <li key={r.id} className="flex gap-3">
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm", m.tone)}>
                <m.icon className="size-4.5" />
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {r.summary}
                  {r.simulated && <SimulationBadge />}
                </p>
                {r.aiSummary && (
                  <p className="mt-1 flex gap-1.5 text-sm text-muted-foreground">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-violet-500" aria-label="AI summary" />
                    <span>{r.aiSummary}</span>
                  </p>
                )}
                <p className="text-xs text-muted-foreground">{format(parseISO(r.acceptedAt), "d MMM, h:mm a")}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
