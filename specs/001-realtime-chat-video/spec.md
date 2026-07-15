# Feature Specification: Real-Time Chat & Video Application (Discord Clone)

**Feature Branch**: `001-realtime-chat-video`

**Created**: 2026-07-14

**Status**: Draft

**Input**: User description: "Build a real-time chat and video calling application modeled on Discord — users & auth with presence, servers with invite links and member management, text and voice channels, real-time messaging with edit/delete/typing indicators/infinite scroll, direct messages, and voice/video calls for up to 4 participants."

## Clarifications

### Session 2026-07-14

- Q: Should server owners be able to moderate (delete) messages authored by other members, beyond removing the member entirely? → A: Yes — owners can delete (not edit) any message in their server's channels, in addition to authors deleting their own.
- Q: Is uploading an avatar mandatory during signup, or is a default assigned? → A: An auto-generated default avatar is assigned at signup; the user may upload their own at any time.
- Q: Is there a maximum length for a message's content? → A: Yes — messages are capped at 4,000 characters; longer input is rejected with a clear error.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign up, sign in, and presence (Priority: P1)

A new visitor creates an account with a display name and avatar, signs in, and
is seen as "online" by others; when they leave, others see them as "offline".

**Why this priority**: Identity and presence are the foundation every other
feature depends on. Nothing else can be tested without an authenticated user,
and visible online/offline status is a core part of the product's social feel.

**Independent Test**: Register a new account, set a display name and avatar, sign
in, and confirm from a second account that the first user shows as online; sign
the first user out and confirm they show as offline.

**Acceptance Scenarios**:

1. **Given** a visitor with no account, **When** they sign up with valid
   credentials and a display name, **Then** an account is created with a
   default avatar assigned automatically, and they are signed in.
2. **Given** a signed-in user, **When** they upload their own avatar image,
   **Then** it replaces the default avatar for all others to see.
3. **Given** a registered user, **When** they sign in with correct credentials,
   **Then** they gain access to the application.
4. **Given** a registered user, **When** they sign in with incorrect
   credentials, **Then** access is denied with a clear message.
5. **Given** user A was previously offline, **When** user A signs in, **Then**
   user B sees user A transition to online within a few seconds.
6. **Given** two signed-in users who can see each other, **When** user A is
   active, **Then** user B sees user A as online.
7. **Given** user A is online, **When** user A signs out or disconnects, **Then**
   user B sees user A as offline within a few seconds.
8. **Given** a visitor who is not signed in, **When** they attempt to access any
   server, channel, message, DM, or call functionality, **Then** access is denied
   and they are directed to sign in.

---

### User Story 2 - Create and join servers (Priority: P1)

A signed-in user creates a named server (with an optional image) and becomes its
owner. The owner generates an invite link; another user opens it and joins. Every
member sees the server's member list with each member's online status. The owner
can rename the server and remove members.

**Why this priority**: Servers are the containers for all channels, messages, and
calls. Membership and the member sidebar are prerequisites for any group
communication.

**Independent Test**: Create a server, generate an invite link, join with a
second account, confirm both appear in the member sidebar with correct online
status, rename the server as owner, and remove the second member.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **When** they create a server with a name (and
   optional image), **Then** the server is created and they are its owner.
2. **Given** a server owner, **When** they generate an invite link, **Then** a
   shareable link is produced that lets others join the server.
3. **Given** a valid invite link, **When** a signed-in non-member opens it,
   **Then** they become a member of that server.
4. **Given** a member is viewing a server, **When** the member sidebar is
   displayed, **Then** it lists all members with each member's current online
   status.
5. **Given** a server owner, **When** they rename the server, **Then** all
   members see the new name.
6. **Given** a server owner, **When** they remove a member, **Then** that member
   loses access to the server and no longer appears in the sidebar.
7. **Given** a non-owner member, **When** they attempt to rename the server or
   remove a member, **Then** the action is denied.

---

### User Story 3 - Manage channels (Priority: P1)

Every new server starts with a default "general" text channel. All members can
see every channel. The owner can create, rename, and delete text channels and
voice channels. Deleting a text channel removes its messages.

**Why this priority**: Channels are where messaging and calls happen. A default
channel and owner-managed channel structure are required before messaging can be
delivered.

**Independent Test**: Confirm a new server has a "general" text channel, create a
new text channel and a voice channel as owner, rename one, delete one and confirm
its messages are gone, and confirm a non-owner member cannot create/rename/delete
channels.

**Acceptance Scenarios**:

1. **Given** a newly created server, **When** it is opened, **Then** it contains a
   default text channel named "general".
