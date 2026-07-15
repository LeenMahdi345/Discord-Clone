"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";

export function CreateServerDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const createServer = useMutation(api.servers.createServer);
  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length === 0) {
      setError("Server name is required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const serverId = await createServer({
        name: name.trim(),
        imageUrl: imageUrl.trim() || undefined,
      });
      setName("");
      setImageUrl("");
      onClose();
      router.push(`/servers/${serverId}`);
    } catch {
      setError("Could not create the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Create a server">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="text-sm font-medium" htmlFor="server-name">
          Server name
        </label>
        <input
          id="server-name"
          className="rounded border px-3 py-2"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="My Server"
        />
        <label className="text-sm font-medium" htmlFor="server-image">
          Image URL (optional)
        </label>
        <input
          id="server-image"
          className="rounded border px-3 py-2"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          placeholder="https://..."
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="mt-2 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Creating…" : "Create"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
