"use client";

import { useEffect } from "react";
import { useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { MessageList } from "@/components/chat/MessageList";
import { MessageComposer } from "@/components/chat/MessageComposer";
import { TypingIndicator } from "@/components/chat/TypingIndicator";

export default function TextChannelPage({
  params,
}: {
  params: { serverId: Id<"servers">; channelId: Id<"channels"> };
}) {
  const router = useRouter();
  const channels = useQuery(api.channels.listChannels, { serverId: params.serverId });
  const channel = channels?.find((c) => c.id === params.channelId);

  useEffect(() => {
    // Edge Case: a channel deleted while a member is viewing it redirects
    // them out and it disappears from the channel list for everyone.
    if (channels && !channel) {
      router.replace(`/servers/${params.serverId}`);
    }
  }, [channels, channel, params.serverId, router]);

  if (!channel) return null;

  return (
    <div className="flex h-full flex-col">
      <header className="border-b px-4 py-3 font-semibold"># {channel.name}</header>
      <MessageList channelId={params.channelId} />
      <TypingIndicator channelId={params.channelId} />
      <MessageComposer channelId={params.channelId} channelName={channel.name} />
    </div>
  );
}
