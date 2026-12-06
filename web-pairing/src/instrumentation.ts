export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { restoreSessions } = await import("@/server/pairing/manager");
  restoreSessions().catch((err) => {
    console.error("[web-pairing] session restore failed:", err instanceof Error ? err.message : "error");
  });
}
