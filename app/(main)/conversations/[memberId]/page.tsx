"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { ConversationMessageList } from "@/components/chat/ConversationMessageList";
import { ConversationMessageComposer } from "@/components/chat/ConversationMessageComposer";
import { CallView } from "@/components/voice/CallView";

export default function ConversationPage({
  params,
}: {
  params: { memberId: Id<"users"> };
}) {
  const openConversation = useMutation(api.directMessages.openConversation);
  const conversations = useQuery(api.directMessages.listConversations);
  const [conversationId, setConversationId] = useState<Id<"conversations"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setConversationId(null);
    setError(null);
    openConversation({ otherUserId: params.memberId })
      .then((id) => {
        if (!cancelled) setConversationId(id);
      })
      .catch(() => {
        if (!cancelled) {
          setError("You can only message members you share a server with.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [params.memberId, openConversation]);

  const activeCallId = useQuery(
    api.calls.getActiveConversationCall,
    conversationId ? { conversationId } : "skip",
  );
  const startConversationCall = useMutation(api.calls.startConversationCall);
  const joinConversationCall = useMutation(api.calls.joinConversationCall);
  const leaveCall = useMutation(api.calls.leaveCall);
  const [joinedCallId, setJoinedCallId] = useState<Id<"calls"> | null>(null);

  // Following the other participant leaving the call out from under us (the
  // active call disappearing) drops our own view of it too.
  useEffect(() => {
    if (activeCallId === null) {
      setJoinedCallId(null);
    }
  }, [activeCallId]);

  // Leaves whenever `joinedCallId` clears (the "Leave" button, the effect
  // above, or navigating away entirely) — the single place `leaveCall` is
  // called from, so it can't race a redundant call from `CallView` itself
  // (see the note on `CallView`).
  useEffect(() => {
    if (!joinedCallId) return;
    return () => {
      void leaveCall({ callId: joinedCallId }).catch(() => {});
    };
  }, [joinedCallId, leaveCall]);

  async function handleStartOrJoinCall() {
    if (!conversationId) return;
    if (activeCallId) {
      await joinConversationCall({ callId: activeCallId });
      setJoinedCallId(activeCallId);
    } else {
      const callId = await startConversationCall({ conversationId });
      setJoinedCallId(callId);
    }
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-red-600">
        {error}
      </div>
    );
  }

  if (!conversationId) {
    return null;
  }

  const conversation = conversations?.find((c) => c.id === conversationId);

  if (joinedCallId) {
    return <CallView callId={joinedCallId} onLeave={() => setJoinedCallId(null)} />;
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex items-center gap-2 font-semibold">
          {conversation && (
            <Avatar src={conversation.otherAvatarUrl} alt={conversation.otherDisplayName} size={28} />
          )}
          <span>{conversation?.otherDisplayName ?? "Direct Message"}</span>
        </div>
        <Button type="button" onClick={handleStartOrJoinCall}>
          {activeCallId ? "Join Call" : "Start Call"}
        </Button>
      </header>
      <ConversationMessageList conversationId={conversationId} />
      <ConversationMessageComposer conversationId={conversationId} />
    </div>
  );
}
