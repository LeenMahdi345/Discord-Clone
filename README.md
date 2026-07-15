# Discord Clone

A real-time chat and video-calling web application modeled on Discord: servers with invite links, text and voice channels, real-time messaging, direct messages, and multi-participant voice/video calls — built on Next.js and Convex.

## Overview

Signed-in users create or join **servers** (communities), organize **text and voice channels** inside them, exchange **real-time messages** (with edit/delete, typing indicators, and infinite scroll), send **direct messages** to people they share a server with, and hold **voice/video calls** — either in a server's voice channel (up to 4 participants) or 1-on-1 from a DM. Presence (online/offline) is shown throughout.

The full feature specification, design decisions, and task breakdown live under [`specs/001-realtime-chat-video/`](specs/001-realtime-chat-video/) (spec, plan, research, data model, API contracts, and task tracking).

## Features

- **Accounts & presence** — email/password sign-up and sign-in (Convex Auth), auto-generated default avatar with upload/replace support, online/offline status visible to others in near real time
- **Servers** — create a server (with optional image) and become its owner; generate a reusable invite link; join via invite; owner can rename the server and remove members
- **Channels** — every server starts with a default `general` text channel; the owner creates/renames/deletes text and voice channels; deleting a text channel cascades to its messages
- **Real-time messaging** — instant delivery with no manual refresh; author name/avatar/timestamp; edit (marked "edited") and delete by the author, plus owner moderation-delete; 4,000-character cap; typing indicators; newest-first infinite-scroll history
- **Direct messages** — 1-on-1 conversations with anyone you share a server with; same real-time/edit/delete behavior as channels, author-only (no owner override)
- **Voice & video calls** — join a voice channel's live call (2–4 participants) or start a 1-on-1 call from a DM; full-mesh WebRTC with mic/camera toggles, speaking indicators, and a channel-list view of who's currently connected

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | [Next.js 14](https://nextjs.org/) (App Router), React 18, TypeScript (strict) |
| Backend / database | [Convex](https://www.convex.dev/) — reactive queries/mutations, no separate API layer |
| Auth | [Convex Auth](https://labs.convex.dev/auth) (Password provider) |
| Real-time transport | Convex reactive subscriptions (messages, presence, typing, call roster, signaling) |
| Voice/video | Browser-native WebRTC (`RTCPeerConnection`, `getUserMedia`), full-mesh topology, signaling relayed through Convex |
| Styling | Tailwind CSS |
| Testing | [Vitest](https://vitest.dev/) + [`convex-test`](https://www.npmjs.com/package/convex-test) (unit), [Playwright](https://playwright.dev/) (smoke) |

## Architecture Summary

A single Next.js project with Convex functions colocated under `convex/` — no separate backend service, no custom WebSocket server, no polling anywhere; every live view is a Convex `useQuery` subscription.

```
convex/
├── schema.ts          # Typed schema for every table (extends Convex Auth's own tables)
├── auth.ts             # Convex Auth config (Password provider, default-avatar profile hook)
├── users.ts            # Profile + presence (getCurrentUser, upsertProfile, heartbeat, listPresence)
├── servers.ts           # Create/rename/invite/join/remove-member/list
├── channels.ts          # Create/rename/delete channels, voice-channel occupants
├── messages.ts          # Channel messages: send/edit/delete/list, typing indicators
├── directMessages.ts    # DM conversations: open/list/send/edit/delete
├── calls.ts             # Voice/video calls: join/leave, mic/camera, speaking, WebRTC signal relay
├── files.ts             # Avatar upload URL generation (public — used pre-signup)
├── lib/                 # requireUser/requireMembership/requireServerOwner/... auth+authz helpers
└── model/               # Shared internal helpers (e.g. channel-insert used by two mutations)

app/
├── (auth)/               # sign-in, sign-up
└── (main)/               # authenticated shell: servers, channels, voice, conversations

components/               # server/, chat/, voice/, ui/ — organized by feature area
hooks/                    # usePresenceHeartbeat, useTypingIndicator, useCall
lib/webrtc.ts             # CallMesh — full-mesh WebRTC peer-connection manager
tests/
├── unit/                 # Vitest + convex-test — business logic, auth, authorization
└── smoke/                # Playwright — send-message and join-call end-to-end
```

**Every Convex query/mutation authenticates** (`requireUser`, resolving the caller via Convex Auth) **and authorizes** (membership/ownership/participant-hood checks in `convex/lib/authz.ts`) before touching a resource. Client components never trust their own state for permissions — they degrade gracefully to a server-thrown error if a non-owner attempts an owner-only action.

Voice/video calls use a **full mesh**: each participant holds one `RTCPeerConnection` per other participant (capped at 4, so at most 3 connections each). Offer/answer/ICE-candidate signaling is relayed through Convex documents (`calls.ts`'s `sendSignal`/`listIncomingSignals`) rather than a dedicated signaling server. The newly-joining participant always offers to everyone already present; existing participants only ever answer, which avoids WebRTC's "glare" problem without needing a tie-breaker.

## Setup Instructions

### Prerequisites

- Node.js 20 LTS
- A [Convex](https://www.convex.dev/) account (free tier is sufficient)

### Install and run

```bash
npm install

# One-time: connects this project to a Convex deployment and writes .env.local
npx convex dev
```

`npx convex dev` will prompt you to log in and either create a new Convex project or select an existing one. It writes `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL` to `.env.local` and keeps running, pushing your `convex/` functions/schema on every save. Leave it running in one terminal.

In a second terminal, set up Convex Auth (one-time — generates and pushes the JWT signing keys the Password provider needs):

```bash
npx @convex-dev/auth
```

Then start the Next.js dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), sign up, and start using the app. Open a second browser profile (or incognito window) and sign up as a different user to try invites, DMs, and calls between two accounts.

### Tests

```bash
npm run test:unit     # Vitest + convex-test — business logic, no browser needed
npm run test:smoke    # Playwright — starts the dev server itself; needs a real browser
```

### Production build

```bash
npm run build
npm run start
```

## Environment Variables

All variables live in `.env.local` (git-ignored — see [`.env.example`](.env.example) for the template). Convex Auth's own signing keys (`JWT_PRIVATE_KEY`, `JWKS`) are **not** stored in this file — `npx @convex-dev/auth` pushes them directly to your Convex deployment's own environment.

| Variable | Required | Purpose |
|---|---|---|
| `CONVEX_DEPLOYMENT` | Yes | Written automatically by `npx convex dev`; identifies which Convex deployment this project talks to |
| `NEXT_PUBLIC_CONVEX_URL` | Yes | Written automatically by `npx convex dev`; the Convex client connects here |
| `NEXT_PUBLIC_CONVEX_SITE_URL` | Yes | Convex's HTTP Actions endpoint, used by Convex Auth |
| `NEXT_PUBLIC_TURN_URL` | No | TURN relay URL for WebRTC calls across restrictive NATs/firewalls. Without it, calls fall back to a public STUN server only — fine for same-network testing, but some real-world participant pairs may fail to connect. See `lib/webrtc.ts` |
| `NEXT_PUBLIC_TURN_USERNAME` | No | TURN credentials (only needed if `NEXT_PUBLIC_TURN_URL` is set) |
| `NEXT_PUBLIC_TURN_CREDENTIAL` | No | TURN credentials (only needed if `NEXT_PUBLIC_TURN_URL` is set) |

No API keys or secrets need to be committed anywhere — everything above is either auto-generated locally by the Convex CLI or safe to leave unset for local development.

## Known Limitations

These are scoped-out or acknowledged gaps, not regressions — flagged here for transparency rather than fixed, per the project's "no unnecessary features" scope for this review:

- **Denied camera/microphone permission blocks the call entirely.** If `getUserMedia` is rejected (no device, or permission denied), the user sees a plain error message instead of being able to join in a limited audio-only or view-only state. The spec's edge case for this isn't implemented.
- **A removed member's client doesn't redirect gracefully.** Access is revoked correctly and immediately server-side (every subsequent query throws `Forbidden`), but the client falls through to the generic error boundary (`app/error.tsx`, "Something went wrong — Try again / Go home") instead of an automatic redirect to a safe screen. Other edge cases (invalid invite, a viewed channel being deleted) *do* have a dedicated graceful handler — this one doesn't yet.
- **Presence "online" reflects the *last* action, not a hard disconnect signal.** A session is considered online as long as its heartbeat landed within the last ~10 seconds; there's no server-side "mark offline" push when a tab closes uncleanly (e.g. the process is killed rather than navigated away from) — the UI catches up once no further heartbeats arrive, within the same ~10–15 second window, not instantly.
- **No TURN server configured by default.** Calls will work reliably on the same network / most home connections via STUN alone, but participants behind symmetric NAT or restrictive corporate/campus firewalls may fail to connect without a TURN relay configured (see Environment Variables above).
- **Server ownership cannot be transferred, and a server cannot be deleted outright** (only renamed, and members removed) — out of scope for v1 per the spec's own Assumptions.
- **No message attachments, reactions, threads, or search** — explicitly out of scope for v1 (see `specs/001-realtime-chat-video/spec.md`'s Out of Scope section).
