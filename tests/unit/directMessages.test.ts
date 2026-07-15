import { convexTest } from "convex-test";
import { test, expect } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";
import { seedUser, identityFor } from "./testUtils";

const modules = import.meta.glob("../../convex/**/*.ts");

async function createSharedServer(t: ReturnType<typeof convexTest>) {
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const bobId = await seedUser(t, "bob@example.com", "Bob");
  const asAlice = t.withIdentity(identityFor(aliceId));
  const serverId = await asAlice.mutation(api.servers.createServer, { name: "Shared Server" });
  const { code } = await asAlice.mutation(api.servers.createInvite, { serverId });
  const asBob = t.withIdentity(identityFor(bobId));
  await asBob.mutation(api.servers.joinByInvite, { code });
  return { aliceId, bobId, asAlice, asBob };
}

// T054 — FR-024, FR-026, Edge Case: openConversation requires a shared server
// and converges two simultaneous opens on one conversation.
test("openConversation rejects two users with no shared server", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const carolId = await seedUser(t, "carol@example.com", "Carol");
  const asAlice = t.withIdentity(identityFor(aliceId));

  await expect(
    asAlice.mutation(api.directMessages.openConversation, { otherUserId: carolId }),
  ).rejects.toThrow("Forbidden");
});

test("openConversation converges both directions on the same conversation", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, asBob, bobId, aliceId } = await createSharedServer(t);

  const fromAlice = await asAlice.mutation(api.directMessages.openConversation, {
    otherUserId: bobId,
  });
  const fromBob = await asBob.mutation(api.directMessages.openConversation, {
    otherUserId: aliceId,
  });

  expect(fromAlice).toBe(fromBob);

  const all = await t.run((ctx) => ctx.db.query("conversations").collect());
  expect(all).toHaveLength(1);
});

test("openConversation rejects opening a conversation with oneself", async () => {
  const t = convexTest(schema, modules);
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));

  await expect(
    asAlice.mutation(api.directMessages.openConversation, { otherUserId: aliceId }),
  ).rejects.toThrow("InvalidConversation");
});

// T055 — FR-025: DM message edit/delete is author-only, with no owner-override.
test("DM message edit/delete is author-only with no owner-override", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, asBob, bobId } = await createSharedServer(t);

  const conversationId = await asAlice.mutation(api.directMessages.openConversation, {
    otherUserId: bobId,
  });
  const messageId = await asBob.mutation(api.directMessages.sendConversationMessage, {
    conversationId,
    content: "hello",
  });

  // Alice is not the author and has no owner-override in a Conversation.
  await expect(
    asAlice.mutation(api.directMessages.editConversationMessage, {
      messageId,
      content: "hacked",
    }),
  ).rejects.toThrow("Forbidden");
  await expect(
    asAlice.mutation(api.directMessages.deleteConversationMessage, { messageId }),
  ).rejects.toThrow("Forbidden");

  // The author (Bob) can edit and delete.
  await asBob.mutation(api.directMessages.editConversationMessage, {
    messageId,
    content: "edited",
  });
  const messages = await asAlice.query(api.directMessages.listConversationMessages, {
    conversationId,
  });
  expect(messages[0]?.content).toBe("edited");
  expect(messages[0]?.editedAt).toBeTruthy();

  await asBob.mutation(api.directMessages.deleteConversationMessage, { messageId });
  const afterDelete = await asAlice.query(api.directMessages.listConversationMessages, {
    conversationId,
  });
  expect(afterDelete).toHaveLength(0);
});