2. **Given** a server owner, **When** they create a text or voice channel with a
   name, **Then** the channel appears in the channel list for all members.
3. **Given** a server owner, **When** they rename a channel, **Then** all members
   see the new name.
4. **Given** a server owner, **When** they delete a text channel, **Then** the
   channel and all of its messages are removed for all members.
5. **Given** any member, **When** they view the server, **Then** they can see all
   text and voice channels.
6. **Given** a non-owner member, **When** they attempt to create, rename, or
   delete a channel, **Then** the action is denied.

---

### User Story 4 - Real-time text messaging (Priority: P1)

Inside a text channel, members send messages that appear for everyone in real
time without refreshing. Each message shows the author's name and avatar, a
timestamp, and content. Authors can edit and delete their own messages, and edits
are marked. History loads newest-first with infinite scroll. Typing indicators
show when someone is composing.

**Why this priority**: This is the core value of the product — real-time chat.
Combined with Stories 1–3 it forms the minimum usable application.

**Independent Test**: In a channel, send a message from account A and confirm it
appears for account B without refreshing; edit and delete it as A and confirm B
sees the change and the "edited" marker; scroll up to load older history; and
confirm B sees a typing indicator while A composes.

**Acceptance Scenarios**:

1. **Given** a member viewing a text channel, **When** they send a message,
   **Then** it appears for all members of that channel in real time without a
   manual refresh.
2. **Given** a message, **When** it is displayed, **Then** it shows the author's
   display name, avatar, a timestamp, and the message content.
3. **Given** a message the current user authored, **When** they edit it, **Then**
   the updated content is shown to all members and marked as edited.
4. **Given** a message the current user authored, **When** they delete it,
   **Then** it is removed for all members.
5. **Given** a message authored by someone else, **When** the current user views
   it, **Then** they cannot edit or delete it — unless the current user is the
   server's owner, in which case they may delete (but not edit) it for
   moderation purposes.
6. **Given** a channel with more history than fits on screen, **When** the user
   scrolls toward older messages, **Then** older messages load incrementally,
   newest-first.
7. **Given** a member is composing a message, **When** they are typing, **Then**
   other members viewing the channel see a typing indicator identifying them.

---

### User Story 5 - Direct messages (Priority: P2)

A user opens a private 1-on-1 conversation with another user who shares at least
one server with them. DMs behave like channels: real-time delivery, edit, and
delete.

**Why this priority**: Private conversations are a major part of the experience
but depend on the messaging and membership foundations from P1 stories.

**Independent Test**: From account A, open a DM with account B (a shared-server
member), exchange messages in real time, edit and delete a message, and confirm
account A cannot start a DM with a user who shares no server.

**Acceptance Scenarios**:

1. **Given** two users who share a server, **When** one opens a DM with the
   other, **Then** a private 1-on-1 conversation is available to both.
2. **Given** an open DM, **When** one participant sends a message, **Then** it
   appears for the other participant in real time without refreshing.
3. **Given** a DM message the current user authored, **When** they edit or delete
   it, **Then** the other participant sees the change (edits marked as edited).
4. **Given** two users who share no server, **When** one attempts to open a DM
   with the other, **Then** the action is not available.

---

### User Story 6 - Voice and video calls in voice channels (Priority: P2)

A member joins a voice channel, starting or joining a live call with everyone
currently connected to that channel (at least 2, target up to 4 participants).
Participants can toggle microphone and camera, see each other's video tiles, see
who is speaking and who is muted, and leave the call. The channel list shows who
is currently connected to each voice channel.

**Why this priority**: Live audio/video is a headline capability but is the most
complex and builds on servers, channels, and membership from P1.

**Independent Test**: Join a voice channel from account A, join the same channel
from account B, confirm both see each other's tiles and that the channel list
shows both as connected, toggle mic/camera and confirm the other sees the muted
and speaking indicators change, then leave and confirm the channel list updates.

**Acceptance Scenarios**:

1. **Given** a member viewing a voice channel, **When** they join it, **Then**
   they enter a live call with anyone already connected to that channel.
2. **Given** a live call with fewer than the maximum participants, **When**
   another member joins the same voice channel, **Then** they are added to the
   call and all participants see each other's video tiles.
3. **Given** a participant in a call, **When** they toggle their microphone or
   camera, **Then** other participants see the corresponding muted / video state.
4. **Given** a participant is speaking, **When** their audio is active, **Then**
   other participants see a speaking indicator for them.
5. **Given** a participant in a call, **When** they leave, **Then** they are
   removed from the call and the channel's connected-members list updates for
   everyone.
