import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { requireMembership, requireServerOwner } from "./lib/authz";
import { insertChannel } from "./model/channels";
import { isOnline } from "./lib/presence";

/** Creates a Server, its owner Membership, and its default "general" channel atomically (FR-005, FR-012). */
export const createServer = mutation({
  args: { name: v.string(), imageUrl: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const name = args.name.trim();
    if (name.length === 0) {
      throw new Error("InvalidServerName");
    }

    const serverId = await ctx.db.insert("servers", {
      name,
      imageUrl: args.imageUrl,
      ownerId: user._id,
      createdAt: Date.now(),
    });

    await ctx.db.insert("memberships", {
      serverId,
      userId: user._id,
      role: "owner",
      joinedAt: Date.now(),
    });

    // Uses the shared helper (convex/model/channels.ts) directly against the
    // schema — NOT convex/channels.ts's exported createChannel mutation — so
    // server creation has no dependency on the channels module.
    await insertChannel(ctx, {
      serverId,
      name: "general",
      type: "text",
      isDefault: true,
    });

    return serverId;
  },
});

/** Renames a Server. Owner-only (FR-009, FR-011). */
export const renameServer = mutation({
  args: { serverId: v.id("servers"), name: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireServerOwner(ctx, args.serverId, user._id);
    const name = args.name.trim();
    if (name.length === 0) {
      throw new Error("InvalidServerName");
    }
    await ctx.db.patch(args.serverId, { name });
  },
});

/** Generates a reusable, non-expiring invite code for a Server. Owner-only (FR-006, FR-011). */
export const createInvite = mutation({
  args: { serverId: v.id("servers") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireServerOwner(ctx, args.serverId, user._id);
    const code = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
    await ctx.db.insert("invites", {
      serverId: args.serverId,
      code,
      createdBy: user._id,
      createdAt: Date.now(),
    });
    return { code };
  },
});

/** Joins a Server via an invite code (FR-007). Invalid/revoked codes are rejected with a clear error (Edge Case). */
export const joinByInvite = mutation({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const invite = await ctx.db
      .query("invites")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!invite) {
      throw new Error("InvalidInvite");
    }

    const server = await ctx.db.get(invite.serverId);
    if (!server) {
      // Edge Case: invite to a deleted server shows a clear error.
      throw new Error("InvalidInvite");
    }

    const existing = await ctx.db
      .query("memberships")
      .withIndex("by_server_user", (q) =>
        q.eq("serverId", invite.serverId).eq("userId", user._id),
      )
      .unique();
    if (existing) {
      return invite.serverId;
    }

    await ctx.db.insert("memberships", {
      serverId: invite.serverId,
      userId: user._id,
      role: "member",
      joinedAt: Date.now(),
    });

    return invite.serverId;
  },
});

/** Removes a member from a Server, revoking access immediately. Owner-only (FR-010, FR-011). */
export const removeMember = mutation({
  args: { serverId: v.id("servers"), userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireServerOwner(ctx, args.serverId, user._id);
    if (args.userId === user._id) {
      throw new Error("CannotRemoveSelf");
    }
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_server_user", (q) =>
        q.eq("serverId", args.serverId).eq("userId", args.userId),
      )
      .unique();
    if (membership) {
      await ctx.db.delete(membership._id);
    }
  },
});

/** Lists a Server's members with role and online status (FR-008). */
export const listMembers = query({
  args: { serverId: v.id("servers") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireMembership(ctx, args.serverId, user._id);

    const memberships = await ctx.db
      .query("memberships")
      .withIndex("by_server", (q) => q.eq("serverId", args.serverId))
      .collect();

    const now = Date.now();
    return await Promise.all(
      memberships.map(async (membership) => {
        const memberUser = await ctx.db.get(membership.userId);
        const presence = await ctx.db
          .query("presence")
          .withIndex("by_userId", (q) => q.eq("userId", membership.userId))
          .unique();
        return {
          userId: membership.userId,
          displayName: memberUser?.displayName ?? "",
          avatarUrl: memberUser?.avatarUrl ?? "",
          role: membership.role,
          online: isOnline(presence, now),
        };
      }),
    );
  },
});

/** Lists the servers the caller is a member of. */
export const listMyServers = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const memberships = await ctx.db
      .query("memberships")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    return await Promise.all(
      memberships.map(async (membership) => {
        const server = await ctx.db.get(membership.serverId);
        return {
          id: membership.serverId,
          name: server?.name ?? "",
          imageUrl: server?.imageUrl,
        };
      }),
    );
  },
});
