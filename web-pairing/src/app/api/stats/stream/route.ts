import { clientIp } from "@/server/http";
import { subscribe } from "@/server/snapshot";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_STREAMS = 300;
const MAX_PER_IP = 6;

const g = globalThis as typeof globalThis & { __amdStreams?: Map<string, number> };
const streams = (g.__amdStreams ??= new Map<string, number>());

/** GET /api/stats/stream -> Server-Sent Events with live aggregated statistics. */
export async function GET(req: Request): Promise<Response> {
  const ip = clientIp(req);
  let total = 0;
  for (const n of streams.values()) total += n;
  if (total >= MAX_STREAMS || (streams.get(ip) ?? 0) >= MAX_PER_IP) {
    return Response.json(
      { ok: false, error: { code: "TOO_MANY_STREAMS", message: "Too many live connections." } },
      { status: 429, headers: { "Retry-After": "10" } },
    );
  }
  streams.set(ip, (streams.get(ip) ?? 0) + 1);

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        unsubscribe();
        const left = (streams.get(ip) ?? 1) - 1;
        if (left <= 0) streams.delete(ip);
        else streams.set(ip, left);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      const unsubscribe = subscribe((snapshot) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: stats\ndata: ${JSON.stringify(snapshot)}\n\n`));
        } catch {
          close();
        }
      });
      cleanup = close;
      controller.enqueue(encoder.encode("retry: 3000\n\n"));
      req.signal.addEventListener("abort", close);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
