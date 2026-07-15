"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";

export default function InvitePage({
  params,
}: {
  params: { code: string };
}) {
  const router = useRouter();
  const joinByInvite = useMutation(api.servers.joinByInvite);
  const [error, setError] = useState<string | null>(null);
  const attempted = useRef(false);

  useEffect(() => {
    if (attempted.current) return;
    attempted.current = true;

    joinByInvite({ code: params.code })
      .then((serverId) => {
        router.replace(`/servers/${serverId}`);
      })
      .catch(() => {
        setError(
          "This invite link is invalid or the server no longer exists.",
        );
      });
  }, [params.code, joinByInvite, router]);

  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center">
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  return (
    <div className="flex h-full items-center justify-center p-6 text-center">
      <p>Joining server…</p>
    </div>
  );
}
