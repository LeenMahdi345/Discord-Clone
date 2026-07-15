"use client";

import { useEffect } from "react";
import { useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";

export default function HomePage() {
  const router = useRouter();
  const servers = useQuery(api.servers.listMyServers);

  useEffect(() => {
    if (servers && servers.length > 0) {
      router.replace(`/servers/${servers[0]!.id}`);
    }
  }, [servers, router]);

  if (servers && servers.length > 0) return null;

  return (
    <div className="flex h-full items-center justify-center text-center text-gray-500">
      <p>Create a server to get started using the “+” button on the left.</p>
    </div>
  );
}
