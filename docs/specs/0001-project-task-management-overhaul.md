# 0001 — Project & Task Management Overhaul

Status: In progress
Author: Kishan-Ramani (with Claude Code)
Date: 2026-10-12

## Implementation status

- ✅ **Phase 1 — Review workflow** (no migration): employees cap at `under_review`;
  creator is default reviewer; gated `reviewTask`; reviewer Approve/Request-Changes UI.
- ✅ **Phases 3 + 4 (partial) — Projects + multi-assignee** (needs migration): `Project`,
  `ProjectMember`, `TaskAssignee` tables; `Task.projectId`; project CRUD + members API;
  "Project / Group" + "Team Members" in the create-task modal; project filter + chips in
  the board. **Group completion model = Lead + members** (lead = primary assignee drives
  status; members collaborate via comments/attachments/subtasks). Creatable by Dept
  Manager (own dept) / HR / Super Admin.
- ✅ **Phase 2 — Notifications & reminders** (needs migration): persistent `Notification`
  model + `/api/notifications` (list, unread-count, mark-read, mark-all-read); real-time
  `notification:new` over Socket.io to a per-user room; task events create notifications
  (assigned, review-requested, approved, changes-requested); hourly **deadline reminder**
  scanner (`task_due_soon`, deduped); working header bell with unread badge, dropdown,
  mark-read. Reuses the existing Expo push service for mobile delivery.
- ⏳ Not yet: relational comments/attachments (Phase 0), @mentions, activity timeline,
  pagination, a dedicated Projects management page.
- ✅ **Role-based task visibility**: `getTasks` + `getTaskById` now scope results —
  employees see only tasks they're on (lead or member), department managers see their
  department's tasks (plus their own), HR + Super Admin see all. Enforced server-side.
- Fixes: create-task deadline picker blocks past dates; Team Members list has a search
  box; `prisma.ts` now uses the validated `env.DATABASE_URL` (no more "env var not found"
  at runtime); added `backend/.env` so the Prisma CLI (`db push`) resolves the URL too.

## 1. Goal

Evolve the current flat, single-assignee task feature into a project-aware,
reviewable, collaborative system with persistent notifications — **without**
changing the existing role + department permission model.

Scope covers four areas, in priority order:

1. **Projects & grouping** — group tasks under a Project, with rollups.
2. **Review / approval workflow** — enforce a reviewer sign-off before completion.
3. **Notifications & reminders** — persistent, queryable, with deadline reminders.
4. **Collaboration** — multi-assignee, real attachments, @mentions, activity history.

Explicitly **out of scope**: switching assignment to the `reportingManagerId`
org chart (we keep role + department), recurring tasks, task dependencies,
time/effort tracking. These can be follow-up specs.

## 2. Current state (baseline)

