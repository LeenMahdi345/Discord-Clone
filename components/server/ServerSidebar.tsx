"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { Avatar } from "@/components/ui/Avatar";
import { CreateServerDialog } from "@/components/server/CreateServerDialog";
import { ProfileSettingsDialog } from "@/components/ProfileSettingsDialog";

const FALLBACK_SERVER_IMAGE = "https://api.dicebear.com/7.x/shapes/svg?seed=server";

export function ServerSidebar() {
  const servers = useQuery(api.servers.listMyServers);
  const currentUser = useQuery(api.users.getCurrentUser);
  const [createOpen, setCreateOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <nav className="flex w-20 flex-col items-center gap-3 overflow-y-auto bg-gray-900 py-3">
      {servers?.map((server) => (
        <Link key={server.id} href={`/servers/${server.id}`} title={server.name}>
          <Avatar src={server.imageUrl ?? FALLBACK_SERVER_IMAGE} alt={server.name} size={48} />
        </Link>
      ))}
      <button
        type="button"
        onClick={() => setCreateOpen(true)}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-700 text-2xl text-white hover:bg-indigo-600"
        aria-label="Create a server"
      >
        +
      </button>
      <CreateServerDialog open={createOpen} onClose={() => setCreateOpen(false)} />

      {currentUser && (
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="mt-auto rounded-full ring-2 ring-transparent hover:ring-indigo-500"
          aria-label="My Account"
          title="My Account"
        >
          <Avatar src={currentUser.avatarUrl} alt={currentUser.displayName} size={48} />
        </button>
      )}
      <ProfileSettingsDialog open={profileOpen} onClose={() => setProfileOpen(false)} />
    </nav>
  );
}
