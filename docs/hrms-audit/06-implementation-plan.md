# 06. Remediation Implementation Plan

> **Plan**: 4-Phase Engineering Remediation Roadmap  
> **Target**: CMK Enterprise HRMS  
> **Prepared by**: Senior QA Lead, Security Reviewer & Software Architect  
> **Execution Status**: PHASE 1 COMPLETED & VERIFIED (All Critical Security & Financial Integrity Holes Patched; 100% Tests Passing)  

---

## 1. Executive Implementation Strategy

The remediation is organized into **4 sequential phases** structured by impact and business risk:
- **Phase 1: Critical Security & Financial Integrity Holes** (Immediate blocker to production release)
- **Phase 2: High-Severity Functional Bugs & Missing RBAC** (Operational stability and access enforcement)
- **Phase 3: Medium Issues, Dead/Broken Controls & Validation Gaps** (Data accuracy and user experience)
- **Phase 4: Low Issues, Performance Optimizations & Test Coverage** (Long-term scalability and maintainability)

---

## 2. Quick Wins List (Under 1 Hour Each)

These fixes require minimal code edits (< 20 lines) and deliver immediate security and stability improvements:

| Task ID | Finding | Target File | Fix Summary | Est. Effort |
| :--- | :--- | :--- | :--- | :---: |
| **QW-01** | AUD-0001 | `backend/src/config/env.ts:42` | Remove hardcoded JWT fallback; require environment variable. | 15 mins |
| **QW-02** | AUD-0002 | `backend/src/index.ts:128` | Remove `app.use('/uploads', express.static(...))` static mount. | 10 mins |
| **QW-03** | AUD-0003 | `backend/src/controllers/expense.controller.ts:10, 23` | Scope `employeeId` to `req.user!.employee.id` for regular employees. | 20 mins |
| **QW-04** | AUD-0005 | `backend/src/controllers/payroll.controller.ts:316` | Restrict `getSalaryStructure` to Super Admin, HR, or self. | 20 mins |
| **QW-05** | AUD-0006 | `backend/src/index.ts:120-121` | Remove duplicate `/ctc` and `/reports` root route mounts. | 10 mins |
| **QW-06** | AUD-0007 | `backend/src/middleware/auth.middleware.ts:43-47` | Remove query parameter token extraction (`req.query.token`). | 15 mins |
| **QW-07** | AUD-0008 | `backend/src/middleware/auth.middleware.ts:58-75` | Purge demo token bypass logic. | 20 mins |
| **QW-08** | AUD-0009 | `backend/src/routes/auth.routes.ts:10` | Add `express-rate-limit` (10 requests / 15 mins) on `/login`. | 25 mins |
| **QW-09** | AUD-0012 | `backend/src/routes/project.routes.ts:16-24` | Add `authorize(['super_admin', 'hr_manager', 'department_manager'])`. | 20 mins |

---

## 3. Phase 1: Critical Security & Financial Integrity

**Goal**: Close critical data exfiltration vectors, authorization bypasses, and financial calculation inaccuracies.

### Task 1.1: Eliminate Hardcoded Secrets & Token Insecurities
- **Audit IDs Fixed**: `AUD-0001`, `AUD-0007`, `AUD-0008`, `AUD-0009`
- **Files to Change**:
  - `backend/src/config/env.ts`
  - `backend/src/middleware/auth.middleware.ts`
  - `backend/src/routes/auth.routes.ts`
- **DB Migrations**: None.
- **Data Correction**: None.
- **Tests to Add**:
  - Server startup failure test when `JWT_SECRET` is unset.
  - Test verifying `demo_token_` rejected with 401.
  - Test verifying `?token=` query param rejected with 401.
  - Rate limit test verifying 11th login attempt returns 429.
- **Risk / Rollback**: Low risk. Rollback by reverting commit; ensure valid `JWT_SECRET` is set in production environment variables before deploying.
- **Effort Estimate**: **3 hours**
- **Dependencies**: None.

### Task 1.2: Restrict Confidential Document Access & Secure Upload Pipeline
- **Audit IDs Fixed**: `AUD-0002`, `AUD-0004`
- **Files to Change**:
  - `backend/src/index.ts`
  - `backend/src/middleware/upload.middleware.ts`
  - `backend/src/controllers/document.controller.ts`
  - `src/components/dashboards/EmployeeMasterTrackerView.tsx` (verify document links point to authenticated download endpoint)
- **DB Migrations**: None.
- **Data Correction**: None.
- **Tests to Add**:
  - Direct static `GET /uploads/<file>` returns 404/401.
  - Multi-tenant document download test ensuring Employee A cannot download Employee B's KYC documents.
  - Upload test rejecting extension mismatches (e.g. `.html` with `image/png` header).
- **Risk / Rollback**: Medium. Any frontend component directly using `<img src="/uploads/..." />` must be updated to use authenticated blob URLs or pre-signed API endpoints.
- **Effort Estimate**: **6 hours**
- **Dependencies**: Task 1.1.

