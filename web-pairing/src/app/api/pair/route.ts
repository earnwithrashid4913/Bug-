import { clientIp, handle, ok, readJson } from "@/server/http";
import { startPairing } from "@/server/pairing/manager";
import { config } from "@/server/config";
import { rateLimit } from "@/server/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/pair  { country: "IN", number: "98765 43210" }  ->  202 { attempt } */
export const POST = handle(async (req: Request) => {
  const ip = clientIp(req);
  rateLimit("pair-ip", ip, config.ipPairLimit, config.ipPairWindowMs);
  const body = await readJson(req);
  const attempt = await startPairing({ country: body.country, number: body.number, ip });
  return ok({ attempt }, 202);
});
