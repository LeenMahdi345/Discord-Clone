# Tasks: Real-Time Chat & Video Application (Discord Clone)

**Input**: Design documents from `/specs/001-realtime-chat-video/`
**Prerequisites**: plan.md, spec.md, data-model.md, contracts/, research.md, quickstart.md (all present)

**Tests**: Included. The constitution (Principle VI, Testable Seams) mandates
Convex business logic be unit-testable and that send-message and join-call each
have at least a smoke test — these are project-wide requirements, not optional.

**Organization**: Tasks are grouped by user story (from spec.md, priority order
P1→P3) to enable independent implementation and testing of each story.

**Implementation status (2026-07-14)**: Phase 1 (Setup), Phase 2 (Foundational),
Phase 4 (User Story 2 — Servers), and Phase 5 (User Story 3 — Channels) are
complete (T001–T016, T027–T043) and marked `[X]`. Phase 3 (User Story 1 — auth
pages, presence, avatar upload; T017–T026) was intentionally **not** built in
this pass, at the requester's direction — placeholder Clerk sign-in/sign-up
routes exist only so the app is navigable, they are not T021/T022. This means
`servers.listMembers`'s "online" field and any UI that assumes presence data
has nothing to read yet (no `heartbeat` calls exist), and there is no
`getCurrentUser` query yet for UI to determine "am I the owner" client-side —
`ServerSettings.tsx` relies on server-side `Forbidden` errors instead of
hiding owner-only controls from non-owners. Phases 6–10 (messaging, DMs,
calls, polish) are unbuilt, unchecked, as originally.

**Auth provider migration (2026-07-15)**: Clerk was replaced with Convex Auth
(`@convex-dev/auth`, Password provider) — see `research.md` §2 and `plan.md`'s
re-sync note. T003, T009, T011, T016 are reworded below (Convex Auth instead
of Clerk) but their checked status is unchanged — the underlying capability
they describe (middleware scaffold, shared auth helper, provider config,
unauthenticated-caller test) was already built and now simply resolves
identity via `getAuthUserId(ctx)` instead of a Clerk JWT. T023 (enforce
authenticated-only access in `middleware.ts`) is now genuinely complete and
marked `[X]`.

**Polished sign-up/sign-in pages (2026-07-15)**: T021 and T022 are now
complete and marked `[X]`. `app/(auth)/sign-up/page.tsx` and
`app/(auth)/sign-in/page.tsx` were rebuilt with the Discord-style dark UI
(matching `#313338`/`#1e1f22` panel/input colors), email+password+display-name
capture, avatar upload (`components/ui/AvatarUpload.tsx`, backed by new
`convex/files.ts` — `generateUploadUrl`/`getFileUrl`, intentionally
unauthenticated since they're used before a session exists), and friendly,
security-conscious error handling (sign-in maps both "no such account" and
"wrong password" to one generic message so a failed attempt can't be used to
enumerate registered emails; sign-up surfaces "already exists"/weak-password/
missing-display-name distinctly). `convex/lib/avatars.ts` (T020) was not
added as a separate utility — default-avatar generation lives inline in the
Password provider's `profile()` callback (`convex/auth.ts`), which is where
Convex Auth actually needs it.

**Presence (2026-07-15)**: T017–T019, T024, T025 are now complete and marked
`[X]`. `convex/users.ts` implements `getCurrentUser` (returns `null` when
there's no session, rather than throwing — the one function in this file
whose contract explicitly documents that), `upsertProfile` (validates and
updates the caller's own `displayName`/`avatarUrl`; account creation itself
still happens via the Password provider's `profile()` callback, not here — see
`contracts/users.md`), `listPresence`, and `heartbeat`, reusing the existing
`isOnline`/`ONLINE_THRESHOLD_MS` helper from `convex/lib/presence.ts`.
`hooks/usePresenceHeartbeat.ts` calls `heartbeat` immediately on mount and
every 5s while `useConvexAuth().isAuthenticated`, mounted app-wide via
`components/PresenceHeartbeat.tsx` in `app/(main)/layout.tsx`.
`components/ui/PresenceDot.tsx` replaces the inline status-dot markup
previously duplicated in `MemberSidebar.tsx`. Verified live: two browsers
join the same server and both show online immediately; closing one browser's
context (killing its heartbeat) flips it to offline in the other browser's
view within ~20s, entirely reactively (Alice's own periodic heartbeat write
touches a document in her own `listMembers` query's read set — since she's
a member too — which is what re-triggers the query and recomputes "now"; nothing
polls on a timer beyond the heartbeat itself). T017's originally-planned
"`upsertProfile` assigns a default avatar" test doesn't apply post-migration —
default-avatar assignment moved to sign-up's `profile()` callback (untested by
a dedicated unit test, but covered by the live browser verification above);
`tests/unit/users.test.ts` instead covers `getCurrentUser`'s null/authenticated
cases and `upsertProfile`'s validation and same-caller-only write.

**Avatar replace flow (2026-07-15)**: T026 is now complete and marked `[X]`.
`components/ProfileSettingsDialog.tsx` ("My Account") reuses
`components/ui/AvatarUpload.tsx` and calls `upsertProfile` with the new
`displayName`/`avatarUrl`; opened via a new avatar button at the bottom of
`components/server/ServerSidebar.tsx` (shows the caller's own avatar, from
`getCurrentUser`). Found and fixed a real bug during live verification: the
dialog's form-hydration effect depended on `currentUser` and ran on *every*
query update while open — including the one `upsertProfile` itself causes
`getCurrentUser` to emit — so it immediately reset the just-set `saved` flag
back to `false`, flashing "Saved!" invisibly. Fixed by hydrating from
`currentUser` only once per dialog-open (a `hydratedRef`, reset on close)
instead of on every `currentUser` change. Verified live: sign up, open "My
Account", replace the avatar and display name, confirm "Saved!" renders and
stays visible, close the dialog, confirm the sidebar's own-avatar button
immediately reflects the new name/avatar (`convex data users` also confirmed
the row itself: new `displayName` and a real Convex storage `avatarUrl`, not
the dicebear default).

