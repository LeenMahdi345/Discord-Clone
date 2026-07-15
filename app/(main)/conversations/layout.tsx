"use client";

import { ConversationList } from "@/components/chat/ConversationList";

export default function ConversationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full">
      <ConversationList />
      <div className="flex-1 overflow-hidden">{children}</div>
    </div>
  );
}
