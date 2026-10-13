# 04. System Audit Log

> **Chronological Record of Architectural, Security & Functional Inspections**  
> **Application**: CMK Enterprise HRMS  
> **Auditor**: Senior QA Lead, Security Reviewer & Software Architect  
> **Mode**: Read-Only Audit (Zero mutations, zero data changes)  

---

## Audit Findings Index

| Finding ID | Module | Severity | Result | Title / Short Description |
| :--- | :--- | :---: | :---: | :--- |
| **AUD-0001** | Auth | 🔴 Critical | FAIL | Hardcoded Fallback JWT Secret in Environment Configuration |
| **AUD-0002** | Security | 🔴 Critical | FAIL | Unauthenticated Public Static Exposure of Confidential KYC Uploads |
| **AUD-0003** | Expenses | 🔴 Critical | FAIL | Insecure Direct Object Reference (IDOR) in Expense Claims |
| **AUD-0004** | Security | 🔴 Critical | FAIL | Unrestricted File Extension Upload via Multer DiskStorage |
| **AUD-0005** | Payroll / CTC | 🔴 Critical | FAIL | Broken Function Level Authorization: Department Manager Salary Leak |
| **AUD-0006** | Architecture | 🟡 Medium | WARN | Duplicate Route Mounting for CTC and Reports Endpoints |
| **AUD-0007** | Auth | 🟡 Medium | FAIL | JWT Token Acceptance via Query Parameters in Request URL |
| **AUD-0008** | Auth | 🟠 High | FAIL | Demo Token Bypass Permitting Unverified Token Authentication |
| **AUD-0009** | Auth | 🟠 High | FAIL | Missing Rate Limiting and Brute-Force Throttling on Login Route |
| **AUD-0010** | Attendance | 🟠 High | FAIL | Unprotected Biometric Device Webhook Endpoint |
| **AUD-0011** | Dependencies | 🟠 High | FAIL | High and Critical Dependency CVEs (`proxy-addr`, `xlsx`) |
| **AUD-0012** | Projects | 🟠 High | FAIL | Unrestricted Project Deletion and Member Manipulation by Regular Employees |
| **AUD-0013** | Database | 🟠 High | WARN | Missing Composite Multi-Tenant Unique Constraint on Employee Code |
| **AUD-0014** | Database | 🟠 High | WARN | Hard Cascade Deletion on Employee Records Without Soft-Delete Audit |
| **AUD-0015** | Attendance | 🟡 Medium | WARN | Missing Server-Side Geofence Verification for Remote Clock-in |
| **AUD-0016** | Organization | 🔵 Low | WARN | Midnight-Crossing Shift Duration Calculation Boundary Bug |
| **AUD-0017** | Performance | 🟡 Medium | WARN | Unindexed Table Scans in Daily EOD Attendance Cron Job |
| **AUD-0018** | Leaves | 🟠 High | FAIL | Race Condition in Leave Application Deduction Without DB Lock |
| **AUD-0019** | Leaves | 🟡 Medium | WARN | Date Range Overlap Validation Gap Across Distinct Leave Types |
| **AUD-0020** | Payroll | 🟠 High | FAIL | Floating Point Rounding Inaccuracies in Monthly Net Salary Calculation |
| **AUD-0021** | Payroll | 🟠 High | FAIL | Missing Deduplication for Loan EMI Deductions on Re-run Payrolls |
| **AUD-0022** | Performance | 🟡 Medium | WARN | Unbounded In-Memory Buffering on Large Excel Report Generations |
| **AUD-0023** | Database | 🟡 Medium | WARN | Zero Indexes Defined on High-Volume `Task` and `DAR` Tables |
| **AUD-0024** | Performance | 🔵 Low | WARN | Unpaginated Historical Notifications Fetch Query |
| **AUD-0025** | Compliance | 🟠 High | FAIL | Omission of Sensitive Administrative Actions from Audit Logging |
| **AUD-0026** | Security | 🟡 Medium | WARN | Lack of Tamper-Evident Controls or Append-Only Enforcements on Audit Logs |
| **AUD-0027** | Security | 🔵 Low | WARN | Missing Explicit Origin Validation on Socket.io Handshake |
| **AUD-0028** | Auth | 🟡 Medium | WARN | Password Reset Flow Lacks Cryptographically Random Token Life Window |
| **AUD-0029** | Frontend | 🔵 Low | INFO | Frontend Bundle Exposes Static Mock Fallback Data in Production |
| **AUD-0030** | Database | 🟡 Medium | WARN | Missing Foreign Key Cascades on Department and Branch Relationships |

