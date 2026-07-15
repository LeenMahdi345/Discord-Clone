import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";

/**
 * Shared internal helper for inserting a Channel document. Used by both
 * `servers.createServer` (default "general" channel — FR-012) and
 * `channels.createChannel` (FR-014), so neither module needs to import the
 * other's exported Convex functions — this removes the ordering dependency
 * between User Story 2 (servers) and User Story 3 (channels).
 */
export async function insertChannel(
  ctx: MutationCtx,
  args: {
    serverId: Id<"servers">;
    name: string;
    type: "text" | "voice";
    isDefault: boolean;
  },
): Promise<Id<"channels">> {
  if (args.name.trim().length === 0) {
    throw new Error("InvalidChannelName");
  }
  return await ctx.db.insert("channels", {
    serverId: args.serverId,
    name: args.name,
    type: args.type,
    isDefault: args.isDefault,
    createdAt: Date.now(),
  });
}
