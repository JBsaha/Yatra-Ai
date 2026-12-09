import Link from "next/link";
import { cn } from "@/lib/utils";

/** Brand mark: a teal peak with a white route winding up to it, on deep navy. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="9" fill="oklch(0.21 0.055 260)" />
      <path d="M4 25 L12.5 12 L17 18 L20.5 13 L28 25 Z" fill="oklch(0.72 0.12 185)" />
      <path d="M17.5 13.6 L20.5 9 L23.4 13.4 L21.8 12.6 L20.5 14 L19.2 12.7 Z" fill="white" />
      <path
        d="M8 27.5 C 12 25, 11 22.5, 15 21.5 S 19 18, 20.5 16"
        fill="none"
        stroke="white"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="0.1 3"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "group inline-flex items-center gap-2 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
      aria-label="YatraAI home"
    >
      <LogoMark className="transition-transform duration-300 group-hover:-rotate-3" />
      <span className="font-heading text-lg font-bold tracking-tight">
        Yatra<span className="text-primary">AI</span>
      </span>
    </Link>
  );
}