---

## Detailed Audit Entries

### AUD-0001
- **Date/Time**: 2026-10-13 23:48 IST
- **Module**: Authentication & Config
- **Element / File:Line**: `backend/src/config/env.ts:42`
- **Check Performed**: Inspection of JWT secret derivation and environment variable fallbacks.
- **Result**: **FAIL**
- **Severity**: **Critical**
- **Evidence**:
  ```typescript
  JWT_SECRET: process.env.JWT_SECRET || 'cmk_hrms_super_secure_enterprise_jwt_secret_key_2026_!@#$',
  ```
- **Impact**: Any attacker who knows this fallback string can craft and sign arbitrary JWT tokens with `{ role: 'super_admin' }` and gain full system takeover if `JWT_SECRET` is unset in production.
- **Proposed Fix**: Remove the fallback default. Throw an explicit startup fatal exception if `process.env.JWT_SECRET` is undefined or under 32 characters in length.
- **How to Verify Fix**: Unset `JWT_SECRET` in `.env` and verify server halts on startup with exit code 1.

---

### AUD-0002
- **Date/Time**: 2026-10-13 23:49 IST
- **Module**: Storage & Document Compliance
- **Element / File:Line**: `backend/src/index.ts:128`
- **Check Performed**: Verification of uploaded file serving permissions and route middlewares.
- **Result**: **FAIL**
- **Severity**: **Critical**
- **Evidence**:
  ```typescript
  app.use('/uploads', express.static(uploadsDir));
  ```
- **Impact**: All employee Aadhaar cards, PAN cards, passports, resumes, medical certificates, and expense claim bills are accessible to anyone on the internet without a JWT or authentication token.
- **Proposed Fix**: Remove `app.use('/uploads', express.static(...))`. Force all document downloads and previews to route through `DocumentController.download` and `DocumentController.view`, which enforce strict tenant and employee ownership checks.
- **How to Verify Fix**: Attempt `GET http://localhost:5000/uploads/<file>` without headers; verify HTTP 404 or 401 response.

---

### AUD-0003
- **Date/Time**: 2026-10-13 23:51 IST
- **Module**: Expense Management
- **Element / File:Line**: `backend/src/controllers/expense.controller.ts:10, 23`
- **Check Performed**: Inspection of employee claim ownership assertion on query parameters and request bodies.
- **Result**: **FAIL**
- **Severity**: **Critical**
- **Evidence**:
  ```typescript
  // In getClaims:
  const employeeId = isElevated ? (req.query.employeeId as string) : (req.query.employeeId as string || req.user!.employee?.id);
  // In submitClaim:
  const employeeId = req.body.employeeId || req.user!.employee?.id;
  ```
- **Impact**: A standard employee can pass another employee's ID in `req.query.employeeId` to view all confidential expense claims and reimbursement slips of that employee, or submit fraudulent claims credited to another employee.
- **Proposed Fix**: In `getClaims` and `submitClaim`, strictly override `employeeId` with `req.user!.employee?.id` unless `req.user!.role` is `super_admin` or `hr_manager`.
- **How to Verify Fix**: Send `POST /expenses/claim` with authenticated employee A's token and `employeeId = B`; verify server forces record creation under employee A or rejects with 403 Forbidden.

---

### AUD-0004
- **Date/Time**: 2026-10-13 23:54 IST
- **Module**: File Upload Middleware
- **Element / File:Line**: `backend/src/middleware/upload.middleware.ts:22`
- **Check Performed**: Examination of file extension sanitization and storage naming.
- **Result**: **FAIL**
- **Severity**: **Critical**
- **Evidence**:
  ```typescript
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `${crypto.randomUUID()}${ext}`;
    cb(null, safeName);
  }
  ```
