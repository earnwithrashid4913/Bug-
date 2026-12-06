import { NextResponse, type NextRequest } from "next/server";
import { config as appConfig } from "@/server/config";

const isProd = process.env.NODE_ENV === "production";

function csp(): string {
  const connect = ["'self'", ...appConfig.allowedOrigins].join(" ");
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connect}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

function secure(res: NextResponse): NextResponse {
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  res.headers.set("Content-Security-Policy", csp());
  if (isProd) res.headers.set("Strict-Transport-Security", "max-age=15552000");
  return res;
}

function isSameOrigin(req: NextRequest, origin: string): boolean {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Security headers for every response + strict CORS for /api/*. */
export function proxy(req: NextRequest): NextResponse {
  const isApi = req.nextUrl.pathname.startsWith("/api/");
  const origin = req.headers.get("origin");

  if (isApi && origin && !isSameOrigin(req, origin)) {
    const allowed = appConfig.allowedOrigins.includes(origin);
    if (req.method === "OPTIONS") {
      const res = new NextResponse(null, { status: allowed ? 204 : 403 });
      if (allowed) {
        res.headers.set("Access-Control-Allow-Origin", origin);
        res.headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
        res.headers.set("Access-Control-Allow-Headers", "Content-Type");
        res.headers.set("Access-Control-Max-Age", "600");
        res.headers.set("Vary", "Origin");
      }
      return secure(res);
    }
    if (!allowed) {
      return secure(
        NextResponse.json(
          { ok: false, error: { code: "ORIGIN_NOT_ALLOWED", message: "Origin not allowed." } },
          { status: 403 },
        ),
      );
    }
    const res = NextResponse.next();
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Vary", "Origin");
    return secure(res);
  }
  return secure(NextResponse.next());
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/).*)"],
};
