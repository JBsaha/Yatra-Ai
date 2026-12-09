"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Four PIN boxes backed by one real input, so paste, autofill, screen readers and the numeric
 * keypad all behave natively. Digits show as dots.
 */
export function PinInput({
  id,
  value,
  onChange,
  label,
  invalid,
  autoFocus,
  autoComplete = "current-password",
  onComplete,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  label: string;
  invalid?: boolean;
  autoFocus?: boolean;
  autoComplete?: "current-password" | "new-password";
  onComplete?: (v: string) => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative w-fit">
      <input
        id={id}
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={4}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, 4);
          onChange(v);
          if (v.length === 4) onComplete?.(v);
        }}
        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div className="flex gap-2.5" aria-hidden>
        {[0, 1, 2, 3].map((i) => {
          const filled = i < value.length;
          const active = focused && (i === value.length || (value.length === 4 && i === 3));
          return (
            <span
              key={i}
              className={cn(
                "grid size-13 place-items-center rounded-2xl border-2 bg-background/60 backdrop-blur transition-all duration-200",
                active ? "scale-105 border-primary shadow-[0_0_0_4px] shadow-primary/20" : "border-border",
                invalid && "border-destructive",
                filled && "border-primary/60",
              )}
            >
              <span
                className={cn(
                  "size-3 rounded-full bg-foreground transition-transform duration-200",
                  filled ? "scale-100" : "scale-0",
                )}
              />
            </span>
          );
        })}
      </div>
    </div>
  );
}
