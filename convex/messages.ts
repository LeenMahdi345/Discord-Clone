import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { requireChannelMembership, requireMembership, requireServerOwner } from "./lib/authz";

const MAX_CONTENT_LENGTH = 4000;
const TYPING_TTL_MS = 5000;

function assertValidContent(content: string) {
  if (content.trim().length === 0 || content.length > MAX_CONTENT_LENGTH) {
    throw new Error("InvalidMessageContent");
  }
}

/** Lists a Channel's messages, newest-first, paginated by cursor (FR-019, FR-022). */
export const listMessages = query({
  args: {
    channelId: v.id("channels"),
    cursor: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const channel = await requireChannelMembership(ctx, args.channelId, user._id);
    const membership = await requireMembership(ctx, channel.serverId, user._id);
    const isOwner = membership.role === "owner";

    const limit = args.limit ?? 50;
    const cursor = args.cursor ? Number(args.cursor) : undefined;

    const page = await ctx.db
      .query("messages")
      .withIndex("by_channel_createdAt", (q) =>
        cursor !== undefined
          ? q.eq("channelId", args.channelId).lt("createdAt", cursor)
          : q.eq("channelId", args.channelId),
      )
      .order("desc")
      .take(limit);

    return await Promise.all(
      page.map(async (m) => {
        const author = await ctx.db.get(m.authorId);
        const isMine = m.authorId === user._id;
        return {
          id: m._id,
          authorId: m.authorId,
          authorName: author?.displayName ?? "",
          authorAvatarUrl: author?.avatarUrl ?? "",
          content: m.content,
          createdAt: m.createdAt,
          editedAt: m.editedAt,
          isMine,
          canDelete: isMine || isOwner,
        };
      }),
    );
  },
});

/** Sends a message to a text Channel (FR-017, FR-018). */
export const sendMessage = mutation({
  args: { channelId: v.id("channels"), content: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireChannelMembership(ctx, args.channelId, user._id);
    assertValidContent(args.content);

    return await ctx.db.insert("messages", {
      channelId: args.channelId,
      authorId: user._id,
      content: args.content,
      createdAt: Date.now(),
    });
  },
});

/** Edits a message. Author-only, no owner override (FR-020, FR-021). */
export const editMessage = mutation({
  args: { messageId: v.id("messages"), content: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const message = await ctx.db.get(args.messageId);
    if (!message) return;

    if (message.authorId !== user._id) {
      throw new Error("Forbidden");
    }
    assertValidContent(args.content);

    await ctx.db.patch(args.messageId, {
      content: args.content,
      editedAt: Date.now(),
    });
  },
});

/** Deletes a message. Author or the channel's server owner (moderation) (FR-020). */
export const deleteMessage = mutation({
  args: { messageId: v.id("messages") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const message = await ctx.db.get(args.messageId);
    if (!message) return;

    if (message.authorId !== user._id) {
      if (!message.channelId) {
        throw new Error("Forbidden");
      }
      const channel = await ctx.db.get(message.channelId);
      if (!channel) {
        throw new Error("Forbidden");
      }
      await requireServerOwner(ctx, channel.serverId, user._id);
    }

    await ctx.db.delete(args.messageId);
  },
});

/** Upserts a short-lived typing indicator for the caller in a Channel (FR-023). */
export const setTyping = mutation({
  args: { channelId: v.id("channels") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireChannelMembership(ctx, args.channelId, user._id);

    const existing = await ctx.db
      .query("typingIndicators")
      .withIndex("by_channel_user", (q) =>
        q.eq("channelId", args.channelId).eq("userId", user._id),
      )
      .unique();

    const expiresAt = Date.now() + TYPING_TTL_MS;
    if (existing) {
      await ctx.db.patch(existing._id, { expiresAt });
    } else {
      await ctx.db.insert("typingIndicators", {
        channelId: args.channelId,
        userId: user._id,
        expiresAt,
      });
    }
  },
});

/** Lists non-expired typing indicators for a Channel (FR-023). */
export const listTyping = query({
  args: { channelId: v.id("channels") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireChannelMembership(ctx, args.channelId, user._id);

    const indicators = await ctx.db
      .query("typingIndicators")
      .withIndex("by_channel_user", (q) => q.eq("channelId", args.channelId))
      .collect();

    const now = Date.now();
    const active = indicators.filter((i) => i.expiresAt > now && i.userId !== user._id);

    return await Promise.all(
      active.map(async (i) => {
        const activeUser = await ctx.db.get(i.userId);
        return { userId: i.userId, displayName: activeUser?.displayName ?? "" };
      }),
    );
  },
});
