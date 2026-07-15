"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { MessageItem, type MessageSummary } from "@/components/chat/MessageItem";
import { MessageListSkeleton } from "@/components/ui/Skeleton";

const PAGE_SIZE = 50;

export function MessageList({ channelId }: { channelId: Id<"channels"> }) {
  const latest = useQuery(api.messages.listMessages, { channelId, limit: PAGE_SIZE });
  const editMessage = useMutation(api.messages.editMessage);
  const deleteMessage = useMutation(api.messages.deleteMessage);
  const [olderMessages, setOlderMessages] = useState<MessageSummary[]>([]);
  const [oldestCursor, setOldestCursor] = useState<number | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    // Reset accumulated history whenever the channel changes.
    setOlderMessages([]);
    setOldestCursor(null);
    setHasMore(true);
  }, [channelId]);

  const olderPage = useQuery(
    api.messages.listMessages,
    loadingOlder && oldestCursor !== null
      ? { channelId, limit: PAGE_SIZE, cursor: String(oldestCursor) }
      : "skip",
  );

  useEffect(() => {
    if (!loadingOlder || !olderPage) return;
    setOlderMessages((prev) => [...prev, ...olderPage]);
    setHasMore(olderPage.length === PAGE_SIZE);
    setLoadingOlder(false);
  }, [olderPage, loadingOlder]);

  if (!latest) return <MessageListSkeleton />;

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
