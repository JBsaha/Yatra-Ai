import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/require-auth";
import { PageHeader } from "@/components/common/states";
import { PlannerForm } from "@/components/planner/planner-form";

export const metadata: Metadata = { title: "Plan a trip" };

export default function PlannerPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <PageHeader
        eyebrow="Planner"
        title="Plan your hill trip"
        description="Four quick steps. You'll get a day-by-day plan with a reason for every stop."
      />
      <div className="mt-8">
        <RequireAuth title="Sign in to plan your trip">
          <PlannerForm />
        </RequireAuth>
      </div>
    </div>
  );
}
