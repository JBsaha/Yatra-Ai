"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The endless hike: snowy peaks, a forest behind the trail, and a small group of silhouette
 * hikers who never stop exploring. Every two minutes they walk through a thunderstorm
 * (umbrellas), a rainbow (the kid jumps in puddles), snow (beanies, a caught flake), wind
 * (a kite), strong sun (shaded eyes), a bear at dusk (everyone stops, torches on), a night
 * camp, and a misty dawn. Deer, yaks, goats, an eagle, birds and a red panda share the hills.
 *
 * All art is drawn here in SVG. A requestAnimationFrame clock only writes a few CSS
 * variables and data-attributes on the root; CSS does the motion. Purely decorative.
 */

const W = 1440;
const H = 360;
const GROUND = 292;
const CYCLE = 120;
/** The calm campfire moment, used for print and reduced motion. */
export const TRAIL_CAMP_MOMENT = 88;
const INK = "oklch(0.13 0.02 262)";
const ANIMAL = "oklch(0.17 0.025 255)";
const CREAM = "oklch(0.9 0.03 85)";
const ANIMAL_BASE = 286;

/* ---------- deterministic geometry (same on server and client) ---------- */

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Wave = [amp: number, period: number, phase: number];
const wave = (x: number, base: number, terms: Wave[]) =>
  base + terms.reduce((s, [a, p, ph]) => s + a * Math.sin((2 * Math.PI * x) / p + ph), 0);

/** A filled band two periods wide, so it can scroll left by W and loop seamlessly. */
function band(base: number, terms: Wave[], step = 16) {
  let d = `M0 ${H}`;
  for (let x = 0; x <= W * 2; x += step) d += ` L${x} ${wave(x, base, terms).toFixed(1)}`;
  return `${d} L${W * 2} ${H} Z`;
}
function line(base: number, terms: Wave[], step = 16) {
  let d = "";
  for (let x = 0; x <= W * 2; x += step) d += `${x === 0 ? "M" : " L"}${x} ${wave(x, base, terms).toFixed(1)}`;
  return d;
}

const MID: Wave[] = [
  [10, 720, 0.6],
  [7, 480, 2.1],
  [3, 160, 1],
];
const BACK: Wave[] = [
  [5, 480, 1.3],
  [3, 240, 0.2],
];
const NEAR: Wave[] = [
  [2.2, 360, 0.4],
  [1.2, 180, 1.7],
];
const BACK_BASE = 268;
const MID_PATH = band(224, MID);
const BACK_PATH = band(BACK_BASE, BACK);
const NEAR_PATH = band(GROUND, NEAR);
const TRAIL_PATH = line(GROUND + 9, NEAR);

const r = mulberry32(20261209);
const PINES = Array.from({ length: 22 }, () => {
  const x = Math.round(r() * W);
  return { x, h: 16 + Math.round(r() * 18), w: 9 + Math.round(r() * 6) };
}).flatMap((p) => [p, { ...p, x: p.x + W }]);

const STARS = Array.from({ length: 26 }, () => ({
  x: Math.round(200 + r() * 1100),
  y: Math.round(8 + r() * 120),
  s: +(0.7 + r() * 1.1).toFixed(2),
  d: +(-r() * 3).toFixed(2),
}));
const DROPS = Array.from({ length: 70 }, (_, i) => ({
  x: Math.round(240 + r() * 1040),
  y: Math.round(r() * 120),
  dur: +(0.55 + r() * 0.35).toFixed(2),
  delay: +(-r() * 1).toFixed(2),
  dense: i % 2 === 1,
}));
const FLAKES = Array.from({ length: 56 }, (_, i) => ({
  x: Math.round(240 + r() * 1040),
  y: Math.round(r() * 60),
  r: +(1.2 + r() * 1.8).toFixed(2),
  dur: +(7 + r() * 5).toFixed(2),
  delay: +(-r() * 12).toFixed(2),
  dense: i % 2 === 1,
}));
/** The forest right behind the trail: pines and round broadleaf trees. */
const TREES = Array.from({ length: 30 }, () => {
  const x = Math.round(r() * W);
  return { x, round: r() > 0.55, h: 22 + Math.round(r() * 22), d: +(-r() * 1.4).toFixed(2) };
}).flatMap((t) => [t, { ...t, x: t.x + W }]);
const LEAVES = Array.from({ length: 18 }, (_, i) => ({
  y: Math.round(120 + r() * 170),
  dur: +(2.2 + r() * 1.6).toFixed(2),
  delay: +(-r() * 3.8).toFixed(2),
  dy: Math.round(-40 + r() * 90),
  hue: r() < 0.5 ? 70 : 140,
  dense: i % 2 === 1,
}));
const PEAKS: [number, number][] = [
  [330, 120],
  [520, 70],
  [760, 40],
  [930, 80],
  [1120, 95],
];
const GUSTS = PEAKS.flatMap(([px, py], i) =>
  [0, 1, 2].map((k) => ({ x: px + 4 + k * 3, y: py + 4 + k * 2, delay: -(i * 1.3 + k * 1.9) })),
);
const SPARKS = [0, 1, 2, 3, 4, 5].map((i) => ({ x: -6 + i * 2.4, delay: -(i * 0.37) }));
const STREAKS: [number, number][] = [
  [1300, 150],
  [1380, 210],
  [1250, 250],
  [1420, 110],
  [1340, 180],
  [1290, 270],
];
const FLOCK: [number, number][] = [
  [0, 0],
  [-13, -7],
  [-13, 7],
  [-26, -14],
  [-26, 14],
  [-39, -21],
  [-39, 21],
];
const RAINBOW = [
  "oklch(0.65 0.2 25)",
  "oklch(0.76 0.16 60)",
  "oklch(0.88 0.16 95)",
  "oklch(0.74 0.17 150)",
  "oklch(0.66 0.15 240)",
  "oklch(0.56 0.18 300)",
];

