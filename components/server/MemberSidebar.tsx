"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Avatar } from "@/components/ui/Avatar";
import { PresenceDot } from "@/components/ui/PresenceDot";
import { MemberSidebarSkeleton } from "@/components/ui/Skeleton";

export function MemberSidebar({ serverId }: { serverId: Id<"servers"> }) {
  const members = useQuery(api.servers.listMembers, { serverId });
  const currentUser = useQuery(api.users.getCurrentUser);

  if (!members) return <MemberSidebarSkeleton />;

  const owners = members.filter((m) => m.role === "owner");
  const regularMembers = members.filter((m) => m.role === "member");

  return (
    <aside className="w-60 shrink-0 overflow-y-auto border-l bg-gray-50 p-3">
      <MemberGroup title="Owner" members={owners} currentUserId={currentUser?.id} />
      <MemberGroup
        title={`Members — ${regularMembers.length}`}
        members={regularMembers}
        currentUserId={currentUser?.id}
      />
    </aside>
  );
}

function MemberGroup({
  title,
  members,
  currentUserId,
}: {
  title: string;
  members: {
    userId: Id<"users">;
    displayName: string;
    avatarUrl: string;
    online: boolean;
  }[];
  currentUserId: Id<"users"> | undefined;
}) {
  if (members.length === 0) return null;

  return (
    <div className="mb-4">
      <h3 className="mb-2 text-xs font-semibold uppercase text-gray-500">{title}</h3>
      <ul className="flex flex-col gap-2">
        {members.map((member) => (
          <li key={member.userId} className="group flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="relative">
                <Avatar src={member.avatarUrl} alt={member.displayName} size={32} />
                <PresenceDot online={member.online} size={10} className="absolute bottom-0 right-0" />
              </div>
              <span className="text-sm">{member.displayName}</span>
            </div>
            {member.userId !== currentUserId && (
              <Link
                href={`/conversations/${member.userId}`}
                className="hidden shrink-0 text-xs text-indigo-600 hover:underline group-hover:block"
              >
                Message
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
