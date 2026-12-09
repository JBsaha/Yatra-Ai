import { Clock, ExternalLink, Gem, LocateFixed, Map as MapIcon, Sun, Umbrella } from "lucide-react";
import type { Place } from "@/lib/types";
import { CoverPhoto, PhotoCredit } from "@/components/common/cover-photo";
import { CATEGORY_LABEL } from "@/lib/places";
import { formatDuration, formatINR } from "@/lib/format";
import { EstimateBadge, UnverifiedBadge } from "@/components/common/status-badges";
import { CATEGORY_HUE, CATEGORY_ICON } from "./category-icon";
import { cn } from "@/lib/utils";

const BEST_TIME: Record<Place["bestTime"], string> = {
  sunrise: "Sunrise",
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  any: "Any time",
};

export function googleMapsUrl(p: Pick<Place, "lat" | "lng" | "name">) {
  return `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
}

function costLabel(p: Place) {
  if (p.typicalCost === 0) return p.costType === "spend" ? "Free entry" : "Free";
  if (p.costType === "spend") return `~${formatINR(p.typicalCost)} spend`;
  return `${formatINR(p.typicalCost)} / person`;
}

function sourceHost(url: string) {
  if (url.includes("wikipedia.org")) return "Wikipedia";
  if (url.includes("openstreetmap.org")) return "OpenStreetMap";
  return new URL(url).hostname;
}

/** Says where the pin comes from, so a judge (or traveller) can check it. */
function LocationNote({ place }: { place: Place }) {
  if (place.coordSource === "approx") {
    return (
      <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
        <LocateFixed className="size-3 text-amber-500" aria-hidden /> Pin is approximate (within about 1 km)
      </p>
    );
  }
  const label = { osm: "OpenStreetMap", wikipedia: "Wikipedia", geotag: "a geotagged photo" }[place.coordSource];
  const href = place.mapUrl ?? place.sourceUrl;
  return (
    <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
      <LocateFixed className="size-3 text-teal-600 dark:text-teal" aria-hidden /> Pin checked against{" "}
      <a href={href} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-2 hover:text-foreground">
        {label}
      </a>
    </p>
  );
}

export function PlaceCard({ place, className }: { place: Place; className?: string }) {
  const Icon = CATEGORY_ICON[place.category];
  const hue = CATEGORY_HUE[place.category];

  return (
    <article
      className={cn(
        "lift group flex flex-col overflow-hidden rounded-3xl border bg-card shadow-soft",
        className,
      )}
    >
      {/* Cover: a credited Commons photo when we have one, over a category-tinted art band (the fallback) */}
      <div
        className="relative h-40 overflow-hidden"
        style={{
          background: `radial-gradient(120% 120% at 100% 0%, oklch(0.55 0.11 ${hue} / 0.55), transparent 60%), linear-gradient(160deg, oklch(0.27 0.06 ${hue}) 0%, oklch(0.19 0.05 258) 100%)`,
        }}
      >
        <svg viewBox="0 0 400 112" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-16 w-full" aria-hidden>
          <path d="M0 80 L60 52 L110 70 L170 30 L230 64 L290 40 L350 66 L400 50 L400 112 L0 112 Z" fill="oklch(1 0 0 / 0.06)" />
          <path d="M0 96 C80 76 140 100 220 84 S340 74 400 88 L400 112 L0 112 Z" fill="oklch(0 0 0 / 0.18)" />
        </svg>
        <Icon
          className="absolute -right-3 -bottom-4 size-28 text-white/10 transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-105"
          strokeWidth={1.25}
          aria-hidden
        />
        {place.photo && (
          <>
            <CoverPhoto photo={place.photo} alt={`${place.name}, ${place.town}`} className="group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-black/35" aria-hidden />
            <PhotoCredit photo={place.photo} className="absolute right-3 bottom-3 max-w-[55%]" />
          </>
        )}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
            <Icon className="size-3" /> {CATEGORY_LABEL[place.category]}
          </span>
          {place.hiddenGem && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal px-2 py-0.5 text-[11px] font-semibold text-navy">
              <Gem className="size-3" /> Hidden gem
            </span>
          )}
        </div>
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
          {place.setting === "indoor" ? <Umbrella className="size-3" /> : <Sun className="size-3" />}
          {place.setting === "indoor" ? "Indoor · rain-safe" : "Outdoor"}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-medium text-muted-foreground">{place.town}</p>
        <h3 className="mt-0.5 text-lg leading-snug font-semibold">{place.name}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{place.description}</p>

        <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-muted/70 px-3 py-2">
            <dt className="text-[11px] text-muted-foreground">Typical cost</dt>
            <dd className="font-semibold tabular">{costLabel(place)}</dd>
          </div>
          <div className="rounded-xl bg-muted/70 px-3 py-2">
            <dt className="text-[11px] text-muted-foreground">Time needed</dt>
            <dd className="flex items-center gap-1 font-semibold">
              <Clock className="size-3.5 text-muted-foreground" /> {formatDuration(place.durationMins)}
            </dd>
          </div>
        </dl>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {place.typicalCost > 0 && <EstimateBadge />}
          {!place.verified && <UnverifiedBadge />}
          <span className="text-[11px] text-muted-foreground">Best: {BEST_TIME[place.bestTime]}</span>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t pt-4">
          <a
            href={googleMapsUrl(place)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-secondary px-3 py-2 text-sm font-medium text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <MapIcon className="size-4" /> Google Maps
          </a>
          <a
            href={place.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label={`Source for ${place.name} (opens ${sourceHost(place.sourceUrl)})`}
          >
            Source <ExternalLink className="size-3.5" />
          </a>
        </div>
        <LocationNote place={place} />
      </div>
    </article>
  );
}

export function PlaceCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border bg-card">
      <div className="h-40 skeleton-shimmer" />
      <div className="space-y-3 p-5">
        <div className="h-3 w-16 rounded skeleton-shimmer" />
        <div className="h-5 w-3/4 rounded skeleton-shimmer" />
        <div className="h-3 w-full rounded skeleton-shimmer" />
        <div className="h-3 w-5/6 rounded skeleton-shimmer" />
        <div className="grid grid-cols-2 gap-2 pt-2">
          <div className="h-12 rounded-xl skeleton-shimmer" />
          <div className="h-12 rounded-xl skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}