/* ---------- the story clock ---------- */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ramp = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const env = (t: number, a: number, b: number, f: number) => Math.min(ramp(t, a, a + f), 1 - ramp(t, b - f, b));
const within = (t: number, a: number, b: number) => t >= a && t < b;

type Phase = "walk" | "play" | "rain" | "rainbow" | "deer" | "snow" | "wind" | "sun" | "bear" | "camp" | "fog";

function sample(t: number) {
  const rain = env(t, 8, 20, 2);
  const bow = env(t, 19.5, 27, 1.5);
  const snow = env(t, 34, 46, 2);
  const wind = env(t, 46, 56, 1.5);
  const sun = env(t, 56, 66, 2.5);
  const dusk = env(t, 66.5, 96, 2.5);
  const fog = env(t, 95, 107, 2.5);
  const camp = within(t, 82.5, 94);
  const bear = within(t, 70, 80);
  const deer = within(t, 25.5, 34);
  const skip = within(t, 2.5, 6.5);
  const chase = within(t, 109, 115.5);
  const phase: Phase = bear
    ? "bear"
    : rain > 0.5
      ? "rain"
      : bow > 0.5
        ? "rainbow"
        : deer
          ? "deer"
          : snow > 0.5
            ? "snow"
            : wind > 0.5
              ? "wind"
              : sun > 0.5
                ? "sun"
                : camp
                  ? "camp"
                  : fog > 0.5
                    ? "fog"
                    : skip || chase
                      ? "play"
                      : "walk";
  return {
    vars: { rain, snow, sun, dusk, bow, wind, fog, cloud: Math.max(rain, snow * 0.8, wind * 0.35) },
    flags: {
      // weather
      rain: within(t, 9.2, 19.2),
      bolta: within(t, 12.4, 12.62) || within(t, 12.8, 12.98),
      boltb: within(t, 16.3, 16.55),
      snow: within(t, 35, 45.5),
      wind: within(t, 46.5, 55.5),
      sun: within(t, 57, 65.5),
      camp,
      rainvis: rain > 0,
      snowvis: snow > 0,
      windvis: wind > 0,
      fogvis: fog > 0,
      // the kid
      skip,
      splash: within(t, 21.5, 25),
      catch: within(t, 38.5, 40.5),
      kite: within(t, 47.5, 55),
      chase,
      // wildlife
      birds: within(t, 0.5, 10) || within(t, 107.5, 117),
      deer,
      yak: within(t, 35.5, 45.5),
      goats: within(t, 57.5, 65.5),
      eagle: within(t, 56, 66),
      bear,
      bearwalk: within(t, 70, 73) || within(t, 76.6, 80),
      halt: within(t, 72.5, 79.2),
      torch: within(t, 73.2, 78.6),
      panda: within(t, 97, 105),
    },
    phase,
  };
}

const CAPTION: Record<Phase, string> = {
  walk: "Exploring the trail",
  play: "Little explorer at play",
  rain: "Thunderstorm on the trail · Trip Rescue has it covered",
  rainbow: "The rain passes · puddles are for jumping",
  deer: "Deer ahead · enjoy them from a distance",
  snow: "Snowfall · warm layers on the packing list",
  wind: "Windy ridge · a perfect day for a kite",
  sun: "Strong sun · time for shade and water",
  bear: "A bear nearby · stop, stay calm, let it pass",
  camp: "Camp for the night · rest is part of the plan",
  fog: "Misty dawn · a red panda peeks out",
};

/* ---------- characters ---------- */

type Kind = "lead" | "pack" | "child" | "plain";
type HikerSpec = {
  x: number;
  kind: Kind;
  s: number;
  step: number;
  off: number;
  color: string;
  delay: number;
  torch?: boolean;
};

const K = 1.4; // overall figure size
const HIKERS: HikerSpec[] = [
  { x: 586, kind: "pack", s: 1.02 * K, step: 0.9, off: -0.2, color: "oklch(0.7 0.17 22)", delay: 0.45 },
  { x: 640, kind: "plain", s: 0.98 * K, step: 0.95, off: -0.7, color: "oklch(0.74 0.14 235)", delay: 0.3 },
  { x: 690, kind: "child", s: 0.74 * K, step: 0.62, off: -0.3, color: "oklch(0.84 0.15 85)", delay: 0.6 },
  { x: 734, kind: "pack", s: 1 * K, step: 0.88, off: -0.5, color: "oklch(0.7 0.16 300)", delay: 0.35, torch: true },
  { x: 790, kind: "lead", s: 1.06 * K, step: 0.92, off: -0.1, color: "oklch(0.8 0.13 184)", delay: 0, torch: true },
];
const CHILD = HIKERS.find((h) => h.kind === "child")!;
/** where the kid's raised hand is, for the kite string */
const HAND = { x: CHILD.x + 4.6 * CHILD.s, y: GROUND - 42 * CHILD.s };
/** torch tip in hiker coordinates */
const TORCH_TIP = { x: 15.6, y: -29.7 };

