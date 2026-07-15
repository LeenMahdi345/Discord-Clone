import { convexTest, type TestConvex } from "convex-test";
import { test, expect } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";
import { seedUser, identityFor } from "./testUtils";

const modules = import.meta.glob("../../convex/**/*.ts");

async function createVoiceChannel(t: TestConvex<typeof schema>) {
  const ownerId = await seedUser(t, "owner@example.com", "Owner");
  const asOwner = t.withIdentity(identityFor(ownerId));
  const serverId = await asOwner.mutation(api.servers.createServer, { name: "Call Server" });
  const channelId = await asOwner.mutation(api.channels.createChannel, {
    serverId,
    name: "Hangout",
    type: "voice",
  });
  return { asOwner, ownerId, serverId, channelId };
}

async function createDmConversation(t: TestConvex<typeof schema>) {
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const bobId = await seedUser(t, "bob@example.com", "Bob");
  const asAlice = t.withIdentity(identityFor(aliceId));
  const asBob = t.withIdentity(identityFor(bobId));
  const serverId = await asAlice.mutation(api.servers.createServer, { name: "Shared Server" });
  const { code } = await asAlice.mutation(api.servers.createInvite, { serverId });
  await asBob.mutation(api.servers.joinByInvite, { code });
  const conversationId = await asAlice.mutation(api.directMessages.openConversation, {
    otherUserId: bobId,
  });
  return { asAlice, aliceId, asBob, bobId, conversationId };
}

// T060 — FR-028, Edge Case: joinVoiceChannelCall rejects a join once the call
// already has 4 participants.
test("joinVoiceChannelCall rejects a 5th participant once the call is full", async () => {
  const t = convexTest(schema, modules);
  const { asOwner, ownerId, serverId, channelId } = await createVoiceChannel(t);
  const { code } = await asOwner.mutation(api.servers.createInvite, { serverId });

  const clients = [{ id: ownerId, client: asOwner }];
  for (const name of ["Bob", "Carol", "Dave"]) {
    const userId = await seedUser(t, `${name.toLowerCase()}@example.com`, name);
    const asUser = t.withIdentity(identityFor(userId));
    await asUser.mutation(api.servers.joinByInvite, { code });
    clients.push({ id: userId, client: asUser });
  }

  for (const { client } of clients) {
    await client.mutation(api.calls.joinVoiceChannelCall, { channelId });
  }

  const eveId = await seedUser(t, "eve@example.com", "Eve");
  const asEve = t.withIdentity(identityFor(eveId));
  await asEve.mutation(api.servers.joinByInvite, { code });

  await expect(
    asEve.mutation(api.calls.joinVoiceChannelCall, { channelId }),
  ).rejects.toThrow("CallFull");
});

// T061 — FR-031, FR-032, research.md §3c: leaveCall removes the participant,
// and deletes the Call document once the last participant leaves.
test("leaveCall removes the participant and deletes the Call once empty", async () => {
  const t = convexTest(schema, modules);
  const { asOwner, channelId } = await createVoiceChannel(t);

  const callId = await asOwner.mutation(api.calls.joinVoiceChannelCall, { channelId });
  const participants = await asOwner.query(api.calls.listCallParticipants, { callId });
  expect(participants).toHaveLength(1);

  await asOwner.mutation(api.calls.leaveCall, { callId });

  const call = await t.run((ctx) => ctx.db.get(callId));
  expect(call).toBeNull();
});