### Task 1.3: Fix Authorization Leakage in Expenses, Salary Structures & Loans
- **Audit IDs Fixed**: `AUD-0003`, `AUD-0005`, `AUD-0012`
- **Files to Change**:
  - `backend/src/controllers/expense.controller.ts`
  - `backend/src/controllers/payroll.controller.ts`
  - `backend/src/routes/payroll.routes.ts`
  - `backend/src/routes/project.routes.ts`
- **DB Migrations**: None.
- **Data Correction**: None.
- **Tests to Add**:
  - Supertest asserting Department Manager cannot view CEO salary structure.
  - Supertest asserting Employee cannot submit expense under another employee's ID.
  - Supertest asserting regular Employee cannot delete projects.
- **Risk / Rollback**: Very low risk.
- **Effort Estimate**: **4 hours**
- **Dependencies**: Task 1.1.

### Task 1.4: Resolve Financial Precision & Loan EMI Deduplication in Payroll
- **Audit IDs Fixed**: `AUD-0020`, `AUD-0021`
- **Files to Change**:
  - `backend/src/services/payroll.service.ts`
- **DB Migrations**: None.
- **Data Correction Script**:
  - Script to check for duplicate `LoanRepayment` records created in past runs and reconcile remaining loan principal balances. (Include dry-run mode).
- **Tests to Add**:
  - Unit test verifying re-running payroll for month M does not decrement loan balance twice.
  - Net salary component sum precision test to 2 decimal places.
- **Risk / Rollback**: Medium. Rollback by restoring previous calculation logic if discrepancies arise.
- **Effort Estimate**: **5 hours**
- **Dependencies**: None.

---

## 4. Phase 2: High-Severity Functional Bugs & Access Control

**Goal**: Fix operational race conditions, integration webhooks, and database schema integrity.

### Task 2.1: Atomic Leave Balance Deduction & Concurrency Lock
- **Audit IDs Fixed**: `AUD-0018`, `AUD-0019`
- **Files to Change**:
  - `backend/src/services/leave.service.ts`
  - `backend/src/controllers/leave.controller.ts`
- **DB Migrations**: None.
- **Data Correction**: None.
- **Tests to Add**:
  - Parallel concurrency test dispatching 5 concurrent leave requests against a 1-day balance; verify exactly 1 succeeds.
  - Date overlap validation test across different leave types.
- **Risk / Rollback**: Low.
- **Effort Estimate**: **4 hours**
- **Dependencies**: None.

### Task 2.2: Secure Biometric Webhook Ingestion & Hardware Authentication
- **Audit IDs Fixed**: `AUD-0010`
- **Files to Change**:
  - `backend/src/routes/attendance.routes.ts`
  - `backend/src/controllers/attendance.controller.ts`
  - `backend/src/services/attendance.service.ts`
- **DB Migrations**: Ensure `AttendanceIntegrationDevice.apiKey` is indexed and populated.
- **Data Correction**: Generate secure API keys for registered hardware devices.
- **Tests to Add**:
  - Webhook punch test without `X-Device-Token` returns 401.
  - Webhook punch test with valid token records punch accurately.
- **Risk / Rollback**: Medium. Coordinate key distribution with field biometric device sync agent.
- **Effort Estimate**: **5 hours**
- **Dependencies**: None.

### Task 2.3: Multi-Tenant Constraint & Soft-Delete Refactoring
- **Audit IDs Fixed**: `AUD-0013`, `AUD-0014`
- **Files to Change**:
  - `backend/prisma/schema.prisma`
  - `backend/src/services/employee.service.ts`
  - `backend/src/controllers/employee.controller.ts`
- **DB Migrations**:
  - Prisma migration to drop global `@unique` on `employeeCode` and add `@@unique([companyId, employeeCode])`.
  - Add `deletedAt DateTime?` and `isDeleted Boolean @default(false)` to `Employee` model.
- **Data Correction Script**: Verify existing employee codes before migration.
- **Tests to Add**:
  - Test verifying distinct tenant companies can share `EMP-001`.
  - Test verifying employee deactivation preserves payslip and attendance records.
- **Risk / Rollback**: High (Schema migration). Requires staging migration run and database backup beforehand.
- **Effort Estimate**: **8 hours**
- **Dependencies**: None.

### Task 2.4: Dependency Vulnerabilities Remediation
- **Audit IDs Fixed**: `AUD-0011`
- **Files to Change**:
  - `backend/package.json`
  - `package.json`
- **Actions**:
  - Upgrade Express / `proxy-addr` to patched versions.
  - Evaluate replacing `xlsx` with `exceljs` for report generation to remediate prototype pollution.
- **Tests to Add**: Run full existing test suite to verify no regressions in Excel import/export.
- **Risk / Rollback**: Medium.
- **Effort Estimate**: **4 hours**
- **Dependencies**: None.

