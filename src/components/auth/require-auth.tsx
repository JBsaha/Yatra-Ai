"use client";

import { Compass, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { refreshAuth } from "@/lib/auth/client";
import { useAuth } from "@/lib/auth/use-auth";
import { AuthCard } from "./auth-card";

const PERKS = [
  { icon: Sparkles, text: "AI day-by-day plans with a reason for every stop" },
  { icon: ShieldCheck, text: "Trips and preferences saved to your account" },
  { icon: Compass, text: "Map, weather and Trip Rescue on every trip" },
];

/** Shows children only to signed-in users; everyone else gets the phone + PIN sign-in. */
export function RequireAuth({
  children,
  title = "Sign in to plan your trip",
  fallback,
}: {
  children: React.ReactNode;
  title?: string;
  /** shown while the session is being checked */
  fallback?: React.ReactNode;
}) {
  const { status, user } = useAuth();

  if (status === "loading") return <>{fallback ?? <div className="h-96 rounded-3xl skeleton-shimmer" aria-busy="true" />}</>;

  if (status === "error") {
    return (
      <div className="mx-auto max-w-md rounded-3xl border bg-card p-6 text-center shadow-soft">
        <p className="font-semibold">Couldn&apos;t check your sign-in</p>
        <p className="mt-1 text-sm text-muted-foreground">The account service didn&apos;t respond. Check your connection and try again.</p>
        <Button className="mt-4 rounded-full" onClick={() => void refreshAuth()}>
          Try again
        </Button>
      </div>
    );
  }

  if (user) return <>{children}</>;

  return (
    <section className="surface-navy relative grid animate-pop-in gap-8 overflow-clip rounded-[2rem] p-6 sm:p-10 lg:grid-cols-[1fr_minmax(0,28rem)] lg:items-center">
      <div className="aurora-orb top-[-30%] left-[-10%] size-96 bg-teal/30" aria-hidden />
      <div className="aurora-orb right-[-10%] bottom-[-30%] size-96 bg-violet-500/30 [animation-delay:-6s]" aria-hidden />
      <div className="relative stagger">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-navy-foreground">
          <Lock className="size-3.5" /> Members only
        </span>
        <h2 className="mt-4 text-3xl font-extrabold text-navy-foreground sm:text-4xl">
          <span className="gradient-text">{title}</span>
        </h2>
        <p className="mt-3 max-w-md text-navy-muted">
          It takes ten seconds: your mobile number and a 4-digit PIN you choose. No passwords, no spam.
        </p>
        <ul className="mt-6 space-y-3">
          {PERKS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-sm text-navy-foreground">
              <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-teal to-sky-400 text-navy shadow-md">
                <Icon className="size-4.5" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
      <AuthCard className="relative text-navy-foreground" heading="Sign in to continue" />
    </section>
  );
}
