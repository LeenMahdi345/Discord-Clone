import { convexTest, type TestConvex } from "convex-test";
import { test, expect } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { seedUser, identityFor } from "./testUtils";

const modules = import.meta.glob("../../convex/**/*.ts");

async function createServerWithOwner(t: TestConvex<typeof schema>) {
  const aliceId = await seedUser(t, "alice@example.com", "Alice");
  const asAlice = t.withIdentity(identityFor(aliceId));
  const serverId = await asAlice.mutation(api.servers.createServer, {
    name: "Test Server",
  });
  return { asAlice, aliceId, serverId };
}

// T037 — FR-012: every new server has a default "general" text channel.
test("a new server has a default general text channel", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, serverId } = await createServerWithOwner(t);

  const channels = await asAlice.query(api.channels.listChannels, { serverId });
  expect(channels).toHaveLength(1);
  expect(channels[0]?.name).toBe("general");
  expect(channels[0]?.type).toBe("text");
  expect(channels[0]?.isDefault).toBe(true);
});

// T038 — FR-011, FR-014, FR-015: only the owner manages channels.
test("createChannel/renameChannel/deleteChannel reject non-owner callers", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, serverId } = await createServerWithOwner(t);
  const { code } = await asAlice.mutation(api.servers.createInvite, { serverId });

  const bobId = await seedUser(t, "bob@example.com", "Bob");
  const asBob = t.withIdentity(identityFor(bobId));
  await asBob.mutation(api.servers.joinByInvite, { code });

  await expect(
    asBob.mutation(api.channels.createChannel, {
      serverId,
      name: "random",
      type: "text",
    }),
  ).rejects.toThrow("Forbidden");

  const channels = await asAlice.query(api.channels.listChannels, { serverId });
  const generalId = channels[0]!.id;

  await expect(
    asBob.mutation(api.channels.renameChannel, { channelId: generalId, name: "hacked" }),
  ).rejects.toThrow("Forbidden");

  await expect(
    asBob.mutation(api.channels.deleteChannel, { channelId: generalId }),
  ).rejects.toThrow("Forbidden");
});

// T039 — FR-016, Edge Case: deleting a channel cascades correctly.
test("deleting a text channel removes its messages", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, aliceId, serverId } = await createServerWithOwner(t);
  const channelId = await asAlice.mutation(api.channels.createChannel, {
    serverId,
    name: "random",
    type: "text",
  });

  await t.run(async (ctx) => {
    await ctx.db.insert("messages", {
      channelId,
      authorId: aliceId,
      content: "hello",
      createdAt: Date.now(),
    });
  });

  await asAlice.mutation(api.channels.deleteChannel, { channelId });

  const remaining = await t.run((ctx) =>
    ctx.db
      .query("messages")
      .withIndex("by_channel_createdAt", (q) => q.eq("channelId", channelId))
      .collect(),
  );
  expect(remaining).toHaveLength(0);
});

test("deleting a voice channel tears down its active call and participants", async () => {
  const t = convexTest(schema, modules);
  const { asAlice, aliceId, serverId } = await createServerWithOwner(t);
  const voiceChannelId = await asAlice.mutation(api.channels.createChannel, {
    serverId,
    name: "Hangout",
    type: "voice",
  });

  const callId: Id<"calls"> = await t.run(async (ctx) => {
    const callId = await ctx.db.insert("calls", {
      channelId: voiceChannelId,
      createdAt: Date.now(),
    });
    await ctx.db.insert("callParticipants", {
      callId,
      userId: aliceId,
      micOn: true,
      cameraOn: true,
      isSpeaking: false,
      joinedAt: Date.now(),
    });
    return callId;
  });

  await asAlice.mutation(api.channels.deleteChannel, { channelId: voiceChannelId });

  const call = await t.run((ctx) => ctx.db.get(callId));
  expect(call).toBeNull();
  const participants = await t.run((ctx) =>
    ctx.db
      .query("callParticipants")
      .withIndex("by_call", (q) => q.eq("callId", callId))
      .collect(),
  );
  expect(participants).toHaveLength(0);
});
