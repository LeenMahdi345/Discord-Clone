# Contract: servers.ts

All functions require an authenticated caller (FR-004). Authorization notes
below refer to the caller's Membership role for the target Server.

## `createServer` (mutation)

- **Args**: `{ name: string, imageUrl?: string }`
- **Returns**: `Server.id`
- **Auth**: any authenticated user.
- **Effect**: creates the Server with `ownerId` = caller; creates an `"owner"`
  Membership for the caller; creates the default `"general"` text Channel
  (FR-005, FR-012) — all in one mutation for atomicity.

## `renameServer` (mutation)

- **Args**: `{ serverId, name: string }`
- **Auth**: caller's Membership for `serverId` must have `role === "owner"`
  (FR-009, FR-011); otherwise throws `Forbidden`.

## `createInvite` (mutation)

- **Args**: `{ serverId }`
- **Returns**: `{ code: string }`
- **Auth**: caller must be the Server owner (FR-006, FR-011).

## `joinByInvite` (mutation)

- **Args**: `{ code: string }`
- **Returns**: `Server.id`
- **Auth**: any authenticated user without an existing Membership for the
  target server.
- **Validation**: `code` must resolve to an existing Invite whose Server still
  exists (FR-007; Edge Case: invalid/revoked invite → clear error, no access
  granted).

## `removeMember` (mutation)

- **Args**: `{ serverId, userId }`
- **Auth**: caller's Membership for `serverId` must have `role === "owner"`
  (FR-010, FR-011); an owner cannot remove themselves via this function.
- **Effect**: deletes the target Membership, immediately revoking access
  (Edge Case: removed member loses access promptly).

## `listMembers` (query)

- **Args**: `{ serverId }`
- **Returns**: `{ userId, displayName, avatarUrl, role, online }[]`
- **Auth**: caller must hold a Membership for `serverId` (FR-008).

## `listMyServers` (query)

- **Args**: none
- **Returns**: `{ id, name, imageUrl }[]`
- **Auth**: any authenticated user; returns servers where the caller holds a
  Membership.
