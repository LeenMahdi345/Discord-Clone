# Quickstart: Validating the Real-Time Chat & Video Application

This guide proves the feature works end-to-end. It assumes the stack from
`plan.md`/`research.md` (Next.js + Convex + Convex Auth) is scaffolded and the
schema/functions from `data-model.md`/`contracts/` are implemented.

## Prerequisites

- Node.js 20 LTS
- A Convex project (`npx convex dev` running locally against a dev deployment)
- Convex Auth configured on that deployment (`npx @convex-dev/auth` — generates
  and pushes `JWT_PRIVATE_KEY`/`JWKS`/`SITE_URL`; no external account/dashboard
  needed, unlike the Clerk-based setup this replaced)
- Two test browser profiles (or one regular + one incognito window) to act as
  two distinct users, "Alice" and "Bob"

## Setup

```bash
npm install
npx convex dev        # starts the Convex dev backend, generates types
npm run dev           # starts the Next.js app
```

Open the app at `http://localhost:3000` in both browser profiles.

## Validation Scenarios

Each scenario maps to a user story in `spec.md` and should be run in order,
since later stories build on earlier ones.

### 1. Sign up, sign in, presence (User Story 1)

1. In profile A, sign up as "Alice" with an avatar.
2. In profile B, sign up as "Bob" with an avatar.
3. **Expect**: both land in the app signed in.
4. With both signed in and viewing a shared context (see Story 2 below once a
   server exists), confirm each sees the other as online without refreshing.
5. Sign Bob out. **Expect**: within a few seconds, Alice sees Bob go offline
   with no manual refresh (SC-003).

### 2. Create and join a server (User Story 2)

1. As Alice, create a server named "Test Server".
2. **Expect**: Alice is redirected into the server and sees the default
   "general" channel.
3. As Alice, generate an invite link.
4. As Bob, open the invite link. **Expect**: Bob becomes a member and sees the
   server in his list.
5. **Expect**: the member sidebar shows both Alice and Bob with correct online
   status.
6. As Alice, rename the server. **Expect**: Bob sees the new name without
   refreshing.
7. As Alice, remove Bob. **Expect**: Bob loses access to the server promptly.
   Re-invite Bob before continuing to the next scenarios.

### 3. Manage channels (User Story 3)

1. As Alice (owner), create a new text channel "random" and a voice channel
   "Hangout".
2. **Expect**: Bob sees both new channels appear without refreshing.
3. Rename "random" to "off-topic". **Expect**: Bob sees the new name live.
4. Delete "off-topic". **Expect**: it disappears for Bob; any Bob-side view of
   that channel is redirected away.
5. As Bob, attempt to create/rename/delete a channel. **Expect**: denied.

### 4. Real-time text messaging (User Story 4)

1. As Alice, in "general", send "Hello Bob".
2. **Expect**: Bob sees the message appear instantly (SC-002), showing Alice's
   name, avatar, timestamp, and content — no refresh.
3. As Bob, start typing a reply. **Expect**: Alice sees a typing indicator for
   Bob (SC-004), which clears shortly after Bob stops or sends.
4. As Alice, edit her message. **Expect**: Bob sees updated content marked
   "edited", live.
5. As Alice, delete her message. **Expect**: it disappears for Bob.
6. As Bob, attempt to edit/delete Alice's other messages. **Expect**: not
   permitted.
7. Send enough messages to exceed one screen, then scroll up as Bob. **Expect**:
   older messages load incrementally (SC-007), newest-first overall.

### 5. Direct messages (User Story 5)

1. As Alice, open a DM with Bob (they share "Test Server").
2. Exchange messages in both directions. **Expect**: real-time delivery, edit,
   and delete behave the same as channel messaging.
3. As a third, non-shared-server user "Carol" (sign up, no shared server with
   Alice), attempt to start a DM with Alice. **Expect**: not available.

### 6. Voice/video call in a voice channel (User Story 6)

1. As Alice, join the "Hangout" voice channel.
2. As Bob, join the same voice channel. **Expect**: within 10 seconds (SC-005)
   both see/hear each other's video tile; the channel list shows both as
   connected to "Hangout" for any other viewer.
3. Toggle Alice's microphone off. **Expect**: Bob sees Alice's muted indicator
   update live.
4. Toggle Bob's camera off. **Expect**: Alice sees Bob's tile reflect no video.
5. Speak as Alice. **Expect**: Bob sees a speaking indicator on Alice's tile.
6. As Bob, leave the call. **Expect**: Alice sees Bob disappear from the call
   and from "Hangout"'s connected list.
7. (Optional, if a 3rd/4th account is available) join up to 4 total
   participants and confirm all tiles remain visible; a 5th join attempt is
   rejected as full.

### 7. 1-on-1 video call from a DM (User Story 7)

1. From the Alice–Bob DM, Alice starts a video call.
2. As Bob, join from the DM. **Expect**: same tile/mic/camera behavior as
   Story 6, scoped to just the two of them.
3. Either participant leaves. **Expect**: the call ends cleanly for both.

## Automated Smoke Tests

Per Principle VI, at minimum these two flows have Playwright smoke tests
(see `tests/smoke/`):

- `send-message.spec.ts` — two authenticated browser contexts; sender sends a
  message; receiver's DOM updates without a page reload.
- `join-call.spec.ts` — two authenticated browser contexts join the same
  voice channel; both peer connections reach a `connected` state.

Run with:

```bash
npm run test:unit     # Vitest + convex-test
npm run test:smoke    # Playwright
```
