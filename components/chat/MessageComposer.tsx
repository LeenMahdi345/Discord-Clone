"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useTypingIndicator } from "@/hooks/useTypingIndicator";

const MAX_CONTENT_LENGTH = 4000;

export function MessageComposer({
  channelId,
  channelName,
}: {
  channelId: Id<"channels">;
  channelName: string;
}) {
  const sendMessage = useMutation(api.messages.sendMessage);
  const { notifyTyping } = useTypingIndicator(channelId);
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (trimmed.length === 0) {
      setError("Message can't be empty.");
      return;
    }
    if (content.length > MAX_CONTENT_LENGTH) {
      setError(`Message must be ${MAX_CONTENT_LENGTH} characters or fewer.`);
      return;
    }

    setSending(true);
    setError(null);
    try {
      await sendMessage({ channelId, content });
      setContent("");
    } catch {
      setError("Failed to send message. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border-t p-4">
      <div className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2">
        <input
          type="text"
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            setError(null);
            notifyTyping();
          }}
          placeholder={`Message #${channelName}`}
          className="flex-1 text-sm outline-none"
          disabled={sending}
          maxLength={MAX_CONTENT_LENGTH + 1}
        />
        <button
          type="submit"
          disabled={sending || content.trim().length === 0}
          className="rounded bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Send
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </form>
  );
}
