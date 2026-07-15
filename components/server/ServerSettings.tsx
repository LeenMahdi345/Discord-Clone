"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";

/**
 * Owner-only server settings (rename, remove member — FR-009, FR-010).
 * Authorization is enforced server-side (`servers.renameServer` /
 * `servers.removeMember` throw `Forbidden` for non-owners); this UI does not
 * hide itself from non-owners client-side — a non-owner who opens it simply
 * sees the server-side error message instead of the action succeeding.
 */
export function ServerSettings({
  open,
  onClose,
  serverId,
}: {
  open: boolean;
  onClose: () => void;
  serverId: Id<"servers">;
}) {
  const members = useQuery(api.servers.listMembers, { serverId });
  const renameServer = useMutation(api.servers.renameServer);
  const removeMember = useMutation(api.servers.removeMember);

  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length === 0) return;
    setError(null);
    try {
      await renameServer({ serverId, name: name.trim() });
      setName("");
    } catch {
      setError("Only the server owner can rename the server.");
    }
  }

  async function handleRemove(userId: Id<"users">) {
    setError(null);
    try {
      await removeMember({ serverId, userId });
    } catch {
      setError("Only the server owner can remove members.");
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Server settings">
      <form onSubmit={handleRename} className="mb-4 flex gap-2">
        <input
          className="flex-1 rounded border px-3 py-2 text-sm"
          placeholder="New server name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit">Rename</Button>
      </form>

      <h3 className="mb-2 text-xs font-semibold uppercase text-gray-500">Members</h3>
      <ul className="flex flex-col gap-2">
        {members
          ?.filter((m) => m.role !== "owner")
          .map((member) => (
            <li key={member.userId} className="flex items-center justify-between">
              <span className="text-sm">{member.displayName}</span>
              <Button
                type="button"
                variant="danger"
                onClick={() => handleRemove(member.userId)}
              >
                Remove
              </Button>
            </li>
          ))}
      </ul>

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      <div className="mt-4 flex justify-end">
        <Button type="button" variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Dialog>
  );
}
