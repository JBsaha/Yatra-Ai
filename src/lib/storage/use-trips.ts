"use client";

import { useCallback, useEffect, useState } from "react";
import type { Trip } from "@/lib/types";
import { getTripRepository } from "./index";

type Status = "loading" | "ready" | "error";

/** All saved trips, newest first. Re-reads when storage changes in this or another tab. */
export function useTrips() {
  const [state, setState] = useState<{ status: Status; trips: Trip[]; error?: string }>({
    status: "loading",
    trips: [],
  });

  useEffect(() => {
    const repo = getTripRepository();
    let alive = true;
    const load = () =>
      repo
        .list()
        .then((trips) => alive && setState({ status: "ready", trips }))
        .catch((e: unknown) =>
          alive && setState({ status: "error", trips: [], error: e instanceof Error ? e.message : String(e) }),
        );
    load();
    const unsubscribe = repo.subscribe(load);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const remove = useCallback((id: string) => getTripRepository().remove(id), []);
  const save = useCallback((trip: Trip) => getTripRepository().save(trip), []);

  return { ...state, remove, save };
}

/** One trip by id. status "missing" when it does not exist (deleted or wrong link). */
export function useTrip(id: string) {
  const [state, setState] = useState<{ status: Status | "missing"; trip: Trip | null; error?: string }>({
    status: "loading",
    trip: null,
  });

  useEffect(() => {
    const repo = getTripRepository();
    let alive = true;
    const load = () =>
      repo
        .get(id)
        .then((trip) => alive && setState({ status: trip ? "ready" : "missing", trip }))
        .catch((e: unknown) =>
          alive && setState({ status: "error", trip: null, error: e instanceof Error ? e.message : String(e) }),
        );
    load();
    const unsubscribe = repo.subscribe(load);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [id]);

  const save = useCallback((trip: Trip) => getTripRepository().save(trip), []);

  return { ...state, save };
}