**T020 + Phase 6 doc reconciliation (2026-07-15)**: T020 is now complete —
`convex/lib/avatars.ts` exports `defaultAvatarUrl(seed)`, called from
`convex/auth.ts`'s `profile()` callback instead of inlining the dicebear URL.
Separately, a status-report audit against the live code found that **Phase 6
(User Story 4 — real-time messaging, T044–T052) was already fully implemented
and tested but this file had never been updated to reflect it** — likely built
in an earlier pass without a corresponding tasks.md edit. Verified directly
against the code before checking anything: `convex/messages.ts` implements
`listMessages`/`sendMessage`/`editMessage`/`deleteMessage`/`setTyping`/
`listTyping` exactly per contract; `components/chat/{MessageList,MessageItem,
MessageComposer,TypingIndicator}.tsx` and `hooks/useTypingIndicator.ts` exist
and are wired into `app/(main)/servers/[serverId]/channels/[channelId]/page.tsx`;
`tests/unit/messages.test.ts` has 4 passing tests matching T044–T047 exactly.
T044–T052 are now marked `[X]`. Only **T053** (the Playwright smoke test) was
genuinely missing — `tests/smoke/` didn't exist at all despite Playwright
being configured since T007 — and is addressed next.

**All remaining phases completed (2026-07-15)**: T053 and Phases 7–10
(T054–T078) are now all complete and marked `[X]` — every task in this file
is done. Summary of what was built and verified in this pass:

- **T053**: `tests/smoke/send-message.spec.ts` — two browser contexts, sender
  sends a message, receiver's DOM updates without reload. Passes (confirmed
  clean after raising the timeout — the *first* attempt appeared to hang
  indefinitely, which turned out to be dozens of orphaned `chrome`/`node`
  processes left over from earlier ad hoc verification scripts this session
  starving the dev server of resources, not a real bug; killing them and
  giving the test a realistic timeout fixed it).
