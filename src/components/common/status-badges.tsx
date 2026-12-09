import { CloudOff, Database, FlaskConical, Calculator, ShieldQuestion } from "lucide-react";
import { cn } from "@/lib/utils";

const base =
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-none whitespace-nowrap";

/** Every ₹ figure computed from the price table carries this. */
export function EstimateBadge({ className }: { className?: string }) {
  return (
    <span className={cn(base, "border-info/30 bg-info/10 text-info", className)} title="Calculated in code from the price table">
      <Calculator className="size-3" /> Estimate
    </span>
  );
}

/** Shown whenever the AI or map service failed and saved sample data is on screen. */
export function SampleDataBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(base, "border-warning/40 bg-warning/15 text-warning-foreground dark:text-warning", className)}
      title="A live service failed, so saved sample data is shown"
    >
      <Database className="size-3" /> Sample data
    </span>
  );
}

/** Anything triggered by "Simulate rain" or other demo switches. */
export function SimulationBadge({ className }: { className?: string }) {
  return (
    <span className={cn(base, "border-chart-4/40 bg-chart-4/10 text-chart-4", className)} title="Simulated, not a real forecast">
      <FlaskConical className="size-3" /> Simulation
    </span>
  );
}

export function WeatherUnavailableBadge({ className }: { className?: string }) {
  return (
    <span className={cn(base, "border-border bg-muted text-muted-foreground", className)}>
      <CloudOff className="size-3" /> Weather unavailable
    </span>
  );
}

/** Place data not yet checked by a person. */
export function UnverifiedBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(base, "border-border bg-transparent font-medium text-muted-foreground", className)}
      title="Not yet checked by a person against an official source"
    >
      <ShieldQuestion className="size-3" /> Unverified
    </span>
  );
}
