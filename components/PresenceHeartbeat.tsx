"use client";

import { usePresenceHeartbeat } from "@/hooks/usePresenceHeartbeat";

/** Mounts the presence heartbeat for the authenticated app shell. Renders nothing. */
export function PresenceHeartbeat() {
  usePresenceHeartbeat();
  return null;
}
