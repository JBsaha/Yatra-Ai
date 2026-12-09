import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/require-auth";
import { TripView, TripViewSkeleton } from "@/components/trip/trip-view";

export const metadata: Metadata = { title: "Trip" };

export default function TripPage({ params }: PageProps<"/trip/[id]">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <Suspense fallback={<TripViewSkeleton />}>
        {params.then(({ id }) => (
          <RequireAuth title="Sign in to open this trip" fallback={<TripViewSkeleton />}>
            <TripView id={id} />
          </RequireAuth>
        ))}
      </Suspense>
    </div>
  );
}
