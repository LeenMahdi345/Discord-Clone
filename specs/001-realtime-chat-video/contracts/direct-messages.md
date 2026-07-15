# Contract: directMessages.ts

Covers DM conversations (FR-024–FR-026). All functions require an authenticated
caller (FR-004). Message editing/sending/typing reuse the same shapes as
`messages.md`, scoped by `conversationId` instead of `channelId`.

## `openConversation` (mutation)

- **Args**: `{ otherUserId }`
- **Returns**: `Conversation.id`
- **Auth**: caller and `otherUserId` must share at least one Server Membership
  (FR-024, FR-026); otherwise throws `Forbidden`.
- **Effect**: returns the existing Conversation for this pair if one exists
  (canonical ordering of member ids prevents duplicates — Edge Case:
  simultaneous opens converge on one conversation), else creates it.

## `listConversations` (query)

- **Args**: none
- **Returns**: `{ id, otherUserId, otherDisplayName, otherAvatarUrl, online }[]`
- **Auth**: any authenticated user; returns only conversations the caller is a
  member of.

## `listConversationMessages` (query, paginated)

- **Args**: `{ conversationId, cursor?: string, limit?: number }`
- **Returns**: same shape as `messages.listMessages`, newest-first.
- **Auth**: caller must be one of the Conversation's two members.

## `sendConversationMessage` (mutation)

- **Args**: `{ conversationId, content: string }`
- **Auth**: caller must be one of the Conversation's two members.
- **Validation**: `content` non-empty and ≤ 4,000 characters (FR-017, FR-025).
- **Effect**: real-time delivery to both participants (FR-025).

## `editConversationMessage` / `deleteConversationMessage` (mutation)

- **Auth**: caller must be the message's `authorId`. Unlike channel messages,
  DM messages have **no owner-override** — a Conversation has no owner concept,
  so only the author may ever edit or delete (FR-025).
