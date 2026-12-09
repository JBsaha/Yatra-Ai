"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, KeyRound, Loader2, LogOut, Map as MapIcon, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { checkPhone, createAccount, maskPhone, normalizePhone, phoneError, pinError, signIn, signOut } from "@/lib/auth/client";
import { useAuth } from "@/lib/auth/use-auth";
import { cn } from "@/lib/utils";
import { PinInput } from "./pin-input";

type Step = "phone" | "pin" | "create" | "confirm";

function formatLocal(digits: string): string {
  const d = digits.slice(0, 10);
  return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
}

/**
 * Phone-number sign-in with a PIN the user creates.
 * New number → create a 4-digit PIN (entered twice). Known number → enter the PIN.
 */
export function AuthCard({
  className,
  onDone,
  heading,
}: {
  className?: string;
  onDone?: () => void;
  /** Replaces the first step's title, e.g. "Sign in to plan your trip". */
  heading?: string;
}) {
  const { status, user } = useAuth();
  const [step, setStep] = useState<Step>("phone");
  const [digits, setDigits] = useState("");
  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fieldRef = useRef<HTMLDivElement>(null);
  const phone = normalizePhone(digits);

  /** Show the error and shake the field without re-mounting it (keeps focus). */
  const fail = (msg: string) => {
    setError(msg);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      fieldRef.current?.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(7px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(0)" }],
        { duration: 380, easing: "ease-out" },
      );
    }
  };

  const reset = () => {
    setStep("phone");
    setPin("");
    setFirstPin("");
    setError(null);
  };

  const submitPhone = async () => {
    const err = phoneError(digits);
    if (err || !phone) return fail(err ?? "Enter a valid number");
    setError(null);
    setPin("");
    setBusy(true);
    try {
      setStep((await checkPhone(phone)) ? "pin" : "create");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Couldn't reach the account service");
    } finally {
      setBusy(false);
    }
  };

  const submitPin = async (value = pin) => {
    if (!phone) return reset();
    if (step === "pin") {
      if (value.length !== 4) return fail("Enter your 4-digit PIN");
      setBusy(true);
      const res = await signIn(phone, value);
      setBusy(false);
      if (res.ok) {
        toast.success("Signed in", { description: maskPhone(phone) });
        onDone?.();
      } else {
        setPin("");
        fail(res.error);
      }
      return;
    }
    if (step === "create") {
      const err = pinError(value);
      if (err) {
        setPin("");
        return fail(err);
      }
      setFirstPin(value);
      setPin("");
      setError(null);
      setStep("confirm");
      return;
    }
    // confirm
    if (value !== firstPin) {
      setPin("");
      return fail("The PINs don't match. Enter it again.");
    }
    setBusy(true);
    const res = await createAccount(phone, value);
    setBusy(false);
    if (res.ok) {
      toast.success("Account created", { description: `Signed in as ${maskPhone(phone)}` });
      onDone?.();
    } else {
      setPin("");
      fail(res.error);
    }
  };

  /* ---------- checking the session ---------- */
  if (status === "loading") {
    return (
      <div className={cn("glass-panel w-full max-w-md rounded-[1.75rem] p-6 sm:p-7", className)} aria-busy="true" aria-label="Checking your sign-in">
        <div className="size-11 rounded-2xl skeleton-shimmer" />
        <div className="mt-5 h-7 w-3/4 rounded-lg skeleton-shimmer" />
        <div className="mt-2 h-4 w-1/2 rounded skeleton-shimmer" />
        <div className="mt-5 h-13 rounded-2xl skeleton-shimmer" />
      </div>
    );
  }

  /* ---------- signed in ---------- */
  if (user) {
    return (
      <div className={cn("glass-panel w-full max-w-md rounded-[1.75rem] p-6 sm:p-7", className)}>
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-teal to-sky-400 text-navy shadow-lg shadow-teal/30">
            <ShieldCheck className="size-6" />
          </span>
          <div>
            <p className="text-sm text-current/70">Signed in</p>
            <p className="tabular text-lg font-semibold">{user.phone}</p>
          </div>
        </div>
        <p className="mt-4 text-sm text-current/75">Your trips and preferences are saved to your account. Pick up on any device.</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Button asChild className="h-11 rounded-full bg-teal text-navy shadow-lg shadow-teal/25 hover:bg-teal/90">
            <Link href="/planner">
              <Sparkles data-icon="inline-start" /> Plan a trip
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-11 rounded-full border-white/25 bg-white/10 text-current hover:bg-white/20 hover:text-current">
            <Link href="/trips">
              <MapIcon data-icon="inline-start" /> My trips
            </Link>
          </Button>
        </div>
        <button
          type="button"
          onClick={() => {
            void signOut();
            reset();
            setDigits("");
            toast("Signed out");
          }}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full text-xs text-current/70 outline-none hover:text-current focus-visible:ring-3 focus-visible:ring-teal/50"
        >
          <LogOut className="size-3.5" /> Sign out
        </button>
      </div>
    );
  }

  /* ---------- sign in / create ---------- */
  const title =
    step === "phone" ? (heading ?? "Sign in with your phone") : step === "pin" ? "Enter your PIN" : step === "create" ? "Create a 4-digit PIN" : "Confirm your PIN";
  const subtitle =
    step === "phone"
      ? "New here? We'll set up your account in two steps."
      : step === "pin"
        ? `Welcome back, ${phone ? maskPhone(phone) : ""}`
        : step === "create"
          ? `For ${phone ? maskPhone(phone) : ""}. You'll use it every time you sign in.`
          : "Type the same PIN once more.";
  const progress = step === "phone" ? 1 : step === "confirm" ? 3 : 2;

  return (
    <div className={cn("glass-panel w-full max-w-md rounded-[1.75rem] p-6 sm:p-7", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-teal via-sky-400 to-violet-500 text-white shadow-lg shadow-violet-500/25">
          {step === "phone" ? <Smartphone className="size-5" /> : <KeyRound className="size-5" />}
        </span>
        <div className="flex gap-1.5" aria-label={`Step ${progress} of ${step === "pin" ? 2 : 3}`}>
          {[1, 2, 3].slice(0, step === "pin" ? 2 : 3).map((i) => (
            <span
              key={i}
              className={cn("h-1.5 rounded-full transition-all duration-500", i <= progress ? "w-6 bg-teal" : "w-1.5 bg-current/25")}
            />
          ))}
        </div>
      </div>

      <div key={step} className="animate-fade-up">
        <h2 className="mt-5 text-2xl font-bold">{title}</h2>
        <p className="mt-1 text-sm text-current/70">{subtitle}</p>

        <form
          className="mt-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (step === "phone") void submitPhone();
            else void submitPin();
          }}
          noValidate
        >
          <div ref={fieldRef}>
          {step === "phone" ? (
            <div>
              <Label htmlFor="auth-phone" className="sr-only">
                Mobile number
              </Label>
              <div
                className={cn(
                  "flex h-13 items-center rounded-2xl border-2 bg-background/60 text-foreground backdrop-blur transition-colors focus-within:border-primary focus-within:shadow-[0_0_0_4px] focus-within:shadow-primary/20",
                  error ? "border-destructive" : "border-border",
                )}
              >
                <span className="flex h-full items-center border-r border-border px-3.5 text-sm font-semibold">+91</span>
                <input
                  id="auth-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  value={formatLocal(digits)}
                  onChange={(e) => {
                    setError(null);
                    let d = e.target.value.replace(/\D/g, "");
                    if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
                    setDigits(d.slice(0, 10));
                  }}
                  aria-invalid={!!error || undefined}
                  aria-describedby={error ? "auth-error" : undefined}
                  className="tabular h-full min-w-0 flex-1 bg-transparent px-3.5 text-lg tracking-wide outline-none placeholder:text-muted-foreground/60"
                />
              </div>
            </div>
          ) : (
            <div>
              <PinInput
                id="auth-pin"
                label={title}
                value={pin}
                autoFocus
                invalid={!!error}
                autoComplete={step === "pin" ? "current-password" : "new-password"}
                onChange={(v) => {
                  setError(null);
                  setPin(v);
                }}
                onComplete={(v) => void submitPin(v)}
              />
            </div>
          )}
          </div>

          <p id="auth-error" role="alert" className={cn("mt-2 min-h-5 text-sm text-destructive", !error && "invisible")}>
            {error ?? "."}
          </p>

          <div className="mt-2 flex items-center gap-2">
            {step !== "phone" && (
              <Button type="button" variant="ghost" className="rounded-full text-current hover:bg-white/10 hover:text-current" onClick={reset}>
                <ArrowLeft data-icon="inline-start" /> Change number
              </Button>
            )}
            <Button
              type="submit"
              disabled={busy}
              className="shine ml-auto h-11 rounded-full bg-gradient-to-r from-teal via-sky-400 to-violet-500 px-6 text-navy shadow-lg shadow-sky-500/25 hover:opacity-95"
            >
              {busy ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {step === "phone" ? "Continue" : step === "pin" ? "Sign in" : step === "create" ? "Next" : "Create account"}
              {!busy && <ArrowRight data-icon="inline-end" />}
            </Button>
          </div>
        </form>
      </div>

      <p className="mt-5 flex items-start gap-1.5 text-xs text-current/60">
        <ShieldCheck className="mt-px size-3.5 shrink-0" />
        Your PIN is stored only as a salted hash, never as the number itself. An account is needed to plan and save trips.
      </p>
    </div>
  );
}
