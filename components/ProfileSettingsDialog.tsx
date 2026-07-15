"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { AvatarUpload } from "@/components/ui/AvatarUpload";

export function ProfileSettingsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const currentUser = useQuery(api.users.getCurrentUser);
  const upsertProfile = useMutation(api.users.upsertProfile);

  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);

  // Hydrate the form from the current profile once per time the dialog opens
  // — NOT on every `currentUser` change while it's open, since `upsertProfile`
  // itself causes `getCurrentUser` to refetch with new data, which would
  // otherwise re-run this effect and immediately clear the "Saved!" message
  // it just set.
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (!open) {
      hydratedRef.current = false;
      return;
    }
    if (!hydratedRef.current && currentUser) {
      setDisplayName(currentUser.displayName);
      setAvatarUrl(currentUser.avatarUrl);
      setError(null);
      setSaved(false);
      hydratedRef.current = true;
    }
  }, [open, currentUser]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = displayName.trim();
    if (trimmed.length === 0) {
      setError("Display name is required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setSaved(false);
    try {
      await upsertProfile({ displayName: trimmed, avatarUrl });
      setSaved(true);
    } catch {
      setError("Could not save your profile. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="My Account">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex justify-center">
          <AvatarUpload
            value={avatarUrl}
            onChange={(next) => {
              setAvatarUrl(next);
              setSaved(false);
            }}
            fallbackSeed={currentUser?.id ?? "user"}
          />
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase text-gray-500">Display name</span>
          <input
            value={displayName}
            onChange={(event) => {
              setDisplayName(event.target.value);
              setSaved(false);
            }}
            className="rounded border px-3 py-2 text-sm"
            placeholder="How others will see you"
          />
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {saved && !error && <p className="text-sm text-green-600">Saved!</p>}

        <div className="mt-2 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" disabled={submitting || !currentUser}>
            {submitting ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
