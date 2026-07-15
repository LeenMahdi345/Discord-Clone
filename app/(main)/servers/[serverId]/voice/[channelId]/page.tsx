"use client";

import { useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CallView } from "@/components/voice/CallView";

export default function VoiceChannelPage({
  params,
}: {
  params: { serverId: Id<"servers">; channelId: Id<"channels"> };
}) {
  const router = useRouter();
  const joinCall = useMutation(api.calls.joinVoiceChannelCall);
  const leaveCall = useMutation(api.calls.leaveCall);
  const [callId, setCallId] = useState<Id<"calls"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Join on mount. `joinVoiceChannelCall` is idempotent per (call, user), so
  // React Strict Mode's dev-only double-invoke (mount → cleanup → mount) is
  // harmless here: the discarded first call and the real second call both
  // resolve to the same CallParticipant row. Deliberately does NOT call
  // leaveCall from this effect's cleanup/cancelled branch — see the
  // callId-keyed effect below for why.
  useEffect(() => {
    let cancelled = false;

    joinCall({ channelId: params.channelId })
      .then((id) => {
        if (!cancelled) setCallId(id);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error && err.message.includes("CallFull")
            ? "This voice channel is full (max 4 participants)."
            : "Could not join this voice channel.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [params.channelId, joinCall]);

  // Leaves on genuine unmount, keyed on the *committed* callId state rather
  // than the join effect's own cleanup. This is what makes the above safe
  // under Strict Mode: the discarded first mount's join never reaches this
  // point (its `cancelled` stays true, so callId is never set from it), so
  // there's exactly one leaveCall — from whichever mount actually committed
  // state — instead of a stale mount racing the real one and kicking a still
  // -active session out of the call.
  useEffect(() => {
    if (!callId) return;
    return () => {
      void leaveCall({ callId }).catch(() => {});
    };
  }, [callId, leaveCall]);

  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-red-600">
        {error}
      </div>
    );
  }

  if (!callId) return null;

  return <CallView callId={callId} onLeave={() => router.push(`/servers/${params.serverId}`)} />;
}
