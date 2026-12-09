import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/require-auth";
import { TripPrintSkeleton, TripPrintView } from "@/components/trip/trip-print-view";

export const metadata: Metadata = { title: "Save trip as PDF" };

export default function TripPrintPage({ params }: PageProps<"/trip/[id]/print">) {
  return (
    <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6 sm:py-10 print:max-w-none print:p-0">
      <Suspense fallback={<TripPrintSkeleton />}>
        {params.then(({ id }) => (
          <RequireAuth title="Sign in to save this trip" fallback={<TripPrintSkeleton />}>
            <TripPrintView id={id} />
          </RequireAuth>
        ))}
      </Suspense>
    </div>
  );
}
