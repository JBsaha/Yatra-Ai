import { Cpu, Sparkles } from "lucide-react";
import type { PlanSource } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SampleDataBadge } from "./status-badges";

const base =
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-none whitespace-nowrap";

/** Says honestly who produced a plan or a day. */
export function PlanSourceBadge({ source, className }: { source: PlanSource; className?: string }) {
  if (source === "sample") return <SampleDataBadge className={className} />;
  if (source === "ai")
    return (
      <span className={cn(base, "border-primary/30 bg-primary/10 text-primary", className)} title="Planned by Gemini from the listed places, then checked in code">
        <Sparkles className="size-3" /> AI plan
      </span>
    );
  return (
    <span
      className={cn(base, "border-border bg-muted text-muted-foreground", className)}
      title="The AI was unavailable or its answer failed validation, so the rule-based planner built this"
    >
      <Cpu className="size-3" /> Rule-based plan
    </span>
  );
}
