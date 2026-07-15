import { convexTest } from "convex-test";
import { test, expect } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";
import { seedUser, identityFor } from "./testUtils";

const modules = import.meta.glob("../../convex/**/*.ts");

// T027 — FR-005, FR-012: createServer is atomic (owner Membership + default channel).
test("createServer creates an owner Membership and the default general channel", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));

  const serverId = await asAlice.mutation(api.servers.createServer, {
    name: "Test Server",
  });

  const channels = await t.run((ctx) =>
    ctx.db
      .query("channels")
      .withIndex("by_server", (q) => q.eq("serverId", serverId))
      .collect(),
  );
  expect(channels).toHaveLength(1);
  expect(channels[0]?.name).toBe("general");
  expect(channels[0]?.isDefault).toBe(true);
  expect(channels[0]?.type).toBe("text");

  const memberships = await t.run((ctx) =>
    ctx.db
      .query("memberships")
      .withIndex("by_server", (q) => q.eq("serverId", serverId))
      .collect(),
  );
  expect(memberships).toHaveLength(1);
  expect(memberships[0]?.role).toBe("owner");
});

// T028 — FR-007, Edge Case: invalid or deleted-server invites are rejected.
test("joinByInvite rejects a code that doesn't exist", async () => {
  const t = convexTest(schema, modules);
  const bobId = await seedUser(t, "bob@example.com", "Bob");
  const asBob = t.withIdentity(identityFor(bobId));

  await expect(
    asBob.mutation(api.servers.joinByInvite, { code: "does-not-exist" }),
  ).rejects.toThrow("InvalidInvite");
});

test("joinByInvite rejects a code whose server has been deleted", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));
  const serverId = await asAlice.mutation(api.servers.createServer, {
    name: "Temp Server",
  });
  const { code } = await asAlice.mutation(api.servers.createInvite, {
    serverId,
  });
  await t.run((ctx) => ctx.db.delete(serverId));

  const bobId = await seedUser(t, "bob@example.com", "Bob");
  const asBob = t.withIdentity(identityFor(bobId));
  await expect(
    asBob.mutation(api.servers.joinByInvite, { code }),
  ).rejects.toThrow("InvalidInvite");
});

// T029 — FR-009, FR-010, FR-011: owner-only actions reject non-owner callers.
test("renameServer rejects a non-owner caller", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));
  const serverId = await asAlice.mutation(api.servers.createServer, {
    name: "Test Server",
  });
  const { code } = await asAlice.mutation(api.servers.createInvite, {
    serverId,
  });

  const bobId = await seedUser(t, "bob@example.com", "Bob");
  const asBob = t.withIdentity(identityFor(bobId));
  await asBob.mutation(api.servers.joinByInvite, { code });

  await expect(
    asBob.mutation(api.servers.renameServer, { serverId, name: "Hacked" }),
  ).rejects.toThrow("Forbidden");
});

test("removeMember rejects a non-owner caller", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));
  const serverId = await asAlice.mutation(api.servers.createServer, {
    name: "Test Server",
  });
  const { code } = await asAlice.mutation(api.servers.createInvite, {
    serverId,
  });

  const bobId = await seedUser(t, "bob@example.com", "Bob");
  const asBob = t.withIdentity(identityFor(bobId));
  await asBob.mutation(api.servers.joinByInvite, { code });

  await expect(
    asBob.mutation(api.servers.removeMember, { serverId, userId: bobId }),
  ).rejects.toThrow("Forbidden");
});
