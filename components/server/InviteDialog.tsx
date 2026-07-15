"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";

export function InviteDialog({
  open,
  onClose,
  serverId,
}: {
  open: boolean;
  onClose: () => void;
  serverId: Id<"servers">;
}) {
  const createInvite = useMutation(api.servers.createInvite);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setError(null);
    try {
      const { code } = await createInvite({ serverId });
      setLink(`${window.location.origin}/invite/${code}`);
      setCopied(false);
    } catch {
      setError("You must be the server owner to create an invite.");
    }
  }

  async function handleCopy() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
  }

  return (
    <Dialog open={open} onClose={onClose} title="Invite people">
      <div className="flex flex-col gap-3">
        {link ? (
          <div className="flex gap-2">
            <input
              readOnly
              className="flex-1 rounded border px-3 py-2 text-sm"
              value={link}
            />
            <Button type="button" variant="secondary" onClick={handleCopy}>
              {copied ? "Copied!" : "Copy"}
            </Button>
          </div>
        ) : (
          <Button type="button" onClick={handleGenerate}>
            Generate invite link
          </Button>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="mt-2 flex justify-end">
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
