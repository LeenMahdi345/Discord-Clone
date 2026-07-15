# Phase 0 Research: Real-Time Chat & Video Application

All Technical Context unknowns resolved below. Format: Decision / Rationale /
Alternatives considered.

## 1. Real-time data layer

**Decision**: Convex as the sole database and real-time function layer. All
reads happen through Convex `useQuery` subscriptions (live-updating by default);
all writes happen through Convex mutations.

**Rationale**: Principle II (Real-Time Correctness) prohibits polling; Convex's
query subscriptions push updates to every subscribed client automatically,
satisfying this natively with zero custom infrastructure (no WebSocket server,
no pub/sub broker to operate). Principle III (Type Safety End-to-End) requires
DB access only through typed schema — Convex's `schema.ts` plus generated client
types gives compile-time-checked reads/writes from React straight into the
database with no ORM or hand-written API layer in between. Principle I
(Simplicity First) favors this because it collapses "database + real-time
transport + typed API" into one dependency instead of three (e.g., Postgres +
Prisma + a separate WebSocket/pub-sub service).

**Alternatives considered**:
- *Postgres + Prisma + custom WebSocket/Socket.io server*: would require
  hand-rolling the entire subscription/fan-out layer and a separate typed-API
  boundary (tRPC) — far more moving parts for a student project, and each piece
  is a place polling could accidentally creep back in.
- *Supabase Realtime*: viable reactive alternative, but its typed-client story
  is weaker than Convex's end-to-end generated types, and it still separates
  "database" from "realtime" as two things to reason about.
- *Firebase/Firestore*: reactive and simple, but weaker native TypeScript schema
  enforcement than Convex and a less natural fit for typed server-side functions.

## 2. Authentication & identity

**Decision**: Convex Auth (`@convex-dev/auth`) with the Password provider for
sign-up/sign-in, session management, and profile (display name, avatar).
Identity and profile data live in the same Convex `users` table (Convex Auth's
`authTables.users` extended with `displayName`/`avatarUrl`); every Convex
function resolves the caller via `getAuthUserId(ctx)`.

**Rationale**: Principle IV (Security Basics) requires every backend function
to verify the caller's identity before doing anything; Convex Auth provides
password hashing (Scrypt), session/refresh-token management, and JWT
verification as part of the same dependency already in the stack (Convex),
rather than a separate third-party identity provider. This also keeps
Principle I (Simplicity First) tighter than a third-party auth service: no
external account/dashboard is required to run the app locally, and there is
no second system (Clerk's own user database) to keep in sync with Convex's
`users` table — Convex Auth's tables *are* the source of truth, colocated with
every other entity in `convex/schema.ts`.

**Alternatives considered**:
- *Clerk*: the original decision for this project (see revision history below)
  — a mature, hosted identity provider with a documented Convex integration.
  Reconsidered and replaced with Convex Auth once the latter matured past the
  pre-1.0 concerns that motivated the original choice, removing the extra
  third-party dependency and external dashboard/account requirement without
  giving up Principle IV's guarantees (Convex Auth still owns password
  hashing, sessions, and JWT verification — this project does not hand-roll
  any of it).
- *Hand-rolled email/password with bcrypt + custom sessions*: rejected outright
  — reinventing authentication is exactly the kind of speculative, error-prone
  work Principle I warns against, and gets auth security-critical code wrong in
  ways a maintained provider already solved.

**Revision history**: Originally decided as Clerk (see git history for this
file). Migrated to Convex Auth (Password provider) on 2026-07-15 at the
project owner's direction — see `data-model.md`'s `User` entity and
`contracts/users.md` for the updated identity model, and `plan.md`'s
Technical Context / re-sync notes for the full migration record.

## 3. Voice/video call transport

**Decision**: Browser-native WebRTC (`RTCPeerConnection`, `getUserMedia`) in a
full-mesh topology (each participant connects directly to every other
participant), with offer/answer/ICE-candidate signaling relayed through Convex
mutations + subscriptions (no separate signaling server).

**Rationale**: The spec caps calls at 4 participants (Assumptions). A full mesh
tops out at 4 participants needing 3 peer connections each — well within what
browsers handle comfortably — so no Selective Forwarding Unit (SFU) is needed.
Reusing Convex (already in the stack) as the signaling channel avoids adding a
dedicated signaling server or a third-party video service, directly serving
Principle I. No polling is introduced because signaling messages are delivered
via the same reactive subscriptions as everything else (Principle II).

**Alternatives considered**:
- *Hosted SFU (LiveKit, 100ms, Daily)*: scales past 4 participants and offloads
  bandwidth from clients, but adds a paid third-party service and its own SDK/
  dependency for a capability the spec explicitly bounds at 4 — unjustified
  complexity for v1.
- *Mesh with a separate signaling server (e.g., a small Socket.io service)*:
  would duplicate the real-time transport Convex already provides, adding a
  second live-data pathway to reason about.

### 3a. ICE server configuration (STUN/TURN) — required addendum

**Decision**: The client's `RTCPeerConnection` is configured with an
environment-driven `iceServers` list: at minimum a public STUN server (e.g.
`stun:stun.l.google.com:19302`) for NAT reflexive-candidate discovery, plus an
optional TURN relay (URL + credentials supplied via environment variables,
e.g. `TURN_URL` / `TURN_USERNAME` / `TURN_CREDENTIAL`) for participant pairs
that can't establish a direct/STUN path (symmetric NAT, restrictive campus or
corporate firewalls — a realistic case for this project's users, not an edge
case). Without a TURN fallback, a call between two such participants will
never reach `connected`, silently breaking SC-005 for that pair. A specific
TURN provider is a deployment-time choice (self-hosted coturn, or any managed
TURN service); the requirement is that one is configurable, not which one.

