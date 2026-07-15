import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

// Uniqueness (code, memberA/memberB pair, callId per channel/conversation, etc.)
// is enforced in mutations via a query-then-insert against the matching index
// below — Convex mutations run atomically, so this is race-safe even though
// the schema layer only defines indexes, not constraints.
export default defineSchema({
  ...authTables,

  // Extends Convex Auth's own `users` table (see authTables above) with the
  // app-specific profile fields required by FR-002.
  users: defineTable({
    ...authTables.users.validator.fields,
    displayName: v.string(),
    avatarUrl: v.string(),
  }).index("email", ["email"]),

  presence: defineTable({
    userId: v.id("users"),
    lastHeartbeatAt: v.number(),
  }).index("by_userId", ["userId"]),

  servers: defineTable({
    name: v.string(),
    imageUrl: v.optional(v.string()),
    ownerId: v.id("users"),
    createdAt: v.number(),
  }).index("by_owner", ["ownerId"]),

  memberships: defineTable({
    serverId: v.id("servers"),
    userId: v.id("users"),
    role: v.union(v.literal("owner"), v.literal("member")),
    joinedAt: v.number(),
  })
    .index("by_server_user", ["serverId", "userId"])
    .index("by_user", ["userId"])
    .index("by_server", ["serverId"]),

  invites: defineTable({
    serverId: v.id("servers"),
    code: v.string(),
    createdBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_code", ["code"])
    .index("by_server", ["serverId"]),

  channels: defineTable({
    serverId: v.id("servers"),
    name: v.string(),
    type: v.union(v.literal("text"), v.literal("voice")),
    isDefault: v.boolean(),
    createdAt: v.number(),
  }).index("by_server", ["serverId"]),

  messages: defineTable({
    channelId: v.optional(v.id("channels")),
    conversationId: v.optional(v.id("conversations")),
    authorId: v.id("users"),
    content: v.string(),
    editedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_channel_createdAt", ["channelId", "createdAt"])
    .index("by_conversation_createdAt", ["conversationId", "createdAt"]),

  typingIndicators: defineTable({
    channelId: v.string(), // Channel _id or Conversation _id, scope-agnostic
    userId: v.id("users"),
    expiresAt: v.number(),
  }).index("by_channel_user", ["channelId", "userId"]),

  conversations: defineTable({
    memberAId: v.id("users"), // canonical: memberAId < memberBId (string compare)
    memberBId: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_members", ["memberAId", "memberBId"])
    .index("by_memberB", ["memberBId"]),

  calls: defineTable({
    channelId: v.optional(v.id("channels")),
    conversationId: v.optional(v.id("conversations")),
    createdAt: v.number(),
  })
    .index("by_channel", ["channelId"])
    .index("by_conversation", ["conversationId"]),

  callParticipants: defineTable({
    callId: v.id("calls"),
    userId: v.id("users"),
    micOn: v.boolean(),
    cameraOn: v.boolean(),
    isSpeaking: v.boolean(),
    joinedAt: v.number(),
  })
    .index("by_call_user", ["callId", "userId"])
    .index("by_call", ["callId"]),

  signals: defineTable({
    callId: v.id("calls"),
    fromUserId: v.id("users"),
    toUserId: v.id("users"),
    payload: v.string(),
    createdAt: v.number(),
  }).index("by_call_to", ["callId", "toUserId"]),
});
