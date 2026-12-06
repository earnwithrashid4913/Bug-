export interface CountryOption {
  iso: string;
  name: string;
  dial: string;
  flag: string;
}

export type PairStatus =
  | "starting"
  | "code_ready"
  | "linking"
  | "connected"
  | "reconnecting"
  | "failed"
  | "expired"
  | "cancelled"
  | "disconnected";

export interface PairAttempt {
  id: string;
  status: PairStatus;
  maskedPhone: string;
  /** Present only while status === "code_ready". */
  code: string | null;
  /** Epoch ms when the current step expires (null when not applicable). */
  expiresAt: number | null;
  error: { code: string; message: string } | null;
}

export interface StatsSnapshot {
  serverStatus: "online";
  uptimeSec: number;
  activeUsers: number;
  activePairings: number;
  connectedSessions: number;
  /** null = analytics storage unavailable (never a fake number). */
  totalVisitors: number | null;
  successfulPairings: number | null;
  failedPairings: number | null;
  analyticsAvailable: boolean;
  ts: number;
}