6. **Given** any member viewing the channel list, **When** members are connected
   to a voice channel, **Then** the list shows who is currently connected to that
   channel.

---

### User Story 7 - 1-on-1 video calls from a DM (Priority: P3)

From within a direct-message conversation, a user starts a 1-on-1 video call with
the other participant.

**Why this priority**: A convenience path that reuses the calling capability from
Story 6 and the DM capability from Story 5; valuable but not required for the core
experience.

**Independent Test**: From an open DM between accounts A and B, start a video call
from A, confirm B can join, exchange audio/video with mic/camera toggles, and end
the call.

**Acceptance Scenarios**:

1. **Given** an open DM, **When** one participant starts a video call, **Then**
   the other participant can join a 1-on-1 call.
2. **Given** a 1-on-1 DM call, **When** a participant toggles microphone or
   camera or leaves, **Then** the other participant sees the corresponding change.

---

### Edge Cases

- **Invite link to a full/renamed/deleted server**: Opening an invalid or revoked
  invite shows a clear error and does not grant access.
- **Removed member**: A member removed while actively viewing a server loses
  access promptly and is returned to a safe state (e.g., their server list).
- **Voice channel at capacity**: A member attempting to join a voice channel that
  already holds the maximum participants is told the channel is full and is not
  added.
- **Editing/deleting an already-deleted message**: The action fails gracefully
  without error to other members.
- **Message exceeding the length limit**: The composer rejects submission and
  shows a clear error before the message is sent; no partial message is stored.
- **Deleting a channel that members are actively viewing**: Viewers are moved out
  of the deleted channel and see it disappear from the channel list.
- **Deleting a voice channel with an active call**: Participants are removed from
  the call and the channel disappears for everyone.
- **Two users opening a DM with each other simultaneously**: They converge on a
  single shared conversation, not two duplicates.
- **Denied camera/microphone permission**: The user can still join a call in a
  limited state (e.g., audio-only or view-only) and is told which device is
  unavailable.
- **Same user signed in from two places**: Presence reflects online while at
  least one session is active.

## Requirements *(mandatory)*

### Functional Requirements

**Accounts, identity, and presence**

- **FR-001**: System MUST allow a visitor to create an account and sign in.
- **FR-002**: Each user MUST have a display name and an avatar; if the user does
  not upload an avatar during signup, the system MUST assign an
  auto-generated default avatar, which the user MAY replace at any time.
- **FR-003**: System MUST show each user's online/offline status to others who
  can see them, and update it in near real time as sessions start and end.
- **FR-004**: System MUST restrict all application functionality (servers,
  channels, messages, DMs, calls) to authenticated users.

**Servers and membership**

- **FR-005**: A signed-in user MUST be able to create a server with a name and an
  optional image, becoming that server's owner.
- **FR-006**: A server owner MUST be able to generate an invite link that lets
  other signed-in users join the server.
- **FR-007**: A signed-in user MUST be able to join a server via a valid invite
  link and become a member.
- **FR-008**: System MUST display, within a server, a sidebar listing all members
  with each member's current online status.
- **FR-009**: A server owner MUST be able to rename the server, visible to all
  members.
- **FR-010**: A server owner MUST be able to remove a member, revoking that
  member's access to the server.
- **FR-011**: System MUST prevent non-owner members from renaming the server,
  removing members, or managing channels.

**Channels**

- **FR-012**: System MUST create a default text channel named "general" for every
  new server.
- **FR-013**: All members MUST be able to see all text and voice channels in a
  server.
- **FR-014**: A server owner MUST be able to create text channels and voice
  channels with names.
- **FR-015**: A server owner MUST be able to rename and delete text and voice
  channels.
- **FR-016**: Deleting a text channel MUST remove all of its messages.

**Text messaging**

- **FR-017**: A member MUST be able to send text messages in a text channel.
  Message content MUST NOT exceed 4,000 characters; longer input MUST be
  rejected with a clear error before sending.
- **FR-018**: New messages MUST appear for all members of the channel in real
  time, without a manual refresh.
- **FR-019**: Each message MUST display the author's display name, avatar, a
  timestamp, and its content.
- **FR-020**: An author MUST be able to edit and delete their own messages;
  members MUST NOT be able to edit or delete messages they did not author,
  except that a server owner MUST be able to delete (but not edit) any message
  posted in their server's channels, for moderation purposes.
- **FR-021**: Edited messages MUST be visibly marked as edited.
- **FR-022**: Channel history MUST load newest-first and support incremental
  loading of older messages via infinite scroll.