function Hiker({ h }: { h: HikerSpec }) {
  const style = { "--step": `${h.step}s`, "--off": `${h.off}s`, "--acc-delay": `${h.delay}s` } as CSSProperties;
  const body = (
    <g className="ts-hunch">
      <g className="ts-bob">
        {/* legs */}
        <line className="ts-leg" x1="0" y1="-16" x2="0" y2="0" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
        <line className="ts-leg ts-leg-b" x1="0" y1="-16" x2="0" y2="0" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
        {/* pack */}
        {h.kind === "pack" && <path d="M-4 -32 h-7 a2.5 2.5 0 0 0 -2.5 2.5 v12 a2.5 2.5 0 0 0 2.5 2.5 h7 z" fill={INK} />}
        {h.kind === "plain" && <path d="M-4 -29 h-4.5 a2 2 0 0 0 -2 2 v7 a2 2 0 0 0 2 2 h4.5 z" fill={INK} />}
        {/* torso and head */}
        <path d="M-4.6 -29.5 C-3 -32.6 3.6 -32.6 4.8 -29.5 L4.2 -15 L-4 -15 Z" fill={INK} />
        <circle cx="1" cy="-35.6" r="4.4" fill={INK} />
        {/* snow: beanie and scarf */}
        <g className="ts-beanie">
          <path d="M-3.6 -37.2 A4.7 4.7 0 0 1 5.6 -37.2 Z" fill={h.color} />
          <circle cx="1" cy="-41.6" r="1.5" fill={h.color} />
        </g>
        <g className="ts-scarf">
          <rect x="-4" y="-31.4" width="9" height="2.6" rx="1.2" fill={h.color} />
          <path className="ts-scarf-tail" d="M-3.4 -30 l-6.5 1.6 l0.6 2.2 l6.4 -1.4 z" fill={h.color} />
        </g>
        {/* sun: cap brim and the shading arm */}
        <path className="ts-cap" d="M-3.4 -38.6 A4.6 4.6 0 0 1 5.4 -38.6 L10 -38 L10 -36.8 L-3.4 -37.2 Z" fill={h.color} />
        <polyline
          className="ts-shade"
          points="0.5,-28 6.5,-31 4.6,-37.4"
          fill="none"
          stroke={INK}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* walking arm (hidden while busy with umbrella / shading / torch / kite) */}
        <g className="ts-arm-wrap">
          <line className="ts-arm" x1="0.5" y1="-28" x2="0.5" y2="-17" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        </g>
        {h.kind === "lead" && (
          <>
            <polyline points="0.5,-28 7,-22" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
            <line x1="7" y1="-24" x2="11" y2="0" stroke={INK} strokeWidth="1.7" strokeLinecap="round" />
          </>
        )}
        {h.kind === "child" && (
          <g className="ts-catch">
            <polyline
              points="0.5,-28 3.5,-36 4.6,-42"
              fill="none"
              stroke={INK}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle className="ts-caught" cx="5" cy="-45.5" r="1.6" fill="white" />
          </g>
        )}
        {/* dusk: a torch held out towards the trees */}
        {h.torch && (
          <g className="ts-torch">
            <polyline
              points="0.5,-28 7,-27.5 11,-29.5"
              fill="none"
              stroke={INK}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="10" y="-31.4" width="5.2" height="3.4" rx="0.8" fill={INK} />
            <circle cx={TORCH_TIP.x} cy={TORCH_TIP.y} r="1.5" fill="oklch(0.97 0.1 95)" />
          </g>
        )}
        {/* rain: umbrella pops open */}
        <g className="ts-umb">
          <line x1="1.5" y1="-27" x2="1.5" y2="-52" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M-12 -50 Q1.5 -66 15 -50 Q11.6 -52.6 8.3 -50 Q5 -52.6 1.5 -50 Q-2 -52.6 -5.3 -50 Q-8.6 -52.6 -12 -50 Z"
            fill={h.color}
          />
          <line x1="1.5" y1="-58" x2="1.5" y2="-61.5" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      </g>
    </g>
  );

  if (h.kind === "child") {
    return (
      <g className="ts-hiker ts-child" style={style}>
        <g className="ts-child-move">
          <g className="ts-child-jump">
            <g transform={`translate(${h.x} ${GROUND}) scale(${h.s})`}>{body}</g>
          </g>
        </g>
      </g>
    );
  }
  return (
    <g className={cn("ts-hiker", h.torch && "ts-has-torch")} style={style}>
      <g transform={`translate(${h.x} ${GROUND}) scale(${h.s})`}>{body}</g>
    </g>
  );
}

/** Seated by the fire, facing right (mirror with flip). Origin = where they sit. */
function Sitter({ x, flip = false, s = 1 }: { x: number; flip?: boolean; s?: number }) {
  return (
    <g transform={`translate(${x} ${GROUND}) scale(${flip ? -s : s} ${s})`}>
      <path d="M-3.4 -20 C-1.6 -22.6 4 -22.6 5 -19.4 L4 -6 L-3.4 -6 Z" fill={INK} />
      <circle cx="2.2" cy="-25" r="4.2" fill={INK} />
      <polyline points="-1,-6 9,-6 11,0" fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="3" y1="-17" x2="10.5" y2="-11" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
    </g>
  );
}

/* ---------- wildlife (all face left; origin = between the feet) ---------- */

type CritterProps = { x: number; s: number; beat: number; d?: number; className: string; children: ReactNode };
function Critter({ x, s, beat, d = 0, className, children }: CritterProps) {
  return (
    <g transform={`translate(${x} ${ANIMAL_BASE}) scale(${s})`}>
      <g className={className} style={{ "--beat": `${beat}s`, "--d": `${d}s` } as CSSProperties}>
        <g className="ts-move">{children}</g>
      </g>
    </g>
  );
}

function Deer({ stag = false }: { stag?: boolean }) {
  return (
    <g className="ts-flip ts-pivot">
      <g className="ts-bound">
        <ellipse cx="2" cy="-17" rx="11" ry="5.5" fill={ANIMAL} />
        <g stroke={ANIMAL} strokeWidth="1.8" strokeLinecap="round">
          <line x1="-6" y1="-14" x2="-7" y2="0" />
          <line x1="-3" y1="-14" x2="-2.5" y2="0" />
          <line x1="7" y1="-14" x2="8" y2="0" />
          <line x1="10" y1="-14" x2="11.5" y2="0" />
        </g>
        <circle className="ts-tailflash" cx="13.2" cy="-19" r="1.8" fill={CREAM} />
        <g transform="translate(-7 -20)">
          <g className="ts-head ts-pivot">
            <path d="M0 2 L-3 -11 L1 -11 L3 0 Z" fill={ANIMAL} />
            <ellipse cx="-4" cy="-12.5" rx="4.6" ry="2.5" fill={ANIMAL} />
            <path d="M0 -13.5 l2.6 -3.4 l0.3 3 z" fill={ANIMAL} />
            {stag && (
              <path
                d="M-1 -14.5 l-1.2 -6 M-1.6 -17.5 l-3 -2 M-0.4 -14.5 l2.6 -5.6 M1.4 -18.4 l2.6 -1"
                stroke={ANIMAL}
                strokeWidth="1.1"
                strokeLinecap="round"
                fill="none"
              />
            )}
          </g>
        </g>
      </g>
    </g>
  );
}

