import { z } from "zod";
import { readJson, serverError, unauthorized } from "@/lib/api/respond";
import { currentUid } from "@/lib/auth/server";
import { listDocs, setDoc } from "@/lib/firebase/firestore";
import type { Trip } from "@/lib/types";

/** Light shape check; the app builds trips itself, this only keeps junk out of the database. */
const TripSchema = z
  .object({
    id: z.string().regex(/^[A-Za-z0-9_-]{4,64}$/),
    name: z.string().max(120),
    createdAt: z.string(),
    updatedAt: z.string(),
    input: z.object({ destination: z.string(), startDate: z.string(), endDate: z.string() }).loose(),
    days: z.array(z.object({ day: z.number(), stops: z.array(z.object({ placeId: z.string() }).loose()) }).loose()).max(14),
  })
  .loose();

/** GET /api/trips -> { trips } newest first */
export async function GET() {
  try {
    const uid = await currentUid();
    if (!uid) return unauthorized();
    const docs = await listDocs<Trip>(`users/${uid}/trips`);
    const trips = docs.map((d) => d.data).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return Response.json({ trips });
  } catch (e) {
    return serverError("trips/list", e);
  }
}

/** PUT /api/trips { trip } -> { trip } (create or replace, stamped with updatedAt) */
export async function PUT(request: Request) {
  const body = (await readJson(request)) as { trip?: unknown } | null;
  const parsed = TripSchema.safeParse(body?.trip);
  if (!parsed.success) return Response.json({ error: "Invalid trip" }, { status: 400 });
  if (JSON.stringify(parsed.data).length > 200_000) return Response.json({ error: "Trip is too large" }, { status: 413 });
  try {
    const uid = await currentUid();
    if (!uid) return unauthorized();
    const trip = { ...parsed.data, updatedAt: new Date().toISOString() } as unknown as Trip;
    await setDoc(`users/${uid}/trips/${trip.id}`, trip as unknown as Record<string, unknown>);
    return Response.json({ trip });
  } catch (e) {
    return serverError("trips/save", e);
  }
}
