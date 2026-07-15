# Contract: calls.ts

Covers voice/video calls in voice channels and DMs (FR-027–FR-033), plus WebRTC
signaling relay. All functions require an authenticated caller (FR-004).

## `joinVoiceChannelCall` (mutation)

- **Args**: `{ channelId }`
- **Returns**: `Call.id`
- **Auth**: caller must hold a Membership for the Channel's Server, and
  `channelId` must be `type === "voice"`.
- **Validation**: rejects with `CallFull` if the Call already has 4
  CallParticipants (FR-028; Edge Case: voice channel at capacity).
- **Effect**: finds the existing Call for this `channelId` if one exists
  (there is at most one, enforced by a unique index — research.md §3c),
  otherwise creates one; then creates a CallParticipant for the caller with
  `micOn: true, cameraOn: true` (FR-027). The caller's client then sends a
  WebRTC offer to every participant already in the roster (research.md §3b).

## `startConversationCall` (mutation)

- **Args**: `{ conversationId }`
- **Returns**: `Call.id`
- **Auth**: caller must be one of the Conversation's two members (FR-033).
- **Validation**: same 4-participant cap (in practice 2 for a DM call).
- **Effect**: find-or-create keyed on `conversationId`, same unique-index
  guarantee as `joinVoiceChannelCall` (research.md §3c).

## `joinConversationCall` (mutation)

- **Args**: `{ callId }`
- **Auth**: caller must be one of the Conversation's two members for the
  Call's `conversationId` (FR-033).

## `leaveCall` (mutation)

- **Args**: `{ callId }`
- **Auth**: caller must have an existing CallParticipant row for `callId`
  (FR-031).
- **Effect**: deletes the caller's CallParticipant; if it was the last one,
  also deletes the Call document itself (data-model.md `Call` — no stale
  empty-Call state persists). All viewers see the updated roster via reactive
  subscription (FR-032).

## `toggleMic` / `toggleCamera` (mutation)

- **Args**: `{ callId, on: boolean }`
- **Auth**: caller must have a CallParticipant row for `callId`; mutates only
  the caller's own row (FR-029).

## `reportSpeaking` (mutation)

- **Args**: `{ callId, isSpeaking: boolean }`
- **Auth**: caller must have a CallParticipant row for `callId`; mutates only
  the caller's own row (FR-030). Called from the client's local audio-level
  detection.

## `listCallParticipants` (query)

- **Args**: `{ callId }`
- **Returns**: `{ userId, displayName, avatarUrl, micOn, cameraOn, isSpeaking }[]`
- **Auth**: caller must have a CallParticipant row for `callId` (only current
  participants can view the roster; the channel-level occupant list for
  non-joined members is `channels.listVoiceChannelOccupants`).

## `sendSignal` (mutation)

- **Args**: `{ callId, toUserId, payload: string }`
- **Auth**: caller must have a CallParticipant row for `callId`; `toUserId`
  must also have a CallParticipant row for the same `callId`.
- **Effect**: creates a Signal document addressed to `toUserId` for WebRTC
  offer/answer/ICE exchange (research.md §3).

## `listIncomingSignals` (query)

- **Args**: `{ callId }`
- **Returns**: `{ id, fromUserId, payload }[]`
- **Auth**: caller must have a CallParticipant row for `callId`; returns only
  Signals addressed to the caller. Client deletes/acknowledges each via
  `consumeSignal` after processing.

## `consumeSignal` (mutation)

- **Args**: `{ signalId }`
- **Auth**: caller must be the Signal's `toUserId`.
- **Effect**: deletes the Signal once processed.

## WebRTC negotiation protocol (client-side, using the above functions)

- **Initiator rule**: the newly-joining participant always sends the offer to
  every participant already present in `listCallParticipants` at join time
  (research.md §3b). Existing participants only ever answer — this avoids
  glare (both sides offering simultaneously) without a tie-breaker.
- **Reconciliation**: on every `listCallParticipants` update, a client diffs
  the roster against its local map of active `RTCPeerConnection`s: it offers
  to any participant present in the roster but missing from its map (covers
  near-simultaneous joins), and closes/removes any connection for a
  participant no longer in the roster.
- **Signal payload**: `{ kind: "offer" | "answer" | "ice-candidate", sdp?, candidate? }`
  (data-model.md `Signal`).
- **ICE servers**: the client's `RTCPeerConnection` MUST be configured with at
  least a public STUN server and SHOULD be configured with a TURN relay via
  environment variables, so participants behind symmetric NAT/restrictive
  firewalls can still connect (research.md §3a) — without this, SC-005 can
  silently fail for some participant pairs.
