"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { Avatar } from "@/components/ui/Avatar";
import { PresenceDot } from "@/components/ui/PresenceDot";

export function ConversationList() {
  const conversations = useQuery(api.directMessages.listConversations);

  return (
    <aside className="w-60 shrink-0 overflow-y-auto border-r bg-gray-50 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase text-gray-500">Direct Messages</h3>
      {conversations?.length === 0 && (
        <p className="text-xs text-gray-400">No conversations yet.</p>
      )}
      <ul className="flex flex-col gap-1">
        {conversations?.map((conversation) => (
          <li key={conversation.id}>
            <Link
              href={`/conversations/${conversation.otherUserId}`}
              className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-gray-200"
            >
              <div className="relative">
                <Avatar
                  src={conversation.otherAvatarUrl}
                  alt={conversation.otherDisplayName}
                  size={32}
                />
                <PresenceDot
                  online={conversation.online}
                  size={10}
                  className="absolute bottom-0 right-0"
                />
              </div>
              <span>{conversation.otherDisplayName}</span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
