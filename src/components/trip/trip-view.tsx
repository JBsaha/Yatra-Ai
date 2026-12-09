"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  AlertTriangle,
  ArrowLeft,
  Backpack,
  CalendarDays,
  CheckCircle2,
  CircleGauge,
  FileDown,
  LifeBuoy,
  ListOrdered,
  Map as MapIcon,
  MapPinOff,
  MapPinned,
  Plus,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BudgetTab, budgetStatusText } from "@/components/budget/budget-tab";
import { estimateBudget, type BudgetBreakdown } from "@/lib/budget/estimate";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState } from "@/components/common/states";
import { PlanSourceBadge } from "@/components/common/plan-source-badge";
import { MountainScene } from "@/components/brand/mountain-scene";
import { ORIGINS } from "@/config/prices";
import { formatINR } from "@/lib/format";
import { requestDay } from "@/lib/planner/client";
import { getTripRepository } from "@/lib/storage";
import { useTrip } from "@/lib/storage/use-trips";
import type { DayPlan, Trip } from "@/lib/types";
import { getPlace, TOWN_PHOTO } from "@/lib/places";
import { CoverPhoto, PhotoCredit } from "@/components/common/cover-photo";
import { simulatedRain, type DayWeather } from "@/lib/weather/types";
import { useWeather } from "@/lib/weather/use-weather";
import { MapTab } from "@/components/map/map-tab";
import { RescueDialog, type RescueStart } from "@/components/rescue/rescue-dialog";
import { RescueLog } from "@/components/rescue/rescue-log";
import { applyRescue, type RescuePlan } from "@/lib/rescue/engine";
import { WeatherPanel } from "@/components/weather/weather-panel";
import { DayCard } from "./day-card";
import { PackTab } from "./pack-tab";
import { SafetyPanel } from "./safety-panel";

export function TripViewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading trip">
      <div className="h-44 rounded-3xl skeleton-shimmer" />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div className="h-56 rounded-3xl skeleton-shimmer" />
          <div className="h-56 rounded-3xl skeleton-shimmer" />
        </div>
        <div className="h-72 rounded-3xl skeleton-shimmer" />
      </div>
    </div>
  );
}

function BudgetChip({ b, onClick }: { b: BudgetBreakdown; onClick: () => void }) {
  const over = b.status === "over";
  const Icon = over ? AlertTriangle : b.status === "tight" ? CircleGauge : CheckCircle2;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "no-print inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-teal/50",
        over
          ? "border-[oklch(0.7_0.17_20/0.5)] bg-[oklch(0.7_0.17_20/0.18)] text-[oklch(0.85_0.1_20)] hover:bg-[oklch(0.7_0.17_20/0.28)]"
          : "border-teal/40 bg-teal/15 text-teal hover:bg-teal/25",
      )}
    >
      <Icon className="size-3.5" />
      <span className="tabular">
        Est. {formatINR(b.total)} · {budgetStatusText(b)}
      </span>
    </button>
  );
}

