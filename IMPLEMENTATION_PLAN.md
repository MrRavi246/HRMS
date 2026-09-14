# CMK HRMS — Comprehensive Production-Ready Implementation Roadmap
**Target Target:** Hostinger Unlimited (Node.js + MySQL + React Vite Build)  
**Execution Strategy:** Phased Systematic Refactor & Production Hardening  

---

## 1. Master Module-by-Module Implementation Matrix

| Module | Current Status | Required Changes | Priority | Dependencies |
| :--- | :--- | :--- | :--- | :--- |
| **Authentication & Session Security** | Insecure (Dev Bypass) | Eliminate auto-admin fallback on invalid tokens; gate demo bypass behind strict non-production environment flag; implement refresh token / token expiry handling; sanitize returned user objects. | **P0** | Database, Config |
| **Server-Side RBAC & BOLA / IDOR Protection** | Insecure | Enforce `authorize()` middleware across ALL management endpoints; restrict regular employees to own records (`req.user.employee.id`); prevent privilege escalation on `PUT /employees/:id`. | **P0** | Auth Middleware |
| **API Validation & Error Standardization** | Partially Implemented | Create complete Zod schemas for all request bodies, route params, and query filters; standardize all API errors to `{ success: false, message: string, error: { code: string } }`. | **P0** | Express Router |
| **Database Transactions & Integrity** | Incomplete | Wrap multi-record operations (payroll runs, loan repayments, asset assignments) in `prisma.$transaction`; add composite unique constraints and missing query indexes. | **P0** | Prisma Schema |
| **Production Health Check & DB Ping** | Basic | Upgrade `/api/v1/health` to execute live database connectivity check (`SELECT 1`) and return structured service health. | **P0** | Prisma Client |
| **Organization Structure (Branch, Designation)** | Partially Implemented | Normalize `Branch` and `Designation` in schema; link employees to relational branches and designations rather than free-form text strings; expose management endpoints. | **P1** | Database Schema |
| **Employee Master & Sensitive Data Masking** | Complete (Needs Masking) | Implement field-level masking so non-HR/Admin users cannot see bank accounts, PAN, Aadhaar, or private contact details; retain full access for HR/Super Admin. | **P1** | RBAC, Employee Service |
| **Attendance Engine & Timezone Normalization** | Partially Implemented | Refactor punch calculations to strict Indian Standard Time (`Asia/Kolkata`); compute dynamic working hours and overtime from shift rules; connect `AttendanceView` to live DB records. | **P1** | Attendance Service |
| **Biometric Integration Preparation** | Missing | Build clean adapter architecture (`BiometricProvider` $\rightarrow$ `RealtimeBiometricsAdapter` $\rightarrow$ `AttendanceService`) with PRO1100B stub, payload validation, and idempotency protection. | **P1** | Attendance Engine |
| **Leave Management & Holiday Calendar** | Complete (Needs Rollover) | Implement leave balance accrual and annual rollover logic; normalize company holiday calendar in DB; expose manager approval workflows. | **P1** | Leave Service |
| **Indian Statutory Payroll & Rule Configuration** | Partially Implemented | Decouple hardcoded statutory rates into configurable `PayrollConfig` (PF 12%, ESIC 0.75%, PT ₹200, TDS, Diwali Bonus); eliminate N+1 queries; guarantee transaction immutability. | **P1** | Payroll Engine |
| **Loans & Salary Advances** | Complete | Prevent concurrent double-deductions using transaction locks; support salary advance requests alongside standard loans. | **P1** | Payroll, Loan Service |
| **Employee Lifecycle & Separation Management** | UI Only / Missing in Backend | Implement resignation submission, notice period calculation, asset clearance checklist, and status transitions in DB and API. | **P2** | Employee Master, Assets |
| **Secure File Upload Pipeline** | Missing / Mocked | Install Multer; implement strict MIME validation, filename UUID sanitization, secure directory storage, and authorized file streaming endpoints. | **P2** | Storage Service |
| **Document Library & Template Engine** | Missing | Implement `Document` table; generate real downloadable PDFs for Payslips, Offer Letters, Relieving Letters, and Experience Certificates. | **P2** | File Uploads, PDF Engine |
| **Expense & Reimbursement Workflow** | Insecure / Partial | Connect genuine receipt upload; enforce manager/HR approval RBAC; integrate approved expenses into monthly payroll reimbursements. | **P2** | File Uploads, RBAC |
| **Enterprise Asset Management** | Insecure / Partial | Add asset assignment history, return verification checklist, and strict authorization rules on creation/assignment/deletion. | **P2** | RBAC, Assets Service |
| **Reporting & Export Suite** | UI Only / Broken | Implement real CSV/Excel/PDF export endpoints with strict RBAC checking (export only what the caller is authorized to view). | **P2** | Reporting Service |
| **Task Management** | Complete | Support subtask checklists, file attachments, and activity history. | **P2** | Tasks Service |
| **Frontend Code Splitting & Performance** | Incomplete | Lazy load heavy secondary dashboards (`React.lazy` + `Suspense`); eliminate static mockup arrays; optimize bundle size below 400 kB per chunk. | **P3** | Vite Config, Router |
| **Accessibility (a11y) & Responsiveness** | Good (Needs Polish) | Audit ARIA attributes, keyboard navigation, modal focus traps, and mobile screen padding for table overflows. | **P3** | UI Components |
| **Hostinger Deployment Packaging** | Pending | Write comprehensive `DEPLOYMENT.md`, build production bundles, and verify clean production startup on Node.js + MySQL. | **P3** | DevOps |

