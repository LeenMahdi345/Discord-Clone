# Implementation Plan: Real-Time Chat & Video Application (Discord Clone)

**Branch**: `001-realtime-chat-video` | **Date**: 2026-07-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-realtime-chat-video/spec.md`

## Summary

A Discord-style web app where signed-in users create/join servers, organize text
and voice channels, exchange real-time text messages and DMs, and hold voice/video
calls (up to 4 participants) in voice channels or from a DM. Primary technical
approach: a single Next.js (TypeScript, strict) application backed by Convex as
the reactive, typed database and real-time function layer (no custom WebSocket
server, no polling), Convex Auth (Password provider) for authentication/session/
presence identity, and browser-native WebRTC (peer-to-peer mesh, signaled over
Convex) for voice/video —
keeping the dependency surface to the minimum needed to satisfy every principle
in the constitution.

## Technical Context

**Language/Version**: TypeScript 5.x, strict mode, Node.js 20 LTS

**Primary Dependencies**: Next.js 14 (App Router), Convex (typed schema, queries/
mutations, reactive subscriptions, file storage), Convex Auth (`@convex-dev/auth`,
Password provider — auth/session/identity), native WebRTC APIs
(`RTCPeerConnection`, `getUserMedia`) for calls plus an
environment-configured STUN/TURN ICE server list (research.md §3a — required
for calls to connect across NAT/firewalls, not optional polish), Tailwind CSS
for styling

**Storage**: Convex's built-in document database, defined exclusively through
`convex/schema.ts` (typed schema; no raw/untyped queries — Principle III).
User-uploaded avatars/server images via Convex file storage.

**Testing**: Vitest + `convex-test` for business-logic unit/integration tests
(Convex functions exercised without UI — Principle VI); Playwright for the two
constitution-mandated smoke tests (send message, join call)

**Target Platform**: Web, modern desktop browsers (per spec Assumptions —
mobile apps out of scope for v1)

**Project Type**: Web application (single Next.js project; Convex functions
are the backend, colocated in the same repository)

**Performance Goals**: Channel messages delivered to viewers within 1s (SC-002);
voice-channel call join sees/hears a peer within 10s (SC-005); infinite-scroll
history page loads within 2s (SC-007); presence changes reflected within 5s
(SC-003)

**Constraints**: No polling or manual refresh for any live data (Principle II);
TypeScript strict end-to-end with no untyped DB access (Principle III); every
backend function authenticates and authorizes before touching a resource
(Principle IV); voice/video calls hard-capped at 4 participants (spec
Assumptions)

**Scale/Scope**: Student-project scale — dozens of servers, hundreds of users,
small-to-medium channels; not designed for large-scale concurrent load

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status |
|---|---|---|
| I. Simplicity First | Stack is Next.js + Convex + Convex Auth + native WebRTC only — no custom WebSocket server, no separate ORM/DB, no state-management library beyond Convex's reactive hooks, no SFU service, no third-party auth service/dashboard. Any addition beyond this list requires a plan amendment. | PASS |
| II. Real-Time Correctness | Convex's `useQuery` subscriptions push updates to clients automatically (presence, messages, typing, channel roster, call state) — no polling anywhere. | PASS |
| III. Type Safety End-to-End | `tsconfig.json` strict mode across app; all persistence goes through `convex/schema.ts`-defined tables via generated typed client — no raw queries. | PASS |
| IV. Security Basics | Every Convex query/mutation is required (see contracts) to resolve the caller's identity via Convex Auth (`getAuthUserId`) and check resource-level authorization (membership/ownership) before reading or writing — enforced as a design rule in Phase 1 contracts. | PASS |
| V. Incremental Delivery | Work is organized by the spec's user stories (P1 → P3); each story is planned to build and run independently, matching `tasks.md` generation conventions. | PASS (procedural; enforced during `/speckit-tasks` and implementation) |
| VI. Testable Seams | Convex functions contain all business logic and are callable/testable directly via `convex-test` without rendering UI; Playwright smoke tests cover send-message and join-call. | PASS |

No violations — Complexity Tracking table is not needed.

**Post-Phase-1 re-check** (after `data-model.md` and `contracts/` were drafted):
every contract in `contracts/` explicitly states its authentication and
authorization rule (Principle IV); `data-model.md` defines all persistence
exclusively as Convex schema entities (Principle III); no new dependency was
introduced during design (Principle I); all reads are modeled as reactive
queries, including presence/typing/call roster (Principle II); user stories
remain independently scoped (Principle V); Convex functions remain UI-free and
testable, with the two mandated smoke tests named in `quickstart.md`
(Principle VI). **Result: PASS, no changes required.**

**Re-sync after `/speckit-clarify`** (spec gained 3 clarifications post-plan:
owner message moderation, default-avatar assignment, 4,000-character message
cap): `data-model.md`'s `User` and `Message` entities and `contracts/messages.md`,
`contracts/direct-messages.md`, `contracts/users.md` were updated to reflect
these rules (channel-message delete now permits the Server owner in addition to
the author; DM messages remain author-only since a Conversation has no owner;
messages validate a 4,000-character cap; new users get an auto-assigned default
avatar). No Technical Context or Constitution Check changes were required —
these are functional/data-validation refinements, not new dependencies or
architecture changes. **Result: PASS, no changes required.**

**Post-design audit fixes**: a cross-artifact audit found and fixed four
issues, all documented in `research.md` §3a–§3d: (1) no STUN/TURN
configuration was specified for the WebRTC mesh, risking silent call failures
under NAT/firewall conditions (SC-005); (2) no offer/answer initiator
convention was documented, risking glare; (3) `Call.channelId`/`conversationId`
had no uniqueness guarantee, risking duplicate concurrent calls for one
channel under a race; (4) `Signal.payload`'s internal shape was undocumented.
`data-model.md` and `contracts/calls.md` were updated accordingly. The audit
also found a phase-ordering defect in `tasks.md` (server creation depended on
a file not implemented until the following phase) and one task
(`accessibility pass`) with no corresponding spec requirement — both fixed
directly in `tasks.md`. No Constitution or Technical Context changes were
required. **Result: PASS, no changes required.**

**Auth provider migration (2026-07-15)**: Clerk was replaced with Convex Auth
(`@convex-dev/auth`, Password provider) at the project owner's direction — see
`research.md` §2 for the updated decision record. Changes: Technical Context
and the Constitution Check's Principle I/IV rows above now name Convex Auth;
`data-model.md`'s `User` entity dropped `clerkId` in favor of Convex Auth's own
`email`-keyed identity, merged into the same `users` table via `authTables`;
`contracts/users.md` now describes authentication in terms of
`getAuthUserId(ctx)` instead of a Clerk JWT identity. No other Constitution
Check row changed — every function still authenticates and authorizes before
touching a resource (Principle IV), still via one dependency already in the
stack rather than a bespoke auth service (Principle I). `tasks.md` was updated
to match (T003, T009, T011, T016, T021–T023 reworded; T023's middleware
enforcement is now implemented). **Result: PASS, no changes required beyond
the ones listed.**

## Project Structure

### Documentation (this feature)

```text
specs/001-realtime-chat-video/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
convex/
├── schema.ts             # Typed schema: users (extends Convex Auth's authTables),
│                         # servers, memberships, invites, channels, messages,
│                         # conversations, calls, callParticipants
├── auth.ts               # convexAuth() config: Password provider, profile() callback
├── auth.config.ts        # Convex Auth JWT provider config (domain = CONVEX_SITE_URL)
├── http.ts                # Wires Convex Auth's HTTP routes (auth.addHttpRoutes)
├── users.ts              # Queries/mutations: profile, presence
├── servers.ts            # Queries/mutations: create/rename/remove-member, invites
├── channels.ts           # Queries/mutations: create/rename/delete text & voice channels
├── messages.ts           # Queries/mutations: send/edit/delete, paginated history, typing
├── directMessages.ts     # Queries/mutations: open/list DM conversations, DM messages
├── calls.ts              # Queries/mutations: join/leave voice or DM call, toggle mic/cam,
│                         # WebRTC signaling (offer/answer/ICE relay)
└── _generated/           # Convex-generated types (not hand-edited)

