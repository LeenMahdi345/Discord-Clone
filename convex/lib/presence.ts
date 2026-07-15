import type { Doc } from "../_generated/dataModel";

/** A user reads as online while a heartbeat has landed within this window (SC-003). */
export const ONLINE_THRESHOLD_MS = 10_000;

export function isOnline(presence: Doc<"presence"> | null, now: number = Date.now()): boolean {
  if (!presence) return false;
  return now - presence.lastHeartbeatAt < ONLINE_THRESHOLD_MS;
}
