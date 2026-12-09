import { estimateRoute } from "@/lib/maps/estimate";
import { osrmRoute } from "@/lib/maps/osrm";
import { RouteRequestSchema } from "@/lib/maps/types";

/**
 * POST /api/route { points: [{lat,lng}, ...] } -> RouteResult
 * Road route from OSRM (cached, throttled). If OSRM fails, a straight-line estimate
 * comes back with source "estimate" and the UI shows "Sample data".
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be JSON" }, { status: 400 });
  }
  const parsed = RouteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid route points", issues: parsed.error.issues }, { status: 400 });
  }
  const { points } = parsed.data;
  try {
    return Response.json(await osrmRoute(points));
  } catch (e) {
    console.warn("[route] OSRM failed:", e instanceof Error ? e.message : e);
    return Response.json(estimateRoute(points));
  }
}
