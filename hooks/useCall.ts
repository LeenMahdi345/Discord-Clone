import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CallMesh, parseSignal, serializeSignal } from "@/lib/webrtc";

/** Wires Convex call state (roster, signaling) to a `CallMesh` of WebRTC
 * peer connections. `callId`/`selfUserId` of `null`/`undefined` means "not in
 * a call yet" — no media is requested and nothing is wired up. */
export function useCall(callId: Id<"calls"> | null, selfUserId: Id<"users"> | undefined) {
  const participants = useQuery(api.calls.listCallParticipants, callId ? { callId } : "skip");
  const incomingSignals = useQuery(api.calls.listIncomingSignals, callId ? { callId } : "skip");
  const sendSignal = useMutation(api.calls.sendSignal);
  const consumeSignal = useMutation(api.calls.consumeSignal);

  const meshRef = useRef<CallMesh | null>(null);
  const processedSignalsRef = useRef<Set<string>>(new Set());
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [connectionStates, setConnectionStates] = useState<Record<string, RTCPeerConnectionState>>({});

  // Acquire local media and start the mesh once we're actually in a call.
  useEffect(() => {
    if (!callId || !selfUserId) return;
    let cancelled = false;

    const mesh = new CallMesh(selfUserId, {
      sendSignal: (toUserId, payload) => {
        void sendSignal({
          callId,
          toUserId: toUserId as Id<"users">,
          payload: serializeSignal(payload),
        });
      },
      onRemoteStream: (userId, stream) => {
        setRemoteStreams((prev) => {
          const next = { ...prev };
          if (stream) {
            next[userId] = stream;
          } else {
            delete next[userId];
          }
          return next;
        });
      },
    });
    meshRef.current = mesh;

    mesh
      .start()
      .then((stream) => {
        if (!cancelled) setLocalStream(stream);
      })
      .catch(() => {
        if (!cancelled) setMediaError("Could not access camera/microphone.");
      });

    return () => {
      cancelled = true;
      mesh.stop();
      meshRef.current = null;
      // Not a DOM ref — holds a plain Set this hook alone mutates, so unlike
      // the general case this lint rule guards against, `.current` can't
      // have changed out from under us by cleanup time.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      processedSignalsRef.current.clear();
      setLocalStream(null);
      setRemoteStreams({});
      setMediaError(null);
    };
  }, [callId, selfUserId, sendSignal]);

  // Reconcile the mesh against the reactive roster on every update.
  useEffect(() => {
    if (!participants || !meshRef.current) return;
    meshRef.current.reconcile(participants.map((p) => p.userId));
  }, [participants]);

  // Poll peer connection states — these change from WebRTC/ICE events, not
  // Convex writes, so they need their own tick rather than piggybacking on
  // a reactive query update.
  useEffect(() => {
    if (!callId) return;
    const interval = setInterval(() => {
      const states = meshRef.current?.getConnectionStates();
      if (states) setConnectionStates(states);
    }, 500);
    return () => clearInterval(interval);
  }, [callId]);

  // Process each incoming signal once, then acknowledge/delete it. A ref-based
  // "already dispatched" set prevents re-processing a signal that's still
  // pending deletion when the reactive query re-fires for an unrelated reason.
  useEffect(() => {
    if (!incomingSignals || !meshRef.current) return;
    const mesh = meshRef.current;

    const currentIds = new Set<string>(incomingSignals.map((s) => s.id));
    for (const id of Array.from(processedSignalsRef.current)) {
      if (!currentIds.has(id)) {
        processedSignalsRef.current.delete(id);
      }
    }

    for (const signal of incomingSignals) {
      if (processedSignalsRef.current.has(signal.id)) continue;
      processedSignalsRef.current.add(signal.id);
      // Always consume, even if handleSignal rejected (e.g. a dropped
      // glare/out-of-order signal) — an unconsumed signal would otherwise be
      // reprocessed forever on every later reactive update.
      mesh
        .handleSignal(signal.fromUserId, parseSignal(signal.payload))
        .catch(() => {})
        .then(() => {
          void consumeSignal({ signalId: signal.id });
        });
    }
  }, [incomingSignals, consumeSignal]);

  return {
    participants: participants ?? [],
    localStream,
    remoteStreams,
    mediaError,
    connectionStates,
    setMicEnabled: (enabled: boolean) => meshRef.current?.setMicEnabled(enabled),
    setCameraEnabled: (enabled: boolean) => meshRef.current?.setCameraEnabled(enabled),
  };
}
