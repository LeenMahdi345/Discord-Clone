import { ServerSidebar } from "@/components/server/ServerSidebar";
import { PresenceHeartbeat } from "@/components/PresenceHeartbeat";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen w-full">
      <PresenceHeartbeat />
      <ServerSidebar />
      {/* Member sidebar is rendered per-server inside app/(main)/servers/[serverId]/ */}
      <main className="flex-1 overflow-hidden">{children}</main>
    </div>
  );
}