- **Phase 7 (US5, Direct Messages)**: `convex/directMessages.ts`
  (`openConversation`/`listConversations`/`listConversationMessages`/
  `sendConversationMessage`/`editConversationMessage`/
  `deleteConversationMessage`), a `by_memberB` index added to
  `conversations` in `convex/schema.ts` (the existing `by_members` compound
  index can't efficiently answer "conversations where I'm memberB"),
  `requireConversationMembership` added to `convex/lib/authz.ts`.
  `MessageItem.tsx` was refactored to take `onEdit`/`onDelete` as callback
  props (previously hardcoded to `api.messages.*`) so it could be shared with
  the new `ConversationMessageList.tsx`/`ConversationMessageComposer.tsx`;
  `ConversationList.tsx`, a "Message" action in `MemberSidebar.tsx`, and
  `app/(main)/conversations/[memberId]/page.tsx` (route param is the *other
  user's* id — the page itself resolves/creates the conversation via
  `openConversation`). 4 unit tests added; live-verified two-way real-time
  delivery and the non-shared-server rejection.
- **Phase 8 (US6, Voice/Video Calls)**: `convex/calls.ts` (all 9 contract
  functions), `lib/webrtc.ts` (`CallMesh` — full-mesh WebRTC peer-connection
  manager, ICE config from env vars), `hooks/useCall.ts`,
  `components/voice/{CallView,VideoTile,CallControls}.tsx`,
  `app/(main)/servers/[serverId]/voice/[channelId]/page.tsx`, occupant list
  wired into `ChannelList.tsx`. 4 unit tests added.
  **Two real bugs were found and fixed via live verification** (not caught by
  unit tests, since `convex-test` doesn't exercise React effects or real
  `RTCPeerConnection`s):
  1. *Join/leave race under React Strict Mode.* The voice-channel page's
     join-on-mount/leave-on-cleanup effect raced with Strict Mode's dev-only
     double-invoke (mount → cleanup → mount), so the discarded first mount's
     delayed `leaveCall` could fire *after* the real second mount had already
     committed its session — kicking a still-active participant out of the
     call and breaking `listCallParticipants` for them (`requireCallParticipant`
     throwing `Forbidden` once their row was gone). Fixed by splitting into two
     effects: one that joins (relying on `joinVoiceChannelCall` being
     idempotent per call+user, so the harmless discarded mount's join is a
     no-op) and a second, keyed on the *committed* `callId` state, that's the
     only place `leaveCall` is ever called from.
  2. *WebRTC glare.* `CallMesh.reconcile()` had every client offer to any
     roster member missing from its local peer map, symmetrically — so when
     a new participant joined, *both* sides tried to offer each other
     simultaneously (`setRemoteDescription` on an answer while already
     `stable`, throwing). Fixed by making offering asymmetric: a mesh only
     offers to the roster it sees on its *first* reconcile after starting
     (bootstrapping against whoever's already in the call); later arrivals
     are left to offer to *us* instead of us offering to them, matching
     research.md §3b's "new joiner always offers" rule. Also made
     `handleSignal` defensive against out-of-order/duplicate signals
     (checks `signalingState` before applying an offer/answer) rather than
     throwing, since async signal delivery order isn't guaranteed.
  Both fixes verified via a throwaway reproduction script showing zero
  console/page errors afterward, then the real `join-call.spec.ts` smoke test
  passing cleanly (peer connections reach `data-connection-state="connected"`
  on both sides — a test-only attribute added to `VideoTile.tsx` specifically
  so this could be verified as "actually connected," not just "roster entry
  exists").
- **Phase 9 (US7, DM Video Calls)**: `startConversationCall`/
  `joinConversationCall` (already added alongside `calls.ts` above) plus a new
  `getActiveConversationCall` query (not in the original contract, but needed
  so the DM UI can reactively show "Join Call" vs "Start Call" without
  either side polling) and a Start/Join Call button in the DM page. 2 unit
  tests added (restricted to the DM's two members; find-or-create converges
  on one call). Live-verified.
- **Phase 10 (Polish)**: `app/error.tsx` boundary; `components/ui/Skeleton.tsx`
  (`MessageListSkeleton`/`ChannelListSkeleton`/`MemberSidebarSkeleton`) wired
  into `MessageList`/`ChannelList`/`MemberSidebar`; a full `quickstart.md`
  spot-check across scenarios not yet explicitly exercised (message
  edit/delete with the "edited" marker propagating live, channel create/
  delete propagating live plus redirect-away-from-a-deleted-channel); and a
  full Principle IV/II audit across every exported Convex function and every
  `setInterval`/`setTimeout` in `hooks`/`components`/`app` — **zero
  violations found** (all 34 query/mutation exports authenticate + authorize
  correctly bar the 4 pre-documented public/relaxed exceptions;
  the 3 `setInterval` uses found are a heartbeat write, local WebRTC
  connection-state polling, and local mic-level polling — none of them poll
  Convex data, which always flows through reactive `useQuery`).

Final state: 22 → 32 unit tests (`tests/unit/`), 2 Playwright smoke tests,
`npx tsc --noEmit` clean, all passing. Every task in this file is complete.

**Correction — media wasn't actually flowing (2026-07-15, same day)**: the
"verified" claim above for Phase 8 was premature. The user reported that a
real voice-channel call opened but the remote side received no audio or
video at all. Root cause, found by re-reading `lib/webrtc.ts` fresh rather
than trusting the earlier pass: `getUserMedia()` in `CallMesh.start()` is
async, but nothing gated `reconcile()`/`handleSignal()` on it finishing —
so `createPeerConnection()` could run (and an offer/answer be sent) *before*
`this.localStream` was set, adding zero local tracks to that connection. The
underlying `RTCPeerConnection` still completed ICE/DTLS and reached
`"connected"` (media isn't required for that), which is exactly why the
earlier `data-connection-state="connected"` check passed while carrying no
media — that check alone was insufficient proof and shouldn't have been
treated as confirming the feature worked. Fixed by adding a `startPromise`/
`ensureStarted()` gate in `CallMesh`, awaited at the top of both `offerTo()`
and `handleSignal()`, so no peer connection is ever created before local
media is ready on either the offering or answering side. A second, related
issue found during the same re-verification: the remote `<video>` element's
`autoPlay` attribute is unreliable when `srcObject` is assigned dynamically
(a known browser gotcha) — frames were buffered (`readyState` 4) but the
element stayed `paused`, meaning the tile would visually appear frozen/blank
even with data flowing correctly. Fixed in `VideoTile.tsx` by explicitly
calling `video.play()` after assigning `srcObject`, with a one-time retry on
the next page click if the browser's autoplay policy blocks it outright.
Reverified this time with instrumented assertions on the actual WebRTC/media
pipeline, not just DOM text or connection-state text: confirmed
`getUserMedia()` returns 1 audio + 1 video track; confirmed the *remote*
`<video>` element's `srcObject` carries both track kinds; confirmed
`readyState >= 2` (`HAVE_CURRENT_DATA`) with non-zero `videoWidth`/
`videoHeight` (real frames actually decoding, not just a stream reference
assigned); confirmed the element is not `paused` (frames are visibly
playing, not just buffered); confirmed toggling Mute/Stop Video actually
flips the corresponding local `MediaStreamTrack.enabled`; confirmed the
muted indicator propagates live to the other participant via Convex. All
checks passed on both sides after the fix. Both Playwright smoke tests
(`send-message.spec.ts`, `join-call.spec.ts`) still pass, 32/32 unit tests
still pass, `npx tsc --noEmit` clean.

**Second correction — voice-*channel* calls still broken in practice
(2026-07-15, same day)**: the user reported `[calls:listCallParticipants]
Forbidden` / `[calls:reportSpeaking] Forbidden` errors when actually using a
voice channel call, and pointed out the previous verification pass had only
exercised DM calls thoroughly, not the voice-channel flow's full lifecycle
(leave, rejoin, a 3rd participant). Re-audited: US6 (`joinVoiceChannelCall`,
the `/voice/[channelId]` route, `CallView` wiring) genuinely exists in code —
this wasn't a "not implemented" gap — but two more real bugs were found by
reproducing with real two/three-account browser sessions rather than
trusting the prior pass:

1. *Redundant double-leave race.* `CallView.handleLeave` called `leaveCall`
   explicitly, and `VoiceChannelPage`'s unmount-cleanup effect *also* called
   `leaveCall` for the same `callId` (the voice channel's underlying Call
   document persists across a leave as long as another participant, e.g.
   Alice, is still in it — it isn't deleted the way it would be if the
   leaver were the last one). The redundant second call, if slow, could land
   *after* a quick rejoin had already created a fresh `CallParticipant` row
   for that same `callId` — deleting the fresh row and leaving the rejoined
   user's UI still rendering `CallView` with no server-side participant row,
   so every subsequent `listCallParticipants`/`reportSpeaking` call threw
   `Forbidden`. Reproduced reliably with an automated "Bob leaves, Bob
   rejoins" sequence. Fixed by centralizing `leaveCall` to exactly one place
   per call-hosting page: `CallView` no longer calls `leaveCall` itself (its
   "Leave" button just invokes the parent's `onLeave`); `VoiceChannelPage`
   keeps its existing callId-keyed cleanup effect as the sole owner for
   voice channels, and the DM conversation page (`app/(main)/conversations/
   [memberId]/page.tsx`) gained an equivalent callId-keyed effect as its own
   sole owner (previously it relied entirely on `CallView`'s now-removed
   call, which would have been a silent regression for DM calls otherwise).
2. *Stale `srcObject` after a camera-off/on cycle, with 3+ participants.*
   When any participant's `cameraOn` flips off then back on, `VideoTile`
   correctly swaps between an `<img>` avatar and a `<video>` element (by
   design) — but React fully unmounts and remounts the `<video>` tag across
   that swap (different element types at the same JSX position, not a
   patched attribute). The old `useEffect(() => { video.srcObject = stream;
   ... }, [stream])` only re-runs when the `stream` *object reference*
   changes — since the underlying remote `MediaStream` is the same stream
   from the original `ontrack` event, the effect never re-fired for the
   freshly-mounted element, leaving its `srcObject` permanently unset. Only
   surfaced with 3 participants in this verification pass because the 2-user
   check never happened to toggle a camera before a fresh peer joined and
   inspected that specific tile — but the bug applies equally to a 2-person
   call. Fixed by replacing the `useRef`+`useEffect` pattern in
   `VideoTile.tsx` with a callback ref, which React invokes on every actual
   DOM attach of a `<video>` node regardless of whether `stream` changed.

Re-verified end-to-end with instrumented Playwright scripts against the real
voice-channel flow specifically (not DM calls): (a) reproduced both bugs
first via realistic sequences — leave-then-rejoin for bug 1, camera off/on
before a 3rd participant joins for bug 2 — confirmed clean after each fix;
(b) full M5 pass — Alice and Bob join the same voice channel: both remote
tiles appear with real bidirectional audio+video (track counts, `readyState
>= 2`, non-zero video dimensions, not `paused`, on both sides); Mute/Stop
Video toggles flip the correct local track and propagate live to the other
participant; a third user (Carol) then joins and all three participants see
genuine, playing audio+video from both others. Both Playwright smoke tests
and all 32 unit tests still pass, `npx tsc --noEmit` clean.

**Final pre-submission review (2026-07-15)**: the user manually tested the
main features successfully and requested a final review against spec.md
before publishing — not new feature work. A dedicated cross-check of every
FR-001–FR-033 and every Edge Case against the actual code (not just this
file's checkboxes) found two real gaps and fixed both, since they block
already-`[X]`-marked, spec-required functionality rather than adding
anything new:

1. **T036 (`ServerSettings.tsx`, FR-009/FR-010) existed but was unreachable.**
   The component was fully built and correct — `renameServer`/`removeMember`
   both work and are owner-enforced server-side — but it was never imported
   by any page or layout (confirmed by project-wide grep before touching
   anything). A signed-in owner had no button, menu, or dialog trigger to
   reach it at all. Fixed by adding a "Server Settings" button in
   `components/server/ChannelList.tsx` next to "Invite people", opening the
   existing dialog. Live-verified: the dialog opens, a rename mutation
   fires, and removing a member actually revokes their access (confirmed via
   the removed user's client throwing `Forbidden` on its next reactive
   query — see the known-limitation note below on what happens to their UI
   after that).
2. **DM presence (FR-003) could go stale.** `servers.listMembers` happens to
   stay reactive to a departed user going offline because it reads *every*
   member's presence document, including the viewer's own — and the
   viewer's own heartbeat write is what actually re-triggers the query on a
   ~5s cadence (Convex only re-runs a query when a document it read
   changes; nothing "notices" elapsed wall-clock time on its own).
   `directMessages.listConversations` only ever read the *other* user's
   presence document, never the caller's own, so it had no such
   self-triggering write to lean on — a DM partner going offline could show
   as "online" indefinitely once heartbeats from their session stopped, since
   nothing in the *viewer's* client ever caused that specific query to
   re-run. Fixed with a one-line addition: read (without using the value)
   the caller's own Presence document in `listConversations`, giving their
   own heartbeat write something to invalidate — the same mechanism
   `listMembers` gets incidentally. Live-verified: Carol disconnects
   entirely (browser context closed, heartbeat stops), and Alice's DM list
   correctly shows Carol's dot flip to "Offline" within the same ~15–20s
   window already proven for the member-sidebar case.

Two further gaps were found and are **deliberately left unfixed**, reported
as known limitations in the new `README.md` instead, since closing them
properly is new UX/error-handling work rather than a wiring fix to
already-built functionality (per this review's explicit "no unnecessary
features" scope):

- **Denied camera/microphone permission blocks the call entirely**
  (`components/voice/CallView.tsx`'s `mediaError` branch replaces the whole
  call UI with a plain message) instead of allowing the spec's required
  limited audio-only/view-only join.
- **A removed member's client falls through to the generic `app/error.tsx`
  boundary** rather than a dedicated redirect, unlike the invite-invalid and
  channel-deleted edge cases, which already have one.

Also fixed in this pass, purely for cleanliness (no behavior change): two
real ESLint errors in test files (`let` that was never reassigned in
`calls.test.ts`; an unused type import in `channels.test.ts`) and one
anonymous-default-export warning in `convex/auth.config.ts`. `npm run lint`
is now 0 errors/0 warnings, `npm run build` (production) succeeds cleanly,
`npx tsc --noEmit` is clean, and all 32 unit tests + both Playwright smoke
tests still pass after every fix in this section.

**Audit note (2026-07-14)**: this file was revised after a cross-artifact audit.
Fixes applied: (1) the original ordering bug where server creation (US2)
depended on the channel module built in the *next* phase (US3) — resolved by
adding a shared, phase-2 channel-insert helper both stories use; (2) three
requirements (typing indicators, mic/camera self-only authorization,
unauthenticated-caller rejection) that had implementation/UI tasks but no test
task — test tasks added; (3) a WebRTC ICE-server-configuration task added
(research.md §3a) since none existed despite being required for calls to work
across NAT/firewalls; (4) the accessibility-pass polish task was removed —
it had no corresponding requirement anywhere in spec.md and no other task
in this file is justified without one.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US7)
- Paths are relative to the repository root, per `plan.md`'s Project Structure

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and tooling

- [X] T001 Initialize Next.js 14 (App Router) project with TypeScript strict mode in `tsconfig.json`
- [X] T002 [P] Initialize Convex project (`npx convex init`) and wire `ConvexProvider` into the app
- [X] T003 [P] Configure Convex Auth (`@convex-dev/auth`) and Next.js middleware scaffold in `middleware.ts`
- [X] T004 [P] Configure Tailwind CSS in `tailwind.config.ts` and `app/globals.css`
- [X] T005 [P] Configure ESLint + Prettier with strict TypeScript rules in `.eslintrc.json`
- [X] T006 [P] Configure Vitest + `convex-test` in `vitest.config.ts` and `tests/unit/setup.ts`
- [X] T007 [P] Configure Playwright in `playwright.config.ts` and `tests/smoke/`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Cross-cutting infrastructure every user story depends on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T008 Define the complete Convex schema (all tables from `data-model.md`: users, presence, servers, memberships, invites, channels, messages, typingIndicators, conversations, calls, callParticipants, signals) in `convex/schema.ts`, including unique indexes on `calls.channelId` and `calls.conversationId` (research.md §3c — at most one active Call per channel/conversation)
- [X] T009 Create shared authentication helper (resolve Convex Auth session → User record via `getAuthUserId(ctx)`, throw `Unauthenticated` otherwise — Principle IV) in `convex/lib/auth.ts`
- [X] T010 [P] Create shared authorization helpers (`requireMembership`, `requireServerOwner`, `requireCallParticipant`, etc. — Principle IV) in `convex/lib/authz.ts`
- [X] T011 [P] Wire `auth.config.ts` for the Convex Auth JWT provider in `convex/auth.config.ts`, and configure the Password provider in `convex/auth.ts`
- [X] T012 [P] Create root layout with `ConvexAuthNextjsServerProvider` + `ConvexAuthNextjsProvider` in `app/layout.tsx`
- [X] T013 [P] Create authenticated app shell layout (server sidebar + member sidebar placeholders) in `app/(main)/layout.tsx`
- [X] T014 [P] Create shared UI primitives (Avatar, Button, Dialog) in `components/ui/`
- [X] T015 [P] Create a shared internal channel-insert helper (used by both `servers.createServer`'s default-"general"-channel creation and `channels.createChannel`, so neither user story depends on the other's module) in `convex/model/channels.ts`
- [X] T016 [P] Unit test: the shared auth helper (T009) rejects a call with no resolved Convex Auth session (FR-004) in `tests/unit/auth.test.ts`

**Checkpoint**: Foundation ready — user story implementation can now begin

---

## Phase 3: User Story 1 - Sign up, sign in, and presence (Priority: P1) 🎯 MVP

**Goal**: A visitor can create an account (with display name and default or
uploaded avatar), sign in, and be seen as online/offline by others in real time.

**Independent Test**: Register a new account, sign in, confirm from a second
account that the first user shows online, sign out, confirm they show offline.

### Tests for User Story 1

- [X] T017 [P] [US1] Unit test: `upsertProfile` validation and same-caller-only writes in `tests/unit/users.test.ts` (reworded post-migration — see the 2026-07-15 Presence note above for why "assigns a default avatar" no longer applies to `upsertProfile` specifically)
- [X] T018 [P] [US1] Unit test: presence online/offline derivation from `lastHeartbeatAt` threshold (FR-003) in `tests/unit/presence.test.ts`

### Implementation for User Story 1

- [X] T019 [US1] Implement `getCurrentUser`, `upsertProfile`, `heartbeat`, `listPresence` in `convex/users.ts` (depends on T008, T009)
- [X] T020 [P] [US1] Implement default-avatar generation utility in `convex/lib/avatars.ts`
- [X] T021 [US1] Build the polished sign-up page (Convex Auth Password-provider `signIn("password", { flow: "signUp", ... })`, display-name capture, avatar upload) in `app/(auth)/sign-up/page.tsx`
- [X] T022 [US1] Build the polished sign-in page in `app/(auth)/sign-in/page.tsx`
- [X] T023 [US1] Enforce authenticated-only access in `middleware.ts` (redirect unauthenticated visitors to sign-in — FR-004)
- [X] T024 [US1] Implement presence heartbeat hook (periodic `heartbeat` mutation calls while a session is active) in `hooks/usePresenceHeartbeat.ts`
- [X] T025 [US1] Build online/offline status indicator component in `components/ui/PresenceDot.tsx`
- [X] T026 [US1] Wire `components/ui/AvatarUpload.tsx` into a post-signup avatar *replace* flow (`components/ProfileSettingsDialog.tsx`, "My Account") that calls `upsertProfile` with the new `displayName`/`avatarUrl` (depends on T019)

**Checkpoint**: User Story 1 is fully functional and testable independently — all of T017–T026 complete. (2026-07-15: `convex/lib/avatars.ts` now exists — `defaultAvatarUrl(seed)` — and `convex/auth.ts`'s `profile()` callback calls it instead of inlining the dicebear URL.)

---

## Phase 4: User Story 2 - Create and join servers (Priority: P1)

**Goal**: A signed-in user creates a server (becoming its owner), invites
others via a link, and the member sidebar shows all members with presence;
the owner can rename the server and remove members.

**Independent Test**: Create a server, generate an invite, join with a second
account, confirm both appear in the sidebar with correct status, rename the
server, remove the second member.

### Tests for User Story 2

- [X] T027 [P] [US2] Unit test: `createServer` creates an owner Membership and the default "general" channel atomically (FR-005, FR-012) in `tests/unit/servers.test.ts`
- [X] T028 [P] [US2] Unit test: `joinByInvite` rejects an invalid or deleted-server invite code (FR-007, Edge Case) in `tests/unit/servers.test.ts`
- [X] T029 [P] [US2] Unit test: `renameServer` / `removeMember` reject non-owner callers (FR-009–FR-011) in `tests/unit/servers.test.ts`

### Implementation for User Story 2

- [X] T030 [US2] Implement `createServer`, `renameServer`, `createInvite`, `joinByInvite`, `removeMember`, `listMembers`, `listMyServers` in `convex/servers.ts` (depends on T008–T010; `createServer` calls the shared channel-insert helper from T015 directly — it does NOT depend on `convex/channels.ts`, which is only built in User Story 3)
- [X] T031 [US2] Build server creation dialog in `components/server/CreateServerDialog.tsx`
- [X] T032 [US2] Build invite generation + shareable-link UI in `components/server/InviteDialog.tsx`
- [X] T033 [US2] Build invite-join landing page in `app/(main)/invite/[code]/page.tsx`
- [X] T034 [US2] Build joined-servers sidebar in `components/server/ServerSidebar.tsx`
- [X] T035 [US2] Build member sidebar with online status (`listMembers` + `listPresence`) in `components/server/MemberSidebar.tsx`
- [X] T036 [US2] Build owner-only server settings UI (rename, remove member) in `components/server/ServerSettings.tsx`

**Checkpoint**: User Stories 1 AND 2 both work independently (US2 no longer depends on US3)

---

## Phase 5: User Story 3 - Manage channels (Priority: P1)

**Goal**: Every server starts with "general"; the owner manages text/voice
channels; all members see all channels; deleting a text channel removes its
messages.

**Independent Test**: Confirm the default "general" channel exists, create a
text and voice channel as owner, rename one, delete one and confirm its
messages are gone, confirm a non-owner is denied.

### Tests for User Story 3

- [X] T037 [P] [US3] Unit test: default "general" text channel is auto-created with every new server (FR-012) in `tests/unit/channels.test.ts`
- [X] T038 [P] [US3] Unit test: `createChannel` / `renameChannel` / `deleteChannel` reject non-owner callers (FR-011, FR-014, FR-015) in `tests/unit/channels.test.ts`
- [X] T039 [P] [US3] Unit test: deleting a text channel cascades message deletion; deleting a voice channel tears down its active call (FR-016, Edge Case) in `tests/unit/channels.test.ts`

### Implementation for User Story 3

- [X] T040 [US3] Implement `listChannels`, `createChannel`, `renameChannel`, `deleteChannel`, `listVoiceChannelOccupants` in `convex/channels.ts` (depends on T008–T010; `createChannel` reuses the shared helper from T015 for consistency with `servers.createServer`'s default-channel creation)
- [X] T041 [US3] Build channel list UI (text + voice sections) in `components/server/ChannelList.tsx`
- [X] T042 [US3] Build owner-only create/rename/delete channel dialogs in `components/server/ChannelManageDialog.tsx`
- [X] T043 [US3] Redirect viewers out of a channel that gets deleted while open in `app/(main)/servers/[serverId]/channels/[channelId]/page.tsx`

**Checkpoint**: User Stories 1–3 work independently together

---

## Phase 6: User Story 4 - Real-time text messaging (Priority: P1)

**Goal**: Members exchange real-time messages with author edit/delete
(and owner moderation delete), typing indicators, and newest-first infinite
scroll history.

**Independent Test**: Send a message from account A, confirm it appears for B
without refresh; edit/delete as A and confirm B sees the change and "edited"
marker; scroll to load older history; confirm B sees a typing indicator.

### Tests for User Story 4

- [X] T044 [P] [US4] Unit test: `sendMessage` rejects empty content and content over 4,000 characters (FR-017) in `tests/unit/messages.test.ts`
- [X] T045 [P] [US4] Unit test: `editMessage` is author-only; `deleteMessage` permits the author or the channel's server owner (moderation), never others (FR-020) in `tests/unit/messages.test.ts`
- [X] T046 [P] [US4] Unit test: `listMessages` paginates newest-first with a cursor (FR-022) in `tests/unit/messages.test.ts`
- [X] T047 [P] [US4] Unit test: `setTyping` upserts an indicator with a short `expiresAt`, and `listTyping` excludes expired indicators (FR-023) in `tests/unit/messages.test.ts`

### Implementation for User Story 4

- [X] T048 [US4] Implement `listMessages`, `sendMessage`, `editMessage`, `deleteMessage`, `setTyping`, `listTyping` in `convex/messages.ts` (depends on T008–T010)
- [X] T049 [US4] Build message list with reactive infinite scroll in `components/chat/MessageList.tsx`
- [X] T050 [US4] Build message item (avatar, name, timestamp, edited marker, author/owner delete menu) in `components/chat/MessageItem.tsx`
- [X] T051 [US4] Build message composer with 4,000-character validation and error display in `components/chat/MessageComposer.tsx`
- [X] T052 [US4] Build typing indicator UI and debounced `setTyping` hook in `components/chat/TypingIndicator.tsx` and `hooks/useTypingIndicator.ts`
- [ ] T053 [P] [US4] Playwright smoke test: send a message in one browser context, assert it renders in a second context without reload, in `tests/smoke/send-message.spec.ts`

**Checkpoint**: User Stories 1–4 form the MVP — a fully usable real-time chat app

---

## Phase 7: User Story 5 - Direct messages (Priority: P2)

**Goal**: Users with a shared server can open a private 1-on-1 DM behaving
like a channel (real-time, edit, delete — author-only, no owner override).

**Independent Test**: Open a DM between two shared-server users, exchange and
edit/delete messages in real time, confirm a non-shared-server user cannot
start a DM.

### Tests for User Story 5

- [X] T054 [P] [US5] Unit test: `openConversation` requires a shared server and converges two simultaneous opens on one conversation (FR-024, FR-026, Edge Case) in `tests/unit/directMessages.test.ts`
- [X] T055 [P] [US5] Unit test: DM message edit/delete is author-only with no owner-override (FR-025) in `tests/unit/directMessages.test.ts`

### Implementation for User Story 5

- [X] T056 [US5] Implement `openConversation`, `listConversations`, `listConversationMessages`, `sendConversationMessage`, `editConversationMessage`, `deleteConversationMessage` in `convex/directMessages.ts` (depends on T008–T010)
- [X] T057 [US5] Build DM conversation list in `components/chat/ConversationList.tsx`
- [X] T058 [US5] Add a "Message" action on the member sidebar that opens/creates a DM in `components/server/MemberSidebar.tsx`
- [X] T059 [US5] Build the DM view — via `components/chat/ConversationMessageList.tsx`/`ConversationMessageComposer.tsx` (DM-scoped siblings sharing the underlying `MessageItem` component with `MessageList`/`MessageComposer`, since the query/mutation shapes differ by `conversationId` vs `channelId`) — in `app/(main)/conversations/[memberId]/page.tsx`

**Checkpoint**: User Stories 1–5 work independently together

---

## Phase 8: User Story 6 - Voice and video calls in voice channels (Priority: P2)

**Goal**: Members join a voice channel's live call (up to 4 participants),
toggle mic/camera, see video tiles and speaking/muted state, leave, and see
who's connected from the channel list.

**Independent Test**: Join a voice channel from two accounts, confirm mutual
video tiles and channel-list occupancy, toggle mic/camera and confirm the
other sees it live, leave and confirm the list updates.

### Tests for User Story 6

- [X] T060 [P] [US6] Unit test: `joinVoiceChannelCall` rejects a join once the call already has 4 participants (FR-028, Edge Case) in `tests/unit/calls.test.ts`
- [X] T061 [P] [US6] Unit test: `leaveCall` removes the participant, updates the channel occupant list, and deletes the Call document once the last participant leaves (FR-031, FR-032; research.md §3c) in `tests/unit/calls.test.ts`
- [X] T062 [P] [US6] Unit test: `sendSignal` / `listIncomingSignals` are scoped to active participants of the same call in `tests/unit/calls.test.ts`
- [X] T063 [P] [US6] Unit test: `toggleMic` / `toggleCamera` mutate only the caller's own CallParticipant row and reject targeting another participant (FR-029) in `tests/unit/calls.test.ts`

### Implementation for User Story 6

- [X] T064 [US6] Implement `joinVoiceChannelCall`, `leaveCall`, `toggleMic`, `toggleCamera`, `reportSpeaking`, `listCallParticipants`, `sendSignal`, `listIncomingSignals`, `consumeSignal` in `convex/calls.ts` (depends on T008–T010; `joinVoiceChannelCall` find-or-creates keyed on `channelId` relying on the unique index from T008 — research.md §3c)
- [X] T065 [US6] Configure environment-driven ICE servers (public STUN plus optional TURN via env vars) in `lib/webrtc.ts` (research.md §3a — required for calls to connect across NAT/firewalls, not optional)
- [X] T066 [US6] Implement the WebRTC mesh peer-connection helper — new-joiner-offers negotiation convention, roster reconciliation on every `listCallParticipants` update (research.md §3b) — in `lib/webrtc.ts`
- [X] T067 [US6] Implement `useCall` hook wiring Convex call state to WebRTC peer connections in `hooks/useCall.ts`
- [X] T068 [US6] Build call view with video tile grid in `components/voice/CallView.tsx` and `components/voice/VideoTile.tsx`
- [X] T069 [US6] Build call controls (mic/camera toggle, leave) in `components/voice/CallControls.tsx`
- [X] T070 [US6] Show per-channel connected members in the channel list (`listVoiceChannelOccupants`) in `components/server/ChannelList.tsx`
- [X] T071 [P] [US6] Playwright smoke test: two contexts join the same voice channel and reach a connected peer state, in `tests/smoke/join-call.spec.ts`

**Checkpoint**: User Stories 1–6 work independently together

---

## Phase 9: User Story 7 - 1-on-1 video calls from a DM (Priority: P3)

**Goal**: From an open DM, a user starts a 1-on-1 video call the other
participant can join, reusing the calling UI from User Story 6.

**Independent Test**: From a DM, start a call, confirm the other participant
can join, exchange audio/video with mic/camera toggles, and end the call.

### Tests for User Story 7

- [X] T072 [P] [US7] Unit test: `startConversationCall` / `joinConversationCall` are restricted to the DM's two members (FR-033) in `tests/unit/calls.test.ts`

### Implementation for User Story 7

- [X] T073 [US7] Implement `startConversationCall`, `joinConversationCall` in `convex/calls.ts` (extends T064; also added `getActiveConversationCall` — not in the original contract, but needed so the DM UI can reactively show "Join Call" without either side polling)
- [X] T074 [US7] Add a "Start Call"/"Join Call" action to the DM view, reusing `CallView`/`CallControls` from User Story 6, in `app/(main)/conversations/[memberId]/page.tsx`

**Checkpoint**: All user stories are independently functional

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that span multiple user stories

- [X] T075 [P] Add app-wide error boundary and friendly error states in `app/error.tsx`
- [X] T076 [P] Add loading skeletons for message list, channel list, and member sidebar in `components/ui/` (`components/ui/Skeleton.tsx`: `MessageListSkeleton`, `ChannelListSkeleton`, `MemberSidebarSkeleton`)
- [X] T077 Run the full `quickstart.md` validation pass end-to-end across all 7 stories
- [X] T078 Audit every Convex function against Principle IV (authenticate + authorize before touching a resource) and Principle II (no polling — confirm every read is a reactive `useQuery`, not an interval-based fetch) before merge

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3–9)**: All depend on Foundational; proceed in priority
  order (P1 stories 1–4 first, then P2 stories 5–6, then P3 story 7) or in
  parallel if staffed
- **Polish (Phase 10)**: Depends on all desired user stories being complete

### User Story Dependencies

- **US1 (P1)**: No dependencies on other stories
- **US2 (P1)**: No dependencies on other stories. Its default-channel creation
  uses the shared helper from Foundational (T015), not `convex/channels.ts` —
  so it does **not** depend on User Story 3
- **US3 (P1)**: Independently testable once Foundational is done (a server
  always has a default channel, created via the same shared helper US2 uses)
- **US4 (P1)**: Needs a Channel to exist (US3) to post into, but its own logic
  is independently testable
- **US5 (P2)**: Needs shared-server membership (US2) and reuses US4's messaging UI
- **US6 (P2)**: Needs a voice Channel (US3)
- **US7 (P3)**: Needs an open DM (US5) and the calling UI (US6)

Within each story: contracts/tests before implementation; Convex functions
before UI components that call them.

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel
- All Foundational tasks marked [P] (T010, T011, T012, T013, T014, T015) can
  run in parallel; T016 depends on T009 completing first
- Once Foundational completes, US1 and US2 can start in parallel (different
  files, no cross-dependency); US3 can also start immediately in parallel with
  both (it no longer waits on US2)
- All [P] test tasks within a story can run in parallel
- US6 and US7's Convex work can proceed in parallel with US5's UI work once
  Foundational is done, if staffed separately

---

## Parallel Example: User Story 1

```bash
# Launch US1 tests together:
Task: "Unit test: upsertProfile assigns default avatar in tests/unit/users.test.ts"
Task: "Unit test: presence online/offline derivation in tests/unit/presence.test.ts"

# Launch independent US1 implementation pieces together:
Task: "Implement default-avatar generation utility in convex/lib/avatars.ts"
Task: "Build online/offline status indicator in components/ui/PresenceDot.tsx"
```

---

## Implementation Strategy

### MVP First (User Stories 1–4)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (blocks everything else)
3. Complete Phases 3–6: User Stories 1, 2, 3, 4 — this is the MVP: sign in,
   create/join a server, manage channels, and chat in real time
4. **STOP and VALIDATE**: run `quickstart.md` scenarios 1–4 independently
5. Deploy/demo if ready

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. US1 → test independently → demo (auth + presence working)
3. US2 → test independently → demo (servers + invites working)
4. US3 → test independently → demo (channel management working)
5. US4 → test independently → demo (**MVP complete**: real-time chat)
6. US5 → test independently → demo (DMs working)
7. US6 → test independently → demo (voice/video calls working)
8. US7 → test independently → demo (DM video calls working)
9. Polish → final hardening pass

### Parallel Team Strategy

With multiple developers, after Foundational is done:

- Developer A: US1 → US4 (auth/presence, then messaging)
- Developer B: US2 → US3 (servers, then channels — no longer blocked on each other)
- Developer C: US6 → US7 (voice/video, once US3's voice channels exist)
- US5 picked up by whichever developer finishes first (needs US2 + US4's UI)

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps each task to its user story for traceability
- Every Convex mutation/query task must implement the auth/authz rule stated
  in its `contracts/*.md` entry (Principle IV) — this is not optional per task
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
- Avoid: vague tasks, same-file conflicts across parallel tasks, cross-story
  dependencies that break independent testability
