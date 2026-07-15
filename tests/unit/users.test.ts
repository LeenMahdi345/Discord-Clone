import { convexTest } from "convex-test";
import { test, expect } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";
import { seedUser, identityFor } from "./testUtils";

const modules = import.meta.glob("../../convex/**/*.ts");

// FR-004: getCurrentUser has no session to resolve when the caller is anonymous.
test("getCurrentUser returns null when there is no signed-in session", async () => {
  const t = convexTest(schema, modules);
  const result = await t.query(api.users.getCurrentUser, {});
  expect(result).toBeNull();
});

test("getCurrentUser returns the caller's own profile", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));

  const result = await asAlice.query(api.users.getCurrentUser, {});
  expect(result).toEqual({
    id: aliceId,
    displayName: "Alice",
    avatarUrl: "https://example.com/avatar.png",
  });
});

// FR-002: upsertProfile rejects an empty display name.
test("upsertProfile rejects an empty display name", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));

  await expect(
    asAlice.mutation(api.users.upsertProfile, { displayName: "   " }),
  ).rejects.toThrow("InvalidDisplayName");
});

test("upsertProfile updates only the caller's own displayName/avatarUrl", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const bobId = await seedUser(t, "bob@example.com", "Bob");
  const asAlice = t.withIdentity(identityFor(aliceId));

  await asAlice.mutation(api.users.upsertProfile, {
    displayName: "Alice Updated",
    avatarUrl: "https://example.com/new-avatar.png",
  });

  const alice = await t.run((ctx) => ctx.db.get(aliceId));
  expect(alice?.displayName).toBe("Alice Updated");
  expect(alice?.avatarUrl).toBe("https://example.com/new-avatar.png");

  const bob = await t.run((ctx) => ctx.db.get(bobId));
  expect(bob?.displayName).toBe("Bob");
});
