import { useMutation } from "convex/react";
import { useRef } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const DEBOUNCE_MS = 2000;

/** Debounced `setTyping` — call `notifyTyping()` on every keystroke. */
export function useTypingIndicator(channelId: Id<"channels">) {
  const setTyping = useMutation(api.messages.setTyping);
  const lastSentAt = useRef(0);

  function notifyTyping() {
    const now = Date.now();
    if (now - lastSentAt.current < DEBOUNCE_MS) return;
    lastSentAt.current = now;
    void setTyping({ channelId });
  }

  return { notifyTyping };
}
