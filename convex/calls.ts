import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireUser } from "./lib/auth";
import {
  requireChannelMembership,
  requireCallParticipant,
  requireConversationMembership,
} from "./lib/authz";

const MAX_PARTICIPANTS = 4;

async function countParticipants(ctx: QueryCtx | MutationCtx, callId: Id<"calls">) {
  const rows = await ctx.db
    .query("callParticipants")
    .withIndex("by_call", (q) => q.eq("callId", callId))
    .collect();
  return rows.length;
}

/** Adds `userId` as a CallParticipant of `callId` (FR-027). Rejects once the
 * call already has 4 participants (FR-028). Idempotent if already joined. */
async function joinCall(ctx: MutationCtx, callId: Id<"calls">, userId: Id<"users">) {
  const existing = await ctx.db
    .query("callParticipants")
    .withIndex("by_call_user", (q) => q.eq("callId", callId).eq("userId", userId))
    .unique();
  if (existing) {
    return;
  }

  const count = await countParticipants(ctx, callId);
  if (count >= MAX_PARTICIPANTS) {
    throw new Error("CallFull");
  }

  await ctx.db.insert("callParticipants", {
    callId,
    userId,
    micOn: true,
    cameraOn: true,
    isSpeaking: false,
    joinedAt: Date.now(),
  });
}

/** Joins (find-or-creates) the live Call for a voice Channel (FR-027, FR-028). */
export const joinVoiceChannelCall = mutation({
  args: { channelId: v.id("channels") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const channel = await requireChannelMembership(ctx, args.channelId, user._id);
    if (channel.type !== "voice") {
      throw new Error("NotVoiceChannel");
    }

    let call = await ctx.db
      .query("calls")
      .withIndex("by_channel", (q) => q.eq("channelId", args.channelId))
      .unique();
    if (!call) {
      const callId = await ctx.db.insert("calls", { channelId: args.channelId, createdAt: Date.now() });
      call = await ctx.db.get(callId);
    }

    await joinCall(ctx, call!._id, user._id);
    return call!._id;
  },
});

/** Starts (find-or-creates) a 1-on-1 video call from a DM (FR-033). */
export const startConversationCall = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireConversationMembership(ctx, args.conversationId, user._id);

    let call = await ctx.db
      .query("calls")
      .withIndex("by_conversation", (q) => q.eq("conversationId", args.conversationId))
      .unique();
    if (!call) {
      const callId = await ctx.db.insert("calls", {
        conversationId: args.conversationId,
        createdAt: Date.now(),
      });
      call = await ctx.db.get(callId);
    }

    await joinCall(ctx, call!._id, user._id);
    return call!._id;
  },
});

/** Joins an existing DM call (FR-033). */
export const joinConversationCall = mutation({
  args: { callId: v.id("calls") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const call = await ctx.db.get(args.callId);
    if (!call || !call.conversationId) {
      throw new Error("NotFound");
    }
    await requireConversationMembership(ctx, call.conversationId, user._id);
    await joinCall(ctx, args.callId, user._id);
  },
});

/** Returns the active Call for a Conversation, if one exists — lets the DM UI
 * show "Join Call" reactively without either side polling. */
export const getActiveConversationCall = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireConversationMembership(ctx, args.conversationId, user._id);

    const call = await ctx.db
      .query("calls")
      .withIndex("by_conversation", (q) => q.eq("conversationId", args.conversationId))
      .unique();
    return call?._id ?? null;
  },
});

/** Leaves a Call. Deletes the Call document once the last participant leaves
 * (FR-031, FR-032; research.md §3c — no stale empty-Call state persists). */
export const leaveCall = mutation({
  args: { callId: v.id("calls") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const participant = await requireCallParticipant(ctx, args.callId, user._id);
    await ctx.db.delete(participant._id);

    const remaining = await countParticipants(ctx, args.callId);
    if (remaining === 0) {
      const signals = await ctx.db
        .query("signals")
        .withIndex("by_call_to", (q) => q.eq("callId", args.callId))
        .collect();
      await Promise.all(signals.map((s) => ctx.db.delete(s._id)));
      await ctx.db.delete(args.callId);
    }
  },
});

/** Toggles the caller's own mic. Cannot target another participant (FR-029). */
export const toggleMic = mutation({
  args: { callId: v.id("calls"), on: v.boolean() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const participant = await requireCallParticipant(ctx, args.callId, user._id);
    await ctx.db.patch(participant._id, { micOn: args.on });
  },
});

/** Toggles the caller's own camera. Cannot target another participant (FR-029). */
export const toggleCamera = mutation({
  args: { callId: v.id("calls"), on: v.boolean() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const participant = await requireCallParticipant(ctx, args.callId, user._id);
    await ctx.db.patch(participant._id, { cameraOn: args.on });
  },
});

/** Updates the caller's own speaking indicator from local audio-level detection (FR-030). */
export const reportSpeaking = mutation({
  args: { callId: v.id("calls"), isSpeaking: v.boolean() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const participant = await requireCallParticipant(ctx, args.callId, user._id);
    await ctx.db.patch(participant._id, { isSpeaking: args.isSpeaking });
  },
});

/** Lists a Call's current participants — only visible to other participants. */
export const listCallParticipants = query({
  args: { callId: v.id("calls") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireCallParticipant(ctx, args.callId, user._id);

    const rows = await ctx.db
      .query("callParticipants")
      .withIndex("by_call", (q) => q.eq("callId", args.callId))
      .collect();

    return await Promise.all(
      rows.map(async (p) => {
        const participantUser = await ctx.db.get(p.userId);
        return {
          userId: p.userId,
          displayName: participantUser?.displayName ?? "",
          avatarUrl: participantUser?.avatarUrl ?? "",
          micOn: p.micOn,
          cameraOn: p.cameraOn,
          isSpeaking: p.isSpeaking,
        };
      }),
    );
  },
});

/** Relays a WebRTC offer/answer/ICE-candidate to another participant (research.md §3). */
export const sendSignal = mutation({
  args: { callId: v.id("calls"), toUserId: v.id("users"), payload: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireCallParticipant(ctx, args.callId, user._id);
    await requireCallParticipant(ctx, args.callId, args.toUserId);

    await ctx.db.insert("signals", {
      callId: args.callId,
      fromUserId: user._id,
      toUserId: args.toUserId,
      payload: args.payload,
      createdAt: Date.now(),
    });
  },
});

/** Lists Signals addressed to the caller for this Call. */
export const listIncomingSignals = query({
  args: { callId: v.id("calls") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireCallParticipant(ctx, args.callId, user._id);

    const rows = await ctx.db
      .query("signals")
      .withIndex("by_call_to", (q) => q.eq("callId", args.callId).eq("toUserId", user._id))
      .collect();

    return rows.map((s) => ({ id: s._id, fromUserId: s.fromUserId, payload: s.payload }));
  },
});

/** Deletes a Signal once the client has processed it. */
export const consumeSignal = mutation({
  args: { signalId: v.id("signals") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const signal = await ctx.db.get(args.signalId);
    if (!signal) return;
    if (signal.toUserId !== user._id) {
      throw new Error("Forbidden");
    }
    await ctx.db.delete(args.signalId);
  },
});
