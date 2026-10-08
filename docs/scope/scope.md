# Scope: Task Management System

You are adding role based Task Management to the Human Resource Management System. It works across the web application and the mobile application through one shared backend.

**Build approach:** Tracer Bullet (build the complete slice from database to API to both frontends).
**Workflow:** Beta (verify behavior, then add regression tests).

_These steps are recommendations to keep your build orderly. You decide when each piece is done._

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| 1 | Task Database Model and Migration | Phase 1 Backend | completed |
| 2 | Backend Task API and Role Validation Guards | Phase 1 Backend | completed |
| 3 | Web Task List and Filter View | Phase 2 Web | completed |
| 4 | Web Create and Edit Task Modal | Phase 2 Web | completed |
| 5 | Web Task Details, Status Flow, and Comments | Phase 2 Web | completed |
| 6 | Mobile API Service and Type Sync | Phase 3 Mobile | completed |
| 7 | Mobile Task List, Filter, and Detail Sheet | Phase 3 Mobile | completed |
| 8 | Mobile Create Task Modal and Assignee Hierarchy | Phase 3 Mobile | completed |

## Phase 1 Backend: Data Model and API

### 1. Task Database Model and Migration · completed
Extend the Prisma schema with the new Task fields, soft delete flag, comments array, attachments, and relations.
**Done when:** the Prisma schema compiles, migrations run clean against MySQL, and the Prisma client is generated.
- [x] Design it (spec): `/architect task data model`
- [x] Build it: `/develop task data model`
- [x] Verify it: `/check verify task data model`
- [x] Test it: `/test task data model`

### 2. Backend Task API and Role Validation Guards · completed
Provide complete endpoints for listing, creating, reading, updating, soft deleting, changing status, and commenting. Enforce the strict hierarchy rules in middleware.
**Done when:** super admin, hr, department manager, and employee can only perform permitted actions, and illegal assignments return a clear error.
- [x] Design it (spec): `/architect backend task api`
- [x] Build it: `/develop backend task api`
- [x] Verify it: `/check verify backend task api`
- [x] Test it: `/test backend task api`

## Phase 2 Web: Web Application

### 3. Web Task List and Filter View · completed
Display tasks matching existing UI components, with search, status filters, priority filters, and department filters.
**Done when:** users see tasks according to their role with deadline warning badges when within 24 hours.
- [x] Design it (spec): `/architect web task list`
- [x] Build it: `/develop web task list`
- [x] Verify it: `/check verify web task list`
- [x] Test it: `/test web task list`

### 4. Web Create and Edit Task Modal · completed
Form allowing allowed roles to create tasks. The assignee dropdown displays only permitted candidates.
**Done when:** super admin can assign to anyone below them, hr to department manager and employee, department manager to own department employees, and employees have no create button.
- [x] Design it (spec): `/architect web create task modal`
- [x] Build it: `/develop web create task modal`
- [x] Verify it: `/check verify web create task modal`
- [x] Test it: `/test web create task modal`

### 5. Web Task Details, Status Flow, and Comments · completed
Modal or view showing task details, file attachments, comment thread, and status stepper following the defined forward progression.
**Done when:** employee can only advance status on assigned tasks, while leadership can move backward if needed.
- [x] Design it (spec): `/architect web task details`
- [x] Build it: `/develop web task details`
- [x] Verify it: `/check verify web task details`
- [x] Test it: `/test web task details`

## Phase 3 Mobile: Expo React Native App

### 6. Mobile API Service and Type Sync · completed
Connect `D:\Work\CMK-APP` to the task endpoints with proper error handling and fallback cache.
**Done when:** mobile app makes authenticated task requests using the stored token and receives matching typed data.
- [x] Design it (spec): `/architect mobile task api`
- [x] Build it: `/develop mobile task api`
- [x] Verify it: `/check verify mobile task api`
- [x] Test it: `/test mobile task api`

### 7. Mobile Task List, Filter, and Detail Sheet · completed
Show task list and task detail sheets on the mobile home screen or task tab with NativeWind styling and status progression.
**Done when:** mobile users see their tasks, 24 hour warning badges, status updates, and comments.
- [x] Design it (spec): `/architect mobile task list`
- [x] Build it: `/develop mobile task list`
- [x] Verify it: `/check verify mobile task list`
- [x] Test it: `/test mobile task list`

### 8. Mobile Create Task Modal and Assignee Hierarchy · completed
Update mobile CreateTaskModal to respect role restrictions and assignee filtering rules.
**Done when:** employee users cannot open the create modal, and managers only see valid assignee candidates.
- [x] Design it (spec): `/architect mobile create task modal`
- [x] Build it: `/develop mobile create task modal`
- [x] Verify it: `/check verify mobile create task modal`
- [x] Test it: `/test mobile create task modal`
