import { clientIp, handle, ok } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { buildSnapshot } from "@/server/snapshot";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/stats -> aggregated, anonymous statistics only. */
export const GET = handle(async (req: Request) => {
  rateLimit("stats", clientIp(req), 60, 60_000);
  return ok({ stats: await buildSnapshot() });
});
