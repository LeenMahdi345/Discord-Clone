"use client";

import { ChannelList } from "@/components/server/ChannelList";
import { MemberSidebar } from "@/components/server/MemberSidebar";
import type { Id } from "@/convex/_generated/dataModel";

export default function ServerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { serverId: Id<"servers"> };
}) {
  return (
    <div className="flex h-full">
      <ChannelList serverId={params.serverId} />
      <div className="flex-1 overflow-hidden">{children}</div>
      <MemberSidebar serverId={params.serverId} />
    </div>
  );
}
