import { getAuthUserId } from "@convex-dev/auth/server";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";

/**
 * Resolves the caller's Convex Auth session to their `users` row. Throws if
 * there is no session, or the session's user was deleted (FR-004 — every
 * Convex function must authenticate before touching a resource).
 */
export async function requireUser(
  ctx: QueryCtx | MutationCtx,
): Promise<Doc<"users">> {
  const userId = await getAuthUserId(ctx);
  if (!userId) {
    throw new Error("Unauthenticated");
  }
  const user = await ctx.db.get(userId);
  if (!user) {
    throw new Error("Unauthenticated");
  }
  return user;
}
