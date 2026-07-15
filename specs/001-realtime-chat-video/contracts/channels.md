# Contract: channels.ts

All functions require an authenticated caller (FR-004).

## `listChannels` (query)

- **Args**: `{ serverId }`
- **Returns**: `{ id, name, type, isDefault }[]`
- **Auth**: caller must hold a Membership for `serverId` (FR-013 — all members
  see all channels).

## `createChannel` (mutation)

- **Args**: `{ serverId, name: string, type: "text" | "voice" }`
- **Returns**: `Channel.id`
- **Auth**: caller's Membership for `serverId` must have `role === "owner"`
  (FR-014, FR-011).

## `renameChannel` (mutation)

- **Args**: `{ channelId, name: string }`
- **Auth**: caller must be the owner of the Channel's Server (FR-015, FR-011).

## `deleteChannel` (mutation)

- **Args**: `{ channelId }`
- **Auth**: caller must be the owner of the Channel's Server (FR-015, FR-011).
- **Effect**: deletes the Channel; cascades to delete all its Messages
  (FR-016) if `type === "text"`, or tears down its active Call and
  CallParticipants if `type === "voice"` (Edge Case).

## `listVoiceChannelOccupants` (query)

- **Args**: `{ channelId }`
- **Returns**: `{ userId, displayName, avatarUrl, micOn, cameraOn, isSpeaking }[]`
- **Auth**: caller must hold a Membership for the Channel's Server (FR-032 —
  channel list shows who is connected to each voice channel).
