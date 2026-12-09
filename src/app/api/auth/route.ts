import { z } from "zod";
import { readJson, serverError } from "@/lib/api/respond";
import { accountExists, createAccount, currentUser, signIn, signOut } from "@/lib/auth/server";
import { normalizePhone } from "@/lib/auth/shared";
import { firestoreConfigured } from "@/lib/firebase/firestore";

/** GET /api/auth -> { user } (null when signed out) */
export async function GET() {
  if (!firestoreConfigured()) return Response.json({ user: null, configured: false });
  try {
    return Response.json({ user: await currentUser(), configured: true });
  } catch (e) {
    return serverError("auth/me", e);
  }
}

const BodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("check"), phone: z.string() }),
  z.object({ action: z.literal("signin"), phone: z.string(), pin: z.string() }),
  z.object({ action: z.literal("signup"), phone: z.string(), pin: z.string() }),
  z.object({ action: z.literal("signout") }),
]);

/**
 * POST /api/auth
 *  { action: "check",  phone }      -> { exists }
 *  { action: "signin", phone, pin } -> { user } | { error, attemptsLeft?, lockedForMs? }
 *  { action: "signup", phone, pin } -> { user } | { error }
 *  { action: "signout" }            -> { ok }
 */
export async function POST(request: Request) {
  const parsed = BodySchema.safeParse(await readJson(request));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const body = parsed.data;
  try {
    if (body.action === "signout") {
      await signOut();
      return Response.json({ ok: true });
    }
    const phone = normalizePhone(body.phone);
    if (!phone) return Response.json({ error: "Enter a valid Indian mobile number" }, { status: 400 });
    if (body.action === "check") return Response.json({ exists: await accountExists(phone) });

    const res = body.action === "signin" ? await signIn(phone, body.pin) : await createAccount(phone, body.pin);
    if (res.ok) return Response.json({ user: res.user });
    return Response.json(
      { error: res.error, attemptsLeft: res.attemptsLeft, lockedForMs: res.lockedForMs },
      { status: res.status },
    );
  } catch (e) {
    return serverError("auth", e);
  }
}
