# Contract: messages.ts

Covers text-channel messaging (FR-017–FR-023). All functions require an
authenticated caller (FR-004).

## `listMessages` (query, paginated)

- **Args**: `{ channelId, cursor?: string, limit?: number }`
- **Returns**: `{ id, authorId, authorName, authorAvatarUrl, content, createdAt, editedAt? }[]`, newest-first (FR-019, FR-022)
- **Auth**: caller must hold a Membership for the Channel's Server (FR-013).
- **Pagination**: newest-first with a cursor for loading older pages
  (infinite scroll, FR-022).

## `sendMessage` (mutation)

- **Args**: `{ channelId, content: string }`
- **Returns**: `Message.id`
- **Auth**: caller must hold a Membership for the Channel's Server.
- **Validation**: `content` non-empty and ≤ 4,000 characters; longer input is
  rejected with a clear error before the message is created (FR-017).
- **Effect**: visible to all subscribed members in real time via reactive
  query (FR-018) — no push/broadcast step needed beyond the write itself.

## `editMessage` (mutation)

- **Args**: `{ messageId, content: string }`
- **Auth**: caller must be the Message's `authorId` (FR-020); otherwise
  `Forbidden`. Editing has no owner-override — only the author may edit.
- **Validation**: `content` non-empty and ≤ 4,000 characters (FR-017).
- **Effect**: sets `content` and `editedAt` (FR-021).
- **Edge case**: if the message no longer exists, this is a no-op, not an
  error.

## `deleteMessage` (mutation)

- **Args**: `{ messageId }`
- **Auth**: caller must be either the Message's `authorId`, or the owner of
  the Server that the Message's Channel belongs to (moderation — FR-020).
  Otherwise `Forbidden`.
- **Edge case**: deleting an already-deleted message is a no-op.

## `setTyping` (mutation)

- **Args**: `{ channelId }`
- **Auth**: caller must hold a Membership for the Channel's Server.
- **Effect**: upserts a TypingIndicator for (caller, channelId) with a short
  `expiresAt` (FR-023).

## `listTyping` (query)

- **Args**: `{ channelId }`
- **Returns**: `{ userId, displayName }[]` — indicators with `expiresAt` in the
  future only.
- **Auth**: caller must hold a Membership for the Channel's Server.
