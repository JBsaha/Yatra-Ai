import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  CloudRain,
  Compass,
  FileDown,
  ListChecks,
  MapPinned,
  Route,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { TrailStory } from "@/components/brand/trail-story";
import { AuthCard } from "@/components/auth/auth-card";
import { PLACES, TOWN_INFO } from "@/lib/places";
import { TOWNS } from "@/lib/types";

const STEPS = [
  {
    icon: ListChecks,
    title: "Plan",
    body: "Tell us your dates, budget and interests. Get a day-by-day plan with a reason for every stop.",
    tile: "from-teal to-sky-500 shadow-teal/30",
  },
  {
    icon: Wallet,
    title: "Reality check",
    body: "See what the trip really costs, per person and per day. Over budget? One-tap swaps show the ₹ saved.",
    tile: "from-amber-400 to-rose-500 shadow-amber-500/30",
  },
  {
    icon: CloudRain,
    title: "Rescue",
    body: "Heavy rain, a blocked road or a budget cut? YatraAI repairs the plan and shows exactly what changed.",
    tile: "from-violet-500 to-indigo-500 shadow-violet-500/30",
  },
];

const PROMISES = [
  { icon: MapPinned, title: "Only real places", body: `The AI picks from ${PLACES.length} listed places by ID. It cannot invent one.`, tone: "text-teal bg-teal/12" },
  { icon: Calculator, title: "No AI maths", body: "Every rupee is calculated in code from one price table and marked Estimate.", tone: "text-amber-500 bg-amber-400/15" },
  { icon: ShieldCheck, title: "Honest fallbacks", body: "If a live service fails you see a Sample data badge, never a silent guess.", tone: "text-violet-500 bg-violet-500/12" },
  { icon: FileDown, title: "Works offline", body: "Save the itinerary as a PDF before you lose signal on the hills.", tone: "text-sky-500 bg-sky-500/12" },
];

/** One accent per town, used for the card's glow and stripe. */
const TOWN_ACCENT: Record<string, string> = {
  Darjeeling: "from-teal to-sky-400",
  Kalimpong: "from-violet-500 to-fuchsia-400",
  Kurseong: "from-emerald-400 to-teal",
  Mirik: "from-sky-400 to-indigo-500",
  Siliguri: "from-amber-400 to-rose-400",
};

const HIGHLIGHTS = [
  { label: `${PLACES.length} real places`, icon: MapPinned },
  { label: "8-part budget check", icon: Wallet },
  { label: "Rain rescue", icon: CloudRain },
];