- `Task` model is flat: one `assignedToId`, `comments`/`attachments` as JSON,
  relational `Subtask[]`. See [schema.prisma:484](../../backend/prisma/schema.prisma#L484).
- Status flow `todo → in_progress → under_review → completed → closed` is linear
  ([taskRbac.middleware.ts:5](../../backend/src/middleware/taskRbac.middleware.ts#L5)).
- Permissions are role + department
  ([taskRbac.middleware.ts:20](../../backend/src/middleware/taskRbac.middleware.ts#L20)).
- `reviewerId` / `reviewStatus` / `taskType` columns exist but are **not enforced**;
  `updateReviewStatus` has no real route and employees can self-advance to `completed`.
- Notifications are ephemeral: `console.log` + Socket.io only
  ([socket.service.ts:160](../../backend/src/services/socket.service.ts#L160)).
- Create modal **fakes** attachments as `/uploads/${f.name}`
  ([CreateTaskModal.tsx:133](../../src/components/modals/CreateTaskModal.tsx#L133)),
  though a real multer upload route exists
  ([task.routes.ts:22](../../backend/src/routes/task.routes.ts#L22)).
- `getTasks` loads all rows with no pagination
  ([task.service.ts:115](../../backend/src/services/task.service.ts#L115)).

## 3. Permission model (unchanged)

Assignment and status rules continue to use `normalizeRole` + department exactly
as in [taskRbac.middleware.ts](../../backend/src/middleware/taskRbac.middleware.ts).
New capabilities layer on top of the same tiers:

| Capability | super_admin | hr_manager | department_manager | employee |
|---|---|---|---|---|
| Create project | ✅ | ✅ | ✅ (own dept) | ❌ |
| Create/assign task | ✅ | ✅ (not super_admin) | ✅ (own dept employees) | ❌ |
| Advance status | ✅ any | ✅ any | ✅ any (own dept) | ✅ forward-only, assigned tasks |
| Submit for review (`under_review`) | ✅ | ✅ | ✅ | ✅ (assignee) |
| Approve / request changes | ✅ | ✅ | ✅ (own dept) | ❌ |
| Comment / attach | ✅ | ✅ | ✅ | ✅ (assigned tasks only) |

Key rule change: **an employee can no longer move a task to `completed` directly.**
The furthest an assignee advances is `under_review`; only a reviewer (manager/HR/admin
per existing assignment scope) approves it to `completed`.

## 4. Data model changes

New Prisma models and `Task` additions (all `companyId`-scoped, multi-tenant).

### 4.1 Project
```prisma
model Project {
  id          String   @id @default(uuid())
  companyId   String
  name        String   @db.VarChar(200)
  description String?  @db.Text
  status      String   @default("active") @db.VarChar(30) // active, on_hold, completed, archived
  color       String?  @db.VarChar(20)
  department  String?  @db.VarChar(100)
  ownerId     String   // Employee id
  startDate   DateTime?
  deadline    DateTime?
  isDeleted   Boolean  @default(false)
  createdById String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  company     Company   @relation(fields: [companyId], references: [id], onDelete: Cascade)
  tasks       Task[]
  members     ProjectMember[]

  @@index([companyId])
  @@index([ownerId])
  @@map("projects")
}

model ProjectMember {
  id         String  @id @default(uuid())
  projectId  String
  employeeId String
  role       String  @default("member") @db.VarChar(30) // owner, lead, member
  project    Project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@unique([projectId, employeeId])
  @@index([projectId])
  @@map("project_members")
}
```

### 4.2 Task additions
```prisma
// add to model Task
projectId   String?
project     Project?      @relation(fields: [projectId], references: [id], onDelete: SetNull)
assignees   TaskAssignee[]            // multi-assignee (assignedToId kept as primary/owner)
taskComments TaskComment[]            // relational, replaces JSON `comments`
taskAttachments TaskAttachment[]      // relational, replaces JSON `attachments`
activities  TaskActivity[]
// `reviewerId` and `reviewStatus` already exist — now enforced.
```
`assignedToId` is retained as the **primary assignee** for backward compatibility;
`TaskAssignee` adds collaborators.

### 4.3 Collaboration & audit tables
```prisma
model TaskAssignee {
  id         String   @id @default(uuid())
  taskId     String
  employeeId String
  task       Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)
  @@unique([taskId, employeeId])
  @@index([taskId])
  @@map("task_assignees")
}

model TaskComment {
  id        String   @id @default(uuid())
  taskId    String
  userId    String
  message   String   @db.Text
  mentions  Json?    // array of userId mentioned
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  task      Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)
  @@index([taskId])
  @@map("task_comments")
}

model TaskAttachment {
  id         String   @id @default(uuid())
  taskId     String
  url        String   @db.VarChar(500)
  fileName   String?  @db.VarChar(255)
  fileSize   Int?
  uploadedBy String?
  createdAt  DateTime @default(now())
  task       Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)
  @@index([taskId])
  @@map("task_attachments")
}

model TaskActivity {
  id        String   @id @default(uuid())
  taskId    String
  actorId   String?
  type      String   @db.VarChar(50) // created, status_changed, assigned, commented, approved, changes_requested, attachment_added
  detail    Json?    // { from, to, ... }
  createdAt DateTime @default(now())
  task      Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)
  @@index([taskId])
  @@map("task_activities")
}
```

### 4.4 Notifications
```prisma
model Notification {
  id         String   @id @default(uuid())
  companyId  String
  userId     String   // recipient User id
  type       String   @db.VarChar(50) // task_assigned, task_review_requested, task_approved, task_changes_requested, task_due_soon, mention
  title      String   @db.VarChar(200)
  body       String?  @db.Text
  entityType String?  @db.VarChar(50) // task, project
  entityId   String?
  isRead     Boolean  @default(false)
  createdAt  DateTime @default(now())
  @@index([companyId, userId, isRead])
  @@map("notifications")
}
```

### 4.5 Migration / backfill notes
- Add new columns/tables via `npm run db:push` (dev) then a named migration for prod.
- **Backfill**: one-time script to migrate existing `Task.comments` JSON →
  `TaskComment` rows and `Task.attachments` JSON → `TaskAttachment` rows.
  Keep the JSON columns readable during a transition window; `formatTask` reads the
  relational tables first and falls back to JSON until backfill is confirmed.
- `TaskAssignee` seeded from each task's current `assignedToId`.

## 5. API changes

Preserve all existing routes and response shapes (`formatTask` output stays
backward compatible — `comments`/`attachments` arrays still returned, now sourced
from the relational tables).

### New routes
```
# Projects
GET    /api/projects
POST   /api/projects                 (requireTaskCreationPermission)
GET    /api/projects/:id             (includes task rollup counts)
PUT    /api/projects/:id
DELETE /api/projects/:id             (soft delete)
POST   /api/projects/:id/members
DELETE /api/projects/:id/members/:employeeId

# Review workflow
PATCH  /api/tasks/:id/review         { decision: 'approved' | 'changes_requested', note? }

# Collaboration
POST   /api/tasks/:id/assignees      { employeeIds: [] }
DELETE /api/tasks/:id/assignees/:employeeId
GET    /api/tasks/:id/activity

# Notifications
GET    /api/notifications            (?unread=true, paginated)
PATCH  /api/notifications/:id/read
PATCH  /api/notifications/read-all
```

### Changed behavior
- `POST /api/tasks` and `PUT /api/tasks/:id` accept optional `projectId` and
  `assigneeIds[]`.
- `PATCH /api/tasks/:id/status`: moving to `completed` is **rejected** for employees;
  they may only reach `under_review`. The existing `isStatusTransitionAllowed`
  gains a guard: non-reviewers cannot set `completed`/`closed` directly.
- `GET /api/tasks` gains `projectId` filter and `page`/`pageSize` pagination
  (default page size 50; returns `{ items, total, page, pageSize }` under a flag so
  current callers keep working — see §8 rollout).
- Every mutating task action writes a `TaskActivity` row and emits the relevant
  Socket event (reuse [socket.service.ts](../../backend/src/services/socket.service.ts)
  patterns) plus a `Notification` row for affected users.

## 6. Reminders (deadline notifications)

A lightweight scheduled job (node-cron in the backend process, or an interval
bootstrapped at server start) runs hourly:
- Finds tasks where `deadline` is within 24h and status not in
  `completed`/`closed`, with no `task_due_soon` notification already sent today.
- Creates `task_due_soon` notifications for all assignees + creator and emits a
  socket event. This replaces the purely client-side 24h badge
  ([TasksView.tsx:95](../../src/components/dashboards/TasksView.tsx#L95)) with a real one.

## 7. Frontend changes

- **Projects**: new `ProjectsView` + project selector; `TasksView` gains a project
  filter and optional "group by project" mode. Create/Edit task modal gets a
  Project dropdown and multi-select assignees.
- **Review workflow**: `TaskDetailModal` ([TaskDetailModal.tsx](../../src/components/modals/TaskDetailModal.tsx))
  shows Approve / Request Changes buttons for reviewers when status is
  `under_review`; employees see "Submit for Review" instead of "Complete".
- **Real attachments**: `CreateTaskModal` uploads via the existing multer route
  instead of faking URLs; show upload progress and real file names.
- **Notifications**: a bell in [Header.tsx](../../src/components/layout/Header.tsx)
  with unread count, dropdown list, mark-as-read; wired to the new socket events
  and `/api/notifications`.
- **Activity history**: a timeline tab in the task detail modal reading
  `/api/tasks/:id/activity`.
- **@mentions**: comment box autocompletes employees; mentions generate notifications.
- Context wiring in [HRMSContext.tsx](../../src/context/HRMSContext.tsx) and queries
  in [useHRMSQueries.ts](../../src/hooks/useHRMSQueries.ts).

## 8. Rollout plan (phased, review-friendly)

Each phase is independently shippable and leaves the app working.

- **Phase 0 — Foundations.** Add relational `TaskComment`/`TaskAttachment`/
  `TaskActivity` + backfill; `formatTask` reads relational-first with JSON fallback.
  No visible behavior change. *(De-risks everything after it.)*
- **Phase 1 — Review workflow.** Enforce reviewer gate on `completed`; add
  `/tasks/:id/review`; update detail modal. Smallest, highest-value correctness fix.
- **Phase 2 — Notifications + reminders.** `Notification` model, routes, header bell,
  hourly due-soon job.
- **Phase 3 — Projects.** Project models, routes, `ProjectsView`, task→project linking.
- **Phase 4 — Collaboration polish.** Multi-assignee, real attachments, @mentions,
  activity timeline, `getTasks` pagination.

## 9. Open questions / risks

1. **Attachment storage** — files currently go to a local `/uploads` dir via multer.
   Is local disk acceptable, or should Phase 4 move to object storage (S3-compatible)?
2. **Pagination compatibility** — changing `GET /api/tasks` to a paginated envelope
   could break existing callers. Proposal: gate behind a `?paginated=true` param and
   migrate the frontend, then flip the default later.
3. **JSON column retirement** — after backfill is verified in prod, drop
   `Task.comments` / `Task.attachments` in a later migration (not in this spec).
4. **Reviewer identity** — who is the default reviewer for a task: the creator
   (`assignedById`), the department manager, or explicitly chosen at creation? Current
   proposal: default to the creator, with an optional reviewer picker. Confirm.
5. **Socket service call style** — service calls `SocketService.emitTaskCreated`
   statically while methods are defined as instance methods; verify the static facade
   before extending (new emits should match whatever pattern actually works at runtime).

## 10. Testing

- Unit: `isStatusTransitionAllowed` new reviewer gate; `isAssignmentAllowed` unchanged.
- Integration: review approve/reject, notification creation on each mutation,
  backfill script idempotency, project rollups.
- Manual: each role walks the full lifecycle create → assign → submit → review →
  complete, verifying permissions and notifications.