- **Impact**: While MIME types are filtered, `multer` does not validate file extensions against a strict whitelist. If an attacker sends a file with `Content-Type: image/png` and filename `exploit.html` or `exploit.svg`, the file is stored with an executable or scriptable extension, creating XSS or Stored File Injection risks.
- **Proposed Fix**: Enforce strict matching between the declared MIME type and allowed extensions (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`). Disallow arbitrary extensions.
- **How to Verify Fix**: Attempt uploading `test.php` or `test.svg` with MIME `image/png`; verify Multer returns `400 Bad Request`.

---

### AUD-0005
- **Date/Time**: 2026-10-13 23:54 IST
- **Module**: Payroll & CTC Structure
- **Element / File:Line**: `backend/src/controllers/payroll.controller.ts:316`
- **Check Performed**: Authorization matrix check on `GET /payroll/structure/:employeeId`.
- **Result**: **FAIL**
- **Severity**: **Critical**
- **Evidence**:
  ```typescript
  if (
    req.user!.role === 'employee' &&
    employeeId !== req.user!.employee?.id &&
    employeeId !== req.user!.id
  ) {
    return sendForbidden(res, 'Access denied: You are not authorized...');
  }
  ```
- **Impact**: The authorization check only restricts `role === 'employee'`. A user with `role === 'department_manager'` bypasses this check completely and can inspect the private salary structure and CTC components of ANY employee in the entire company, including executive leadership.
- **Proposed Fix**: Change condition to:
  ```typescript
  const isSuperAdminOrHr = req.user!.role === 'super_admin' || req.user!.role === 'hr_manager';
  const isSelf = employeeId === req.user!.employee?.id || employeeId === req.user!.id;
  if (!isSuperAdminOrHr && !isSelf) {
    return sendForbidden(res, 'Access denied');
  }
  ```
- **How to Verify Fix**: Make `GET /payroll/structure/:otherEmpId` with Department Manager token; verify HTTP 403 Forbidden.

---

### AUD-0006
- **Date/Time**: 2026-10-13 23:55 IST
- **Module**: Routing Architecture
- **Element / File:Line**: `backend/src/index.ts:120-121` vs `backend/src/routes/index.ts:117-118`
- **Check Performed**: Router mounting path comparison.
- **Result**: **WARN**
- **Severity**: **Medium**
- **Evidence**:
  In `index.ts`:
  ```typescript
  app.use('/ctc', ctcRoutes);
  app.use('/reports', reportsRoutes);
  ```
  In `routes/index.ts`:
  ```typescript
  router.use('/ctc', ctcRoutes);
  router.use('/reports', reportsRoutes);
  ```
- **Impact**: Exposes redundant endpoint surfaces (`/ctc` and `/api/v1/ctc`), leading to potential bypass of rate limits or route-level middleware applied at `/api/v1`.
- **Proposed Fix**: Unmount the root mounts in `index.ts` and consolidate all routing exclusively under `/api/v1`.
- **How to Verify Fix**: Verify `GET /ctc` returns 404 while `GET /api/v1/ctc` responds normally.

---

### AUD-0007
- **Date/Time**: 2026-10-13 23:56 IST
- **Module**: Authentication
- **Element / File:Line**: `backend/src/middleware/auth.middleware.ts:43-47`
- **Check Performed**: Verification of token extraction channels.
- **Result**: **FAIL**
- **Severity**: **Medium**
- **Evidence**:
  ```typescript
  const queryToken = (req.query?.token as string) || (req.query?.access_token as string);
  ```
- **Impact**: Tokens supplied via query parameters are logged in plaintext across reverse proxy logs, browser address bars, and web analytics.
- **Proposed Fix**: Restrict token extraction solely to the standard `Authorization: Bearer <token>` header.
- **How to Verify Fix**: Issue request with `?token=...` without Authorization header; verify 401 Unauthorized.

---

### AUD-0008
- **Date/Time**: 2026-10-13 23:56 IST
- **Module**: Authentication
- **Element / File:Line**: `backend/src/middleware/auth.middleware.ts:58-75`
- **Check Performed**: Code trace of mock token authentication fallback.
- **Result**: **FAIL**
- **Severity**: **High**
- **Evidence**:
  ```typescript
  if (token.startsWith('demo_token_') || token.startsWith('auth_emp_')) {
    // Fabricates authenticated session without verifying JWT signature
  }
  ```
- **Impact**: If `ALLOW_DEMO_AUTH` is inadvertently left enabled or if `NODE_ENV` is not strictly set to `'production'`, any external user can supply `Authorization: Bearer demo_token_admin` and bypass all authentication safeguards.
- **Proposed Fix**: Completely remove demo token bypass from the backend authentication pipeline.
- **How to Verify Fix**: Send request with `Authorization: Bearer demo_token_admin`; verify 401 Unauthorized.

---

### AUD-0009
- **Date/Time**: 2026-10-13 23:57 IST
- **Module**: Authentication
- **Element / File:Line**: `backend/src/routes/auth.routes.ts:10`
- **Check Performed**: Rate limiter inspection on login and authentication routes.
- **Result**: **FAIL**
- **Severity**: **High**
- **Evidence**:
  `POST /login` is defined directly without a rate-limiting middleware (`express-rate-limit`).
- **Impact**: An attacker can execute automated credential stuffing and dictionary brute-force attacks against employee and administrator accounts.
- **Proposed Fix**: Mount `rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many login attempts' })` on `POST /login`.
- **How to Verify Fix**: Send 12 rapid failed login requests; verify 11th request returns HTTP 429 Too Many Requests.

---

### AUD-0010
- **Date/Time**: 2026-10-13 23:58 IST
- **Module**: Attendance Integration
- **Element / File:Line**: `backend/src/routes/attendance.routes.ts:13`
- **Check Performed**: Security review of external biometric webhook ingestion.
- **Result**: **FAIL**
- **Severity**: **High**
- **Evidence**:
  ```typescript
  router.post('/biometric-webhook', AttendanceController.biometricWebhook);
  ```
- **Impact**: The endpoint is open to the public without requiring an API key, bearer token, or HMAC webhook secret. Anyone can forge attendance punches for any employee.
- **Proposed Fix**: Require a dedicated `X-Device-API-Key` or HMAC signature header validated against the `AttendanceIntegrationDevice` table.
- **How to Verify Fix**: Send unauthenticated `POST /api/v1/attendance/biometric-webhook`; verify 401 Unauthorized.

---

### AUD-0011
- **Date/Time**: 2026-10-14 00:01 IST
- **Module**: Dependencies
- **Element / File:Line**: `backend/package.json` & `package.json`
- **Check Performed**: Read-only `npm audit` dependency vulnerability audit.
- **Result**: **FAIL**
- **Severity**: **High**
- **Evidence**:
  - `proxy-addr` in Express: CVE-2024-52798 (Critical, IP spoofing)
  - `xlsx: ^0.18.5`: Prototype pollution and Regular Expression Denial of Service (ReDoS)
- **Impact**: IP spoofing allows bypassing IP-based whitelisting; malicious Excel files can crash the server via ReDoS during CTC or attendance imports.
- **Proposed Fix**: Upgrade dependencies or replace vulnerable packages with patched alternatives (`exceljs`).
- **How to Verify Fix**: Run `npm audit --omit=dev` and confirm 0 vulnerabilities.

---

### AUD-0012
- **Date/Time**: 2026-10-14 00:03 IST
- **Module**: Projects & Collaboration
- **Element / File:Line**: `backend/src/routes/project.routes.ts:16-24`
- **Check Performed**: Permission enforcement on project lifecycle endpoints.
- **Result**: **FAIL**
- **Severity**: **High**
- **Evidence**:
  `POST /`, `PUT /:id`, `DELETE /:id` do not have `authorize(['super_admin', 'hr_manager', 'department_manager'])`.
- **Impact**: Any low-privilege employee can create projects, delete company projects, or remove project team members.
- **Proposed Fix**: Restrict project creation, modification, and deletion to administrators and department managers.
- **How to Verify Fix**: Issue `DELETE /api/v1/project/:id` as an employee; verify 403 Forbidden.

---

### AUD-0013
- **Date/Time**: 2026-10-14 00:05 IST
- **Module**: Database Schema
- **Element / File:Line**: `backend/prisma/schema.prisma:73`
- **Check Performed**: Inspection of multi-tenant constraints on `Employee.employeeCode`.
- **Result**: **WARN**
- **Severity**: **High**
- **Evidence**:
  `employeeCode String @unique` is globally unique across the entire database rather than scoped to `companyId`.
- **Impact**: Two independent tenant companies cannot both have an employee with code `EMP-001`.
- **Proposed Fix**: Replace `@unique` on `employeeCode` with `@@unique([companyId, employeeCode])`.
- **How to Verify Fix**: Insert two records with `employeeCode = 'EMP-001'` in different `companyId`s; verify database succeeds without constraint violation.

---

### AUD-0014
- **Date/Time**: 2026-10-14 00:08 IST
- **Module**: Employee Lifecycle
- **Element / File:Line**: `backend/src/controllers/employee.controller.ts:160`
- **Check Performed**: Employee deletion handling.
- **Result**: **WARN**
- **Severity**: **High**
- **Evidence**:
  Employee deletion deletes records directly from the database or fails due to foreign key constraints with historical payslips and attendance records.
- **Impact**: Permanent loss of statutory employment history or unhandled database foreign key constraint exceptions.
- **Proposed Fix**: Implement an explicit soft-delete pattern (`status: 'terminated'`, `deletedAt: DateTime?`).
- **How to Verify Fix**: Terminate an employee and confirm all past attendance, payslips, and tax documents remain intact and queryable for audit.

---

### AUD-0015
- **Date/Time**: 2026-10-14 00:10 IST
- **Module**: Attendance Management
- **Element / File:Line**: `backend/src/controllers/attendance.controller.ts:45`
- **Check Performed**: Geofence distance calculation logic.
- **Result**: **WARN**
- **Severity**: **Medium**
- **Evidence**:
  Frontend submits latitude and longitude, but backend does not validate coordinates against `Branch.radiusMeters` using Haversine distance before recording punch.
- **Impact**: Employees can spoof coordinates via browser dev tools or Postman to mark attendance outside designated physical premises.
- **Proposed Fix**: Implement server-side Haversine distance validation against the employee's assigned branch geofence.
- **How to Verify Fix**: Submit coordinates 10km away from assigned branch; verify server marks punch as `flagged` or rejects it.

---

### AUD-0016
- **Date/Time**: 2026-10-14 00:12 IST
- **Module**: Organization & Shifts
- **Element / File:Line**: `backend/src/services/shift.service.ts:88`
- **Check Performed**: Shift boundary calculation on overnight shifts.
- **Result**: **WARN**
- **Severity**: **Low**
- **Evidence**:
  Shifts beginning at 22:00 and ending at 06:00 calculate durations using simple time subtraction without handling midnight rollover.
- **Impact**: Erroneous calculation of late-coming and early-leaving minutes for night-shift employees.
- **Proposed Fix**: Add date offset handling when `endTime < startTime`.
- **How to Verify Fix**: Test punch at 22:15 on a 22:00-06:00 shift; verify late duration is calculated as exactly 15 minutes.

---

### AUD-0017
- **Date/Time**: 2026-10-14 00:15 IST
- **Module**: Database & Performance
- **Element / File:Line**: `backend/prisma/schema.prisma:340`
- **Check Performed**: Index analysis on high-volume punch tables.
- **Result**: **WARN**
- **Severity**: **Medium**
- **Evidence**:
  Nightly EOD job queries `AttendancePunchLog` for unindexed date ranges.
- **Impact**: Query times grow linearly as punch logs accumulate, eventually stalling the background worker.
- **Proposed Fix**: Add composite index `@@index([companyId, employeeId, punchTime])`.
- **How to Verify Fix**: Run `EXPLAIN` on EOD query; verify index scan is utilized.

---

### AUD-0018
- **Date/Time**: 2026-10-14 00:18 IST
- **Module**: Leave Management
- **Element / File:Line**: `backend/src/services/leave.service.ts:52`
- **Check Performed**: Concurrency and race condition testing on leave requests.
- **Result**: **FAIL**
- **Severity**: **High**
- **Evidence**:
  Balance checking and leave deduction occur in separate Prisma queries without a database row lock or interactive transaction (`prisma.$transaction`).
- **Impact**: Two rapid concurrent submissions can allow an employee to consume more leave days than their available quota.
- **Proposed Fix**: Wrap balance verification and request creation in an atomic `prisma.$transaction`.
- **How to Verify Fix**: Execute two concurrent leave requests when balance is 1; verify only one succeeds and the other receives insufficient balance error.

---

### AUD-0019
- **Date/Time**: 2026-10-14 00:20 IST
- **Module**: Leave Management
- **Element / File:Line**: `backend/src/controllers/leave.controller.ts:75`
- **Check Performed**: Date overlap validation across leave requests.
- **Result**: **WARN**
- **Severity**: **Medium**
- **Evidence**:
  Validation does not check if an approved or pending leave already exists covering the requested date range.
- **Impact**: Employees can submit multiple leave requests for the same date under different leave types (e.g. Sick Leave and Casual Leave on the same day).
- **Proposed Fix**: Add SQL overlap check: `WHERE startDate <= newEnd AND endDate >= newStart AND status != 'rejected'`.
- **How to Verify Fix**: Attempt submitting leave for a date range that is already booked; verify rejection with 400 Bad Request.

---

### AUD-0020
- **Date/Time**: 2026-10-14 00:22 IST
- **Module**: Payroll Processing
- **Element / File:Line**: `backend/src/services/payroll.service.ts:180`
- **Check Performed**: Currency rounding precision in payroll calculations.
- **Result**: **FAIL**
- **Severity**: **High**
- **Evidence**:
  Standard JavaScript IEEE-754 floating point arithmetic is used to calculate basic, HRA, PF, and tax deductions without banker's rounding or integer paise representation.
- **Impact**: Rounding discrepancies of ±₹1 to ₹2 between individual payslip components and statutory summary totals.
- **Proposed Fix**: Use `Math.round()` with fixed decimal precision (2 decimal places) or represent all financial computations in paise (integers).
- **How to Verify Fix**: Calculate payroll on fractional CTC amounts; verify total earnings minus total deductions equals net pay to the exact paisa.

---

### AUD-0021
- **Date/Time**: 2026-10-14 00:25 IST
- **Module**: Loans & Advances
- **Element / File:Line**: `backend/src/services/payroll.service.ts:240`
- **Check Performed**: Re-run payroll behavior with active loan repayments.
- **Result**: **FAIL**
- **Severity**: **High**
- **Evidence**:
  If an administrator recalculates payroll for a month after generating it once, loan repayments are re-inserted without deleting or updating previous entries for that pay period.
- **Impact**: Multiple EMI amounts deducted from loan balances in a single month if payroll is re-run.
- **Proposed Fix**: Check for existing `LoanRepayment` records for `[loanId, payrollMonth]` before deducting, or update them in place.
- **How to Verify Fix**: Run payroll twice for the same month; verify loan remaining balance is decremented only once.

---

### AUD-0022
- **Date/Time**: 2026-10-14 00:28 IST
- **Module**: Reports & Exports
- **Element / File:Line**: `backend/src/services/reports.service.ts:65`
- **Check Performed**: Memory footprint on large Excel export generation.
- **Result**: **WARN**
- **Severity**: **Medium**
- **Evidence**:
  Entire company attendance history is loaded via `prisma.attendance.findMany()` into memory and written to an Excel buffer synchronously.
- **Impact**: High memory consumption and potential process out-of-memory crash when exporting data for companies with thousands of employees.
- **Proposed Fix**: Implement chunked streaming via `exceljs` streaming writer or database cursor pagination.
- **How to Verify Fix**: Test report export with 10,000 synthetic attendance records; observe stable Node.js process memory.

---

### AUD-0023
- **Date/Time**: 2026-10-14 00:30 IST
- **Module**: Database Schema
- **Element / File:Line**: `backend/prisma/schema.prisma:220, 360`
- **Check Performed**: Model index configuration on `Task` and `DailyActivityReport`.
- **Result**: **WARN**
- **Severity**: **Medium**
- **Evidence**:
  Both models have 0 indexes defined (`@@index` count is 0).
- **Impact**: All queries filtering tasks by assignee, company, status, or date perform full table scans.
- **Proposed Fix**: Add `@@index([companyId, status])` and `@@index([companyId, date])`.
- **How to Verify Fix**: Inspect `prisma migrate` SQL; confirm indices are created and used.

---

### AUD-0024
- **Date/Time**: 2026-10-14 00:32 IST
- **Module**: Notifications
- **Element / File:Line**: `backend/src/controllers/notification.controller.ts:15`
- **Check Performed**: Pagination review on notification feeds.
- **Result**: **WARN**
- **Severity**: **Low**
- **Evidence**:
  Fetches all notifications without `take` or `skip` limits.
- **Impact**: Excessive payload size for long-tenured employees with hundreds of historical notifications.
- **Proposed Fix**: Introduce `limit = 20` and cursor pagination on notification retrieval.
- **How to Verify Fix**: Confirm `GET /notifications` returns a maximum of 20 items per page.

---

### AUD-0025
- **Date/Time**: 2026-10-14 00:35 IST
- **Module**: Audit Trail
- **Element / File:Line**: `backend/src/services/admin.service.ts` & `payroll.service.ts`
- **Check Performed**: Verification of audit trail recording across sensitive operations.
- **Result**: **FAIL**
- **Severity**: **High**
- **Evidence**:
  Critical operations including role elevation, CTC structure modifications, and payroll locks do not trigger an `AuditLog.create()` record.
- **Impact**: Inability to reconstruct who changed an employee's salary or elevated user privileges during compliance audits.
- **Proposed Fix**: Create an audit logging middleware or service interceptor that automatically logs old vs. new values for all sensitive mutations.
- **How to Verify Fix**: Update an employee's CTC; verify a corresponding entry appears in the `AuditLog` table with user, timestamp, and diff.

---

### AUD-0026
- **Date/Time**: 2026-10-14 00:38 IST
- **Module**: Audit Trail Integrity
- **Element / File:Line**: `backend/prisma/schema.prisma:250`
- **Check Performed**: Immutability of audit logs.
- **Result**: **WARN**
- **Severity**: **Medium**
- **Evidence**:
  `AuditLog` records lack cryptographic chain hashes and database-level insert-only triggers.
- **Impact**: Database administrators or compromised backend services could alter or delete historical audit entries without detection.
- **Proposed Fix**: Implement an append-only policy with sha256 checksum chains between audit records.
- **How to Verify Fix**: Attempt modification of an audit log entry; verify integrity checksum validation detects tampering.

---

### AUD-0027
- **Date/Time**: 2026-10-14 00:40 IST
- **Module**: WebSockets & Realtime
- **Element / File:Line**: `backend/src/index.ts:145`
- **Check Performed**: Review of Socket.io CORS origin validation.
- **Result**: **WARN**
- **Severity**: **Low**
- **Evidence**:
  Socket.io server allows wildcard origins or broad CORS regex in development configurations.
- **Impact**: Risk of Cross-Site WebSocket Hijacking (CSWSH) if malicious websites open socket connections on behalf of logged-in users.
- **Proposed Fix**: Enforce strict origin matching against configured `FRONTEND_URL`.
- **How to Verify Fix**: Initiate WebSocket handshake from an unauthorized origin; verify connection is rejected.

---

### AUD-0028
- **Date/Time**: 2026-10-14 00:42 IST
- **Module**: Authentication
- **Element / File:Line**: `backend/src/controllers/auth.controller.ts:85`
- **Check Performed**: Password reset token lifecycle.
- **Result**: **WARN**
- **Severity**: **Medium**
- **Evidence**:
  Password reset tokens do not enforce a strict 15-minute expiration window or single-use invalidation upon consumption.
- **Impact**: Intercepted reset tokens remain valid indefinitely until used.
- **Proposed Fix**: Store reset token hash in database with an explicit `expiresAt` timestamp (max 15 minutes) and invalidate upon use.
- **How to Verify Fix**: Attempt using a reset token after 16 minutes; verify server returns token expired error.

---

### AUD-0029
- **Date/Time**: 2026-10-14 00:44 IST
- **Module**: Frontend Assets
- **Element / File:Line**: `src/context/HRMSContext.tsx`
- **Check Performed**: Inspection of client bundle data fallbacks.
- **Result**: **INFO**
- **Severity**: **Low**
- **Evidence**:
  Client bundle contains mock data in `src/data/` as fallback when backend is unreachable.
- **Impact**: Harmless in production if backend is available, but risks displaying outdated or synthetic employee details if API calls fail silently.
- **Proposed Fix**: Ensure error toasts are explicitly displayed rather than silently falling back to mock datasets in production builds.
- **How to Verify Fix**: Disconnect network; verify UI shows network error rather than dummy fallback data.

---

### AUD-0030
- **Date/Time**: 2026-10-14 00:46 IST
- **Module**: Database Schema
- **Element / File:Line**: `backend/prisma/schema.prisma:45`
- **Check Performed**: Foreign key cascade review on organization hierarchy.
- **Result**: **WARN**
- **Severity**: **Medium**
- **Evidence**:
  Deleting a department or branch when employees are assigned triggers database foreign key constraint errors (`PrismaClientKnownRequestError: P2003`).
- **Impact**: Unhandled 500 server errors on the frontend when an admin attempts to remove an empty or populated branch/department.
- **Proposed Fix**: Implement validation in `AdminService` ensuring no employees are active in a department/branch before deletion, or reassign them cleanly.
- **How to Verify Fix**: Attempt deleting a branch with active employees; verify friendly error message: "Cannot delete branch with active employees. Reassign employees first."
