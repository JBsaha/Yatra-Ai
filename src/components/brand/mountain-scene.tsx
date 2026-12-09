import { cn } from "@/lib/utils";

/**
 * Layered Himalayan ridges (a nod to Kangchenjunga at dawn) used behind hero areas.
 * Pure SVG, scales to any width, inherits nothing from the page palette so it reads
 * the same in light and dark mode.
 */
export function MountainScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1440 360"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
    >
      <defs>
        <linearGradient id="ms-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="oklch(0.98 0.01 230)" />
          <stop offset="1" stopColor="oklch(0.8 0.04 230)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ms-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="oklch(0.42 0.07 230)" />
          <stop offset="1" stopColor="oklch(0.3 0.06 250)" />
        </linearGradient>
        <linearGradient id="ms-mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="oklch(0.34 0.07 210)" />
          <stop offset="1" stopColor="oklch(0.24 0.055 245)" />
        </linearGradient>
        <linearGradient id="ms-near" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="oklch(0.26 0.06 200)" />
          <stop offset="1" stopColor="oklch(0.18 0.045 255)" />
        </linearGradient>
      </defs>

      {/* snow range */}
      <path
        d="M0 210 L120 170 L210 190 L330 120 L420 150 L520 70 L600 115 L660 95 L760 40 L850 100 L930 80 L1030 130 L1120 95 L1220 140 L1330 110 L1440 150 L1440 360 L0 360 Z"
        fill="url(#ms-far)"
      />
      <path
        d="M520 70 L560 92 L548 100 L575 110 L600 115 L660 95 L700 72 L760 40 L800 68 L785 75 L820 88 L850 100 L800 98 L760 80 L720 102 L680 100 L640 112 L600 128 L560 110 Z"
        fill="url(#ms-snow)"
        opacity="0.9"
      />
      {/* forested ridge */}
      <path
        d="M0 250 C 120 205, 210 235, 300 215 S 470 180, 560 210 S 720 245, 820 215 S 1010 170, 1120 205 S 1320 240, 1440 210 L1440 360 L0 360 Z"
        fill="url(#ms-mid)"
      />
      {/* winding road on the near hill */}
      <path
        d="M0 300 C 160 265, 260 300, 380 280 S 600 240, 720 270 S 960 310, 1100 280 S 1330 250, 1440 275 L1440 360 L0 360 Z"
        fill="url(#ms-near)"
      />
      <path
        d="M90 352 C 260 320, 300 300, 430 296 S 640 268, 760 284 S 1000 300, 1120 292"
        fill="none"
        stroke="oklch(0.79 0.12 184)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="2 10"
        opacity="0.85"
      />
    </svg>
  );
}