function Goat() {
  return (
    <g className="ts-bound">
      <ellipse cx="1" cy="-12" rx="8.5" ry="4.6" fill={ANIMAL} />
      <g stroke={ANIMAL} strokeWidth="1.6" strokeLinecap="round">
        <line x1="-5" y1="-9" x2="-5.5" y2="0" />
        <line x1="-2.5" y1="-9" x2="-2" y2="0" />
        <line x1="5" y1="-9" x2="5.5" y2="0" />
        <line x1="7.5" y1="-9" x2="8.5" y2="0" />
      </g>
      <path d="M9 -14 l2.5 -2.5" stroke={ANIMAL} strokeWidth="1.4" strokeLinecap="round" />
      <g transform="translate(-6 -14)">
        <g className="ts-head ts-pivot">
          <path d="M0 2 L-2 -6 L1.5 -6 L3 0 Z" fill={ANIMAL} />
          <ellipse cx="-3" cy="-7" rx="3.8" ry="2.3" fill={ANIMAL} />
          <path d="M-1 -8.5 q1.5 -5 5.5 -4" stroke={ANIMAL} strokeWidth="1.3" strokeLinecap="round" fill="none" />
          <path d="M-5.6 -5.6 l-0.6 3" stroke={ANIMAL} strokeWidth="1.1" strokeLinecap="round" />
        </g>
      </g>
    </g>
  );
}

function Yak() {
  return (
    <g className="ts-trot">
      <g fill={ANIMAL}>
        <rect x="-12" y="-8" width="4" height="8" rx="1" />
        <rect x="-7" y="-8" width="4" height="8" rx="1" />
        <rect x="7" y="-8" width="4" height="8" rx="1" />
        <rect x="12" y="-8" width="4" height="8" rx="1" />
        <path d="M-15 -13 C-15 -24 -5 -29 5 -27 C14 -27 19 -21 19 -12 L19 -6 L16 -4 L13 -7 L10 -3 L6 -6 L2 -3 L-2 -6 L-6 -3 L-10 -6 L-13 -3 L-15 -7 Z" />
      </g>
      <path d="M19 -18 q4 2 3 9" stroke={ANIMAL} strokeWidth="2" strokeLinecap="round" fill="none" />
      <g transform="translate(-14 -14)">
        <g className="ts-yak-head ts-pivot">
          <ellipse cx="-5" cy="3" rx="5.2" ry="4.2" fill={ANIMAL} />
          <path d="M-7 -0.5 q-5 -3 -3 -7 M-2.5 -0.5 q4 -3 2 -7" stroke={CREAM} strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </g>
      </g>
    </g>
  );
}

/** Himalayan black bear, with the pale V on its chest. Rears up about its back feet. */
function Bear() {
  return (
    <g className="ts-bear-flip ts-pivot">
      <g transform="translate(18 0)">
        <g className="ts-bear-rear ts-pivot">
          <g transform="translate(-18 0)">
            <g fill={ANIMAL}>
              <rect className="ts-bleg" x="-18" y="-13" width="6.5" height="13" rx="2" />
              <rect className="ts-bleg ts-bleg-b" x="-10.5" y="-13" width="6.5" height="13" rx="2" />
              <rect className="ts-bleg ts-bleg-b" x="9" y="-13" width="6.5" height="13" rx="2" />
              <rect className="ts-bleg" x="15.5" y="-13" width="6.5" height="13" rx="2" />
              <path d="M-24 -18 C-24 -30 -10 -35 2 -32 C14 -34 26 -28 26 -16 C26 -10 22 -8 18 -8 L-18 -8 C-22 -9 -24 -13 -24 -18 Z" />
              <circle cx="-26" cy="-24" r="7.5" />
              <ellipse cx="-33.5" cy="-21.5" rx="4.6" ry="3.2" />
              <circle cx="-29" cy="-31" r="2.8" />
              <circle cx="-22.5" cy="-31.5" r="2.8" />
            </g>
            <path d="M-24 -15.5 L-20.5 -11 L-17 -15.5" stroke={CREAM} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <circle className="ts-bear-eye" cx="-29.5" cy="-25.5" r="1" fill="oklch(0.92 0.16 95)" />
          </g>
        </g>
      </g>
    </g>
  );
}

/** Red panda: rusty coat, dark legs, ringed tail. */
function RedPanda() {
  const RUST = "oklch(0.6 0.15 42)";
  return (
    <g className="ts-panda-flip ts-pivot">
      <g className="ts-trot">
        <g fill="oklch(0.2 0.03 30)">
          <rect x="-6" y="-4.5" width="2.4" height="4.5" rx="1" />
          <rect x="-2.8" y="-4.5" width="2.4" height="4.5" rx="1" />
          <rect x="3.6" y="-4.5" width="2.4" height="4.5" rx="1" />
          <rect x="6.6" y="-4.5" width="2.4" height="4.5" rx="1" />
        </g>
        <g transform="translate(7 -8)">
          <g className="ts-panda-tail ts-pivot">
            <path d="M0 0 C5 -1 9 -4 12 -9" stroke={RUST} strokeWidth="4.4" strokeLinecap="round" fill="none" />
            <path d="M0 0 C5 -1 9 -4 12 -9" stroke="oklch(0.32 0.08 35)" strokeWidth="4.5" strokeDasharray="2.2 2.6" fill="none" />
          </g>
        </g>
        <ellipse cx="0" cy="-7" rx="8.5" ry="4.4" fill={RUST} />
        <circle cx="-9" cy="-9.5" r="4.2" fill={RUST} />
        <path d="M-12 -12.5 l-0.8 -3.2 l2.8 1.4 z M-7.6 -13.2 l0.4 -3.3 l2.2 2.2 z" fill={RUST} />
        <circle cx="-11.4" cy="-9" r="1.5" fill={CREAM} />
        <circle cx="-13" cy="-8.4" r="0.9" fill="oklch(0.2 0.03 30)" />
      </g>
    </g>
  );
}

