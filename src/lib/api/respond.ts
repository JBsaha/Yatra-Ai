import { FirestoreError } from "@/lib/firebase/firestore";

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/** Turns storage failures into a clear 503 instead of a crash. */
export function serverError(where: string, e: unknown): Response {
  console.warn(`[${where}]`, e instanceof Error ? e.message : e);
  const unavailable = e instanceof FirestoreError || (e instanceof Error && e.name === "TimeoutError");
  return Response.json(
    { error: unavailable ? "Your account service is unavailable right now. Please try again in a moment." : "Something went wrong" },
    { status: unavailable ? 503 : 500 },
  );
}

export const unauthorized = () => Response.json({ error: "Please sign in first." }, { status: 401 });
