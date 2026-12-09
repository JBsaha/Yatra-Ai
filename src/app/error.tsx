"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/common/states";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <ErrorState
        title="This page hit a snag"
        description="Your saved trips are safe in your account. Try again, or head back home."
        action={
          <>
            <Button variant="outline" className="rounded-full" asChild>
              <Link href="/">Go home</Link>
            </Button>
            <Button className="rounded-full" onClick={reset}>
              <RotateCcw data-icon="inline-start" /> Try again
            </Button>
          </>
        }
      />
    </div>
  );
}
