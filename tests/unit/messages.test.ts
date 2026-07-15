import { convexTest, type TestConvex } from "convex-test";
import { test, expect } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { seedUser, identityFor } from "./testUtils";

const modules = import.meta.glob("../../convex/**/*.ts");

type Client = ReturnType<TestConvex<typeof schema>["withIdentity"]>;

async function createServerWithChannel(t: TestConvex<typeof schema>) {
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));
  const serverId = await asAlice.mutation(api.servers.createServer, {
    name: "Test Server",
  });
  const channels = await asAlice.query(api.channels.listChannels, { serverId });
  const channelId = channels[0]!.id;
  return { asAlice, aliceId, serverId, channelId };
}

async function addBob(t: TestConvex<typeof schema>, serverId: Id<"servers">, asAlice: Client) {
  const { code } = await asAlice.mutation(api.servers.createInvite, { serverId });
  const bobId = await seedUser(t, "bob@example.com", "Bob");
  const asBob = t.withIdentity(identityFor(bobId));
  await asBob.mutation(api.servers.joinByInvite, { code });
  return asBob;
}

// T044 — FR-017: sendMessage rejects empty content and content over 4,000 characters.
test("sendMessage rejects empty content and content over 4,000 characters", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, channelId } = await createServerWithChannel(t);

  await expect(
    asAlice.mutation(api.messages.sendMessage, { channelId, content: "" }),
  ).rejects.toThrow("InvalidMessageContent");

  await expect(
    asAlice.mutation(api.messages.sendMessage, {
      channelId,
      content: "a".repeat(4001),
    }),
  ).rejects.toThrow("InvalidMessageContent");

  const id = await asAlice.mutation(api.messages.sendMessage, {
    channelId,
    content: "a".repeat(4000),
  });
  expect(id).toBeTruthy();
});

// T045 — FR-020: editMessage is author-only; deleteMessage permits author or server owner.
test("editMessage is author-only; deleteMessage permits the author or server owner", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, serverId, channelId } = await createServerWithChannel(t);
  const asBob = await addBob(t, serverId, asAlice);

  const messageId = await asBob.mutation(api.messages.sendMessage, {
    channelId,
    content: "hello",
  });

  // Not the author, not the owner.
  const carolId = await seedUser(t, "carol@example.com", "Carol");
  const { code } = await asAlice.mutation(api.servers.createInvite, { serverId });
  const asCarol = t.withIdentity(identityFor(carolId));
  await asCarol.mutation(api.servers.joinByInvite, { code });

  await expect(
    asAlice.mutation(api.messages.editMessage, { messageId, content: "hacked" }),
  ).rejects.toThrow("Forbidden");
  await expect(
    asCarol.mutation(api.messages.deleteMessage, { messageId }),
  ).rejects.toThrow("Forbidden");

  // Author can edit.
  await asBob.mutation(api.messages.editMessage, { messageId, content: "edited" });
  const afterEdit = await asAlice.query(api.messages.listMessages, { channelId });
  expect(afterEdit[0]?.content).toBe("edited");
  expect(afterEdit[0]?.editedAt).toBeTruthy();

  // Server owner (not author) can delete via moderation.
  await asAlice.mutation(api.messages.deleteMessage, { messageId });
  const afterDelete = await asAlice.query(api.messages.listMessages, { channelId });
  expect(afterDelete).toHaveLength(0);
});

// T046 — FR-022: listMessages paginates newest-first with a cursor.
test("listMessages paginates newest-first with a cursor", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, aliceId, channelId } = await createServerWithChannel(t);

  // Seeded directly with distinct timestamps — sendMessage's Date.now() can
  // collide within the same millisecond in a tight loop, which would make
  // cursor-based ordering nondeterministic for this test.
  await t.run(async (ctx) => {
    for (let i = 0; i < 5; i++) {
      await ctx.db.insert("messages", {
        channelId,
        authorId: aliceId,
        content: `message ${i}`,
        createdAt: 1000 + i,
      });
    }
  });

  const firstPage = await asAlice.query(api.messages.listMessages, {
    channelId,
    limit: 2,
  });
  expect(firstPage).toHaveLength(2);
  expect(firstPage[0]?.content).toBe("message 4");
  expect(firstPage[1]?.content).toBe("message 3");

  const secondPage = await asAlice.query(api.messages.listMessages, {
    channelId,
    limit: 2,
    cursor: String(firstPage[1]!.createdAt),
  });
  expect(secondPage).toHaveLength(2);
  expect(secondPage[0]?.content).toBe("message 2");
  expect(secondPage[1]?.content).toBe("message 1");
});

// T047 — FR-023: setTyping upserts a short-lived indicator; listTyping excludes expired ones.
test("setTyping upserts an indicator and listTyping excludes expired indicators", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, serverId, channelId } = await createServerWithChannel(t);
  const asBob = await addBob(t, serverId, asAlice);

  await asBob.mutation(api.messages.setTyping, { channelId });
  const typing = await asAlice.query(api.messages.listTyping, { channelId });
  expect(typing).toHaveLength(1);
  expect(typing[0]?.displayName).toBe("Bob");

  // Expire Bob's indicator directly and confirm it's excluded.
  await t.run(async (ctx) => {
    const indicator = await ctx.db
      .query("typingIndicators")
      .withIndex("by_channel_user", (q) => q.eq("channelId", channelId))
      .unique();
    await ctx.db.patch(indicator!._id, { expiresAt: Date.now() - 1000 });
  });

  const afterExpiry = await asAlice.query(api.messages.listTyping, { channelId });
  expect(afterExpiry).toHaveLength(0);
});
