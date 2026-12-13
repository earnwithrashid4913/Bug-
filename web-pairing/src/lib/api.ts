/** Optional absolute backend URL when the frontend is hosted separately (e.g. Vercel). */
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

export class ApiFailure extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly retryAfterSec?: number,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      cache: "no-store",
      signal: init?.signal ?? AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ApiFailure("NETWORK", "Cannot reach the ANIME-MD server. Check your connection and try again.");
  }
  let data: { ok?: boolean; error?: { code?: string; message?: string; retryAfterSec?: number } } & Record<string, unknown>;
  try {
    data = await res.json();
  } catch {
    throw new ApiFailure("BAD_RESPONSE", "The server sent an unexpected response.");
  }
  if (!res.ok || !data.ok) {
    throw new ApiFailure(
      data.error?.code ?? "ERROR",
      data.error?.message ?? "Request failed. Please try again.",
      data.error?.retryAfterSec,
    );
  }
  return data as unknown as T;
}
