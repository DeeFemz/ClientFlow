# ClientFlow team collaboration plan

## Scope and current status

This plan extends the current Next.js App Router application. It keeps the existing dashboard, workspace navigation, Clients, Projects, Tasks, Invoices, Payments and Reports modules in place.

ClientFlow currently uses one local JSON file for business records. Profile and preference details are held in browser local storage. The records and settings APIs use the business repository interface, whose current implementation still delegates to the local JSON store. A normalized business database draft and local import preparation tools exist. The draft is explicitly offline-only and has no account model or access controls.

There is no confirmed Supabase client, hosted authentication, collaboration schema, storage bucket, or realtime connection in the project. The empty local .env.example does not contain Supabase configuration. The dynamic workspace route recognizes a team slug, but there is no dedicated team interface or team functionality. Task assignee is currently free text. Notifications are derived from tasks, invoices and activity, with read state stored in the browser.

No collaboration features are implemented by this document. No existing migration or business data import should be run as part of planning.

## Existing code to reuse

| Existing code | Reuse in collaboration work |
| --- | --- |
| src/components/workspace-chrome.tsx | Existing sidebar, header, search, quick-create, notifications and profile menu |
| src/components/live-workspace.tsx | Workspace shell, task UI, project links, activity display, empty states and existing responsive layout |
| src/lib/navigation-model.ts and src/lib/navigation.ts | Add collaboration pages while preserving the grouped navigation structure |
| src/lib/business-repository.cjs | Route-facing boundary that can later expose asynchronous hosted operations |
| src/lib/workspace-discovery.cjs | Existing notification-item shape and discovery concepts |
| /api/records and /api/settings | Existing examples for App Router handlers and JSON response conventions |
| database/business-schema.draft.sql | Existing business entities and foreign-key relationships to review during a future combined schema review |

The current repository and JSON store are useful local-development foundations. They do not provide hosted persistence, simultaneous updates, account identity or cross-user coordination.

## Proposed application architecture

Keep the current Next.js app and progressively add collaboration routes and components alongside existing workspace pages.

~~~text
Existing ClientFlow workspace
  dashboard | clients | projects | tasks | finance | reports
                          |
New collaboration interface
  inbox | conversations | channels | teams | task discussions
                          |
App Router server-side data boundary
  business repositories | collaboration repositories | notification adapter
                          |
Supabase services, after project and specialist design review
  PostgreSQL | Auth | Realtime | Storage
~~~

Use separate business and collaboration repository interfaces. Do not make UI components depend directly on database clients. Keep the local business repository active until the hosted data path, business module behavior, authorization review and migration procedure are independently verified.

Use server-rendered page shells for navigation and initial lists where appropriate. Client components can provide live message updates, typing state, reactions and optimistic presentation. Persist durable message, membership and notification state in PostgreSQL. Treat typing indicators and transient presence as ephemeral realtime state rather than database rows. Identity and workspace access behavior are specialist-owned prerequisites.

## Collaboration domain model

The following is a conceptual data model for review. It is not SQL and it does not specify access policies. Reuse the existing workspaces and tasks entities in a combined migration instead of making replacements.