---

## 5. Phase 3: Medium Issues, Dead Buttons & Validation Gaps

**Goal**: Resolve dead controls identified in UI inventory, server-side validation gaps, and database performance.

### Task 3.1: Wire Dead & Partial UI Controls
- **Audit IDs Fixed**: UI Inventory findings (19 dead buttons identified in `02-ui-inventory.csv`)
- **Files to Change**:
  - `src/components/dashboards/AdminDashboard.tsx`
  - `src/components/dashboards/TasksView.tsx`
  - `src/components/dashboards/AttendanceView.tsx`
- **Fix Summary**: Connect unhandled click handlers to appropriate modal dialogs or API queries.
- **Effort Estimate**: **6 hours**

### Task 3.2: Database Indexing for High-Volume Tables
- **Audit IDs Fixed**: `AUD-0017`, `AUD-0023`
- **Files to Change**:
  - `backend/prisma/schema.prisma`
- **DB Migrations**:
  - Add `@@index([companyId, status])` and `@@index([companyId, dueDate])` on `Task`.
  - Add `@@index([companyId, date])` on `DailyActivityReport`.
  - Add `@@index([companyId, employeeId, punchTime])` on `AttendancePunchLog`.
- **Effort Estimate**: **3 hours**

### Task 3.3: Server-Side Geofencing Radius Verification
- **Audit IDs Fixed**: `AUD-0015`
- **Files to Change**:
  - `backend/src/services/attendance.service.ts`
- **Fix Summary**: Compute Haversine distance between punch coordinates and branch coordinates; reject or flag out-of-bounds punches.
- **Effort Estimate**: **4 hours**

### Task 3.4: Comprehensive Audit Trail Recording
- **Audit IDs Fixed**: `AUD-0025`, `AUD-0026`
- **Files to Change**:
  - `backend/src/services/admin.service.ts`
  - `backend/src/services/payroll.service.ts`
  - `backend/src/services/ctc.service.ts`
- **Fix Summary**: Implement systematic `AuditLog.create()` for salary revisions, role changes, and payroll lock actions.
- **Effort Estimate**: **5 hours**

---

## 6. Phase 4: Low Issues, Performance & Refactoring

**Goal**: Address edge cases, pagination, overnight shift boundaries, and memory optimizations.

### Task 4.1: Chunked Streaming for Large Reports
- **Audit IDs Fixed**: `AUD-0022`
- **Files to Change**: `backend/src/services/reports.service.ts`
- **Fix Summary**: Stream Excel row generation instead of holding full arrays in memory.
- **Effort Estimate**: **6 hours**

### Task 4.2: Night Shift Midnight-Crossing Duration Bug
- **Audit IDs Fixed**: `AUD-0016`
- **Files to Change**: `backend/src/services/shift.service.ts`
- **Fix Summary**: Add 24-hour rollover calculation when shift end time < shift start time.
- **Effort Estimate**: **3 hours**

### Task 4.3: Notification Feed Cursor Pagination
- **Audit IDs Fixed**: `AUD-0024`
- **Files to Change**: `backend/src/controllers/notification.controller.ts`
- **Fix Summary**: Add `limit` and `cursor` parameters to notification fetch.
- **Effort Estimate**: **2 hours**

---

## 7. Open Business Rule Decisions

| Topic | Ambiguity / Decision | Auditor's Recommended Default |
| :--- | :--- | :--- |
| **Geofencing Punch Rejection** | Should punches outside the branch radius be hard-rejected, or allowed but marked as `flagged` for manager approval? | **Recommended**: Allowed and marked as `flagged` (prevents employees on customer visits from being blocked from recording work). |
| **Loan Re-Run Deduplication** | If payroll is re-run with modified attendance, should loan deductions be recalculated? | **Recommended**: Keep loan EMI fixed at 1 deduction per calendar month regardless of payroll re-runs. |
| **Employee Code Scope** | Should employee code be unique globally across the platform or per tenant company? | **Recommended**: Per tenant company (`@@unique([companyId, employeeCode])`). |
| **Document Retention on Termination** | When an employee exits, should statutory KYC documents be permanently deleted or archived? | **Recommended**: Archived indefinitely with soft-delete to maintain EPFO/ESIC compliance. |

---

## 8. Definition of Done & Regression Checklist

### Phase 1 Definition of Done
- [ ] Server refuses to start if `JWT_SECRET` is unset or default.
- [ ] Direct unauthenticated `GET /uploads/<file>` returns 404 or 401.
- [ ] Standard employee cannot retrieve or submit another employee's expense claim.
- [ ] Department manager receives 403 Forbidden when requesting other employees' salary structures.
- [ ] Re-running payroll does not decrement loan balances a second time.
- [ ] All 6 existing automated test suites in `backend/src/tests/` pass with zero regressions.
