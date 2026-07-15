import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireUser } from "./lib/auth";
import { requireConversationMembership } from "./lib/authz";
import { isOnline } from "./lib/presence";

const MAX_CONTENT_LENGTH = 4000;

function assertValidContent(content: string) {
  if (content.trim().length === 0 || content.length > MAX_CONTENT_LENGTH) {
    throw new Error("InvalidMessageContent");
  }
}

/** Canonical (memberAId, memberBId) ordering — lower id first — so two users
 * always converge on the same Conversation document (FR-024, Edge Case). */
function canonicalPair(a: Id<"users">, b: Id<"users">): [Id<"users">, Id<"users">] {
  return a < b ? [a, b] : [b, a];
}

async function requireSharedServer(
  ctx: QueryCtx | MutationCtx,
  userA: Id<"users">,
  userB: Id<"users">,
) {
  const membershipsA = await ctx.db
    .query("memberships")
    .withIndex("by_user", (q) => q.eq("userId", userA))
    .collect();
  const serverIdsA = new Set(membershipsA.map((m) => m.serverId));

  const membershipsB = await ctx.db
    .query("memberships")
    .withIndex("by_user", (q) => q.eq("userId", userB))
    .collect();

  const shared = membershipsB.some((m) => serverIdsA.has(m.serverId));
  if (!shared) {
    throw new Error("Forbidden");
  }
}

/** Opens (or returns the existing) 1-on-1 Conversation with `otherUserId`
 * (FR-024, FR-026). Requires the two users share at least one Server. */
export const openConversation = mutation({
  args: { otherUserId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    if (args.otherUserId === user._id) {
      throw new Error("InvalidConversation");
    }
    await requireSharedServer(ctx, user._id, args.otherUserId);

    const [memberAId, memberBId] = canonicalPair(user._id, args.otherUserId);
    const existing = await ctx.db
      .query("conversations")
      .withIndex("by_members", (q) => q.eq("memberAId", memberAId).eq("memberBId", memberBId))
      .unique();
    if (existing) {
      return existing._id;
    }

    return await ctx.db.insert("conversations", {
      memberAId,
      memberBId,
      createdAt: Date.now(),
    });
  },
});

/** Lists the caller's own Conversations with the other member's profile and presence. */
export const listConversations = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const asA = await ctx.db
      .query("conversations")
      .withIndex("by_members", (q) => q.eq("memberAId", user._id))
      .collect();
    const asB = await ctx.db
      .query("conversations")
      .withIndex("by_memberB", (q) => q.eq("memberBId", user._id))
      .collect();

    // Read (but don't use) the caller's own Presence doc so it's part of
    // this query's reactive read-set. Convex only re-runs a query when a
    // document it read changes — otherwise, once an `online` flag is
    // computed here, nothing forces it to be recomputed as time passes
    // (there's no write when the *other* user's heartbeat merely stops).
    // The caller's own `usePresenceHeartbeat` writes every 5s regardless of
    // which page they're on, so this read gives that write something to
    // invalidate, causing `now` to be recomputed fresh on the next tick —
    // the same mechanism `servers.listMembers` gets "for free" by including
    // the caller in the member list it already needs to return.
    await ctx.db
      .query("presence")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .unique();

    const now = Date.now();
    return await Promise.all(
      [...asA, ...asB].map(async (conversation) => {
        const otherUserId = conversation.memberAId === user._id
          ? conversation.memberBId
          : conversation.memberAId;
        const other = await ctx.db.get(otherUserId);
        const presence = await ctx.db
          .query("presence")
          .withIndex("by_userId", (q) => q.eq("userId", otherUserId))
          .unique();
        return {
          id: conversation._id,
          otherUserId,
          otherDisplayName: other?.displayName ?? "",
          otherAvatarUrl: other?.avatarUrl ?? "",
          online: isOnline(presence, now),
        };
      }),
    );
  },
});

/** Lists a Conversation's messages, newest-first, paginated by cursor (same shape as `messages.listMessages`). */
export const listConversationMessages = query({
  args: {
    conversationId: v.id("conversations"),
    cursor: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireConversationMembership(ctx, args.conversationId, user._id);

    const limit = args.limit ?? 50;
    const cursor = args.cursor ? Number(args.cursor) : undefined;

    const page = await ctx.db
      .query("messages")
      .withIndex("by_conversation_createdAt", (q) =>
        cursor !== undefined
          ? q.eq("conversationId", args.conversationId).lt("createdAt", cursor)
          : q.eq("conversationId", args.conversationId),
      )
      .order("desc")
      .take(limit);

    return await Promise.all(
      page.map(async (m) => {
        const author = await ctx.db.get(m.authorId);
        return {
          id: m._id,
          authorId: m.authorId,
          authorName: author?.displayName ?? "",
          authorAvatarUrl: author?.avatarUrl ?? "",
          content: m.content,
          createdAt: m.createdAt,
          editedAt: m.editedAt,
          isMine: m.authorId === user._id,
          // DMs have no owner-override — only the author may ever delete (FR-025).
          canDelete: m.authorId === user._id,
        };
      }),
    );
  },
});

/** Sends a message in a Conversation (FR-025). */
export const sendConversationMessage = mutation({
  args: { conversationId: v.id("conversations"), content: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireConversationMembership(ctx, args.conversationId, user._id);
    assertValidContent(args.content);

    return await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      authorId: user._id,
      content: args.content,
      createdAt: Date.now(),
    });
  },
});

/** Edits a Conversation message. Author-only — no owner-override (FR-025). */
export const editConversationMessage = mutation({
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

/** Deletes a Conversation message. Author-only — no owner-override (FR-025). */
export const deleteConversationMessage = mutation({
  args: { messageId: v.id("messages") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const message = await ctx.db.get(args.messageId);
    if (!message) return;

    if (message.authorId !== user._id) {
      throw new Error("Forbidden");
    }

    await ctx.db.delete(args.messageId);
  },
});