export default function HomePage() {
  const gems = PLACES.filter((p) => p.hiddenGem).length;

  return (
    <>
      {/* Hero */}
      <section className="px-0 pt-0 sm:px-4 sm:pt-4">
        <div className="surface-navy relative mx-auto max-w-7xl overflow-clip sm:rounded-[2rem]">
          <div className="aurora-orb top-[-25%] left-[-10%] size-[30rem] bg-teal/35" aria-hidden />
          <div className="aurora-orb top-[5%] right-[-12%] size-[28rem] bg-violet-500/30 [animation-delay:-7s]" aria-hidden />
          <div className="aurora-orb bottom-[5%] left-[35%] size-[22rem] bg-sky-500/25 [animation-delay:-12s]" aria-hidden />
          <div className="grain absolute inset-0 opacity-60" aria-hidden />
          <TrailStory className="absolute inset-x-0 bottom-0 h-64 w-full sm:h-80 lg:h-96" />
          <div className="relative mx-auto grid max-w-6xl gap-12 px-5 pt-14 pb-56 sm:px-8 sm:pt-20 sm:pb-72 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:pb-80">
            <div className="stagger">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-xs font-medium text-navy-muted backdrop-blur">
                <Sparkles className="size-3.5 text-teal" />
                Darjeeling · Kalimpong · Kurseong · Mirik · Siliguri
              </p>
              <h1 className="text-[2.6rem] leading-[1.02] font-extrabold sm:text-6xl lg:text-[4.2rem]">
                Other apps plan your trip. <span className="gradient-text">YatraAI saves it when things go wrong.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base text-navy-muted sm:text-lg">
                A budget trip planner for students and families. It checks your plan against your budget and the
                weather, and repairs it the moment something breaks.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button
                  asChild
                  size="lg"
                  className="shine h-12 rounded-full bg-gradient-to-r from-teal via-sky-400 to-teal gradient-flow px-6 text-base text-navy shadow-xl shadow-teal/25 hover:opacity-95"
                >
                  <Link href="/planner">
                    Plan my trip <ArrowRight data-icon="inline-end" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-full border-white/20 bg-white/8 px-6 text-base text-navy-foreground backdrop-blur hover:bg-white/15 hover:text-navy-foreground dark:bg-white/8"
                >
                  <Link href="/explore">
                    <Compass data-icon="inline-start" /> {gems} hidden gems
                  </Link>
                </Button>
              </div>
              <ul className="mt-8 flex flex-wrap gap-2">
                {HIGHLIGHTS.map(({ label, icon: Icon }, i) => (
                  <li
                    key={label}
                    className="inline-flex animate-float items-center gap-1.5 rounded-full border border-white/12 bg-white/8 px-3 py-1.5 text-xs font-medium backdrop-blur"
                    style={{ animationDelay: `${i * -2}s` }}
                  >
                    <Icon className="size-3.5 text-teal" /> {label}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex justify-center animate-pop-in [animation-delay:200ms] lg:justify-end">
              <AuthCard />
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">How it works</p>
          <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Plans break. Yours gets fixed.</h2>
        </div>
        <ol className="stagger mt-10 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="lift group relative overflow-hidden rounded-3xl border bg-card p-6 shadow-soft">
              <span className="absolute top-3 right-5 font-heading text-7xl font-extrabold text-foreground/6 transition-colors duration-500 group-hover:text-primary/15">
                {i + 1}
              </span>
              <span
                className={`relative flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6 ${s.tile}`}
              >
                <s.icon className="size-5" />
              </span>
              <h3 className="relative mt-5 text-xl font-semibold">{s.title}</h3>
              <p className="relative mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Region */}
      <section className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
        <div className="rounded-[2rem] border bg-card p-6 shadow-soft sm:p-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">The region</p>
              <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Five towns, one hill circuit</h2>
            </div>
            <Button asChild variant="outline" className="self-start rounded-full sm:self-auto">
              <Link href="/explore">
                See all {PLACES.length} places <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </div>
          <ul className="stagger mt-10 grid grid-cols-2 gap-3 md:grid-cols-5">
            {TOWNS.map((town) => {
              const info = TOWN_INFO[town];
              const count = PLACES.filter((p) => p.town === town).length;
              const accent = TOWN_ACCENT[town];
              return (
                <li key={town}>
                  <Link
                    href={`/explore?town=${town}`}
                    className="lift group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accent}`} aria-hidden />
                    <span
                      className={`absolute -top-10 -right-10 size-24 rounded-full bg-gradient-to-br opacity-20 blur-2xl transition-opacity duration-500 group-hover:opacity-50 ${accent}`}
                      aria-hidden
                    />
                    <span className="relative flex items-baseline justify-between gap-2">
                      <span className="font-heading text-lg font-semibold">{town}</span>
                      <span className="text-xs text-muted-foreground tabular">{info.altitudeM.toLocaleString("en-IN")} m</span>
                    </span>
                    <span className="relative mt-1 flex-1 text-sm text-muted-foreground">{info.blurb}</span>
                    <span className="relative mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary">
                      {count} places <ArrowRight className="size-3 transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Altitudes are approximate town elevations.</p>
        </div>
      </section>

      {/* Promises */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Built to be trusted</p>
          <h2 className="mt-2 text-3xl font-bold sm:text-4xl">AI where it helps. Code where it counts.</h2>
        </div>
        <div className="stagger mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES.map((p) => (
            <div key={p.title} className="lift group rounded-3xl border bg-card p-6">
              <span className={`grid size-10 place-items-center rounded-xl transition-transform duration-500 group-hover:scale-110 ${p.tone}`}>
                <p.icon className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold">{p.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="surface-navy relative overflow-clip rounded-[2rem] px-6 py-12 sm:px-12">
          <div className="aurora-orb -top-20 -left-10 size-72 bg-teal/35" aria-hidden />
          <div className="aurora-orb -right-10 -bottom-24 size-80 bg-violet-500/30 [animation-delay:-9s]" aria-hidden />
          <Route className="absolute -right-6 -bottom-6 size-48 text-white/5" aria-hidden />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-bold sm:text-3xl">Ready for the hills?</h2>
              <p className="mt-2 text-navy-muted">Create a free account with your phone and plan a trip in under a minute.</p>
            </div>
            <Button
              asChild
              size="lg"
              className="shine h-12 rounded-full bg-gradient-to-r from-teal via-sky-400 to-violet-400 gradient-flow px-6 text-base text-navy shadow-xl shadow-teal/25 hover:opacity-95"
            >
              <Link href="/planner">
                Start planning <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
