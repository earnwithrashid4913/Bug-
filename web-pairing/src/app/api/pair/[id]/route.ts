import { ApiError, clientIp, handle, ok } from "@/server/http";
import { cancelAttempt, getAttempt } from "@/server/pairing/manager";
import { rateLimit } from "@/server/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/pair/:id -> current status of a pairing attempt (id is an unguessable token). */
export const GET = handle(async (req: Request, ctx: Ctx) => {
  rateLimit("pair-status", clientIp(req), 180, 60_000);
  const { id } = await ctx.params;
  const attempt = getAttempt(id);
  if (!attempt) throw new ApiError(404, "NOT_FOUND", "Pairing request not found or expired.");
  return ok({ attempt });
});

/** DELETE /api/pair/:id -> cancel an in-flight pairing attempt. */
export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  rateLimit("pair-cancel", clientIp(req), 30, 60_000);
  const { id } = await ctx.params;
  const attempt = cancelAttempt(id);
  if (!attempt) throw new ApiError(404, "NOT_FOUND", "Pairing request not found or expired.");
  return ok({ attempt });
});
