"use client";

import { useCallback } from "react";

function attachStream(video: HTMLVideoElement, stream: MediaStream) {
  video.srcObject = stream;
  // The `autoPlay` attribute isn't always reliable when `srcObject` is
  // assigned dynamically (a known WebRTC gotcha) — browsers can leave the
  // element paused despite frames being buffered and ready, so the tile
  // shows a frozen/blank frame even though the stream connected correctly.
  // Play explicitly, and retry once on the next user gesture on the page
  // if the browser's autoplay policy blocked it outright.
  video.play().catch(() => {
    const retry = () => {
      void video.play();
      document.removeEventListener("click", retry);
    };
    document.addEventListener("click", retry, { once: true });
  });
}

export function VideoTile({
  stream,
  displayName,
  avatarUrl,
  micOn,
  cameraOn,
  isSpeaking,
  muted = false,
  connectionState,
}: {
  stream: MediaStream | null;
  displayName: string;
  avatarUrl: string;
  micOn: boolean;
  cameraOn: boolean;
  isSpeaking: boolean;
  /** Own tile must be muted to avoid echoing the local mic back locally. */
  muted?: boolean;
  /** `RTCPeerConnection.connectionState` for this participant — exposed as a
   * `data-connection-state` attribute so smoke tests can wait for "connected"
   * rather than just the roster entry existing. */
  connectionState?: RTCPeerConnectionState;
}) {
  // A callback ref (not useRef+useEffect keyed on `stream`) so this reliably
  // re-fires every time a <video> element is actually (re)attached to the
  // DOM — including when this tile toggles between the <img> avatar and
  // <video> as `cameraOn` flips off/on elsewhere in the call. React fully
  // unmounts/remounts the element across that swap (different tag), but the
  // underlying `stream` object reference doesn't change, so a
  // `useEffect(..., [stream])` never re-runs for the freshly-mounted
  // element — leaving its `srcObject` unset. A callback ref fires on every
  // real attach, regardless of whether `stream` changed.
  const attachVideo = useCallback(
    (node: HTMLVideoElement | null) => {
      if (node && stream) {
        attachStream(node, stream);
      }
    },
    [stream],
  );

  return (
    <div
      data-connection-state={connectionState ?? "unknown"}
      className={`relative flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-gray-900 ${
        isSpeaking ? "ring-2 ring-green-500" : ""
      }`}
    >
      {cameraOn && stream ? (
        <video
          ref={attachVideo}
          autoPlay
          playsInline
          muted={muted}
          className="h-full w-full object-cover"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt={displayName} className="h-16 w-16 rounded-full object-cover" />
      )}
      <div className="absolute bottom-1 left-1 flex items-center gap-1 rounded bg-black/60 px-2 py-0.5 text-xs text-white">
        {!micOn && <span aria-label="Muted">🔇</span>}
        <span>{displayName}</span>
      </div>
    </div>
  );
}
