"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

export function TypingIndicator({ channelId }: { channelId: Id<"channels"> }) {
  const typing = useQuery(api.messages.listTyping, { channelId });

  if (!typing || typing.length === 0) {
    return <div className="h-5 px-4 text-xs text-gray-400" />;
  }

  const names = typing.map((t) => t.displayName).filter(Boolean);
  const label =
    names.length === 1
      ? `${names[0]} is typing…`
      : names.length === 2
        ? `${names[0]} and ${names[1]} are typing…`
        : `${names.length} people are typing…`;

  return <div className="h-5 px-4 text-xs italic text-gray-400">{label}</div>;
}