**Rationale**: This was missing from the original mesh decision above and
surfaced during a design audit — ICE cannot reliably traverse NAT with host
candidates alone. Making it environment-configurable rather than hardcoding a
provider keeps Principle I intact (no new required dependency; STUN-only works
for local/same-network development and testing).

### 3b. Offer/answer initiator convention (glare avoidance)

**Decision**: The newly-joining participant is always the offerer. On joining
a call, a client creates an `RTCPeerConnection` and sends an SDP offer (via
`sendSignal`) to every participant already present in `listCallParticipants`
at that moment. Every client additionally treats `listCallParticipants` as the
source of truth for "who should I be connected to": on every reactive update,
it diffs the roster against its local map of active `RTCPeerConnection`s,
creating an offer to any participant present in the roster but missing from
the map (covering races where two joins overlap), and closing/removing any
connection for a participant no longer in the roster. Existing participants
only ever answer; they never initiate.

**Rationale**: A fixed initiator rule ("new joiner offers") avoids the classic
WebRTC glare problem (both sides creating simultaneous competing offers)
without needing a tie-breaker like comparing user ids. Reconciling against the
full roster on every change (rather than only at join time) makes the mesh
self-healing under near-simultaneous joins, which a naive "offer once at join"
implementation would miss. This convention was undocumented in the original
plan and had to be made explicit for the mesh to be implementable
unambiguously.

### 3c. `Call` uniqueness and lifecycle

**Decision**: `Call.channelId` and `Call.conversationId` each carry a unique
index (enforced by the Convex schema) so at most one `Call` can exist for a
given voice Channel or Conversation at any time. `leaveCall` deletes the
departing participant's `CallParticipant` row and, if it was the last one,
deletes the `Call` document itself — a voice channel with no one connected has
no `Call` row, not an empty/stale one. `joinVoiceChannelCall` /
`startConversationCall` therefore do a plain find-or-create keyed on
`channelId`/`conversationId`; the unique index turns a would-be race (two
simultaneous first-joiners both finding no existing Call) into one insert
succeeding and the other failing over to "found existing," rather than two
silently duplicate `Call` rows splitting participants across two calls.

**Rationale**: The original data model validated only "exactly one of
`channelId`/`conversationId` is set" with no uniqueness guarantee and no
stated deletion behavior for an emptied Call — a design audit found this could
let a race produce two concurrent calls for the same channel. Deleting the
Call row on empty also removes the ambiguity of "does a call exist for this
channel" ever meaning "yes, but it's empty and stale."

### 3d. Signal payload envelope

**Decision**: `Signal.payload` is a JSON string of the shape
`{ kind: "offer" | "answer" | "ice-candidate", sdp?: string, candidate?: RTCIceCandidateInit }`.
The `kind` discriminator tells the receiving client which `RTCPeerConnection`
method to call (`setRemoteDescription` for offer/answer, `addIceCandidate` for
a candidate).

**Rationale**: The data model described the field only as "serialized
SDP/ICE" without specifying how the three distinct message kinds that flow
through one field are told apart — this makes the envelope explicit so it
isn't invented ad hoc during implementation.

## 4. Testing strategy

**Decision**: Vitest + `convex-test` for unit/integration tests of Convex
functions (authorization checks, message edit/delete ownership, invite
validity, call-capacity enforcement); Playwright for exactly the two
constitution-mandated smoke tests — send a message end-to-end, and join a call
end-to-end.

**Rationale**: Principle VI (Testable Seams) requires business logic to be
testable without rendering UI — Convex functions are plain typed functions,
directly callable in `convex-test`, satisfying this without a UI harness. The
same principle mandates *at least* a smoke test for the critical flows; scoping
Playwright to exactly those two flows (rather than a full E2E suite) keeps
tooling proportional to what's required (Principle I).

**Alternatives considered**:
- *Full Playwright E2E coverage of every user story*: more thorough, but not
  required by the constitution and adds significant suite runtime/maintenance
  for a student project — can be added later if desired, not a v1 requirement.
- *Jest instead of Vitest*: functionally similar; Vitest was chosen for faster
  iteration and native ESM/TypeScript support with less configuration.

## 5. Presence & typing indicators

**Decision**: Presence and typing state are modeled as regular Convex documents
(a `presence` table keyed by user with a heartbeat timestamp; a `typing` table
keyed by channel+user with a short-lived timestamp) read via the same reactive
`useQuery` subscriptions as everything else. Clients periodically write a
heartbeat mutation while a session is active; a document's absence or a stale
heartbeat (older than a few seconds) reads as offline/not-typing.

**Rationale**: This keeps presence/typing on the exact same real-time,
typed-schema pathway as messages (Principles II and III) instead of introducing
a separate presence protocol. The heartbeat *write* cadence is not user-facing
polling — Principle II's prohibition targets clients pulling for fresh *views*;
here the client still receives updates reactively and only periodically informs
the server of continued liveness, which is the standard shape of presence in
this architecture.

**Alternatives considered**:
- *Third-party presence service*: unnecessary dependency for what Convex's
  reactive documents already support.
- *WebRTC data channels for typing*: unnecessary — typing indicators are needed
  in text channels independent of any active call.

## 6. Image/file storage (avatars, server images)

**Decision**: Convex's built-in file storage for user avatars and server
images.

**Rationale**: Already part of the chosen backend — no new dependency, and
storage references are typed the same way as any other schema field.

**Alternatives considered**:
- *S3 / Uploadthing / Cloudinary*: each adds an external service and its own
  SDK for a capability Convex already provides in-stack.