function TripHeader({
  trip,
  budget,
  onOpenBudget,
  onRescue,
  printHref,
}: {
  trip: Trip;
  budget: BudgetBreakdown;
  onOpenBudget: () => void;
  onRescue: () => void;
  printHref: string;
}) {
  const origin = ORIGINS.find((o) => o.id === trip.input.originId)?.name ?? trip.input.originId;
  const start = parseISO(trip.input.startDate);
  const end = parseISO(trip.input.endDate);
  const cover = TOWN_PHOTO[trip.input.destination];
  return (
    <header className="surface-navy relative animate-pop-in overflow-clip rounded-3xl">
      {/* Cover photo of the base town, darkened on the text side so the details stay readable */}
      <CoverPhoto
        photo={cover}
        alt={`${trip.input.destination}, West Bengal`}
        width={1280}
        priority
        sizes="(min-width: 1280px) 1200px, 100vw"
        className="no-print"
      />
      <div
        className="no-print absolute inset-0 bg-gradient-to-r from-navy/90 via-navy/55 to-navy/0"
        aria-hidden
      />
      <div className="no-print absolute inset-0 bg-gradient-to-t from-navy/80 via-transparent to-navy/25" aria-hidden />
      <div className="aurora-orb top-[-60%] left-[-10%] size-96 bg-teal/20" aria-hidden />
      <div className="aurora-orb top-[-40%] right-[-8%] size-80 bg-violet-500/15 [animation-delay:-8s]" aria-hidden />
      <MountainScene className="absolute inset-x-0 bottom-0 h-28 w-full opacity-60" />
      <PhotoCredit photo={cover} className="no-print absolute top-4 right-4 z-10 max-w-[45%] sm:top-6 sm:right-6" />
      <div className="relative px-5 pt-5 pb-16 sm:px-8 sm:pt-7 sm:pb-20">
        <Link
          href="/trips"
          className="no-print inline-flex items-center gap-1.5 rounded-full text-sm text-navy-muted outline-none hover:text-navy-foreground focus-visible:ring-3 focus-visible:ring-teal/50"
        >
          <ArrowLeft className="size-4" /> My trips
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <PlanSourceBadge source={trip.source} className={trip.source === "ai" ? "border-teal/40 bg-teal/15 text-teal" : undefined} />
          <BudgetChip b={budget} onClick={onOpenBudget} />
        </div>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{trip.name}</h1>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-navy-muted">
          <li className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-4 text-teal" />
            {format(start, "d MMM")} – {format(end, "d MMM yyyy")}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Users className="size-4 text-teal" />
            {trip.input.travellers} {trip.input.travellers === 1 ? "traveller" : "travellers"}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Wallet className="size-4 text-teal" />
            <span className="tabular">Budget {formatINR(trip.input.budget)}</span>
          </li>
          <li className="inline-flex items-center gap-1.5">
            <MapPinned className="size-4 text-teal" /> From {origin}
          </li>
        </ul>
        <div className="no-print mt-5 flex flex-wrap gap-2">
          <Button
            onClick={onRescue}
            className="shine h-11 rounded-full bg-gradient-to-r from-teal via-sky-400 to-violet-500 px-5 text-navy shadow-lg shadow-sky-500/30 hover:opacity-95"
          >
            <LifeBuoy data-icon="inline-start" /> Rescue my trip
            {trip.rescues.length > 0 && (
              <span className="ml-1 rounded-full bg-navy/15 px-1.5 text-xs font-bold tabular">{trip.rescues.length}</span>
            )}
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-11 rounded-full border-white/30 bg-white/10 px-5 text-navy-foreground backdrop-blur hover:bg-white/20 hover:text-navy-foreground"
          >
            <Link href={printHref}>
              <FileDown data-icon="inline-start" /> Save as PDF
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

type TabId = "itinerary" | "map" | "budget" | "pack";

const TABS: { id: TabId; label: string; icon: typeof ListOrdered }[] = [
  { id: "itinerary", label: "Itinerary", icon: ListOrdered },
  { id: "map", label: "Map", icon: MapIcon },
  { id: "budget", label: "Budget", icon: Wallet },
  { id: "pack", label: "Pack", icon: Backpack },
];

export function TripView({ id }: { id: string }) {
  const { status, trip, error, save } = useTrip(id);
  const [busyDay, setBusyDay] = useState<number | null>(null);
  const [highlight, setHighlight] = useState<Record<number, string[]>>({});
  const [tab, setTab] = useState<TabId>("itinerary");
  const [simDays, setSimDays] = useState<number[]>([]);
  const [rescue, setRescue] = useState<RescueStart>(null);
  const budget = useMemo(() => (trip ? estimateBudget(trip) : null), [trip]);
  const weather = useWeather(
    trip?.input.destination ?? "Darjeeling",
    trip?.input.startDate ?? "",
    trip?.input.endDate ?? "",
  );
  /** Forecast by date, with "Simulate rain" applied on top. */
  const effectiveWeather = useMemo(() => {
    const out: Record<string, DayWeather> = weather.status === "ok" ? { ...weather.byDate } : {};
    for (const d of trip?.days ?? []) {
      if (simDays.includes(d.day)) out[d.date] = simulatedRain(d.date, out[d.date]);
    }
    return out;
  }, [weather, simDays, trip?.days]);

  if (status === "loading") return <TripViewSkeleton />;
  if (status === "error") return <ErrorState title="Couldn't open this trip" description={error} />;
  if (status === "missing" || !trip || !budget)
    return (
      <EmptyState
        icon={MapPinOff}
        title="Trip not found"
        description="It may have been deleted, or it was saved on another device."
        action={
          <>
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/trips">My trips</Link>
            </Button>
            <Button asChild className="rounded-full">
              <Link href="/planner">
                <Plus data-icon="inline-start" /> Plan a new trip
              </Link>
            </Button>
          </>
        }
      />
    );

  const regenerate = async (dayNum: number) => {
    const before = trip.days.find((d) => d.day === dayNum);
    if (!before) return;
    const excludeIds = trip.days.filter((d) => d.day !== dayNum).flatMap((d) => d.stops.map((s) => s.placeId));
    const currentIds = before.stops.map((s) => s.placeId);
    setBusyDay(dayNum);
    setHighlight({});
    const res = await requestDay(trip.input, dayNum, excludeIds, currentIds);

    // Re-read so we only ever replace this one day, even if something else changed meanwhile.
    const latest = (await getTripRepository().get(trip.id)) ?? trip;
    const replaceDay = (t: Trip, d: DayPlan): Trip => ({ ...t, days: t.days.map((x) => (x.day === dayNum ? d : x)) });
    try {
      await save(replaceDay(latest, res.day));
    } catch {
      setBusyDay(null);
      toast.error("Couldn't save the new day to your account");
      return;
    }
    setBusyDay(null);
    const newIds = res.day.stops.map((s) => s.placeId).filter((pid) => !currentIds.includes(pid));
    setHighlight({ [dayNum]: newIds });

    const description =
      res.source === "ai"
        ? `${newIds.length} new ${newIds.length === 1 ? "stop" : "stops"}. Other days are unchanged.`
        : res.notice;
    toast.success(`Day ${dayNum} re-planned`, {
      description,
      duration: 10_000,
      action: {
        label: "Undo",
        onClick: async () => {
          const now = (await getTripRepository().get(trip.id)) ?? trip;
          await save(replaceDay(now, before));
          setHighlight({});
          toast(`Day ${dayNum} restored`);
        },
      },
    });
  };

  const removeStop = async (dayNum: number, placeId: string) => {
    const latest = (await getTripRepository().get(trip.id)) ?? trip;
    const before = latest.days.find((d) => d.day === dayNum);
    if (!before) return;
    const name = getPlace(placeId)?.name ?? "Stop";
    const setStops = (t: Trip, stops: DayPlan["stops"]): Trip => ({
      ...t,
      days: t.days.map((d) => (d.day === dayNum ? { ...d, stops } : d)),
    });
    try {
      await save(setStops(latest, before.stops.filter((s) => s.placeId !== placeId)));
    } catch {
      toast.error("Couldn't save the change to your account");
      return;
    }
    setHighlight({});
    toast.success(`Removed ${name} from Day ${dayNum}`, {
      description: "Routes, drive times and the budget have been updated.",
      duration: 8_000,
      action: {
        label: "Undo",
        onClick: async () => {
          const now = (await getTripRepository().get(trip.id)) ?? trip;
          await save(setStops(now, before.stops));
          toast(`${name} is back on Day ${dayNum}`);
        },
      },
    });
  };

  const acceptRescue = async (plan: RescuePlan, aiSummary?: string) => {
    // Apply exactly what the preview showed.
    const next = applyRescue(plan, { aiSummary });
    try {
      await save(next);
    } catch (e) {
      toast.error("Couldn't save the rescued plan", { description: e instanceof Error ? e.message : undefined });
      return;
    }
    setRescue(null);
    const newIds: Record<number, string[]> = {};
    for (const c of plan.changes) if (c.kind === "swap") (newIds[c.day] ??= []).push(c.to.id);
    setHighlight(newIds);
    const firstDay = plan.changes.find((c) => c.kind !== "setting") as { day: number } | undefined;
    if (plan.trigger === "budget-cut") setTab("budget");
    else if (firstDay) openDay(firstDay.day);
    toast.success("Trip rescued", {
      description: plan.summary,
      duration: 10_000,
      action: {
        label: "Undo",
        onClick: async () => {
          await save(plan.before);
          setHighlight({});
          toast("Rescue undone");
        },
      },
    });
  };

  const toggleSim = (dayNum: number) => {
    const on = !simDays.includes(dayNum);
    setSimDays((prev) => (on ? [...prev, dayNum].sort((a, b) => a - b) : prev.filter((d) => d !== dayNum)));
    if (on) {
      toast(`Simulating heavy rain on Day ${dayNum}`, {
        description: "Simulation only. The real forecast is unchanged.",
        action: { label: "See day", onClick: () => openDay(dayNum) },
      });
    }
  };

  const openDay = (dayNum: number) => {
    setTab("itinerary");
    requestAnimationFrame(() =>
      document.getElementById(`day-${dayNum}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  return (
    <div className="space-y-6">
      <TripHeader
        trip={trip}
        budget={budget}
        onOpenBudget={() => {
          setTab("budget");
          document.getElementById("trip-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
        onRescue={() => setRescue({ trigger: "rain" })}
        printHref={`/trip/${trip.id}/print${simDays.length ? `?sim=${simDays.join(",")}` : ""}`}
      />
      <RescueDialog trip={trip} weather={effectiveWeather} start={rescue} onClose={() => setRescue(null)} onApply={acceptRescue} />
      <Tabs id="trip-tabs" value={tab} onValueChange={(v) => setTab(v as TabId)} className="scroll-mt-20 gap-5">
        <TabsList className="no-print sticky top-[4.25rem] z-30 h-auto! w-full justify-start gap-1 rounded-[1.25rem] border bg-background/85 p-1 shadow-sm backdrop-blur-xl sm:w-fit sm:rounded-full">
          {TABS.map(({ id: tabId, label, icon: Icon }) => (
            <TabsTrigger
              key={tabId}
              value={tabId}
              className="relative h-12 flex-1 flex-col gap-0.5 rounded-2xl px-1.5 text-[11px] data-active:bg-primary! data-active:text-primary-foreground! data-active:shadow-sm sm:h-9 sm:flex-none sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-4 sm:text-sm"
            >
              <Icon /> {label}
              {tabId === "budget" && budget.status === "over" && (
                <span className="absolute top-1.5 right-[calc(50%-1.1rem)] size-2 rounded-full bg-destructive sm:static" aria-label="over budget" />
              )}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
          <div className="min-w-0">
            <TabsContent value="itinerary" className="animate-fade-up">
              <section aria-labelledby="itinerary-title" className="stagger space-y-4">
                <div>
                  <h2 id="itinerary-title" className="text-2xl font-bold">Itinerary</h2>
                  <p className="text-sm text-muted-foreground">
                    Every stop comes from the listed places. Times include estimated hill driving.
                  </p>
                </div>
                {trip.days.map((d) => (
                  <DayCard
                    key={d.day}
                    day={d}
                    base={trip.input.destination}
                    tripSource={trip.source}
                    busy={busyDay === d.day}
                    disabled={busyDay !== null && busyDay !== d.day}
                    highlightIds={highlight[d.day] ?? []}
                    onRegenerate={() => regenerate(d.day)}
                    weather={effectiveWeather[d.date]}
                    onRescue={() => setRescue({ trigger: "rain", day: d.day })}
                  />
                ))}
                <RescueLog rescues={trip.rescues} />
              </section>
            </TabsContent>
            <TabsContent value="map" className="animate-fade-up">
              <MapTab days={trip.days} base={trip.input.destination} onRemoveStop={removeStop} />
            </TabsContent>
            <TabsContent value="budget" className="animate-fade-up">
              <BudgetTab trip={trip} save={save} onStopsChanged={setHighlight} />
            </TabsContent>
            <TabsContent value="pack" className="animate-fade-up">
              <PackTab trip={trip} weather={effectiveWeather} save={save} />
            </TabsContent>
          </div>
          <aside className="space-y-4 lg:sticky lg:top-24">
            <WeatherPanel
              town={trip.input.destination}
              days={trip.days}
              state={weather}
              effective={effectiveWeather}
              simDays={simDays}
              onToggleSim={toggleSim}
              onClearSim={() => setSimDays([])}
            />
            <SafetyPanel />
          </aside>
        </div>
      </Tabs>
    </div>
  );
}
