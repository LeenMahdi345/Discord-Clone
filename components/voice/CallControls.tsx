"use client";

import { Button } from "@/components/ui/Button";

export function CallControls({
  micOn,
  cameraOn,
  onToggleMic,
  onToggleCamera,
  onLeave,
}: {
  micOn: boolean;
  cameraOn: boolean;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onLeave: () => void;
}) {
  return (
    <div className="flex items-center justify-center gap-3 border-t bg-white p-3">
      <Button type="button" variant={micOn ? "secondary" : "danger"} onClick={onToggleMic}>
        {micOn ? "Mute" : "Unmute"}
      </Button>
      <Button type="button" variant={cameraOn ? "secondary" : "danger"} onClick={onToggleCamera}>
        {cameraOn ? "Stop Video" : "Start Video"}
      </Button>
      <Button type="button" variant="danger" onClick={onLeave}>
        Leave
      </Button>
    </div>
  );
}
