# Phase 1 Data Model: Real-Time Chat & Video Application

Entities are expressed conceptually here; `convex/schema.ts` is the authoritative
typed implementation (Principle III — all access goes through this schema).

## User

Represents a registered person. Identity (email, password credential, session)
is owned by Convex Auth's own tables (`authAccounts`, `authSessions`, etc.,
merged into `convex/schema.ts` via `authTables`); this `users` table *is*
Convex Auth's own user table, extended with the profile fields below.

| Field | Type | Notes |
|---|---|---|
| `email` | string (optional at the schema level; always set by the Password provider) | Unique login identifier; indexed by Convex Auth |
| `displayName` | string | Required (FR-002) |
| `avatarUrl` | string | Required (FR-002); URL. Auto-generated at account creation if the user did not supply one (via the Password provider's `profile()` callback); replaceable at any time. |

**Validation**: `displayName` non-empty (enforced in the Password provider's
`profile()` callback at sign-up). One User record per `email` (Convex Auth's
own account-linking uniqueness).

## Presence

Tracks whether a user is currently online (FR-003).

| Field | Type | Notes |
|---|---|---|
| `userId` | User reference | |
| `lastHeartbeatAt` | number (timestamp) | Updated periodically while a session is active |

**Derived state**: `online` = `now - lastHeartbeatAt < ONLINE_THRESHOLD` (a few
seconds, per SC-003). Not a separate boolean field — computed at read time so
staleness always reflects reality without a background job.

## Server

A named community (FR-005) owned by exactly one user (spec Assumptions).

| Field | Type | Notes |
|---|---|---|
| `name` | string | Required; renameable by owner (FR-009) |
| `imageUrl` | string? | Optional (FR-005) |
| `ownerId` | User reference | Set at creation; no transfer in v1 |
| `createdAt` | number (timestamp) | |

**Validation**: `name` non-empty.

**Relationships**: has many Membership, has many Channel.

## Membership

Links a User to a Server (FR-007), distinguishing the owner role.

| Field | Type | Notes |
|---|---|---|
| `serverId` | Server reference | |
| `userId` | User reference | |
| `role` | `"owner" \| "member"` | Exactly one `"owner"` per server, matching `Server.ownerId` |
| `joinedAt` | number (timestamp) | |

**Validation**: unique on (`serverId`, `userId`) — a user joins a server once.
**State transition**: a Membership is deleted when an owner removes a member
(FR-010), immediately revoking that user's access (Edge Case: removed member
loses access promptly).

## Invite

A shareable link granting Server membership (FR-006, FR-007).

| Field | Type | Notes |
|---|---|---|
| `serverId` | Server reference | |
| `code` | string | Unique, unguessable token used in the invite link |
| `createdBy` | User reference | Must be the server owner (FR-006) |
| `createdAt` | number (timestamp) | |

**Validation**: `code` unique. Per spec Assumptions, invites are reusable and do
not expire in v1 (no `expiresAt`/`maxUses` fields — out of scope).
**State transition**: an Invite becomes invalid if its Server no longer exists
(Edge Case: invite to a deleted server shows a clear error).

## Channel

A text or voice communication space within a Server (FR-012–FR-016).

| Field | Type | Notes |
|---|---|---|
| `serverId` | Server reference | |
| `name` | string | Required; renameable by owner |
| `type` | `"text" \| "voice"` | |
| `isDefault` | boolean | True only for the auto-created "general" text channel (FR-012) |
| `createdAt` | number (timestamp) | |

**Validation**: `name` non-empty. Exactly one `isDefault` channel per server,
created atomically with the Server (FR-012).
**State transition**: deleting a Channel cascades to delete its Messages
(FR-016, text) or ends its active Call and removes its CallParticipants (voice,
Edge Case).

## Message

Content authored by a User in a text Channel or a Conversation (FR-017–FR-023).

| Field | Type | Notes |
|---|---|---|
| `channelId` | Channel reference? | Set when the message belongs to a text channel |
| `conversationId` | Conversation reference? | Set when the message belongs to a DM |
| `authorId` | User reference | |
| `content` | string | Required, non-empty, max 4,000 characters (FR-017) |
| `editedAt` | number (timestamp)? | Present only if the message has been edited (FR-021) |
| `createdAt` | number (timestamp) | Used for newest-first ordering (FR-022) |

**Validation**: exactly one of `channelId`/`conversationId` is set. `content`
non-empty and ≤ 4,000 characters — longer input is rejected before the
document is created (FR-017). Only `authorId` may edit a message. Delete is
permitted for `authorId`, and — for channel messages only (`channelId` set) —
also for the owner of that channel's Server, for moderation (FR-020). DM
messages (`conversationId` set) have no owner-override: only the author may
delete them, since a Conversation has no owner concept.
**Indexing**: by (`channelId`, `createdAt`) and (`conversationId`, `createdAt`)
to support paginated, newest-first infinite scroll (FR-022).
**State transition**: edit sets `content` + `editedAt`; delete removes the
document (Edge Case: repeated edit/delete on an already-deleted message is a
no-op, not an error).

