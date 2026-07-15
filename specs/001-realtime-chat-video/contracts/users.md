# Contract: users.ts

Convex functions for profile and presence. All functions require a resolved
Convex Auth session (`getAuthUserId(ctx)` from `@convex-dev/auth/server`); a
missing session throws `Unauthenticated` (FR-004). Sign-up/sign-in themselves
are handled by Convex Auth's own `signIn`/`signOut` actions (`convex/auth.ts`,
the Password provider), not by functions in this file — `upsertProfile` below
covers updating an *already-created* account's profile fields (e.g. replacing
the avatar), since `displayName`/initial `avatarUrl` are captured at sign-up
via the Password provider's `profile()` callback.

## `getCurrentUser` (query)

- **Args**: none
- **Returns**: `{ id, displayName, avatarUrl } | null`
- **Auth**: caller must be authenticated. Returns own record only.

## `upsertProfile` (mutation)

- **Args**: `{ displayName: string, avatarUrl?: string }`
- **Returns**: `User.id`
- **Auth**: caller must be authenticated; writes only the caller's own User
  record (identity-derived, not client-supplied id).
- **Validation**: `displayName` non-empty (FR-002).
- **Effect**: updates an existing account's profile fields (account creation
  itself, including the initial `displayName` and auto-generated default
  `avatarUrl` when none is uploaded, happens via the Password provider's
  `profile()` callback at sign-up — FR-002). A call here with `avatarUrl` set
  replaces the current avatar with the user's uploaded image.

## `listPresence` (query)

- **Args**: `{ userIds: Id<"users">[] }`
- **Returns**: `{ userId, online: boolean }[]`
- **Auth**: caller must be authenticated. Used to render the member sidebar
  (FR-008) and DM presence; does not require shared-server authorization since
  presence alone reveals no private content, but callers in practice only ever
  pass ids of co-members.

## `heartbeat` (mutation)

- **Args**: none
- **Returns**: void
- **Auth**: caller must be authenticated; updates only the caller's own
  Presence document's `lastHeartbeatAt` (FR-003). Called periodically by an
  active client session; absence of recent heartbeats reads as offline.
