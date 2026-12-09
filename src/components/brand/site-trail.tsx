"use client";

import { usePathname } from "next/navigation";
import { TrailStory } from "./trail-story";

/**
 * The hiking story as a backdrop along the bottom of every page. Content scrolls over it.
 * The home page already shows it in the hero, so it is skipped there. On phones it sits above
 * the bottom navigation, with a ground-coloured strip underneath.
 */
export function SiteTrail() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return (
    <div aria-hidden className="ts-pad no-print pointer-events-none fixed inset-x-0 bottom-0 -z-10 pb-16 md:pb-0">
      <TrailStory tone="auto" caption={false} className="relative h-60 w-full sm:h-72 lg:h-80" />
    </div>
  );
}
