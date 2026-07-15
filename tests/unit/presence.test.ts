import { convexTest } from "convex-test";
import { test, expect } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";
import { ONLINE_THRESHOLD_MS } from "../../convex/lib/presence";
import { seedUser, identityFor } from "./testUtils";

const modules = import.meta.glob("../../convex/**/*.ts");

// FR-003: presence online/offline derivation from lastHeartbeatAt threshold.
test("heartbeat creates a Presence document read as online by listPresence", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));

  await asAlice.mutation(api.users.heartbeat, {});

  const [status] = await asAlice.query(api.users.listPresence, { userIds: [aliceId] });
  expect(status).toEqual({ userId: aliceId, online: true });
});

test("heartbeat updates an existing Presence document instead of duplicating it", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));

  await asAlice.mutation(api.users.heartbeat, {});
  await asAlice.mutation(api.users.heartbeat, {});

  const rows = await t.run((ctx) =>
    ctx.db
      .query("presence")
      .withIndex("by_userId", (q) => q.eq("userId", aliceId))
      .collect(),
  );
  expect(rows).toHaveLength(1);
});

test("listPresence reads a user as offline once their last heartbeat is past the threshold", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));

  await t.run((ctx) =>
    ctx.db.insert("presence", {
      userId: aliceId,
      lastHeartbeatAt: Date.now() - ONLINE_THRESHOLD_MS - 1_000,
    }),
  );

  const [status] = await asAlice.query(api.users.listPresence, { userIds: [aliceId] });
  expect(status).toEqual({ userId: aliceId, online: false });
});

test("listPresence reads a user with no Presence document at all as offline", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));

  const [status] = await asAlice.query(api.users.listPresence, { userIds: [aliceId] });
  expect(status).toEqual({ userId: aliceId, online: false });
});
