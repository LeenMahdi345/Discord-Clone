import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { requireUser } from "./lib/auth";
import { isOnline } from "./lib/presence";

/** Returns the caller's own profile, or `null` if there is no signed-in session. */
export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }
    const user = await ctx.db.get(userId);
    if (!user) {
      return null;
    }
    return { id: user._id, displayName: user.displayName, avatarUrl: user.avatarUrl };
  },
});

/** Updates the caller's own profile fields (FR-002). Account creation itself
 * happens via the Password provider's `profile()` callback at sign-up. */
export const upsertProfile = mutation({
  args: { displayName: v.string(), avatarUrl: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const displayName = args.displayName.trim();
    if (displayName.length === 0) {
      throw new Error("InvalidDisplayName");
    }
    await ctx.db.patch(user._id, {
      displayName,
      ...(args.avatarUrl ? { avatarUrl: args.avatarUrl } : {}),
    });
    return user._id;
  },
});

/** Batch presence lookup for rendering online/offline status (FR-003, FR-008). */
export const listPresence = query({
  args: { userIds: v.array(v.id("users")) },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const now = Date.now();
    return await Promise.all(
      args.userIds.map(async (userId) => {
        const presence = await ctx.db
          .query("presence")
          .withIndex("by_userId", (q) => q.eq("userId", userId))
          .unique();
        return { userId, online: isOnline(presence, now) };
      }),
    );
  },
});

/** Refreshes the caller's own Presence document (FR-003). Called periodically
 * by an active client session; absence of recent heartbeats reads as offline. */
export const heartbeat = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const existing = await ctx.db
      .query("presence")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { lastHeartbeatAt: Date.now() });
    } else {
      await ctx.db.insert("presence", { userId: user._id, lastHeartbeatAt: Date.now() });
    }
  },
});