// T062 — sendSignal/listIncomingSignals are scoped to active participants of the same call.
test("sendSignal and listIncomingSignals are scoped to active call participants", async () => {
  const t = convexTest(schema, modules);
  const { asOwner, ownerId, serverId, channelId } = await createVoiceChannel(t);
  const { code } = await asOwner.mutation(api.servers.createInvite, { serverId });

  const bobId = await seedUser(t, "bob@example.com", "Bob");
  const asBob = t.withIdentity(identityFor(bobId));
  await asBob.mutation(api.servers.joinByInvite, { code });

  const outsiderId = await seedUser(t, "outsider@example.com", "Outsider");
  const asOutsider = t.withIdentity(identityFor(outsiderId));
  await asOutsider.mutation(api.servers.joinByInvite, { code });

  const callId = await asOwner.mutation(api.calls.joinVoiceChannelCall, { channelId });
  await asBob.mutation(api.calls.joinVoiceChannelCall, { channelId });

  // Outsider never joined the call, so cannot send/receive signals for it.
  await expect(
    asOutsider.mutation(api.calls.sendSignal, { callId, toUserId: bobId, payload: "{}" }),
  ).rejects.toThrow("Forbidden");
  await expect(
    asOwner.mutation(api.calls.sendSignal, { callId, toUserId: outsiderId, payload: "{}" }),
  ).rejects.toThrow("Forbidden");

  await asOwner.mutation(api.calls.sendSignal, { callId, toUserId: bobId, payload: '{"kind":"offer"}' });
  const bobSignals = await asBob.query(api.calls.listIncomingSignals, { callId });
  expect(bobSignals).toHaveLength(1);
  expect(bobSignals[0]?.fromUserId).toBe(ownerId);

  const ownerSignals = await asOwner.query(api.calls.listIncomingSignals, { callId });
  expect(ownerSignals).toHaveLength(0);
});

// T063 — FR-029: toggleMic/toggleCamera mutate only the caller's own row and
// reject targeting another participant.
test("toggleMic/toggleCamera only ever affect the caller's own CallParticipant row", async () => {
  const t = convexTest(schema, modules);
  const { asOwner, serverId, channelId } = await createVoiceChannel(t);
  const { code } = await asOwner.mutation(api.servers.createInvite, { serverId });

  const bobId = await seedUser(t, "bob@example.com", "Bob");
  const asBob = t.withIdentity(identityFor(bobId));
  await asBob.mutation(api.servers.joinByInvite, { code });

  const callId = await asOwner.mutation(api.calls.joinVoiceChannelCall, { channelId });
  await asBob.mutation(api.calls.joinVoiceChannelCall, { channelId });

  await asOwner.mutation(api.calls.toggleMic, { callId, on: false });
  await asOwner.mutation(api.calls.toggleCamera, { callId, on: false });

  const participants = await asOwner.query(api.calls.listCallParticipants, { callId });
  const owner = participants.find((p) => p.displayName === "Owner");
  const bob = participants.find((p) => p.displayName === "Bob");
  expect(owner?.micOn).toBe(false);
  expect(owner?.cameraOn).toBe(false);
  // Bob's own state is untouched by Owner's toggle.
  expect(bob?.micOn).toBe(true);
  expect(bob?.cameraOn).toBe(true);

  // A non-participant cannot toggle at all.
  const outsiderId = await seedUser(t, "outsider@example.com", "Outsider");
  const asOutsider = t.withIdentity(identityFor(outsiderId));
  await expect(
    asOutsider.mutation(api.calls.toggleMic, { callId, on: false }),
  ).rejects.toThrow("Forbidden");
});

// T072 — FR-033: startConversationCall/joinConversationCall are restricted
// to the DM's two members.
test("startConversationCall and joinConversationCall are restricted to the DM's two members", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, asBob, conversationId } = await createDmConversation(t);

  const outsiderId = await seedUser(t, "outsider@example.com", "Outsider");
  const asOutsider = t.withIdentity(identityFor(outsiderId));

  await expect(
    asOutsider.mutation(api.calls.startConversationCall, { conversationId }),
  ).rejects.toThrow("Forbidden");

  const callId = await asAlice.mutation(api.calls.startConversationCall, { conversationId });
  await expect(
    asOutsider.mutation(api.calls.joinConversationCall, { callId }),
  ).rejects.toThrow("Forbidden");

  // The DM's other member can join normally.
  await asBob.mutation(api.calls.joinConversationCall, { callId });
  const participants = await asAlice.query(api.calls.listCallParticipants, { callId });
  expect(participants.map((p) => p.displayName).sort()).toEqual(["Alice", "Bob"]);
});

test("startConversationCall find-or-creates the same call for both members", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, asBob, conversationId } = await createDmConversation(t);

  const callId = await asAlice.mutation(api.calls.startConversationCall, { conversationId });
  const activeCallId = await asBob.query(api.calls.getActiveConversationCall, { conversationId });
  expect(activeCallId).toBe(callId);
});
