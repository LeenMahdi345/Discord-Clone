"use client";

import { useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useCall } from "@/hooks/useCall";
import { VideoTile } from "@/components/voice/VideoTile";
import { CallControls } from "@/components/voice/CallControls";

const SPEAKING_THRESHOLD = 15; // rough level on the analyser's 0-255 scale
const SPEAKING_POLL_MS = 500;

/** Shared call UI for both a voice Channel's call and a DM call — the caller
 * must already hold a CallParticipant row for `callId` (join happens in the
 * parent page/route before this renders).
 *
 * `leaveCall` is deliberately NOT called from here. Each caller (voice
 * channel page, DM conversation page) owns exactly one effect, keyed on its
 * own committed call-id state, that calls `leaveCall` on cleanup — the same
 * call document can persist across a leave+rejoin (other participants stay
 * in it), so if both this component's "Leave" button *and* the parent's
 * unmount cleanup called `leaveCall` independently, the parent's call could
 * arrive late (after a quick rejoin already created a fresh participant row
 * for the same `callId`) and delete that fresh row out from under the user.
 * `onLeave` is the single place that removal happens. */
export function CallView({
  callId,
  onLeave,
}: {
  callId: Id<"calls">;
  onLeave: () => void;
}) {
  const currentUser = useQuery(api.users.getCurrentUser);
  const {
    participants,
    localStream,
    remoteStreams,
    mediaError,
    connectionStates,
    setMicEnabled,
    setCameraEnabled,
  } = useCall(callId, currentUser?.id);

  const toggleMic = useMutation(api.calls.toggleMic);
  const toggleCamera = useMutation(api.calls.toggleCamera);
  const reportSpeaking = useMutation(api.calls.reportSpeaking);

  const self = participants.find((p) => p.userId === currentUser?.id);
  const micOn = self?.micOn ?? true;
  const cameraOn = self?.cameraOn ?? true;

  // Local audio-level detection drives the caller's own speaking indicator (FR-030).
  useEffect(() => {
    if (!localStream || localStream.getAudioTracks().length === 0) return;

    const audioContext = new AudioContext();
    const source = audioContext.createMediaStreamSource(localStream);
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    let wasSpeaking = false;
    const interval = setInterval(() => {
      analyser.getByteFrequencyData(data);
      const average = data.reduce((sum, v) => sum + v, 0) / data.length;
      const speaking = average > SPEAKING_THRESHOLD;
      if (speaking !== wasSpeaking) {
        wasSpeaking = speaking;
        void reportSpeaking({ callId, isSpeaking: speaking });
      }
    }, SPEAKING_POLL_MS);

    return () => {
      clearInterval(interval);
      source.disconnect();
      void audioContext.close();
    };
  }, [localStream, callId, reportSpeaking]);

  async function handleToggleMic() {
    const next = !micOn;
    setMicEnabled(next);
    await toggleMic({ callId, on: next });
  }

  async function handleToggleCamera() {
    const next = !cameraOn;
    setCameraEnabled(next);
    await toggleCamera({ callId, on: next });
  }

  function handleLeave() {
    onLeave();
  }

  if (mediaError) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-red-600">
        {mediaError}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="grid flex-1 auto-rows-fr grid-cols-2 gap-3 overflow-y-auto p-4">
        {participants.map((p) => (
          <VideoTile
            key={p.userId}
            stream={p.userId === currentUser?.id ? localStream : (remoteStreams[p.userId] ?? null)}
            displayName={p.userId === currentUser?.id ? `${p.displayName} (you)` : p.displayName}
            avatarUrl={p.avatarUrl}
            micOn={p.micOn}
            cameraOn={p.cameraOn}
            isSpeaking={p.isSpeaking}
            muted={p.userId === currentUser?.id}
            connectionState={
              p.userId === currentUser?.id ? "connected" : connectionStates[p.userId]
            }
          />
        ))}
      </div>
      <CallControls
        micOn={micOn}
        cameraOn={cameraOn}
        onToggleMic={handleToggleMic}
        onToggleCamera={handleToggleCamera}
        onLeave={handleLeave}
      />
    </div>
  );
}
