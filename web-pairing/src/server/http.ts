const NO_STORE = { "Cache-Control": "no-store" };

/** An error that is safe to show to API clients. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly retryAfterSec?: number,
  ) {
    super(message);
  }
}

export function ok(data: Record<string, unknown>, status = 200): Response {
  return Response.json({ ok: true, ...data }, { status, headers: NO_STORE });
}

export function failure(err: ApiError): Response {
  const headers: Record<string, string> = { ...NO_STORE };
  if (err.retryAfterSec) headers["Retry-After"] = String(err.retryAfterSec);
  return Response.json(
    { ok: false, error: { code: err.code, message: err.message, retryAfterSec: err.retryAfterSec } },
    { status: err.status, headers },
  );
}

/** Wraps a route handler so every failure becomes a consistent, non-leaking JSON error. */
export function handle<A extends unknown[]>(
  fn: (...args: A) => Promise<Response>,
): (...args: A) => Promise<Response> {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof ApiError) return failure(err);
      console.error("[web-pairing] unexpected API error:", err instanceof Error ? err.message : "unknown");
      return failure(new ApiError(500, "INTERNAL_ERROR", "Something went wrong. Please try again."));
    }
  };
}

/** Reads a small JSON object body with strict size and content-type checks. */
export async function readJson(req: Request, maxBytes = 2048): Promise<Record<string, unknown>> {
  const type = req.headers.get("content-type") ?? "";
  if (!type.toLowerCase().includes("application/json")) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json.");
  }
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > maxBytes) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  const text = await req.text();
  if (text.length > maxBytes) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    return parsed as Record<string, unknown>;
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be a valid JSON object.");
  }
}

/** Best-effort client IP (works behind Pterodactyl/Nginx/Cloudflare reverse proxies). */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = req.headers.get("cf-connecting-ip") || forwarded || req.headers.get("x-real-ip") || "unknown";
  return ip.slice(0, 64);
}
