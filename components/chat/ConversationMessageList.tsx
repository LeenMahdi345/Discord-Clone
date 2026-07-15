"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { MessageItem, type MessageSummary } from "@/components/chat/MessageItem";

const PAGE_SIZE = 50;

/** DM counterpart of `MessageList` — same reactive infinite-scroll shape,
 * scoped by `conversationId` against `api.directMessages.*` instead of
 * `channelId`/`api.messages.*`; reuses the shared `MessageItem`. */
export function ConversationMessageList({ conversationId }: { conversationId: Id<"conversations"> }) {
  const latest = useQuery(api.directMessages.listConversationMessages, {
    conversationId,
    limit: PAGE_SIZE,
  });
  const editMessage = useMutation(api.directMessages.editConversationMessage);
  const deleteMessage = useMutation(api.directMessages.deleteConversationMessage);
  const [olderMessages, setOlderMessages] = useState<MessageSummary[]>([]);
  const [oldestCursor, setOldestCursor] = useState<number | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    setOlderMessages([]);
    setOldestCursor(null);
    setHasMore(true);
  }, [conversationId]);

  const olderPage = useQuery(
    api.directMessages.listConversationMessages,
    loadingOlder && oldestCursor !== null
      ? { conversationId, limit: PAGE_SIZE, cursor: String(oldestCursor) }
      : "skip",
  );

  useEffect(() => {
    if (!loadingOlder || !olderPage) return;
    setOlderMessages((prev) => [...prev, ...olderPage]);
    setHasMore(olderPage.length === PAGE_SIZE);
    setLoadingOlder(false);
  }, [olderPage, loadingOlder]);

  if (!latest) return null;

  const all = [...latest, ...olderMessages];
  const oldestLoaded = all[all.length - 1];

  function handleLoadOlder() {
    if (!oldestLoaded) return;
    setOldestCursor(oldestLoaded.createdAt);
    setLoadingOlder(true);
  }

  return (
    <div className="flex flex-1 flex-col-reverse overflow-y-auto">
      <div>
        {all.length === 0 && (
          <p className="p-4 text-sm text-gray-500">No messages yet — say hello!</p>
        )}
        {all
          .slice()
          .reverse()
          .map((message) => (
            <MessageItem
              key={message.id}
              message={message}
              onEdit={(messageId, content) => editMessage({ messageId, content })}
              onDelete={(messageId) => deleteMessage({ messageId })}
            />
          ))}
      </div>
      {hasMore && all.length >= PAGE_SIZE && (
        <div className="p-2 text-center">
          <button
            type="button"
            onClick={handleLoadOlder}
            disabled={loadingOlder}
            className="text-xs text-indigo-600 hover:underline disabled:opacity-50"
          >
            {loadingOlder ? "Loading…" : "Load older messages"}
          </button>
        </div>
      )}
    </div>
  );
}
