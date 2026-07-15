"use client";

import { useState } from "react";
import type { Id } from "@/convex/_generated/dataModel";
import { Avatar } from "@/components/ui/Avatar";

export type MessageSummary = {
  id: Id<"messages">;
  authorId: Id<"users">;
  authorName: string;
  authorAvatarUrl: string;
  content: string;
  createdAt: number;
  editedAt?: number;
  isMine: boolean;
  canDelete: boolean;
};

/** UI-only — takes edit/delete as callback props so it's shared between
 * channel messages (`api.messages.*`) and DM messages (`api.directMessages.*`). */
export function MessageItem({
  message,
  onEdit,
  onDelete,
}: {
  message: MessageSummary;
  onEdit: (messageId: Id<"messages">, content: string) => Promise<unknown>;
  onDelete: (messageId: Id<"messages">) => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [error, setError] = useState<string | null>(null);

  async function handleSaveEdit() {
    const trimmed = draft.trim();
    if (trimmed.length === 0 || trimmed.length > 4000) {
      setError("Message must be 1–4,000 characters.");
      return;
    }
    try {
      await onEdit(message.id, draft);
      setEditing(false);
      setError(null);
    } catch {
      setError("Failed to save edit.");
    }
  }

  async function handleDelete() {
    await onDelete(message.id);
  }

  return (
    <div className="group flex gap-3 rounded px-4 py-1.5 hover:bg-gray-50">
      <Avatar src={message.authorAvatarUrl} alt={message.authorName} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-semibold">{message.authorName}</span>
          <span className="text-xs text-gray-400">
            {new Date(message.createdAt).toLocaleString("en-US")}
          </span>
          {message.editedAt && <span className="text-xs text-gray-400">(edited)</span>}
        </div>

        {editing ? (
          <div className="mt-1 flex flex-col gap-1">
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveEdit();
                if (e.key === "Escape") setEditing(false);
              }}
              className="rounded border px-2 py-1 text-sm"
            />
            <div className="flex gap-2 text-xs">
              <button type="button" onClick={handleSaveEdit} className="text-indigo-600">
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft(message.content);
                  setEditing(false);
                  setError(null);
                }}
                className="text-gray-500"
              >
                Cancel
              </button>
            </div>
            {error && <p className="text-red-600">{error}</p>}
          </div>
        ) : (
          <p className="whitespace-pre-wrap break-words text-sm text-gray-800">
            {message.content}
          </p>
        )}
      </div>

      {!editing && (message.isMine || message.canDelete) && (
        <div className="hidden shrink-0 gap-2 text-xs text-gray-400 group-hover:flex">
          {message.isMine && (
            <button type="button" onClick={() => setEditing(true)} className="hover:text-gray-900">
              Edit
            </button>
          )}
          {message.canDelete && (
            <button type="button" onClick={handleDelete} className="hover:text-red-600">
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}
