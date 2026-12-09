import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RequireAuth } from "@/components/auth/require-auth";
import { PageHeader } from "@/components/common/states";
import { TripsList } from "@/components/trips/trips-list";

export const metadata: Metadata = { title: "My trips" };

export default function TripsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <PageHeader
        eyebrow="My trips"
        title="Your saved trips"
        description="Saved to your account. Open one to see the itinerary, budget, map and rescue options."
        actions={
          <Button asChild className="rounded-full">
            <Link href="/planner">
              <Plus data-icon="inline-start" /> New trip
            </Link>
          </Button>
        }
      />
      <div className="mt-8">
        <RequireAuth title="Sign in to see your trips">
          <TripsList />
        </RequireAuth>
      </div>
    </div>
  );
}
