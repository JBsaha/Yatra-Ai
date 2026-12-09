"use client";

import Link from "next/link";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { CalendarDays, ChevronRight, Luggage, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState, ErrorState } from "@/components/common/states";
import { SampleDataBadge } from "@/components/common/status-badges";
import { useTrips } from "@/lib/storage/use-trips";
import { formatINR } from "@/lib/format";
import type { Trip } from "@/lib/types";

function TripCardSkeleton() {
  return (
    <div className="flex items-center gap-4 rounded-3xl border bg-card p-5">
      <div className="size-14 rounded-2xl skeleton-shimmer" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-40 rounded skeleton-shimmer" />
        <div className="h-3 w-64 max-w-full rounded skeleton-shimmer" />
      </div>
    </div>
  );
}

export function TripsList() {
  const { status, trips, error, remove } = useTrips();
  const [pendingDelete, setPendingDelete] = useState<Trip | null>(null);

  if (status === "loading") {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading trips">
        <TripCardSkeleton />
        <TripCardSkeleton />
      </div>
    );
  }

  if (status === "error") {
    return (
      <ErrorState
        title="Couldn't open your saved trips"
        description={error}
        action={
          <Button variant="outline" onClick={() => window.location.reload()}>
            Try again
          </Button>
        }
      />
    );
  }

  if (trips.length === 0) {
    return (
      <EmptyState
        icon={Luggage}
        title="No trips yet"
        description="Trips you plan are saved to your account, so you can open them on any device."
        action={
          <Button asChild size="lg" className="rounded-full">
            <Link href="/planner">
              <Plus data-icon="inline-start" /> Plan your first trip
            </Link>
          </Button>
        }
      />
    );
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const name = pendingDelete.name;
    setPendingDelete(null);
    try {
      await remove(pendingDelete.id);
      toast.success(`Deleted “${name}”`);
    } catch {
      toast.error("Couldn't delete the trip. Storage may be full or blocked.");
    }
  };

  return (
    <>
      <ul className="stagger space-y-3">
        {trips.map((t) => (
          <li key={t.id} className="lift group relative flex items-center gap-4 rounded-3xl border bg-card p-4 shadow-soft sm:p-5">
            <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 via-sky-500 to-violet-500 text-center text-white shadow-lg shadow-sky-500/25 transition-transform duration-500 group-hover:-rotate-6">
              <span className="text-[10px] font-semibold tracking-wider text-white/80 uppercase">
                {format(parseISO(t.input.startDate), "MMM")}
              </span>
              <span className="font-heading text-xl leading-none font-bold">{format(parseISO(t.input.startDate), "d")}</span>
            </div>
            <div className="min-w-0 flex-1">
              <Link href={`/trip/${t.id}`} className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
                <h3 className="truncate font-semibold">{t.name}</h3>
              </Link>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-3.5" /> {t.days.length} days
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3.5" /> {t.input.travellers}
                </span>
                <span className="tabular">Budget {formatINR(t.input.budget)}</span>
                {t.source === "sample" && <SampleDataBadge />}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon-lg"
              className="relative z-10 rounded-full text-muted-foreground hover:text-destructive"
              aria-label={`Delete ${t.name}`}
              onClick={() => setPendingDelete(t)}
            >
              <Trash2 />
            </Button>
            <ChevronRight className="hidden size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5 sm:block" />
          </li>
        ))}
      </ul>

      <Dialog open={pendingDelete !== null} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this trip?</DialogTitle>
            <DialogDescription>
              “{pendingDelete?.name}” will be removed from your account. This can&rsquo;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button variant="destructive" onClick={confirmDelete}>
              <Trash2 data-icon="inline-start" /> Delete trip
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