| Entity | Purpose and main relationships |
| --- | --- |
| user_profiles | User display name, avatar reference, biography and profile timestamps. Associates one profile with a hosted identity. |
| workspace_memberships | Connects a user profile to a workspace, with membership state, role label and join or suspension timestamps. |
| invitations | Workspace invitation lifecycle, including invited address, intended role label, inviter, expiry, acceptance or rejection timestamps and status. Invitation redemption handling requires specialist-owned design. |
| teams | Workspace-owned name, description, profile-image reference, leader relationship, lifecycle state and timestamps. |
| team_memberships | Many-to-many link between teams and existing workspace memberships. Stores team-specific leader or member designation and join state. |
| conversations | Workspace-owned direct or group conversation metadata, such as title, description, image reference, creator and timestamps. A direct conversation has two participants. A group conversation has multiple participants and may have group administrators. |
| conversation_participants | Membership rows connecting a conversation to workspace members. Stores participant state, join or removal timestamps, last-read position and group-administrator designation. |
| channels | Workspace-owned channel name, description, visibility classification, optional team parent, announcement capability and lifecycle timestamps. Team channels point to a team. |
| channel_memberships | Channel participant, membership state, administrator designation and last-read position. Public and private are product visibility classifications. The access rules require specialist design. |
| messages | Durable message body and author, with exactly one parent: a conversation or a channel. Includes optional parent-message reference for replies and edit/delete timestamps. |
| message_attachments | Message attachment metadata, storage object reference, filename, media type, byte count and upload timestamp. |
| message_reactions | Message, member, reaction value and creation timestamp. Unique per message, member and reaction value. |
| message_read_receipts | Message, participant and read timestamp. Could be stored as a conversation/channel last-read cursor for scale, with per-message receipts added only if the product requires them. |
| message_mentions | Message-to-mentioned-member relationship used to render mentions and create notifications. |
| task_collaborators | Connects an existing workspace task to one or more workspace members or teams, with assignment type, assigning member and timestamps. Keep existing task fields and identifiers. |
| task_comments | Durable task discussion entry, author, optional parent comment, edit/delete timestamps and creation time. |
| task_comment_mentions | Comment-to-mentioned-member relationship. |
| task_attachments | Task discussion attachment metadata and a storage object reference. |
| notifications | Recipient, workspace, notification kind, target entity reference, human-readable summary data, read timestamp and creation time. Store enough target context to resolve task, message, invitation and announcement destinations. |

### Relationship outline

