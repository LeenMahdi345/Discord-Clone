"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";

type ManageState =
  | { mode: "create"; type: "text" | "voice" }
  | { mode: "edit"; channelId: Id<"channels">; name: string };

export function ChannelManageDialog({
  serverId,
  state,
  onClose,
}: {
  serverId: Id<"servers">;
  state: ManageState;
  onClose: () => void;
}) {
  const router = useRouter();
  const createChannel = useMutation(api.channels.createChannel);
  const renameChannel = useMutation(api.channels.renameChannel);
  const deleteChannel = useMutation(api.channels.deleteChannel);

  const [name, setName] = useState(state.mode === "edit" ? state.name : "");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length === 0) {
      setError("Channel name is required.");
      return;
    }
    setError(null);
    try {
      if (state.mode === "create") {
        await createChannel({ serverId, name: name.trim(), type: state.type });
      } else {
        await renameChannel({ channelId: state.channelId, name: name.trim() });
      }
      onClose();
    } catch {
      setError("Only the server owner can manage channels.");
    }
  }

  async function handleDelete() {
    if (state.mode !== "edit") return;
    setError(null);
    try {
      await deleteChannel({ channelId: state.channelId });
      onClose();
      router.push(`/servers/${serverId}`);
    } catch {
      setError("Only the server owner can delete channels.");
    }
  }

  const title =
    state.mode === "create"
      ? `Create a ${state.type} channel`
      : "Manage channel";

  return (
    <Dialog open onClose={onClose} title={title}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="text-sm font-medium" htmlFor="channel-name">
          Channel name
        </label>
        <input
          id="channel-name"
          className="rounded border px-3 py-2"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="new-channel"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="mt-2 flex justify-between gap-2">
          {state.mode === "edit" ? (
            <Button type="button" variant="danger" onClick={handleDelete}>
              Delete channel
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">
              {state.mode === "create" ? "Create" : "Save"}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
