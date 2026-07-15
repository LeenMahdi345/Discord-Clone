import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/auth";
import {
  requireMembership,
  requireServerOwner,
  requireChannelMembership,
  requireChannelServerOwner,
} from "./lib/authz";
import { insertChannel } from "./model/channels";

/** Lists all text and voice channels in a Server (FR-013 — visible to all members). */
export const listChannels = query({
  args: { serverId: v.id("servers") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireMembership(ctx, args.serverId, user._id);
    const channels = await ctx.db
      .query("channels")
      .withIndex("by_server", (q) => q.eq("serverId", args.serverId))
      .collect();
    return channels.map((c) => ({
      id: c._id,
      name: c.name,
      type: c.type,
      isDefault: c.isDefault,
    }));
  },
});

/** Creates a text or voice Channel. Owner-only (FR-014, FR-011). */
export const createChannel = mutation({
  args: {
    serverId: v.id("servers"),
    name: v.string(),
    type: v.union(v.literal("text"), v.literal("voice")),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireServerOwner(ctx, args.serverId, user._id);
    // Reuses the same shared helper servers.createServer uses for its default
    // channel, so both entry points to "insert a channel" stay consistent.
    return await insertChannel(ctx, {
      serverId: args.serverId,
      name: args.name,
      type: args.type,
      isDefault: false,
    });
  },
});

/** Renames a Channel. Owner-only (FR-015, FR-011). */
export const renameChannel = mutation({
  args: { channelId: v.id("channels"), name: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireChannelServerOwner(ctx, args.channelId, user._id);
    const name = args.name.trim();
    if (name.length === 0) {
      throw new Error("InvalidChannelName");
    }
    await ctx.db.patch(args.channelId, { name });
  },
});

/**
 * Deletes a Channel. Owner-only (FR-015, FR-011). Cascades: a text channel's
 * messages are deleted (FR-016); a voice channel's active call and its
 * participants/signals are torn down (Edge Case: deleting a voice channel
 * with an active call).
 */
export const deleteChannel = mutation({
  args: { channelId: v.id("channels") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const channel = await requireChannelServerOwner(ctx, args.channelId, user._id);

    if (channel.type === "text") {
      const messages = await ctx.db
        .query("messages")
        .withIndex("by_channel_createdAt", (q) => q.eq("channelId", args.channelId))
        .collect();
      await Promise.all(messages.map((m) => ctx.db.delete(m._id)));
    } else {
      const call = await ctx.db
        .query("calls")
        .withIndex("by_channel", (q) => q.eq("channelId", args.channelId))
        .unique();
      if (call) {
        const participants = await ctx.db
          .query("callParticipants")
          .withIndex("by_call", (q) => q.eq("callId", call._id))
          .collect();
        await Promise.all(participants.map((p) => ctx.db.delete(p._id)));

        const signals = await ctx.db
          .query("signals")
          .withIndex("by_call_to", (q) => q.eq("callId", call._id))
          .collect();
        await Promise.all(signals.map((s) => ctx.db.delete(s._id)));

        await ctx.db.delete(call._id);
      }
    }

    await ctx.db.delete(args.channelId);
  },
});

/** Lists who is currently connected to a voice Channel's call (FR-032). */
export const listVoiceChannelOccupants = query({
  args: { channelId: v.id("channels") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireChannelMembership(ctx, args.channelId, user._id);

    const call = await ctx.db
      .query("calls")
      .withIndex("by_channel", (q) => q.eq("channelId", args.channelId))
      .unique();
    if (!call) return [];

    const participants = await ctx.db
      .query("callParticipants")
      .withIndex("by_call", (q) => q.eq("callId", call._id))
      .collect();

    return await Promise.all(
      participants.map(async (p) => {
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
