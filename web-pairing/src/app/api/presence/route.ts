import { ApiError, clientIp, handle, ok, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { recordPresence } from "@/server/stats";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/presence { id } -> heartbeat from a real browser tab (random 32-hex browser id). */
export const POST = handle(async (req: Request) => {
  rateLimit("presence", clientIp(req), 40, 60_000);
  const body = await readJson(req, 256);
  if (typeof body.id !== "string" || !/^[a-f0-9]{32}$/.test(body.id)) {
    throw new ApiError(400, "INVALID_ID", "Invalid browser id.");
  }
  const counted = await recordPresence(body.id, req.headers.get("user-agent"));
  return ok({ counted });
});