---

## 2. Phase-by-Phase Execution Roadmap

### PHASE 0 — Discovery & Baseline Documentation (COMPLETED)
- [x] Scan complete repository and detect actual tech stack.
- [x] Inspect frontend, backend, Prisma schema, and MySQL database.
- [x] Identify vulnerabilities (auth token fallback, missing endpoint RBAC, IDOR).
- [x] Generate comprehensive `PROJECT_AUDIT.md`.
- [x] Generate `IMPLEMENTATION_PLAN.md`.

---

### PHASE 1 — Core Infrastructure, Security Hardening & Database Integrity (P0)
1. **Security & Authentication Hardening:**
   - Update `backend/src/middleware/auth.middleware.ts`:
     - Remove the unsafe fallback that auto-authenticates invalid tokens as Super Admin in production.
     - Strictly enforce valid signed JWTs; gate demo bypass behind `NODE_ENV !== 'production' && ALLOW_DEMO_BYPASS === 'true'`.
   - Update `backend/src/middleware/rbac.middleware.ts`:
     - Provide granular role checks (`authorize(['super_admin', 'hr_manager'])`).
     - Attach `authorize` to all mutating and sensitive endpoints across all routes.
2. **BOLA / IDOR Protection & Ownership Validation:**
   - Enforce ownership in `PayrollController.getPayslipById`: verify that regular employees can only retrieve their own payslip record.
   - Enforce ownership in `ExpenseController`, `LoanController`, and `AttendanceController`.
   - Secure `PUT /api/v1/employees/:id`: prevent regular employees from updating other employees' records or modifying their own roles.
3. **Database Schema Enhancements & Indexes:**
   - Add missing composite indexes in `prisma/schema.prisma`:
     - `@@index([companyId, date, status])` on `Attendance`.
     - `@@index([companyId, month, year])` on `Payslip`.
   - Add `Branch` and `Designation` models to support fully configurable organization structures.
   - Add `Document` model for employee documents and generated letters.
   - Run `prisma db push` and `prisma generate` to update database client.
4. **Validation & Error Handling Standardization:**
   - Create Zod validators for payroll generation, loan status updates, expense submissions, and asset assignments.
   - Standardize error responses to `{ success: false, message: string, error: { code: string } }`.
5. **Database Health Check Upgrade:**
   - Update `/api/v1/health` to execute a `SELECT 1` query on MySQL and return 200 (healthy) or 503 (unhealthy).

---

### PHASE 2 — Core HR, Organization & Employee Master (P1)
1. **Organization Hierarchy:**
   - Expose CRUD APIs for Branches and Designations.
   - Connect frontend `AdminSuiteView` to load departments, branches, and designations dynamically.
2. **Employee Directory & Sensitive Data Masking:**
   - Update `EmployeeService.getEmployees`: mask PAN, Aadhaar, and Bank Account numbers for regular employee callers.
   - Retain full KYC/financial access for Super Admin and HR Manager.
3. **Employee Lifecycle Tracking:**
   - Add status transitions: `probation`, `confirmed`, `notice_period`, `terminated`, `resigned`.
   - Record change events in `AuditLog` when designation, department, or manager is updated.

---

