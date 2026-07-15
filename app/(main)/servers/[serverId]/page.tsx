"use client";

import { useEffect } from "react";
import { useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

/** Redirects to the server's default "general" channel. */
export default function ServerIndexPage({
  params,
}: {
  params: { serverId: Id<"servers"> };
}) {
  const router = useRouter();
  const channels = useQuery(api.channels.listChannels, { serverId: params.serverId });

  useEffect(() => {
    if (!channels) return;
    const general = channels.find((c) => c.isDefault) ?? channels[0];
    if (general) {
      router.replace(`/servers/${params.serverId}/channels/${general.id}`);
    }
  }, [channels, params.serverId, router]);

  return null;
}
