"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ChannelManageDialog } from "@/components/server/ChannelManageDialog";
import { InviteDialog } from "@/components/server/InviteDialog";
import { ServerSettings } from "@/components/server/ServerSettings";
import { Avatar } from "@/components/ui/Avatar";
import { ChannelListSkeleton } from "@/components/ui/Skeleton";

type ChannelSummary = { id: Id<"channels">; name: string; isDefault: boolean };

export function ChannelList({ serverId }: { serverId: Id<"servers"> }) {
  const channels = useQuery(api.channels.listChannels, { serverId });
  const [manageDialog, setManageDialog] = useState<
    | { mode: "create"; type: "text" | "voice" }
    | { mode: "edit"; channelId: Id<"channels">; name: string }
    | null
  >(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (!channels) return <ChannelListSkeleton />;

  const textChannels = channels.filter((c) => c.type === "text");
  const voiceChannels = channels.filter((c) => c.type === "voice");

  return (
    <nav className="flex w-60 shrink-0 flex-col gap-4 overflow-y-auto border-r bg-gray-50 p-3">
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="rounded bg-indigo-600 px-3 py-2 text-left text-sm font-medium text-white hover:bg-indigo-700"
        >
          Invite people
        </button>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="rounded bg-gray-200 px-3 py-2 text-left text-sm font-medium text-gray-900 hover:bg-gray-300"
        >
          Server Settings
        </button>
      </div>
      <InviteDialog open={inviteOpen} onClose={() => setInviteOpen(false)} serverId={serverId} />
      <ServerSettings
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        serverId={serverId}
      />
      <ChannelSection
        title="Text Channels"
        channels={textChannels}
        hrefFor={(c) => `/servers/${serverId}/channels/${c.id}`}
        onAdd={() => setManageDialog({ mode: "create", type: "text" })}
        onEdit={(c) => setManageDialog({ mode: "edit", channelId: c.id, name: c.name })}
      />
      <ChannelSection
        title="Voice Channels"
        channels={voiceChannels}
        hrefFor={(c) => `/servers/${serverId}/voice/${c.id}`}
        onAdd={() => setManageDialog({ mode: "create", type: "voice" })}
        onEdit={(c) => setManageDialog({ mode: "edit", channelId: c.id, name: c.name })}
        renderExtra={(c) => <VoiceOccupants channelId={c.id} />}
      />

      {manageDialog && (
        <ChannelManageDialog
          serverId={serverId}
          state={manageDialog}
          onClose={() => setManageDialog(null)}
        />
      )}
    </nav>
  );
}

function ChannelSection({
  title,
  channels,
  hrefFor,
  onAdd,
  onEdit,
  renderExtra,
}: {
  title: string;
  channels: ChannelSummary[];
  hrefFor: (c: ChannelSummary) => string;
  onAdd: () => void;
  onEdit: (c: ChannelSummary) => void;
  renderExtra?: (c: ChannelSummary) => React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase text-gray-500">{title}</h3>
        <button
          type="button"
          onClick={onAdd}
          className="text-lg leading-none text-gray-500 hover:text-gray-900"
          aria-label={`Add ${title.toLowerCase()}`}
        >
          +
        </button>
      </div>
      <ul className="flex flex-col gap-1">
        {channels.map((channel) => (
          <li key={channel.id} className="group flex flex-col">
            <div className="flex items-center justify-between">
              <Link
                href={hrefFor(channel)}
                className="block flex-1 rounded px-2 py-1 text-sm hover:bg-gray-200"
              >
                # {channel.name}
              </Link>
              {!channel.isDefault && (
                <button
                  type="button"
                  onClick={() => onEdit(channel)}
                  className="hidden text-xs text-gray-400 hover:text-gray-900 group-hover:block"
                >
                  Manage
                </button>
              )}
            </div>
            {renderExtra?.(channel)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Shows who's currently connected to a voice Channel's call (FR-032). */
function VoiceOccupants({ channelId }: { channelId: Id<"channels"> }) {
  const occupants = useQuery(api.channels.listVoiceChannelOccupants, { channelId });

  if (!occupants || occupants.length === 0) return null;

  return (
    <ul className="ml-4 flex flex-col gap-1 pb-1">
      {occupants.map((occupant) => (
        <li key={occupant.userId} className="flex items-center gap-1.5 text-xs text-gray-600">
          <Avatar src={occupant.avatarUrl} alt={occupant.displayName} size={16} />
          <span>{occupant.displayName}</span>
        </li>
      ))}
    </ul>
  );
}