- **FR-023**: System MUST show a typing indicator to other viewers when a member
  is composing a message in a channel.

**Direct messages**

- **FR-024**: A user MUST be able to open a 1-on-1 DM conversation with another
  user with whom they share at least one server.
- **FR-025**: DM conversations MUST support real-time delivery, editing, and
  deletion of messages, consistent with channel messaging (edits marked).
- **FR-026**: System MUST prevent starting a DM with a user who shares no server
  with the initiator.

**Voice and video calls**

- **FR-027**: A member MUST be able to join a voice channel, entering a live call
  with the members currently connected to that channel.
- **FR-028**: A voice-channel call MUST support at least 2 and target up to 4
  concurrent participants.
- **FR-029**: Participants MUST be able to toggle their microphone and camera.
- **FR-030**: Participants MUST see each other's video tiles and indicators for
  who is currently speaking and who is muted.
- **FR-031**: A participant MUST be able to leave a call.
- **FR-032**: The channel list MUST show who is currently connected to each voice
  channel, updating as members join and leave.
- **FR-033**: A user MUST be able to start a 1-on-1 video call from within a DM,
  and the other participant MUST be able to join it.

### Key Entities *(include if feature involves data)*

- **User**: A registered person. Key attributes: display name, avatar,
  credentials, online/offline status.
- **Server**: A named community with an optional image and exactly one owner.
  Contains members and channels.
- **Membership**: The relationship linking a user to a server (with the special
  owner role for the creator).
- **Invite**: A shareable link that grants membership to a server.
- **Channel**: A communication space within a server; either a text channel or a
  voice channel, with a name.
- **Message**: Content authored by a user in a text channel or DM. Key
  attributes: author, timestamp, content, edited state.
- **Direct Conversation**: A private 1-on-1 message space between two users who
  share a server.
- **Call**: A live audio/video session tied to a voice channel or a DM, with a
  set of current participants and their microphone/camera/speaking state.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new user can go from the sign-up screen to sending their first
  message in a channel in under 3 minutes.
- **SC-002**: A message sent in a channel appears for all other viewing members
  within 1 second under normal conditions.
- **SC-003**: A user's online/offline status change is reflected for other users
  within 5 seconds.
- **SC-004**: A typing indicator appears for other viewers within 1 second of a
  member beginning to type and clears within a few seconds of them stopping.
- **SC-005**: A member can join a voice-channel call and see/hear at least one
  other participant within 10 seconds of joining.
- **SC-006**: Voice/video calls support 4 concurrent participants each able to
  send and receive audio and video.
- **SC-007**: Loading a screen's worth of older channel history via infinite
  scroll completes within 2 seconds under normal conditions.
- **SC-008**: 95% of first-time users can create a server, invite another user,
  and exchange a message without external help.
- **SC-009**: Actions restricted to owners (rename server, remove member, manage
  channels) are never successfully performed by non-owner members.

## Assumptions

- **Authentication method**: Standard email/password (or an equivalent
  signed-in-session model) is acceptable; specific providers are a
  planning-phase decision.
- **Invite links**: An invite link is reusable and does not expire in v1; the
  owner does not need per-use approval. Fine-grained invite controls (expiry,
  usage caps) are out of scope.
- **Server ownership**: A server has exactly one owner (its creator). Ownership
  transfer and owner-initiated deletion of an entire server are not required in
  v1.
- **Messaging scope**: Messages are text only in v1 (attachments, reactions,
  threads, and search are explicitly out of scope).
- **DM eligibility**: "Sharing a server" is the sole gate for starting a DM;
  blocking/privacy controls are out of scope for v1.
- **Call capacity**: "At least 2, target up to 4" is treated as a hard cap of 4
  participants per call for v1.
- **Presence model**: A user is "online" whenever they have at least one active
  session and "offline" otherwise.
- **Message ordering/timestamps**: Timestamps reflect server-recorded send time
  and are used to order history.
- **Platform**: Web application on modern desktop browsers; mobile apps are out of
  scope for v1.

## Out of Scope (v1)

- Message attachments / file uploads
- Message reactions
- Threads
- Roles and permissions beyond owner vs. member
- Screen sharing
- Native mobile apps
- Message search

## Review & Acceptance Checklist

*Re-reviewed 2026-07-14 against the updated content of this spec (User Story 1
gained scenarios 4 and 7 covering presence-on-signin and blocked unauthenticated
access; the Assumptions wording no longer hints at an implementation approach).*

### Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

### Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

### Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

### Outstanding Items

None. All 16 items are met as of this review.
