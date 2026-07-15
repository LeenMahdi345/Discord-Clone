import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";

/** Throws `Forbidden` unless `userId` holds a Membership for `serverId`. */
export async function requireMembership(
  ctx: QueryCtx | MutationCtx,
  serverId: Id<"servers">,
  userId: Id<"users">,
): Promise<Doc<"memberships">> {
  const membership = await ctx.db
    .query("memberships")
    .withIndex("by_server_user", (q) =>
      q.eq("serverId", serverId).eq("userId", userId),
    )
    .unique();
  if (!membership) {
    throw new Error("Forbidden");
  }
  return membership;
}

/** Throws `Forbidden` unless `userId` is the owner of `serverId`. */
export async function requireServerOwner(
  ctx: QueryCtx | MutationCtx,
  serverId: Id<"servers">,
  userId: Id<"users">,
): Promise<Doc<"memberships">> {
  const membership = await requireMembership(ctx, serverId, userId);
  if (membership.role !== "owner") {
    throw new Error("Forbidden");
  }
  return membership;
}

/** Resolves a Channel and throws `Forbidden` unless `userId` is a member of its Server. */
export async function requireChannelMembership(
  ctx: QueryCtx | MutationCtx,
  channelId: Id<"channels">,
  userId: Id<"users">,
): Promise<Doc<"channels">> {
  const channel = await ctx.db.get(channelId);
  if (!channel) {
    throw new Error("NotFound");
  }
  await requireMembership(ctx, channel.serverId, userId);
  return channel;
}

/** Resolves a Channel and throws `Forbidden` unless `userId` owns its Server. */
export async function requireChannelServerOwner(
  ctx: QueryCtx | MutationCtx,
  channelId: Id<"channels">,
  userId: Id<"users">,
): Promise<Doc<"channels">> {
  const channel = await ctx.db.get(channelId);
  if (!channel) {
    throw new Error("NotFound");
  }
  await requireServerOwner(ctx, channel.serverId, userId);
  return channel;
}

/** Resolves a Conversation and throws `Forbidden` unless `userId` is one of its two members. */
export async function requireConversationMembership(
  ctx: QueryCtx | MutationCtx,
  conversationId: Id<"conversations">,
  userId: Id<"users">,
): Promise<Doc<"conversations">> {
  const conversation = await ctx.db.get(conversationId);
  if (!conversation) {
    throw new Error("NotFound");
  }
  if (conversation.memberAId !== userId && conversation.memberBId !== userId) {
    throw new Error("Forbidden");
  }
  return conversation;
}

/** Throws `Forbidden` unless `userId` has an active CallParticipant row for `callId`. */
export async function requireCallParticipant(
  ctx: QueryCtx | MutationCtx,
  callId: Id<"calls">,
  userId: Id<"users">,
): Promise<Doc<"callParticipants">> {
  const participant = await ctx.db
    .query("callParticipants")
    .withIndex("by_call_user", (q) => q.eq("callId", callId).eq("userId", userId))
    .unique();
  if (!participant) {
    throw new Error("Forbidden");
  }
  return participant;
}