app/
├── (auth)/
│   ├── sign-in/
│   └── sign-up/
├── (main)/
│   ├── servers/
│   │   ├── new/
│   │   └── [serverId]/
│   │       ├── channels/[channelId]/         # text channel view
│   │       └── voice/[channelId]/            # voice channel + call view
│   ├── conversations/[memberId]/             # DM view (+ optional call)
│   └── layout.tsx                            # server sidebar + member sidebar shell
├── layout.tsx
└── page.tsx

components/
├── chat/            # message list (infinite scroll), message item, composer, typing indicator
├── server/          # server sidebar, member list, invite dialog, channel management
├── voice/           # video tile grid, call controls (mic/cam/leave)
└── ui/              # shared primitives (buttons, dialogs, avatars)

hooks/               # thin wrappers around Convex `useQuery`/`useMutation` + WebRTC hook
lib/                 # WebRTC peer-connection helper, constants
tests/
├── unit/            # Vitest + convex-test: business logic (authz, message edit/delete, invite validity, call capacity)
└── smoke/           # Playwright: send-message flow, join-call flow

public/
```

**Structure Decision**: Single Next.js project (App Router) with Convex functions
colocated under `convex/`. This is the "single project" option adapted for a
framework that unifies frontend and backend — introducing a separate
`backend/`/`frontend/` split would add directory-crossing ceremony without
benefit, since Convex already isolates backend logic in its own folder and
Principle I (Simplicity First) favors the smaller structure.

## Complexity Tracking

*No Constitution Check violations — table intentionally empty.*
