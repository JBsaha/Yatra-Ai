"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { addDays, format, parseISO, startOfToday } from "date-fns";
import type { DateRange } from "react-day-picker";
import { AlertCircle, ArrowRight, CalendarDays, Check, Minus, Plus, Sparkles, UserRoundCheck, Wand2 } from "lucide-react";
import { savePreferences, type UserPreferences } from "@/lib/auth/client";
import { useAuthUser } from "@/lib/auth/use-auth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ORIGINS } from "@/config/prices";
import { formatINR } from "@/lib/format";
import { INTEREST_LABEL, PLACES, TOWN_INFO } from "@/lib/places";
import { requestPlan, type Engine } from "@/lib/planner/client";
import { createTrip } from "@/lib/planner/trip-factory";
import { MAX_INTERESTS, MAX_TRAVELLERS, MAX_TRIP_DAYS, TripInputSchema, tripDayCount } from "@/lib/schemas";
import { getTripRepository } from "@/lib/storage";
import { INTERESTS, TOWNS, TRANSPORT_MODES, TRAVEL_STYLES, type Interest, type Town, type TransportMode, type TravelStyle, type TripInput } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { ParsedTrip } from "@/lib/ai/trip-text";
import { DescribeTrip } from "./describe-trip";
import { GeneratingState } from "./generating-state";
import { INTEREST_ICON, STYLE_OPTIONS, TRANSPORT_OPTIONS } from "./options";

type FormState = {
  originId: string;
  destination: Town | "";
  startDate: string;
  endDate: string;
  travellers: number;
  budget: string; // digits only
  transport: TransportMode | "";
  interests: Interest[];
  style: TravelStyle;
};
type Field = keyof FormState;
type Errors = Partial<Record<Field, string>>;

const EMPTY: FormState = {
  originId: "",
  destination: "",
  startDate: "",
  endDate: "",
  travellers: 2,
  budget: "",
  transport: "",
  interests: [],
  style: "budget",
};

/** The signed-in user's saved choices, checked against today's options. Dates are never remembered. */
function fromPreferences(p: UserPreferences | null | undefined): FormState {
  if (!p) return EMPTY;
  const pick = <T extends string>(v: string | undefined, allowed: readonly T[]) => (v && (allowed as readonly string[]).includes(v) ? (v as T) : undefined);
  return {
    ...EMPTY,
    originId: ORIGINS.some((o) => o.id === p.originId) ? p.originId! : "",
    destination: pick(p.destination, TOWNS) ?? "",
    travellers: p.travellers && p.travellers >= 1 && p.travellers <= MAX_TRAVELLERS ? p.travellers : EMPTY.travellers,
    budget: p.budget ? String(p.budget) : "",
    transport: pick(p.transport, TRANSPORT_MODES) ?? "",
    interests: (p.interests ?? []).filter((i): i is Interest => (INTERESTS as readonly string[]).includes(i)).slice(0, MAX_INTERESTS),
    style: pick(p.style, TRAVEL_STYLES) ?? EMPTY.style,
  };
}

const FIELD_ORDER: Field[] = ["originId", "destination", "startDate", "endDate", "travellers", "budget", "transport", "style", "interests"];

const iso = (d: Date) => format(d, "yyyy-MM-dd");

function toInput(f: FormState) {
  return {
    ...f,
    destination: f.destination || undefined,
    transport: f.transport || undefined,
    originId: f.originId || undefined,
    budget: f.budget ? Number(f.budget) : undefined,
  };
}

function validate(f: FormState): { ok: true; input: TripInput } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  if (!f.startDate) errors.startDate = "Pick your travel dates";
  else if (parseISO(f.startDate) < startOfToday()) errors.startDate = "Start date can't be in the past";
  const parsed = TripInputSchema.safeParse(toInput(f));
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as Field;
      if (key && !errors[key]) errors[key] = issue.message;
    }
  }
  if (errors.startDate && errors.endDate === "Pick a date") delete errors.endDate;
  return Object.keys(errors).length || !parsed.success ? { ok: false, errors } : { ok: true, input: parsed.data };
}