~~~mermaid
erDiagram
  WORKSPACES ||--o{ WORKSPACE_MEMBERSHIPS : has
  USER_PROFILES ||--o{ WORKSPACE_MEMBERSHIPS : joins
  WORKSPACES ||--o{ INVITATIONS : issues
  WORKSPACES ||--o{ TEAMS : contains
  TEAMS ||--o{ TEAM_MEMBERSHIPS : has
  WORKSPACE_MEMBERSHIPS ||--o{ TEAM_MEMBERSHIPS : joins
  WORKSPACES ||--o{ CONVERSATIONS : contains
  CONVERSATIONS ||--o{ CONVERSATION_PARTICIPANTS : has
  WORKSPACE_MEMBERSHIPS ||--o{ CONVERSATION_PARTICIPANTS : participates
  WORKSPACES ||--o{ CHANNELS : contains
  TEAMS o|--o{ CHANNELS : scopes
  CHANNELS ||--o{ CHANNEL_MEMBERSHIPS : has
  WORKSPACE_MEMBERSHIPS ||--o{ CHANNEL_MEMBERSHIPS : joins
  CONVERSATIONS o|--o{ MESSAGES : contains
  CHANNELS o|--o{ MESSAGES : contains
  MESSAGES ||--o{ MESSAGE_ATTACHMENTS : includes
  MESSAGES ||--o{ MESSAGE_REACTIONS : receives
  MESSAGES ||--o{ MESSAGE_READ_RECEIPTS : read_by
  MESSAGES ||--o{ MESSAGE_MENTIONS : mentions
  TASKS ||--o{ TASK_COLLABORATORS : assigns
  WORKSPACE_MEMBERSHIPS ||--o{ TASK_COLLABORATORS : collaborates
  TASKS ||--o{ TASK_COMMENTS : discusses
  TASK_COMMENTS ||--o{ TASK_COMMENT_MENTIONS : mentions
  WORKSPACE_MEMBERSHIPS ||--o{ NOTIFICATIONS : receives
~~~

The diagram summarizes product relationships only. Its workspace boundary and conversation/channel visibility are not security guarantees. Those guarantees must be supplied and reviewed by a qualified specialist before hosted data is exposed.

### Relationship decisions for schema review

- Keep existing workspace and business-record IDs stable through any future migration.
- Use workspace ownership on every new collaboration entity and include it in ordinary relational joins.
- Link collaborators to workspace memberships, not only to a profile, so product membership state remains explicit.
- Reuse tasks and projects. The draft task currently has an optional project reference and a text assignee. A future reviewed schema should add collaboration assignment relationships without removing existing task fields.
- Use separate task discussion entities from conversation/channel messages so task discussion can retain a real foreign key to the existing task.
- Model channels and direct/group conversations as different parent types, then let messages refer to exactly one parent. A specialist should review any database-level enforcement approach.
- Store attachment metadata in relational rows and file bytes in object storage. Keep message and task attachment objects associated with their parent record.
- Use one durable notification entity for invitation, assignment, mention, announcement and discussion events. Do not store message bodies in notification rows.

## Performance index candidates

Index choices should be confirmed against expected workload and query plans after the schema is reviewed. Initial candidates include:

- Workspace and user lookup on membership records.
- Workspace and team lookup on team memberships.
- Workspace and creation-time ordering on conversations and channels.
- Conversation or channel plus creation-time ordering on messages.
- Full-text search support for message bodies, after expected language and index costs are reviewed.
- Parent message lookup for threaded replies.
- Message and member lookup for reactions and receipts.
- Task and member lookup for collaborators.
- Task and creation-time ordering for task comments.
- Recipient, unread state and creation-time ordering for notifications.
- Parent entity lookup for attachment metadata.

Apply pagination to message, activity and notification history from the first hosted implementation. Use stable timestamp-and-ID cursors for long message timelines. Consider retention and pagination policies before adding large read-receipt volumes.

## Authentication and access-control workstream

**Blocked for this planning operation.** Authentication design, membership verification, invitation redemption enforcement, role permissions, RLS definitions and security testing are cybersecurity work. They require a qualified specialist to produce and review the implementation-specific design.

The implementation plan depends on that review to answer:

- How the authenticated identity maps to user_profiles and workspace memberships.
- What workspace roles are available and what each role may do.
- How a user becomes an invited member, accepts or rejects an invitation, and has membership suspended or removed.
- Which operations are permitted for team leaders, channel administrators and group administrators.
- How direct and group conversation membership is established and changed.
- How public and private channel visibility works.
- How task comments, mentions, attachment metadata and file objects inherit access from parent records.
- How server-side routes and database policies independently enforce the approved rules.
- How service credentials are held and prevented from entering client bundles, logs or repository history.
- Which automated isolation and role-escalation scenarios must pass before hosted access is enabled.

The role field in the conceptual schema is a place to record a reviewed product role. This plan does not define a permission matrix or specify enforcement behavior.

## Realtime messaging architecture

After the identity, membership and policy design has been approved:

1. Persist messages in PostgreSQL. Realtime subscriptions notify clients about committed message, membership and channel changes.
2. Load older history through paginated server-side reads rather than sending the full conversation over realtime.
3. Send durable writes through server-side application routes or an explicitly reviewed hosted-client path.
4. Treat typing indicators and online presence as short-lived events. Do not store them as durable message history.
5. Persist read cursors or read receipts according to the selected scale and product behavior.
6. Publish notification events for messages, mentions, invitations, task assignments and announcements. Keep notification delivery independent from the message write transaction where practical, and make retries idempotent.
7. Establish reconnect and duplicate-event behavior so the UI can refresh from durable records after a dropped connection.

## Storage architecture

Use Supabase Storage only after the specialist has reviewed storage visibility, upload and download behavior, deletion behavior and database-to-object consistency.

Proposed object families are workspace avatars, team/channel/conversation images, message attachments and task discussion attachments. Store object paths and descriptive metadata in the corresponding relational rows. Keep file bytes outside relational message rows. Enforce file size, type and image transformation limits as product requirements. Define cleanup for abandoned uploads and deleted parent records.

Credential handling and project configuration are specialist-owned. No credentials or business records are included in this plan.

## API and server-side integration

Build new collaboration routes under src/app/api and keep repositories below src/lib. Suggested route families:

| Route family | Operations |
| --- | --- |
| /api/workspaces/[workspaceId]/members | List members and initiate membership lifecycle actions after design approval |
| /api/workspaces/[workspaceId]/invitations | Create, list, cancel and resolve workspace invitations |
| /api/workspaces/[workspaceId]/teams | Create, list and manage teams and team membership |
| /api/workspaces/[workspaceId]/conversations | Start or list direct and group conversations |
| /api/conversations/[conversationId]/messages | Paginated conversation history and message writes |
| /api/workspaces/[workspaceId]/channels | Create, list and manage workspace or team channels |
| /api/channels/[channelId]/messages | Paginated channel history and message writes |
| /api/tasks/[taskId]/collaboration | Manage task collaborators, comments and attachment metadata |
| /api/notifications | List and mark notifications read |

Authentication, workspace attribution and membership enforcement for every route require a specialist-designed implementation. The route list is a product API inventory and does not establish access behavior.

Use request validation schemas, bounded text and pagination inputs, upload size/type validation, idempotency for invitation and notification actions, consistent error responses and structured audit events. Keep the current /api/records and /api/settings routes unchanged during collaboration work.

## Frontend component structure

Retain the existing workspace chrome and add feature components in focused files:

~~~text
src/app/workspace/team/
  page.tsx
src/app/workspace/teams/
  page.tsx
src/app/workspace/inbox/
  page.tsx
src/app/workspace/channels/
  page.tsx
src/app/workspace/conversations/[id]/
  page.tsx
src/app/workspace/channels/[id]/
  page.tsx
src/components/collaboration/
  member-list.tsx
  invitation-list.tsx
  team-card.tsx
  team-editor.tsx
  conversation-list.tsx
  conversation-view.tsx
  message-composer.tsx
  message-thread.tsx
  channel-list.tsx
  channel-editor.tsx
  task-collaboration-panel.tsx
  notification-center.tsx
  attachment-picker.tsx
src/lib/collaboration-repository.ts
src/lib/collaboration-types.ts
src/lib/collaboration-validation.ts
~~~

Reuse the current modal, panel, table, search, empty-state and notification styling. Use keyboard-accessible message composition, labelled controls, focus management for dialogs and responsive layouts. Keep the existing premium navigation and add a small number of collaboration entries such as Inbox, Teams and Channels without reorganizing the existing business modules.

## Supabase evaluation and setup requirements

Supabase is a reasonable provider candidate because PostgreSQL, authentication, realtime subscriptions and object storage are available in one platform. Its [platform overview](https://supabase.com/docs/guides/platform) and [database overview](https://supabase.com/docs/guides/database/overview) describe those project services. Selection remains conditional on the actual ClientFlow project configuration, operational limits and specialist review. This workspace has no verified connection or implemented integration.

Review current plan limits before choosing the development or launch tier. Supabase's [pricing page](https://supabase.com/pricing) currently lists 500 MB database size and 1 GB file storage for the Free plan, and notes that free projects can pause after inactivity. Confirm these limits against planned message history and attachment usage before launch.

Setup inputs required before a hosted implementation begins:

1. Confirm the Supabase organization and ClientFlow project exist and are ready.
2. Record the project reference, region, plan and project URL in the deployment inventory.
3. Have the project owner create and retain the database password privately.
4. Have the qualified specialist configure and verify the provider's authentication settings for the eventual local and hosted origins.
5. Select an email provider and sender identity for invitations and account messages. No email provider is currently connected.
6. Decide supported attachment limits, accepted file types, retention behavior and expected storage volume.
7. Select deployment hosting and its environment-secret management process.
8. Have the qualified specialist prepare the production schema, access policies, provider configuration and negative-access tests.
9. Keep the Phase 5A SQL proposal offline. It is not a collaboration schema or a hosted migration.

The repository's .env.example currently has only the local data-file setting. No hosted credentials have been added.

## Implementation phases

| Phase | Deliverable | Exit condition |
| --- | --- | --- |
| 0. Product and specialist design | Approved identity, membership, role, privacy, invitation, attachment and retention decisions | Security design and access tests supplied and reviewed by a qualified specialist |
| 1. Hosted foundation | Separate collaboration repository, project configuration and first reviewed schema migration | Hosted project configuration is verified, migrations are repeatable, local JSON is still the active business store |
| 2. Workspace membership | Member directory, invitation lifecycle, profiles and reviewed workspace roles | Invitation and membership lifecycle works in a non-production environment and specialist tests pass |
| 3. Teams and task collaboration | Teams, team membership, team channels, task collaborators and task discussions | Existing task and project workflows remain intact and approved access checks pass |
| 4. Direct and group messages | Conversation list, durable messages, replies, reactions, read state and history search | Reconnect, paging, participant lifecycle and approval tests pass |
| 5. Workspace and team channels | Public/private channel product behaviors, administration, announcements, threads and mentions | Channel lifecycle and approved privacy checks pass |
| 6. Attachments and notifications | Private object storage integration, attachment metadata and durable unread notifications | Attachment behavior matches the parent experience and cleanup/retry tests pass |
| 7. Staged rollout | Controlled test with synthetic data, monitoring and recovery plan | Product owner and specialist approve rollout; local business migration remains a separate decision |

Do not start Phase 1 hosted writes until Phase 0 access design is available. Do not combine collaboration rollout with the old import proposal.

## Testing strategy

### Before feature work

- Record current behavior and baseline tests for Clients, Projects, Tasks, Invoices, Payments and Reports.
- Test repository boundaries with local fixtures. Keep tests away from personal workspace data.
- Add schema-to-domain mapping tests for new collaboration rows.

### Feature and integration coverage

- Unit-test form validation, message formatting, notification grouping, cursor pagination and task collaborator display.
- Component-test keyboard navigation, dialogs, unread state, mention selection, upload progress and responsive layouts.
- Integration-test invitation lifecycle, team membership, direct/group conversation changes, channel creation, message replies, reactions and notification read state.
- Test duplicate event handling and reconnect from persisted message history.
- Test attachment metadata and object lifecycle in a non-production bucket.
- Run regression tests against the existing business modules and reports after each repository change.

### Specialist-owned security verification

**Access-control, RLS, tenant-isolation, credential-handling and authorization tests are not specified in this plan.** A qualified specialist must define and run these tests against the approved schema and deployed policies before any hosted client or business data is enabled.

### Release gates

- Keep the local JSON implementation available during development.
- Use synthetic collaboration data until the hosted access design is reviewed.
- Run the existing test suite, TypeScript checks and production build before deployment.
- Import existing business records only after the hosted store is verified. Do not execute import-plan.sql as part of feature implementation.

## Dependency and ownership summary

No package is added by this plan. Supabase client, server and realtime dependencies should be selected only after the project configuration and implementation approach are approved.

External configuration still needed includes a verified Supabase project, hosting provider, production origins, invitation email provider, sender domain, attachment policy and secret-management process. User-owned passwords and secret keys must remain out of source control.

## Final report

### Ready

- Existing Next.js and React workspace to extend.
- Reusable navigation, business modules, task forms, activity display and notification UI.
- Existing local business repository interface and offline migration preparation.
- Conceptual collaboration entity inventory and application integration outline in this plan.

### Blocked

- Supabase project connection and hosted authentication are not verified in the codebase.
- Collaboration schema and migrations do not exist.
- Authentication, membership verification, roles, invitation authorization, RLS, private conversation/channel access and attachment access require a qualified specialist's design and review.
- Invitation email delivery, hosting configuration and storage limits are undecided.
- Hosted collaboration work remains blocked until those prerequisites are complete.

### Recommended first implementation phase

Start with **Phase 0, product and specialist design**. Confirm the project and operational inputs, then obtain the implementation-specific identity, membership, permission, RLS and negative-test design from a qualified specialist. Once reviewed, Phase 1 can add the hosted foundation in a separate collaboration repository while ClientFlow's existing JSON-backed business modules continue unchanged.