/* ---------- the scene ---------- */

export function TrailStory({
  className,
  caption = true,
  tone = "dark",
  still,
}: {
  className?: string;
  /** show the small chip that names the current moment */
  caption?: boolean;
  /** "dark" for navy surfaces; "auto" turns into soft daylight hills in light mode */
  tone?: "dark" | "auto";
  /** a fixed moment in the story (seconds), drawn once with no motion, e.g. for print */
  still?: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("walk");
  // Unique gradient ids, so two scenes on one page never borrow each other's colours.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const g = (name: string) => `${uid}-${name}`;
  const u = (name: string) => `url(#${uid}-${name})`;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const last: Record<string, number | boolean> = {};
    let current: Phase = "walk";

    const apply = (s: ReturnType<typeof sample>) => {
      for (const [k, v] of Object.entries(s.vars)) {
        const q = Math.round(v * 100) / 100;
        if (last[k] !== q) {
          last[k] = q;
          el.style.setProperty(`--${k}`, String(q));
        }
      }
      for (const [k, v] of Object.entries(s.flags)) {
        if (last[`f-${k}`] !== v) {
          last[`f-${k}`] = v;
          if (v) el.dataset[k] = "";
          else delete el.dataset[k];
        }
      }
      if (s.phase !== current) {
        current = s.phase;
        setPhase(s.phase);
      }
    };

    // A fixed moment (print), or reduced motion: one calm still frame by the campfire.
    if (still !== undefined || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply(sample(still ?? TRAIL_CAMP_MOMENT));
      return;
    }

    let t = 0;
    let prev = 0;
    let raf = 0;
    let inView = true;
    const frame = (now: number) => {
      const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0;
      prev = now;
      t = (t + dt) % CYCLE;
      apply(sample(t));
      raf = requestAnimationFrame(frame);
    };
    const sync = () => {
      const run = inView && document.visibilityState === "visible";
      if (run && !raf) {
        prev = 0;
        delete el.dataset.paused;
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        el.dataset.paused = "";
      }
    };
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    sync();
    // Development aid: jump the story clock, e.g. __trailSeek(70) for the bear.
    if (process.env.NODE_ENV === "development") {
      (window as unknown as { __trailSeek?: (s: number) => void }).__trailSeek = (s) => {
        t = s % CYCLE;
      };
    }
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [still]);

  return (
    <div
      ref={root}
      aria-hidden="true"
      data-tone={tone}
      data-still={still !== undefined ? "" : undefined}
      className={cn("ts pointer-events-none select-none", className)}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMax slice"
        className="ts-svg absolute inset-0 size-full"
        focusable="false"
      >
        <defs>
          <linearGradient id={g("far")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--ts-far-0)" }} />
            <stop offset="1" style={{ stopColor: "var(--ts-far-1)" }} />
          </linearGradient>
          <linearGradient id={g("snowcap")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="oklch(0.99 0.01 230)" />
            <stop offset="1" stopColor="oklch(0.86 0.04 230)" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id={g("mid")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--ts-mid-0)" }} />
            <stop offset="0.55" style={{ stopColor: "var(--ts-mid-1)" }} />
            <stop offset="1" style={{ stopColor: "var(--ts-mid-2)" }} />
          </linearGradient>
          <linearGradient id={g("near")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--ts-near-0)" }} />
            <stop offset="1" style={{ stopColor: "var(--ts-near-1)" }} />
          </linearGradient>
          <linearGradient id={g("beam")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="oklch(0.95 0.12 85)" stopOpacity="0.7" />
            <stop offset="1" stopColor="oklch(0.95 0.12 85)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={g("torch")} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="oklch(0.97 0.1 95)" stopOpacity="0.8" />
            <stop offset="1" stopColor="oklch(0.97 0.1 95)" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={g("sun")} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="oklch(0.98 0.08 95)" />
            <stop offset="0.6" stopColor="oklch(0.9 0.15 80)" />
            <stop offset="1" stopColor="oklch(0.85 0.16 70)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={g("glow")} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="oklch(0.85 0.16 65)" stopOpacity="0.85" />
            <stop offset="1" stopColor="oklch(0.7 0.18 45)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={g("fog")} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="oklch(0.95 0.01 250)" stopOpacity="0.85" />
            <stop offset="1" stopColor="oklch(0.95 0.01 250)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* night sky stars (only at dusk) */}
        <g style={{ opacity: "var(--dusk)" }}>
          {STARS.map((s, i) => (
            <circle key={i} className="ts-star" cx={s.x} cy={s.y} r={s.s} fill="white" style={{ animationDelay: `${s.d}s` }} />
          ))}
        </g>

        {/* the sun and its slow-turning rays */}
        <g style={{ opacity: "var(--sun)" }}>
          <g transform="translate(1050 74)">
            <g className="ts-rays">
              {Array.from({ length: 12 }, (_, i) => (
                <path key={i} d="M-3 -40 L0 -92 L3 -40 Z" fill="oklch(0.95 0.12 85)" opacity="0.55" transform={`rotate(${i * 30})`} />
              ))}
            </g>
          </g>
          <circle cx="1050" cy="74" r="44" fill={u("sun")} />
        </g>

        {/* distant snow range (static: it's far away) */}
        <path
          d="M0 210 L120 170 L210 190 L330 120 L420 150 L520 70 L600 115 L660 95 L760 40 L850 100 L930 80 L1030 130 L1120 95 L1220 140 L1330 110 L1440 150 L1440 360 L0 360 Z"
          fill={u("far")}
        />
        {PEAKS.map(([px, py]) => (
          <path
            key={px}
            d={`M${px - 30} ${py + 24} L${px} ${py} L${px + 32} ${py + 26} L${px + 18} ${py + 19} L${px + 7} ${py + 28} L${px - 5} ${py + 18} L${px - 17} ${py + 27} Z`}
            fill={u("snowcap")}
          />
        ))}
        {/* snow blowing off the summits */}
        <g className="ts-gusts">
          {GUSTS.map((g, i) => (
            <circle key={i} className="ts-gust" cx={g.x} cy={g.y} r="1.4" fill="white" style={{ animationDelay: `${g.delay}s` }} />
          ))}
        </g>

        {/* rainbow after the storm */}
        <g style={{ opacity: "calc(var(--bow) * 0.6)" }}>
          {RAINBOW.map((c, i) => {
            const rad = 280 - i * 6;
            return <path key={c} d={`M${900 - rad} 300 A${rad} ${rad} 0 0 1 ${900 + rad} 300`} stroke={c} strokeWidth="6" fill="none" />;
          })}
        </g>

        {/* lightning */}
        <g className="ts-bolt ts-bolt-a">
          <path d="M430 6 L412 70 L428 70 L404 150 L420 150 L394 236" stroke="oklch(0.95 0.08 250)" strokeWidth="9" opacity="0.25" fill="none" strokeLinejoin="round" />
          <path d="M430 6 L412 70 L428 70 L404 150 L420 150 L394 236" stroke="white" strokeWidth="2.6" fill="none" strokeLinejoin="round" />
        </g>
        <g className="ts-bolt ts-bolt-b">
          <path d="M1010 10 L996 64 L1010 64 L988 140 L1002 140 L982 214" stroke="oklch(0.95 0.08 250)" strokeWidth="9" opacity="0.25" fill="none" strokeLinejoin="round" />
          <path d="M1010 10 L996 64 L1010 64 L988 140 L1002 140 L982 214" stroke="white" strokeWidth="2.6" fill="none" strokeLinejoin="round" />
        </g>

        {/* clouds for rain, snow and wind */}
        <g style={{ opacity: "var(--cloud)" }}>
          <g className="ts-cloud">
            {[
              [380, 56, 1],
              [620, 34, 1.25],
              [880, 52, 1.1],
              [1130, 30, 0.9],
            ].map(([cx, cy, s]) => (
              <g key={cx} transform={`translate(${cx} ${cy}) scale(${s})`} style={{ fill: "var(--ts-cloud)" }}>
                <ellipse cx="0" cy="0" rx="62" ry="17" />
                <ellipse cx="-24" cy="-10" rx="28" ry="18" />
                <ellipse cx="18" cy="-16" rx="32" ry="22" />
              </g>
            ))}
          </g>
        </g>

        {/* a flock of birds crossing the sky */}
        <g className="ts-birds-layer">
          <g transform="translate(0 92)">
            <g className="ts-flock">
              {FLOCK.map(([bx, by], i) => (
                <g key={i} transform={`translate(${bx} ${by})`}>
                  <path
                    className="ts-bird"
                    d="M-5 0 Q-2.5 -3.2 0 0 Q2.5 -3.2 5 0"
                    fill="none"
                    stroke={ANIMAL}
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    style={{ animationDelay: `${-i * 0.13}s` }}
                  />
                </g>
              ))}
            </g>
          </g>
        </g>

        {/* an eagle circling in the strong sun */}
        <g className="ts-eagle-layer" style={{ opacity: "var(--sun)" }}>
          <g transform="translate(860 104)">
            <g className="ts-eagle-orbit ts-pivot">
              <g transform="translate(62 0)">
                <g className="ts-eagle-counter ts-pivot">
                  <path d="M-15 0 Q-8 -6 0 1 Q8 -6 15 0 Q8 -2 0 4 Q-8 -2 -15 0 Z" fill={ANIMAL} />
                </g>
              </g>
            </g>
          </g>
        </g>

        {/* forested middle ridge (slow scroll) */}
        <g className="ts-scroll-mid">
          <path d={MID_PATH} fill={u("mid")} />
          {PINES.map((p, i) => {
            const y = wave(p.x, 224, MID) + 3;
            return (
              <path
                key={i}
                d={`M${p.x} ${(y - p.h).toFixed(1)} L${p.x + p.w / 2} ${y.toFixed(1)} L${p.x - p.w / 2} ${y.toFixed(1)} Z`}
                style={{ fill: "var(--ts-pine)" }}
              />
            );
          })}
        </g>

        {/* the forest just behind the trail (medium scroll; sways in the wind) */}
        <g className="ts-scroll-back">
          <path d={BACK_PATH} style={{ fill: "var(--ts-back)" }} />
          {TREES.map((t, i) => {
            // rounded, so server and browser draw identical paths
            const y = Math.round((wave(t.x, BACK_BASE, BACK) + 5) * 10) / 10;
            const { x, h } = t;
            return (
              <g key={i} className="ts-sway" style={{ fill: "var(--ts-tree)", animationDelay: `${t.d}s` }}>
                {t.round ? (
                  <>
                    <rect x={x - 1.3} y={(y - h * 0.42).toFixed(1)} width="2.6" height={(h * 0.42).toFixed(1)} />
                    <ellipse cx={x} cy={(y - h * 0.64).toFixed(1)} rx={(h * 0.3).toFixed(1)} ry={(h * 0.36).toFixed(1)} />
                    <ellipse cx={(x + h * 0.18).toFixed(1)} cy={(y - h * 0.5).toFixed(1)} rx={(h * 0.2).toFixed(1)} ry={(h * 0.22).toFixed(1)} />
                  </>
                ) : (
                  <path
                    d={[
                      [x, y - h],
                      [x + h * 0.15, y - h * 0.55],
                      [x + h * 0.09, y - h * 0.55],
                      [x + h * 0.22, y],
                      [x - h * 0.22, y],
                      [x - h * 0.09, y - h * 0.55],
                      [x - h * 0.15, y - h * 0.55],
                    ]
                      .map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`)
                      .join(" ") + " Z"}
                  />
                )}
              </g>
            );
          })}
        </g>

        {/* wildlife at the forest edge */}
        <g className="ts-yak-layer">
          <Critter x={930} s={1.3} beat={10} className="ts-yak">
            <Yak />
          </Critter>
          <Critter x={978} s={1.12} beat={10} d={0.6} className="ts-yak">
            <Yak />
          </Critter>
        </g>
        <g className="ts-deer-layer">
          <Critter x={872} s={1.25} beat={8.5} className="ts-deer">
            <Deer />
          </Critter>
          <Critter x={906} s={0.9} beat={8.5} d={0.3} className="ts-deer">
            <Deer />
          </Critter>
          <Critter x={948} s={1.3} beat={8.5} d={0.15} className="ts-deer">
            <Deer stag />
          </Critter>
        </g>
        <g className="ts-goat-layer">
          <Critter x={470} s={1.15} beat={8} className="ts-goat">
            <Goat />
          </Critter>
          <Critter x={500} s={1} beat={8} d={0.25} className="ts-goat">
            <Goat />
          </Critter>
        </g>
        <g className="ts-bear-layer">
          <g transform={`translate(962 ${ANIMAL_BASE}) scale(1.45)`}>
            <g className="ts-bear-move">
              <Bear />
            </g>
          </g>
        </g>
        <g className="ts-panda-layer">
          <g transform={`translate(892 ${ANIMAL_BASE}) scale(1.35)`}>
            <g className="ts-panda-move">
              <RedPanda />
            </g>
          </g>
        </g>

        {/* near ground with the trail (walking speed) */}
        <g className="ts-scroll-near">
          <path d={NEAR_PATH} fill={u("near")} />
          <path
            d={TRAIL_PATH}
            fill="none"
            stroke="oklch(0.79 0.12 184)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="2 12"
            opacity="0.7"
          />
        </g>

        {/* camp: tent and people resting, the kid toasting a marshmallow */}
        <g className="ts-camp">
          <g transform={`translate(586 ${GROUND}) scale(${K})`}>
            <g className="ts-tent">
              <path d="M-27 0 L0 -35 L27 0 Z" fill="oklch(0.55 0.15 300)" />
              <path d="M0 -35 L27 0 L14 0 Z" fill="oklch(0.45 0.14 300)" />
              <path d="M-7 0 L0 -15 L7 0 Z" fill={INK} />
            </g>
          </g>
          <Sitter x={654} s={K} />
          <Sitter x={680} s={0.74 * K} />
          <line x1="690.5" y1="280.6" x2="704" y2="268" stroke="oklch(0.45 0.05 60)" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="705.2" cy="267" r="2.3" fill="oklch(0.95 0.02 90)" />
          <Sitter x={746} flip s={K} />
          <Sitter x={774} flip s={1.04 * K} />
        </g>

        {/* puddle splash under the kid */}
        <g transform={`translate(${CHILD.x + 1} ${GROUND + 1})`}>
          <ellipse className="ts-puddle" cx="0" cy="0" rx="17" ry="2.6" fill="oklch(0.62 0.07 230)" />
          <ellipse className="ts-ripple" cx="0" cy="0" rx="9" ry="1.6" fill="none" stroke="oklch(0.85 0.05 230)" strokeWidth="1" />
          {[-16, -10, -5, 5, 10, 16].map((dx) => (
            <circle key={dx} className="ts-sdrop" cx="0" cy="-1" r="1.3" fill="oklch(0.85 0.05 230)" style={{ "--dx": dx } as CSSProperties} />
          ))}
        </g>

        {/* the kid's kite on the windy ridge */}
        <g className="ts-kite" transform={`translate(${HAND.x.toFixed(1)} ${HAND.y.toFixed(1)})`}>
          <g className="ts-kite-sway ts-pivot">
            <path d="M0 0 Q55 -30 118 -100" stroke="oklch(0.94 0.02 250)" strokeWidth="1.1" opacity="0.85" fill="none" />
            <g transform="translate(118 -104) scale(1.7) translate(-118 104)">
              <path d="M118 -118 L130 -104 L118 -88 Z" fill="oklch(0.7 0.19 25)" />
              <path d="M118 -118 L106 -104 L118 -88 Z" fill="oklch(0.86 0.16 90)" />
              <path d="M118 -118 L118 -88 M106 -104 L130 -104" stroke="oklch(0.3 0.04 60)" strokeWidth="0.7" />
              <path className="ts-kite-tail" d="M118 -88 q-6 7 0 13 q6 6 0 13 q-6 6 -2 12" stroke="oklch(0.7 0.19 25)" strokeWidth="1.2" fill="none" />
            </g>
          </g>
        </g>

        {/* the hikers */}
        <g className="ts-walkers">
          {HIKERS.map((h) => (
            <Hiker key={h.x} h={h} />
          ))}
        </g>

        {/* a butterfly the kid chases */}
        <g className="ts-butterfly" transform="translate(728 238)">
          <g className="ts-fly-path">
            <g transform="scale(1.9)">
              <g className="ts-fly-flap">
                <ellipse cx="-3" cy="-1" rx="3.4" ry="4.4" fill="oklch(0.8 0.17 60)" />
                <ellipse cx="3" cy="-1" rx="3.4" ry="4.4" fill="oklch(0.72 0.19 35)" />
              </g>
              <line x1="0" y1="-4" x2="0" y2="3" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
            </g>
          </g>
        </g>

        {/* light and mood washes */}
        <rect width={W} height={H} fill="oklch(0.25 0.04 255)" style={{ opacity: "calc(var(--cloud) * 0.28)" }} />
        <rect width={W} height={H} fill="oklch(0.2 0.08 290)" style={{ opacity: "calc(var(--dusk) * 0.42)" }} />
        <rect width={W} height={H} fill="oklch(0.88 0.12 80)" style={{ opacity: "calc(var(--sun) * 0.1)" }} />
        <rect width={W} height={H} fill="oklch(0.82 0.07 15)" style={{ opacity: "calc(var(--fog) * 0.12)" }} />
        <rect className="ts-flash" width={W} height={H} fill="white" />

        {/* torch beams reach into the trees */}
        <g className="ts-beams">
          {HIKERS.filter((h) => h.torch).map((h) => {
            const tx = h.x + TORCH_TIP.x * h.s;
            const ty = GROUND + TORCH_TIP.y * h.s;
            const len = 1010 - tx;
            return (
              <g key={h.x} transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)})`}>
                <g className="ts-beam ts-pivot" style={{ "--acc-delay": `${h.delay}s` } as CSSProperties}>
                  <path d={`M0 -1.5 L${len.toFixed(0)} -24 L${len.toFixed(0)} 34 L0 1.5 Z`} fill={u("torch")} />
                  <circle r="3.2" fill="oklch(0.97 0.1 95)" opacity="0.9" />
                </g>
              </g>
            );
          })}
        </g>

        {/* bonfire glows on top of the dusk */}
        <g className="ts-camp">
          <ellipse className="ts-glow" cx="713" cy={GROUND - 10} rx="90" ry="44" fill={u("glow")} />
          <g transform={`translate(713 ${GROUND}) scale(${K})`}>
            <line x1="-9" y1="-1" x2="9" y2="-4" stroke="oklch(0.3 0.05 50)" strokeWidth="3" strokeLinecap="round" />
            <line x1="-9" y1="-4" x2="9" y2="-1" stroke="oklch(0.26 0.05 50)" strokeWidth="3" strokeLinecap="round" />
            <path className="ts-flame" d="M-7 -3 C-8 -12 -2 -14 0 -24 C3 -15 8 -12 7 -3 Z" fill="oklch(0.72 0.19 45)" />
            <path
              className="ts-flame ts-flame-b"
              d="M-4 -3 C-5 -9 -1 -11 0 -17 C2 -11 5 -9 4 -3 Z"
              fill="oklch(0.88 0.16 85)"
            />
            {SPARKS.map((s, i) => (
              <circle key={i} className="ts-spark" cx={s.x} cy="-18" r="1.1" fill="oklch(0.9 0.15 80)" style={{ animationDelay: `${s.delay}s` }} />
            ))}
          </g>
        </g>

        {/* sun beams falling on the group */}
        <g style={{ opacity: "calc(var(--sun) * 0.55)" }}>
          <path d="M1030 90 L560 300 L640 300 Z" fill={u("beam")} />
          <path d="M1040 96 L690 300 L760 300 Z" fill={u("beam")} />
          <path d="M1060 100 L820 300 L870 300 Z" fill={u("beam")} />
        </g>

        {/* morning mist */}
        <g className="ts-fog-layer" style={{ opacity: "calc(var(--fog) * 0.85)" }}>
          <ellipse className="ts-fog ts-fog-a" cx="420" cy="250" rx="520" ry="46" fill={u("fog")} />
          <ellipse className="ts-fog ts-fog-b" cx="1040" cy="236" rx="560" ry="54" fill={u("fog")} />
          <ellipse className="ts-fog ts-fog-a" cx="760" cy="288" rx="640" ry="40" fill={u("fog")} />
        </g>

        {/* wind: streaks and blowing leaves */}
        <g className="ts-wind-layer" style={{ opacity: "var(--wind)" }}>
          {STREAKS.map(([x, y], i) => (
            <path
              key={i}
              className="ts-streak"
              d={`M${x} ${y} q30 -6 60 0 t60 0`}
              stroke="white"
              strokeWidth="1.2"
              strokeLinecap="round"
              fill="none"
              style={{ animationDelay: `${-i * 0.35}s` }}
            />
          ))}
          {LEAVES.map((l, i) => (
            <path
              key={i}
              className={cn("ts-leaf", l.dense && "ts-dense")}
              d={`M1470 ${l.y} q4 -4 8 0 q-4 4 -8 0 z`}
              fill={`oklch(0.72 0.15 ${l.hue})`}
              style={{ animationDuration: `${l.dur}s`, animationDelay: `${l.delay}s`, "--dy": `${l.dy}px` } as CSSProperties}
            />
          ))}
        </g>

        {/* rain */}
        <g className="ts-rain-layer" style={{ opacity: "var(--rain)" }}>
          {DROPS.map((d, i) => (
            <line
              key={i}
              className={cn("ts-drop", d.dense && "ts-dense")}
              x1={d.x}
              y1={d.y}
              x2={d.x - 5}
              y2={d.y + 16}
              stroke="oklch(0.85 0.04 230)"
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.75"
              style={{ animationDuration: `${d.dur}s`, animationDelay: `${d.delay}s` }}
            />
          ))}
        </g>

        {/* snow */}
        <g className="ts-snow-layer" style={{ opacity: "var(--snow)" }}>
          {FLAKES.map((f, i) => (
            <circle
              key={i}
              className={cn("ts-flake", f.dense && "ts-dense")}
              cx={f.x}
              cy={f.y}
              r={f.r}
              fill="white"
              opacity="0.9"
              style={{ animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }}
            />
          ))}
        </g>
      </svg>

      {caption && (
        <span
          key={phase}
          className="absolute right-5 bottom-4 hidden max-w-[85%] animate-pop-in items-center gap-1.5 truncate rounded-full border border-white/12 bg-black/30 px-3 py-1 text-[11px] font-medium text-white/85 backdrop-blur sm:inline-flex"
        >
          <span className="size-1.5 shrink-0 rounded-full bg-teal" />
          {CAPTION[phase]}
        </span>
      )}
    </div>
  );
}
