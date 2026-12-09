import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/common/states";
import { ExploreView } from "@/components/places/explore-view";
import { PlaceCardSkeleton } from "@/components/places/place-card";
import { PLACES } from "@/lib/places";
import { TOWNS, type Town } from "@/lib/types";

export const metadata: Metadata = {
  title: "Explore hidden gems",
  description: "Hidden gems and classic stops across Darjeeling, Kalimpong, Kurseong, Mirik and Siliguri.",
};

async function ExploreWithParams({ searchParams }: { searchParams: PageProps<"/explore">["searchParams"] }) {
  const { town } = await searchParams;
  const initialTown = typeof town === "string" && (TOWNS as readonly string[]).includes(town) ? (town as Town) : null;
  // key resets filters when the town link changes
  return <ExploreView key={initialTown ?? "all"} initialTown={initialTown} />;
}

function ExploreSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading places">
      <div className="h-44 rounded-3xl border bg-card skeleton-shimmer" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <PlaceCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export default function ExplorePage({ searchParams }: PageProps<"/explore">) {
  const gems = PLACES.filter((p) => p.hiddenGem).length;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <PageHeader
        eyebrow="Explore"
        title="Hidden gems of the hills"
        description={`${gems} quieter spots and ${PLACES.length - gems} classics. Every place here is one the planner can use; nothing is made up.`}
      />
      <div className="mt-8">
        <Suspense fallback={<ExploreSkeleton />}>
          <ExploreWithParams searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