### PHASE 3 — Time, Attendance & Biometric Adapter Architecture (P1)
1. **Timezone-Aware Attendance Engine:**
   - Refactor attendance calculations to calculate dates and timestamps in `Asia/Kolkata` (IST, UTC+05:30).
   - Dynamically calculate working hours (e.g. `9h 15m`) and overtime from shift start/end times instead of hardcoded strings.
2. **Realtime Biometrics PRO1100B Adapter Architecture:**
   - Create `backend/src/services/biometric/` module:
     - `BiometricProvider.interface.ts`: Standard interface defining `syncLogs()`, `registerUser()`, `getDeviceStatus()`.
     - `RealtimeBiometricsAdapter.ts`: Adapter implementing `BiometricProvider` for PRO1100B device specifications (prepared for live credentials).
     - `BiometricIngestionService.ts`: Ingestion pipeline with duplicate punch prevention, idempotency hashing, and automatic attendance mapping.
3. **Frontend Attendance Roster Integration:**
   - Update `AttendanceView.tsx` to display real live attendance data fetched from `attendanceService.getAttendance()`.
   - Replace hardcoded KPI cards with computed values from today's attendance records.

---

### PHASE 4 — Indian Statutory Payroll & Financial Safety (P1)
1. **Configurable Statutory Payroll Engine:**
   - Decouple statutory deduction values into a configurable service `PayrollConfigService`:
     - PF rate (default 12% on Basic, configurable ceiling).
     - ESIC rate (default 0.75% on Gross for gross $\le$ ₹21,000).
     - Professional Tax slabs (default ₹200/month).
     - Diwali Bonus savings rate (8.33% of Basic).
2. **Performance Optimization (Eliminate N+1):**
   - Refactor `PayrollService.generateMonthlyPayroll` to pre-fetch all salary structures, attendance counts, and active loans in batch queries.
   - Wrap the entire monthly payroll generation in `prisma.$transaction` to guarantee atomicity.
3. **Loans & Advances Concurrency Safety:**
   - Prevent concurrent double-deductions using transaction bounds.
   - Support emergency salary advance requests alongside standard loans.

---

### PHASE 5 — Secondary HR Modules & Secure File Pipeline (P2)
1. **Secure File Upload & Storage Service:**
   - Configure Multer disk storage in `backend/src/middleware/upload.middleware.ts`.
   - Validate file type (image/jpeg, image/png, application/pdf) and enforce 10MB limit.
   - Store files in protected directory outside public root (`backend/uploads/`).
   - Create secure authorized streaming route: `GET /api/v1/documents/:id/download`.
2. **Document Management & PDF Generation:**
   - Implement printable / downloadable PDF generation for Payslips, Relieving Letters, and Experience Certificates.
   - Replace the browser `alert()` in `PayslipModal.tsx` with actual PDF download and print view.
3. **Expenses & Asset Management Hardening:**
   - Connect `ClaimExpenseModal.tsx` to real file upload for receipts.
   - Enforce RBAC on asset assignment, status changes, and deletion.

---

### PHASE 6 — Export Suite & Reporting (P2)
1. **Authorized CSV / Excel Export:**
   - Implement backend export utilities for Employee Directory, Monthly Payroll Register, and Attendance Logs.
   - Connect "Export" and "NEFT Batch" buttons in `AdminSuiteView` and `PayrollView` to trigger real file downloads.
   - Verify that non-authorized users cannot export confidential payroll or employee PII.

---

### PHASE 7 — Frontend Polish, Accessibility & Performance (P3)
1. **Vite Code Splitting:**
   - Split application chunks using `React.lazy` for secondary views.
   - Reduce main bundle from 1.51 MB to $< 400$ kB.
2. **Responsive Layout Polish:**
   - Test and polish table scroll containers on mobile and tablet viewport widths.
3. **Loading & Empty States:**
   - Add consistent skeleton loaders across all views during async API queries.

---

### PHASE 8 — End-to-End Verification & Quality Gate (P0-P3)
1. **Automated Verification:**
   - Run backend TypeScript check (`npm --prefix backend run build`).
   - Run frontend TypeScript & Vite build (`npm run build`).
   - Run endpoint verification script testing all 25+ endpoints with both Admin and Employee roles to verify RBAC enforcement.
2. **Mandatory Documentation Artifacts:**
   - Generate `SECURITY_AUDIT.md`.
   - Generate `TEST_PLAN.md`.
   - Generate `DEPLOYMENT.md` (Hostinger Unlimited step-by-step guide).
   - Generate `PRODUCTION_READINESS.md`.
