import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Liveness probe. Reports database availability without failing the whole service. */
export async function GET() {
  let database: "ok" | "unavailable" = "unavailable";
  try {
    const { db } = await import("@/db");
    await db.execute(sql`select 1`);
    database = "ok";
  } catch {
    database = "unavailable";
  }
  return Response.json(
    { ok: true, uptimeSec: Math.floor(process.uptime()), database },
    { headers: { "Cache-Control": "no-store" } },
  );
}
