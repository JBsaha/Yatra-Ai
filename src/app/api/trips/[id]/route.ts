import { serverError, unauthorized } from "@/lib/api/respond";
import { currentUid } from "@/lib/auth/server";
import { deleteDoc, getDoc } from "@/lib/firebase/firestore";

type Ctx = { params: Promise<{ id: string }> };
const validId = (id: string) => /^[A-Za-z0-9_-]{4,64}$/.test(id);

/** GET /api/trips/:id -> { trip } | 404 */
export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params;
  if (!validId(id)) return Response.json({ error: "Trip not found" }, { status: 404 });
  try {
    const uid = await currentUid();
    if (!uid) return unauthorized();
    const trip = await getDoc(`users/${uid}/trips/${id}`);
    return trip ? Response.json({ trip }) : Response.json({ error: "Trip not found" }, { status: 404 });
  } catch (e) {
    return serverError("trips/get", e);
  }
}

/** DELETE /api/trips/:id -> { ok } */
export async function DELETE(_request: Request, { params }: Ctx) {
  const { id } = await params;
  if (!validId(id)) return Response.json({ ok: true });
  try {
    const uid = await currentUid();
    if (!uid) return unauthorized();
    await deleteDoc(`users/${uid}/trips/${id}`);
    return Response.json({ ok: true });
  } catch (e) {
    return serverError("trips/delete", e);
  }
}
