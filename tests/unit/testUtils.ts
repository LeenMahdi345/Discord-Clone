import type { TestConvex } from "convex-test";
import type schema from "../../convex/schema";

/** Seeds a `users` row directly (bypassing the password sign-up flow, which
 * isn't in scope for this pass) and returns its id. */
export async function seedUser(
  t: TestConvex<typeof schema>,
  email: string,
  displayName = "Test User",
) {
  return await t.run(async (ctx) => {
    return await ctx.db.insert("users", {
      email,
      displayName,
      avatarUrl: "https://example.com/avatar.png",
    });
  });
}

/**
 * Builds the identity `t.withIdentity(...)` needs to simulate a signed-in
 * Convex Auth user: `getAuthUserId` (convex/lib/auth.ts) reads the user id
 * from the part of `subject` before the "|" divider.
 */
export function identityFor(userId: string) {
  return { subject: `${userId}|test-session` };
}