function Section({ step, title, description, children }: { step: number; title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border bg-card p-5 shadow-soft sm:p-7">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground">
          {step}
        </span>
        <div>
          <h2 className="font-heading text-lg font-semibold">{title}</h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

/** Reads "today" only when the popover is open, never during prerender. */
function RangeCalendar({ range, onSelect }: { range: DateRange | undefined; onSelect: (r: DateRange | undefined) => void }) {
  const today = startOfToday();
  return (
    <Calendar
      mode="range"
      selected={range}
      onSelect={onSelect}
      disabled={{ before: today }}
      defaultMonth={range?.from ?? today}
      className="[--cell-size:--spacing(10)]"
    />
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 flex items-center gap-1.5 text-sm font-medium text-destructive animate-fade-up">
      <AlertCircle className="size-4 shrink-0" /> {message}
    </p>
  );
}

export function PlannerForm() {
  const router = useRouter();
  const user = useAuthUser();
  const [form, setForm] = useState<FormState>(() => fromPreferences(user?.preferences));
  const [prefsApplied, setPrefsApplied] = useState(() => Boolean(user?.preferences));
  const [showErrors, setShowErrors] = useState(false);
  const [phase, setPhase] = useState<"form" | "generating">("form");
  const [calendarOpen, setCalendarOpen] = useState(false);
  /** fields filled from "Describe your trip", highlighted until the user changes them */
  const [filled, setFilled] = useState<Field[]>([]);
  const runId = useRef(0);

  const result = validate(form);
  const errors: Errors = showErrors && !result.ok ? result.errors : {};
  const days = form.startDate && form.endDate ? tripDayCount(form.startDate, form.endDate) : 0;
  const budgetNum = Number(form.budget || 0);
  const perPersonPerDay = days > 0 && form.travellers > 0 && budgetNum > 0 ? budgetNum / form.travellers / days : 0;

  const set = <K extends Field>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    // Once the user changes a field the AI filled, it's theirs: drop the highlight.
    const same = key === "endDate" ? "startDate" : key;
    setFilled((list) => (list.includes(same) ? list.filter((x) => x !== same) : list));
  };
  const hl = (f: Field) => filled.includes(f) && "ai-filled";

  /** Applies what "Describe your trip" understood. Fields it couldn't read keep their current value. */
  const fillFromText = (p: ParsedTrip) => {
    const patch: Partial<FormState> = {};
    if (p.originId) patch.originId = p.originId;
    if (p.destination) patch.destination = p.destination;
    if (p.startDate) {
      patch.startDate = p.startDate;
      patch.endDate = p.endDate ?? "";
    }
    if (p.travellers) patch.travellers = p.travellers;
    if (p.budget) patch.budget = String(p.budget);
    if (p.transport) patch.transport = p.transport;
    if (p.style) patch.style = p.style;
    if (p.interests?.length) patch.interests = p.interests;
    setForm((f) => ({ ...f, ...patch }));
    setFilled((Object.keys(patch) as Field[]).filter((k) => k !== "endDate"));
    setShowErrors(false);
  };

  const fillDemo = () => {
    setFilled([]);
    const start = addDays(startOfToday(), 2);
    setForm({
      originId: "kolkata",
      destination: "Darjeeling",
      startDate: iso(start),
      endDate: iso(addDays(start, 2)),
      travellers: 4,
      budget: "25000",
      transport: "train",
      interests: ["viewpoints", "tea", "heritage"],
      style: "budget",
    });
    setShowErrors(false);
    toast.success("Demo trip filled in", { description: "Kolkata → Darjeeling, 3 days, 4 people, ₹25,000." });
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    const v = validate(form);
    if (!v.ok) {
      const first = FIELD_ORDER.find((f) => v.errors[f]);
      const el = first ? document.querySelector<HTMLElement>(`[data-field="${first}"]`) : null;
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      (el?.querySelector<HTMLElement>("button, input, [tabindex]") ?? el)?.focus({ preventScroll: true });
      return;
    }
    setPhase("generating");
    window.scrollTo({ top: 0, behavior: "smooth" });
    await generate(v.input, "auto");
  };

  /** Runs one planning request; a newer run (or Cancel) makes older ones drop their result. */
  const generate = async (input: TripInput, engine: Engine) => {
    const id = ++runId.current;
    const plan = await requestPlan(input, engine);
    if (id !== runId.current) return; // cancelled or superseded
    const trip = createTrip(input, plan.days, plan.source);
    try {
      await getTripRepository().save(trip);
    } catch (e) {
      setPhase("form");
      toast.error("Couldn't save the trip to your account", {
        description: e instanceof Error ? e.message : "Check your connection and try again.",
      });
      return;
    }
    void savePreferences({
      originId: input.originId,
      destination: input.destination,
      travellers: input.travellers,
      budget: input.budget,
      transport: input.transport,
      interests: input.interests,
      style: input.style,
    });
    if (plan.source === "rules") toast.info("Built by the rule-based planner", { description: plan.notice });
    if (plan.source === "sample") toast.warning("Showing sample data", { description: plan.notice });
    router.push(`/trip/${trip.id}`);
    setPhase("form");
  };

  if (phase === "generating") {
    return (
      <GeneratingState
        destination={form.destination || "hill"}
        onCancel={() => {
          runId.current++;
          setPhase("form");
        }}
        onQuick={() => {
          const v = validate(form);
          if (v.ok) void generate(v.input, "rules");
        }}
      />
    );
  }

  const range: DateRange | undefined = form.startDate
    ? { from: parseISO(form.startDate), to: form.endDate ? parseISO(form.endDate) : undefined }
    : undefined;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
      <div className="space-y-5">
        {prefsApplied && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-500/25 bg-gradient-to-r from-violet-500/10 to-sky-500/10 px-4 py-3 animate-fade-up">
            <p className="flex items-center gap-2 text-sm">
              <UserRoundCheck className="size-4 shrink-0 text-violet-600 dark:text-violet-300" />
              <span>
                <span className="font-semibold">Welcome back.</span> We filled in your usual choices. Just pick new dates.
              </span>
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full"
              onClick={() => {
                setForm(EMPTY);
                setPrefsApplied(false);
                setShowErrors(false);
                setFilled([]);
              }}
            >
              Start fresh
            </Button>
          </div>
        )}
        <DescribeTrip onFill={fillFromText} />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-primary/30 bg-accent/40 px-4 py-3">
          <p className="text-sm text-accent-foreground">
            <span className="font-semibold">In a hurry?</span> Load a ready-made demo trip.
          </p>
          <Button type="button" variant="outline" size="sm" className="rounded-full bg-card" onClick={fillDemo}>
            <Wand2 data-icon="inline-start" /> Use demo trip
          </Button>
        </div>

        {/* 1. Where */}
        <Section step={1} title="Where are you going?" description="Pick a base town. Day trips to nearby towns are included.">
          <div data-field="originId" className={cn(hl("originId"))}>
            <Label htmlFor="origin" className="mb-2">Starting from</Label>
            <Select value={form.originId} onValueChange={(v) => set("originId", v)}>
              <SelectTrigger
                id="origin"
                className="h-11! w-full rounded-xl sm:w-80"
                aria-invalid={!!errors.originId}
                aria-describedby={errors.originId ? "origin-err" : undefined}
              >
                <SelectValue placeholder="Choose your city" />
              </SelectTrigger>
              <SelectContent>
                {ORIGINS.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError id="origin-err" message={errors.originId} />
          </div>

          <div data-field="destination" className={cn(hl("destination"))}>
            <Label id="dest-label" className="mb-2">Base town</Label>
            <div role="radiogroup" aria-labelledby="dest-label" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {TOWNS.map((t) => {
                const selected = form.destination === t;
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => set("destination", t)}
                    className={cn(
                      "relative rounded-2xl border bg-background p-3.5 text-left outline-none transition-all hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50",
                      selected && "border-primary bg-accent/50 ring-1 ring-primary",
                      errors.destination && !selected && "border-destructive/50",
                    )}
                  >
                    {selected && (
                      <span className="absolute top-2.5 right-2.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3" />
                      </span>
                    )}
                    <span className="block font-semibold">{t}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground tabular">
                      {TOWN_INFO[t].altitudeM.toLocaleString("en-IN")} m · {PLACES.filter((p) => p.town === t).length} places
                    </span>
                  </button>
                );
              })}
            </div>
            <FieldError id="dest-err" message={errors.destination} />
          </div>
        </Section>

        {/* 2. When & who */}
        <Section step={2} title="When, and who's coming?" description={`Trips can be 1 to ${MAX_TRIP_DAYS} days.`}>
          <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
            <div data-field="startDate" className={cn(hl("startDate"))}>
              <Label htmlFor="dates" className="mb-2">Travel dates</Label>
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="dates"
                    type="button"
                    variant="outline"
                    aria-invalid={!!(errors.startDate || errors.endDate)}
                    className={cn("h-11 w-full justify-start rounded-xl px-3.5 font-normal", !form.startDate && "text-muted-foreground")}
                  >
                    <CalendarDays data-icon="inline-start" className="text-muted-foreground" />
                    {form.startDate
                      ? `${format(parseISO(form.startDate), "EEE d MMM")}${form.endDate ? ` → ${format(parseISO(form.endDate), "EEE d MMM")}` : " → pick end date"}`
                      : "Pick start and end dates"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <RangeCalendar
                    range={range}
                    onSelect={(r) => {
                      set("startDate", r?.from ? iso(r.from) : "");
                      set("endDate", r?.to ? iso(r.to) : r?.from ? iso(r.from) : "");
                    }}
                  />
                  <div className="flex items-center justify-between gap-3 border-t px-3 py-2.5 text-sm">
                    <span className="text-muted-foreground">
                      {days > 0 ? `${days} ${days === 1 ? "day" : "days"}` : "Tap a start, then an end date"}
                    </span>
                    <Button type="button" size="sm" className="rounded-full" onClick={() => setCalendarOpen(false)}>
                      Done
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
              <FieldError id="dates-err" message={errors.startDate ?? errors.endDate} />
              {days > 0 && !errors.endDate && (
                <p className="mt-2 text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">{days} {days === 1 ? "day" : "days"}</span>
                  {days > 1 && ` · ${days - 1} ${days - 1 === 1 ? "night" : "nights"}`}
                </p>
              )}
            </div>

            <div data-field="travellers" className={cn(hl("travellers"))}>
              <Label id="trav-label" className="mb-2">Travellers</Label>
              <div className="flex h-11 items-center gap-1 rounded-xl border bg-background p-1" role="group" aria-labelledby="trav-label">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  aria-label="Fewer travellers"
                  disabled={form.travellers <= 1}
                  onClick={() => set("travellers", Math.max(1, form.travellers - 1))}
                >
                  <Minus />
                </Button>
                <output aria-live="polite" className="w-10 text-center text-base font-semibold tabular">
                  {form.travellers}
                </output>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  aria-label="More travellers"
                  disabled={form.travellers >= MAX_TRAVELLERS}
                  onClick={() => set("travellers", Math.min(MAX_TRAVELLERS, form.travellers + 1))}
                >
                  <Plus />
                </Button>
              </div>
              <FieldError id="trav-err" message={errors.travellers} />
            </div>
          </div>
        </Section>

        {/* 3. Money & travel */}
        <Section step={3} title="Budget and travel" description="Total for the whole group, including getting there and back.">
          <div data-field="budget" className={cn(hl("budget"))}>
            <Label htmlFor="budget" className="mb-2">Total budget</Label>
            <div className="relative sm:w-80">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-semibold text-muted-foreground">₹</span>
              <Input
                id="budget"
                inputMode="numeric"
                autoComplete="off"
                placeholder="e.g. 20,000"
                value={form.budget ? Number(form.budget).toLocaleString("en-IN") : ""}
                onChange={(e) => set("budget", e.target.value.replace(/\D/g, "").slice(0, 7))}
                aria-invalid={!!errors.budget}
                aria-describedby={errors.budget ? "budget-err" : "budget-hint"}
                className="h-11 rounded-xl pl-8 text-base font-semibold tabular sm:text-base"
              />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {[10000, 20000, 35000, 50000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => set("budget", String(v))}
                  className={cn(
                    "rounded-full border px-3 py-1 text-sm font-medium tabular transition-colors hover:border-primary/50",
                    budgetNum === v ? "border-primary bg-accent text-accent-foreground" : "text-muted-foreground",
                  )}
                >
                  {formatINR(v)}
                </button>
              ))}
            </div>
            <FieldError id="budget-err" message={errors.budget} />
            {!errors.budget && perPersonPerDay > 0 && (
              <p id="budget-hint" className="mt-2 text-sm text-muted-foreground">
                About <span className="font-semibold text-foreground tabular">{formatINR(perPersonPerDay)}</span> per person per day.
                We&rsquo;ll check if that&rsquo;s realistic next.
              </p>
            )}
          </div>

          <div data-field="transport" className={cn(hl("transport"))}>
            <Label id="transport-label" className="mb-2">Getting there</Label>
            <div role="radiogroup" aria-labelledby="transport-label" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {TRANSPORT_OPTIONS.map((o) => {
                const selected = form.transport === o.value;
                const disabled = o.value === "flight" && form.originId === "siliguri";
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={disabled}
                    onClick={() => set("transport", o.value)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl border bg-background px-3 py-3.5 outline-none transition-all hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40",
                      selected && "border-primary bg-accent/50 ring-1 ring-primary",
                      errors.transport && !selected && "border-destructive/50",
                    )}
                  >
                    <o.icon className={cn("size-5", selected ? "text-primary" : "text-muted-foreground")} />
                    <span className="text-sm font-semibold">{o.label}</span>
                    <span className="text-[11px] text-muted-foreground">{o.hint}</span>
                  </button>
                );
              })}
            </div>
            <FieldError id="transport-err" message={errors.transport} />
          </div>

          <div data-field="style" className={cn(hl("style"))}>
            <Label id="style-label" className="mb-2">Travel style</Label>
            <div role="radiogroup" aria-labelledby="style-label" className="grid gap-2.5 sm:grid-cols-3">
              {STYLE_OPTIONS.map((o) => {
                const selected = form.style === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => set("style", o.value)}
                    className={cn(
                      "flex items-start gap-3 rounded-2xl border bg-background p-3.5 text-left outline-none transition-all hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50",
                      selected && "border-primary bg-accent/50 ring-1 ring-primary",
                    )}
                  >
                    <o.icon className={cn("mt-0.5 size-5 shrink-0", selected ? "text-primary" : "text-muted-foreground")} />
                    <span>
                      <span className="block text-sm font-semibold">{o.label}</span>
                      <span className="block text-xs text-muted-foreground">{o.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </Section>

        {/* 4. Interests */}
        <Section step={4} title="What do you enjoy?" description={`Pick 1 to ${MAX_INTERESTS}. Every stop will say which interest it matches.`}>
          <div data-field="interests" className={cn(hl("interests"))}>
            <div role="group" aria-label="Interests" className="flex flex-wrap gap-2">
              {INTERESTS.map((i) => {
                const selected = form.interests.includes(i);
                const full = !selected && form.interests.length >= MAX_INTERESTS;
                const Icon = INTEREST_ICON[i];
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={selected}
                    disabled={full}
                    onClick={() =>
                      set("interests", selected ? form.interests.filter((x) => x !== i) : [...form.interests, i])
                    }
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full border bg-background px-4 py-2 text-sm font-medium outline-none transition-all hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40",
                      selected && "border-primary bg-primary text-primary-foreground hover:border-primary",
                    )}
                  >
                    <Icon className="size-4" />
                    {INTEREST_LABEL[i]}
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-sm text-muted-foreground tabular">
              {form.interests.length} of {MAX_INTERESTS} selected
            </p>
            <FieldError id="interests-err" message={errors.interests} />
          </div>
        </Section>

        <Button type="submit" size="lg" className="h-13 w-full rounded-2xl text-base lg:hidden">
          <Sparkles data-icon="inline-start" /> Build my itinerary
        </Button>
      </div>

      {/* Live summary (desktop) */}
      <aside className="hidden lg:sticky lg:top-24 lg:block">
        <div className="surface-navy relative overflow-clip rounded-3xl p-6 shadow-lift">
          <div className="aurora-orb -top-24 -right-16 size-64 bg-violet-500/35" aria-hidden />
          <div className="aurora-orb -bottom-24 -left-16 size-64 bg-teal/35 [animation-delay:-9s]" aria-hidden />
          <div className="relative">
          <p className="text-xs font-semibold tracking-[0.14em] text-teal uppercase">Your trip</p>
          <p className="mt-2 font-heading text-2xl font-bold">
            {form.destination || "Somewhere in the hills"}
          </p>
          <dl className="mt-5 space-y-3 text-sm">
            {[
              ["From", ORIGINS.find((o) => o.id === form.originId)?.name ?? "—"],
              ["Dates", form.startDate ? `${format(parseISO(form.startDate), "d MMM")}${form.endDate ? ` – ${format(parseISO(form.endDate), "d MMM")}` : ""}` : "—"],
              ["Length", days > 0 ? `${days} ${days === 1 ? "day" : "days"}` : "—"],
              ["Travellers", String(form.travellers)],
              ["Budget", budgetNum ? formatINR(budgetNum) : "—"],
              ["Style", STYLE_OPTIONS.find((s) => s.value === form.style)?.label ?? "—"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-white/10 pb-2.5">
                <dt className="text-navy-muted">{k}</dt>
                <dd className="text-right font-medium tabular">{v}</dd>
              </div>
            ))}
          </dl>
          {form.interests.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {form.interests.map((i) => (
                <span key={i} className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs">
                  {INTEREST_LABEL[i]}
                </span>
              ))}
            </div>
          )}
          <Button
            type="submit"
            size="lg"
            className="shine mt-6 h-12 w-full rounded-2xl bg-gradient-to-r from-teal via-sky-400 to-violet-400 text-base text-navy shadow-xl shadow-teal/20 hover:opacity-95"
          >
            Build my itinerary <ArrowRight data-icon="inline-end" />
          </Button>
          {showErrors && !result.ok && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-[oklch(0.8_0.12_25)]">
              <AlertCircle className="size-4" /> {Object.keys(result.errors).length} thing
              {Object.keys(result.errors).length === 1 ? "" : "s"} to fix
            </p>
          )}
          </div>
        </div>
      </aside>
    </form>
  );
}
