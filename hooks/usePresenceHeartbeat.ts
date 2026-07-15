import { useEffect } from "react";
import { useConvexAuth, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";

const HEARTBEAT_INTERVAL_MS = 5_000;

/** Keeps the signed-in user's Presence document fresh while a session is
 * active (FR-003) — call once near the root of the authenticated app shell. */
export function usePresenceHeartbeat() {
  const { isAuthenticated } = useConvexAuth();
  const heartbeat = useMutation(api.users.heartbeat);

  useEffect(() => {
    if (!isAuthenticated) return;

    void heartbeat();
    const interval = setInterval(() => {
      void heartbeat();
    }, HEARTBEAT_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [isAuthenticated, heartbeat]);
}
