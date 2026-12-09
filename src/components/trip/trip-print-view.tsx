"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, FileDown, Info, MapPinOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/common/states";
import { useTrip } from "@/lib/storage/use-trips";
import { simulatedRain, type DayWeather } from "@/lib/weather/types";
import { useWeather } from "@/lib/weather/use-weather";
import { TripPrintout } from "./trip-printout";

export function TripPrintSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Preparing your trip document">
      <div className="mx-auto h-16 max-w-[210mm] rounded-2xl skeleton-shimmer" />
      <div className="mx-auto h-[60vh] max-w-[210mm] rounded-2xl skeleton-shimmer" />
    </div>
  );
}

/** The printable trip, with a toolbar that only shows on screen. */
export function TripPrintView({ id }: { id: string }) {
  const { status, trip, error } = useTrip(id);
  const params = useSearchParams();
  const [preparedAt] = useState(() => new Date());
  const weather = useWeather(trip?.input.destination ?? "Darjeeling", trip?.input.startDate ?? "", trip?.input.endDate ?? "");
  // Days the planner marked "Simulate rain" on the trip page travel along as ?sim=1,3
  const simDays = useMemo(
    () => (params.get("sim") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0),
    [params],
  );
  const effective = useMemo(() => {
    const out: Record<string, DayWeather> = weather.status === "ok" ? { ...weather.byDate } : {};
    for (const d of trip?.days ?? []) if (simDays.includes(d.day)) out[d.date] = simulatedRain(d.date, out[d.date]);
    return out;
  }, [weather, simDays, trip?.days]);

  // The browser names the PDF after the page title, so set it for the print and put it back after.
  useEffect(() => {
    if (!trip) return;
    let before = "";
    const set = () => {
      before = document.title;
      document.title = `${trip.name} - YatraAI trip plan`;
    };
    const reset = () => {
      if (before) document.title = before;
    };
    window.addEventListener("beforeprint", set);
    window.addEventListener("afterprint", reset);
    return () => {
      window.removeEventListener("beforeprint", set);
      window.removeEventListener("afterprint", reset);
    };
  }, [trip]);

  if (status === "loading") return <TripPrintSkeleton />;
  if (status === "error") return <ErrorState title="Couldn't open this trip" description={error} />;
  if (status === "missing" || !trip)
    return (
      <EmptyState
        icon={MapPinOff}
        title="Trip not found"
        description="It may have been deleted, or it was saved on another device."
        action={
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/trips">My trips</Link>
          </Button>
        }
      />
    );

  return (
    <div className="space-y-5 print:space-y-0">
      <div className="no-print glass-panel mx-auto flex max-w-[210mm] flex-col gap-3 rounded-2xl border p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <Button asChild variant="ghost" className="w-fit rounded-full">
          <Link href={`/trip/${trip.id}`}>
            <ArrowLeft data-icon="inline-start" /> Back to trip
          </Link>
        </Button>
        <p className="flex items-start gap-2 text-xs text-muted-foreground sm:max-w-xs">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>
            In the print window, choose <span className="font-semibold text-foreground">Save as PDF</span> as the destination. The file
            works offline.
          </span>
        </p>
        <Button
          onClick={() => window.print()}
          disabled={weather.status === "loading"}
          className="shine h-11 rounded-full bg-gradient-to-r from-teal via-sky-400 to-violet-500 px-5 text-navy shadow-lg shadow-sky-500/30 hover:opacity-95"
        >
          <FileDown data-icon="inline-start" />
          {weather.status === "loading" ? "Adding the forecast…" : "Save as PDF"}
        </Button>
      </div>
      <TripPrintout trip={trip} weather={effective} preparedAt={preparedAt} />
    </div>
  );
}
