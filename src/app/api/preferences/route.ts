import { z } from "zod";
import { readJson, serverError, unauthorized } from "@/lib/api/respond";
import { currentUid, savePreferences } from "@/lib/auth/server";

const PrefsSchema = z.object({
  originId: z.string().max(40).optional(),
  destination: z.string().max(40).optional(),
  travellers: z.number().int().min(1).max(20).optional(),
  budget: z.number().int().min(0).max(10_000_000).optional(),
  transport: z.string().max(20).optional(),
  interests: z.array(z.string().max(20)).max(12).optional(),
  style: z.string().max(20).optional(),
});

/** PUT /api/preferences { ...planner choices } -> { ok } */
export async function PUT(request: Request) {
  const parsed = PrefsSchema.safeParse(await readJson(request));
  if (!parsed.success) return Response.json({ error: "Invalid preferences" }, { status: 400 });
  try {
    const uid = await currentUid();
    if (!uid) return unauthorized();
    await savePreferences(uid, parsed.data);
    return Response.json({ ok: true });
  } catch (e) {
    return serverError("preferences", e);
  }
}