## Typing Indicator

Ephemeral signal that a member is composing (FR-023).

| Field | Type | Notes |
|---|---|---|
| `channelId` | Channel or Conversation reference | Scope of the indicator |
| `userId` | User reference | |
| `expiresAt` | number (timestamp) | Short TTL; indicator is read as inactive past this point |

**Validation**: unique on (`channelId`, `userId`) — latest keystroke overwrites.

## Conversation (Direct Message)

A private 1-on-1 space between two Users who share a Server (FR-024, FR-026).

| Field | Type | Notes |
|---|---|---|
| `memberAId` | User reference | Canonical ordering (e.g., lower id first) to prevent duplicates |
| `memberBId` | User reference | |
| `createdAt` | number (timestamp) | |

**Validation**: unique on (`memberAId`, `memberBId`) — two users converge on one
conversation even if both open it simultaneously (Edge Case). Creation is only
permitted when the two users share at least one Server Membership (FR-026),
checked at creation time.

## Call

A live audio/video session tied to either a voice Channel or a Conversation
(FR-027–FR-033).

| Field | Type | Notes |
|---|---|---|
| `channelId` | Channel reference? | Set for voice-channel calls; unique index — at most one Call per Channel at a time |
| `conversationId` | Conversation reference? | Set for DM calls (FR-033); unique index — at most one Call per Conversation at a time |
| `createdAt` | number (timestamp) | |

**Validation**: exactly one of `channelId`/`conversationId` is set. The unique
indexes on `channelId`/`conversationId` guarantee `joinVoiceChannelCall` /
`startConversationCall` cannot race into two concurrent Call documents for the
same Channel/Conversation (research.md §3c).
**State transition**: a Call document is **deleted** — not just "considered
ended" — the moment its last CallParticipant is removed (see `leaveCall`,
`contracts/calls.md`). Combined with the unique index, this means "a Call
exists for this Channel" always means "at least one participant is currently
connected" — there is no stale/empty Call state to reason about. A Call tied
to a deleted Channel is torn down along with its participants (Edge Case).

## CallParticipant

A User's presence within a Call, including device state (FR-029, FR-030).

| Field | Type | Notes |
|---|---|---|
| `callId` | Call reference | |
| `userId` | User reference | |
| `micOn` | boolean | Toggleable (FR-029) |
| `cameraOn` | boolean | Toggleable (FR-029) |
| `isSpeaking` | boolean | Derived/updated from local audio-level detection, synced for display (FR-030) |
| `joinedAt` | number (timestamp) | |

**Validation**: unique on (`callId`, `userId`). A join is rejected once a Call
already has 4 CallParticipants (FR-028, spec Assumptions — hard cap; Edge Case:
"voice channel at capacity").
**State transition**: deleted when the participant leaves (FR-031), which also
updates the channel's connected-members view (FR-032) for all viewers via
reactive subscription.

## Signal (WebRTC signaling)

Transient offer/answer/ICE-candidate messages exchanged between two
CallParticipants to establish their direct peer connection (mesh topology, see
research.md §3).

| Field | Type | Notes |
|---|---|---|
| `callId` | Call reference | |
| `fromUserId` | User reference | |
| `toUserId` | User reference | |
| `payload` | string (JSON) | `{ kind: "offer" \| "answer" \| "ice-candidate", sdp?: string, candidate?: RTCIceCandidateInit }` (research.md §3d) |
| `createdAt` | number (timestamp) | |

**Validation**: only `fromUserId`/`toUserId`, both active CallParticipants in
`callId`, may read/write a given Signal. Consumed/deleted once delivered to keep
the table small.
**Negotiation convention**: the newly-joining CallParticipant is always the
offerer, sending an offer to every participant already present at join time;
existing participants only ever answer. Clients reconcile their local
`RTCPeerConnection` set against `listCallParticipants` on every update rather
than only at join time, so near-simultaneous joins still converge (research.md
§3b).

## Entity Relationship Summary

```
User ──< Presence (1:1 by userId)
User ──< Membership >── Server
Server ──< Invite
Server ──< Channel ──< Message (channelId)
                   └─< Call (channelId) ──< CallParticipant >── User
                                        └─< Signal
User ──< Conversation >── User (memberA/memberB)
Conversation ──< Message (conversationId)
Conversation ──< Call (conversationId)
Channel/Conversation ──< TypingIndicator
```
