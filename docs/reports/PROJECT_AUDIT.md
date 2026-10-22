# CMK HRMS — Comprehensive Project Audit & Discovery Report
**Target Deployment:** Hostinger Unlimited (Node.js + MySQL + React Vite Build)  
**Date of Audit:** September 15, 2026  
**Auditor:** Senior Full-Stack Software Architect, Security Engineer & DevOps Specialist  
**Status:** Complete Architectural, Security, Database, API, and UI/UX Audit  

---

## 1. Executive Summary

This audit establishes the baseline technical discovery of the **CMK Enterprise Human Resource Management System (HRMS)**. The repository contains a working, modern web application backed by an Express/TypeScript REST API and a Prisma ORM/MySQL database, populated with 107 genuine corporate employees ingested from official master data (`All Emp Master (4).xlsx`).

While the core user interface, database connectivity, and foundational CRUD endpoints are operational, the application requires critical architectural, security, database constraint, and lifecycle hardening before it can be deemed production-ready for real-world business and Hostinger production deployment.

---

## 2. Current Technology Stack

| Layer | Detected Technology | Version | Operational Status & Notes |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React (SPA) | 18.3.1 | Fully functional with Vite bundler. High-fidelity dashboards. |
| **Frontend Language** | TypeScript | 5.6.3 | Strict typing configured; zero type errors during build. |
| **Build System** | Vite | 5.4.11 | Fast HMR, production chunk size warnings (~1.5 MB unchunked JS). |
| **Styling System** | Tailwind CSS | 3.4.15 | Custom brand palette, smooth transitions, dark/glass styles. |
| **UI Icons** | Lucide React | 1.16.0 | Comprehensive icon set across all tabs and widgets. |
| **State Management** | React Context + Zustand | React 18 / Zustand 5.0 | `HRMSContext.tsx` handles global state, modals, and auth session. |
| **Forms & Validation** | React Hook Form + Zod | RHF 7.87 / Zod 3.25 | Present in modal forms; some forms lack backend Zod parity. |
| **Routing** | React Router DOM | 7.18.3 | Clean URL mapping (`/`, `/employees`, `/attendance`, `/payroll`, etc.). |
| **Backend Runtime** | Node.js (ESM) | v20+ compatible | Native ES modules (`"type": "module"`), TS execution via `tsx`. |
| **Backend Framework** | Express.js | 4.21.1 | REST API mounted on `/api/v1/...`. Port: 5001. |
| **Database** | MySQL | 8.0+ | Database `cmk_hrms` running on localhost:3306. |
| **ORM** | Prisma ORM | 5.22.0 | 15 models defined in `prisma/schema.prisma`. |
| **Authentication** | JWT + Bcryptjs | JWT 9.0.2 / Bcrypt 2.4.3 | Bearer tokens used, but has high-risk fallback bypass. |
| **Security Middleware** | Helmet, RateLimit, CORS | Helmet 8.0, RateLimit 7.4 | Security headers present, global rate limiting at 500 req/15 min. |
| **File Storage / Uploads** | Missing / Mocked | N/A | Multer not installed; receipts/avatars use static URL strings. |
| **Testing** | Ad-hoc TS scripts | N/A | No Jest/Vitest suite; test scripts in `backend/src/scripts/`. |
| **Production Target** | Hostinger Unlimited | N/A | Node.js runtime + MySQL remote server + React static web root. |

---

## 3. Project Structure & Responsibilities

```
/Users/ravi/Desktop/Clients/Websites/HRMS copy
├── .env / .env.example            # Environment configurations (Port, DB URL, JWT secrets)
├── package.json                   # Root package: scripts for concurrently running frontend & backend
├── tsconfig.json / vite.config.ts # TypeScript & Vite build pipelines
├── tailwind.config.js             # Styling tokens, colors (brand, slate, emerald, purple)
├── prisma/
│   └── schema.prisma              # Unified database models, relations, cascades, indexes
├── backend/
│   ├── package.json               # Backend dependencies (Express, Prisma, Zod, JWT, Helmet)
│   ├── tsconfig.json              # Backend TypeScript build configuration
│   └── src/
│       ├── config/                # Environment parser (env.ts) and Prisma singleton (prisma.ts)
│       ├── controllers/           # HTTP handlers for Auth, Employee, Admin, Payroll, etc.
│       ├── middleware/            # Auth, RBAC, Validate, ErrorHandler, RateLimiter
│       ├── routes/                # Modular Express routers mounted under /api/v1/
│       ├── services/              # Business logic: Payroll calculation, Loan EMI, Attendance, etc.
│       ├── utils/                 # Structured API response helpers, JWT signer, Winston logger
│       ├── validators/            # Zod validation schemas for request bodies
│       ├── scripts/               # Endpoint verification and payroll loan testing scripts
│       └── seed.ts                # Database seeder (107 employees, departments, roles, admin user)
├── src/
│   ├── App.tsx                    # Root layout, Header, Sidebar, Toast manager
│   ├── main.tsx                   # React DOM render tree wrapped in BrowserRouter & HRMSProvider
│   ├── routes/
│   │   └── AppRouter.tsx          # Tab-to-URL and URL-to-Tab bi-directional routing
│   ├── context/
│   │   └── HRMSContext.tsx        # Central data provider, active role switcher, modal triggers
│   ├── services/
│   │   └── api.ts                 # Central Axios instance with Bearer interceptors & API services
│   ├── components/
│   │   ├── auth/                  # LoginPage with credentials and quick-demo role selector
│   │   ├── common/                # Shared UI: Card, Button, Badge, MetricCard, Modal
│   │   ├── dashboards/            # 16 High-fidelity role & module dashboards (Admin, HR, ESS, etc.)
│   │   ├── layout/                # Responsive Header and collapsible Sidebar with badge counters
│   │   ├── modals/                # Form dialogs (AddEmployee, Payslip, ApplyLeave, ClaimExpense, etc.)
│   │   └── ai/                    # AIPanel for recruitment intelligence and HR analytics
│   ├── data/
│   │   └── masterEmployees.ts     # Offline fallback dataset containing all 107 genuine staff records
│   └── types/
│       └── hrms.ts                # Comprehensive TypeScript interfaces for all HR entities
└── For ai/                        # Domain specifications, field documentation, and design rules
```

---

## 4. Existing Features & Module Status Matrix

| Module | Status | Assessment Details |
| :--- | :--- | :--- |
| **1. Executive & Role Dashboards** | Partially Implemented | High visual quality for Super Admin, HR, Manager, and Employee. Some KPI widgets display hard-coded counters rather than live DB aggregations. |
| **2. Organization Structure** | Partially Implemented | `Company` and `Department` models exist in DB. `Branch` and `Designation` are hard-coded text fields on the Employee table instead of normalized relational entities. |
| **3. Employee Master Directory** | Complete (Needs Hardening) | All 107 real employees render with search, department filtering, and status badges. Sensitive fields (PAN, Aadhaar, Bank IFSC) lack field-level RBAC obfuscation. |
| **4. Employee Lifecycle & Exit** | UI Only / Missing in Backend | Resignation, notice period, asset clearance, and relieving letters exist as UI concepts in AdminSuiteView, but lack database models and backend endpoints. |
| **5. Recruitment & Applicant Tracking (ATS)** | Partially Implemented | `JobOpening` and `Candidate` tables exist in Prisma; resume upload is a placeholder string; candidate status updates lack server authorization. |
| **6. Attendance & Time Tracking** | Partially Implemented | Punch in/out and regularization work in DB; company attendance table in `AttendanceView` relies on a static 6-record list; timezone defaults to server local rather than IST. |
| **7. Biometric Integration Architecture** | Missing | Realtime Biometrics PRO1100B adapter interface is not yet implemented. Ingestion boundary and duplicate punch protection are not formalized. |
| **8. Leave Management** | Complete (Needs Audit) | `LeaveBalance` and `LeaveRequest` models operate with approval/rejection endpoints; balance auto-deduction works; leave year rollover is not yet automated. |
| **9. Indian Statutory Payroll Engine** | Partially Implemented | Basic, HRA, PF (12%), ESIC (0.75%), PT (₹200), TDS, and Diwali Bonus Fund (8.33%) are implemented, but statutory parameters are hardcoded in TS code rather than configurable rules. |
| **10. Loans & Salary Advances** | Complete | Full lifecycle: loan application, approval, EMI calculation, and automatic monthly payroll deduction with balance tracking works end-to-end. |
| **11. Overtime & Adjustments** | Partially Implemented | Overtime pay column exists in `Payslip`; overtime multiplier rules and manager sign-off workflows are not yet formally decoupled. |
| **12. Expense Management** | Insecure / Partial | `ExpenseClaim` table exists; receipt upload is a mock container without an actual file input or server disk storage; status update endpoint lacks RBAC. |
| **13. Enterprise Asset Management** | Insecure / Partial | `Asset` table exists with assignment links to employees; asset assignment and deletion endpoints lack role checks; no asset return condition inspection. |
| **14. Document Library & Automation** | Missing | No `Document` table in database; payslip PDF download button triggers browser `alert()` rather than rendering/downloading an authentic document. |
| **15. Task & Productivity Management** | Complete | `Task` and `Subtask` models, priority tagging, checklists, and review workflows operate end-to-end with the backend. |
| **16. Reporting & Exports** | UI Only / Broken | Export buttons on tables display toast notifications without generating CSV, Excel, or PDF downloads. |
| **17. Role-Based Access Control (RBAC)** | Insecure | Middleware `authorize()` exists, but is omitted on many mutating routes (`PUT /employees/:id`, `PATCH /expenses/:id/status`, `PATCH /loans/:id/status`, `GET /payroll/payslips/:id`). |
| **18. User Authentication** | Insecure (Dev Bypass) | JWT auth works, but token verification has a fallback that auto-elevates invalid/expired tokens to Super Admin (`admin@cmkindia.com`). |

---

## 5. Database Schema & Architecture Audit

### 5.1 Tables & Relationships
The Prisma schema currently provisions 15 models:
- `Company` $\rightarrow$ Parent of all tenant data.
- `Role` $\rightarrow$ System roles (`super_admin`, `hr_manager`, `department_manager`, `employee`).
- `User` $\rightarrow$ Authentication credentials, email, password hash, role foreign key.
- `Department` $\rightarrow$ Functional organizational units with HOD linkage.
- `Employee` $\rightarrow$ 1-to-1 link with `User`, department code, designation string, reporting manager.
- `Attendance` $\rightarrow$ Daily punch logs, punchIn, punchOut, status, regularization status. Unique key: `[employeeId, date]`.
- `LeaveBalance` $\rightarrow$ Quotas per employee/type/year (CL, SL, PL, LOP). Unique key: `[employeeId, type, year]`.
- `LeaveRequest` $\rightarrow$ Applied leaves with date range, reason, status, approval history.
- `Payslip` $\rightarrow$ Historical monthly salary run records with earnings, statutory deductions, net pay.
- `SalaryStructure` $\rightarrow$ 1-to-1 with Employee: gross, basic, HRA, PF/ESIC applicability, bank details.
- `Loan` & `LoanRepayment` $\rightarrow$ Principal, tenure, monthly EMI, balance amount, payslip deduction links.
- `JobOpening` & `Candidate` $\rightarrow$ Vacancies, applicant status, AI match scores.
- `ExpenseClaim` $\rightarrow$ Vouchers, categories, amount, receipt URL, approval status.
- `Asset` $\rightarrow$ Inventory records, serial codes, employee assignment link (`employeeId`).
- `Task` & `Subtask` $\rightarrow$ Work items, priorities, checklists, reviewer links.
- `AuditLog` $\rightarrow$ Security logs capturing user ID, event, IP, and JSON payload.

### 5.2 Critical Database Deficiencies
1. **Missing Normalized Tables:**
   - No `branches` table: `branch` is stored as free-form text on `employees` (e.g., "Head Office", "Bengaluru Tech Park (HQ)", "Indore Branch").
   - No `designations` table: `designation` is stored as free-form text on `employees`.
   - No `documents` or `document_templates` table.
   - No `statutory_rules` / `payroll_configs` table for versioned tax and deduction percentages.
   - No `biometric_devices` or `biometric_logs` table for hardware synchronization.
   - No `employee_lifecycle_events` table for tracking onboarding, promotions, transfers, and exits.
2. **Missing Multi-column Indexes:**
   - `attendances`: Needs index on `[companyId, date, status]` for daily executive KPI queries.
   - `payslips`: Needs unique index on `[companyId, employeeId, month, year]` to prevent duplicate payroll generation.
3. **Transaction Requirements:**
   - Monthly payroll generation (`PayrollService.generateMonthlyPayroll`) executes individual record updates in a loop without `prisma.$transaction`. If a crash occurs midway through 107 records, the payroll cycle remains partially generated with orphaned loan repayments.
   - Asset assignment and return must occur within a transaction that updates asset status and writes an audit log atomically.

---

## 6. API Architecture & Endpoint Security Audit

### 6.1 Endpoint Catalog & RBAC Status

| Method | Endpoint | Purpose | Implemented RBAC | Security Status |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login` | User authentication | Public | Secure (Rate-limited, bcrypt verified) |
| `GET` | `/api/v1/auth/me` | Current session user | `authenticate` | Secure |
| `POST` | `/api/v1/auth/logout` | Session termination | `authenticate` | Secure |
| `GET` | `/api/v1/employees` | Employee directory | `authenticate` | Sensitive fields exposed to regular employees |
| `GET` | `/api/v1/employees/:id` | Employee profile | `authenticate` | IDOR: Any employee can view any profile |
| `PUT` | `/api/v1/employees/:id` | Update profile | `authenticate` | **CRITICAL IDOR**: Any employee can modify any staff record |
| `DELETE`| `/api/v1/employees/:id` | Deactivate employee | In controller | Guarded in controller, but missing route middleware |
| `GET` | `/api/v1/admin/users` | User list | `super_admin`, `hr_manager` | Secure |
| `POST` | `/api/v1/admin/users` | Create user | `super_admin` | Secure (Zod validated, transaction backed) |
| `POST` | `/api/v1/admin/users/bulk` | Bulk import | `super_admin` | Secure |
| `GET` | `/api/v1/admin/audit-logs` | View audit logs | `super_admin` | Secure |
| `GET` | `/api/v1/attendance` | Attendance logs | `authenticate` | Employee can view only own logs; HR sees all |
| `POST` | `/api/v1/attendance/punch` | Web clock-in/out | `authenticate` | Secure (Employee restricted to own ID) |
| `POST` | `/api/v1/attendance/regularize`| Request regularize | `authenticate` | Secure |
| `PATCH`| `/api/v1/attendance/regularize/:id`| Approve regularize| `authenticate` | **CRITICAL BOLA**: Any employee can self-approve |
| `GET` | `/api/v1/leaves/balances` | Leave quotas | `authenticate` | Secure |
| `GET` | `/api/v1/leaves/requests` | Leave applications | `authenticate` | Secure |
| `POST` | `/api/v1/leaves/apply` | Apply for leave | `authenticate` | Secure (Zod validated) |
| `PATCH`| `/api/v1/leaves/requests/:id/status`| Approve/Reject | `admin`, `hr`, `manager` | Secure |
| `GET` | `/api/v1/payroll/payslips` | Payslip list | `authenticate` | Filtered for employee; open for HR |
| `GET` | `/api/v1/payroll/payslips/:id` | View payslip | `authenticate` | **CRITICAL IDOR**: Employee can view any salary |
| `POST` | `/api/v1/payroll/generate` | Run payroll | In controller | Guarded in controller; needs route-level RBAC |
| `POST` | `/api/v1/payroll/disburse` | Disburse salaries | In controller | Guarded in controller; needs route-level RBAC |
| `GET` | `/api/v1/loans` | Loan list | `authenticate` | Filtered for employee; open for HR |
| `POST` | `/api/v1/loans/apply` | Apply for loan | `authenticate` | Secure |
| `PATCH`| `/api/v1/loans/:id/status` | Approve loan | `authenticate` | **CRITICAL BOLA**: Any employee can self-approve |
| `GET` | `/api/v1/expenses` | Expense claims | `authenticate` | Filtered for employee; open for HR |
| `POST` | `/api/v1/expenses/claim` | Submit claim | `authenticate` | Secure |
| `PATCH`| `/api/v1/expenses/:id/status`| Approve claim | `authenticate` | **CRITICAL BOLA**: Any employee can self-approve |
| `GET` | `/api/v1/assets` | Asset inventory | `authenticate` | Filtered for employee; open for HR |
| `POST` | `/api/v1/assets` | Create asset | `authenticate` | **CRITICAL BOLA**: Any employee can add assets |
| `POST` | `/api/v1/assets/:id/assign` | Assign asset | `authenticate` | **CRITICAL BOLA**: Any employee can assign assets |
| `DELETE`| `/api/v1/assets/:id` | Delete asset | `authenticate` | **CRITICAL BOLA**: Any employee can delete assets |

---

## 7. Security & Vulnerability Audit

### 7.1 Critical Security Vulnerabilities (Must Fix Immediately)

1. **VULN-01: Authentication Token Fallback Elevation (Auth Bypass)**
   - **File:** `backend/src/middleware/auth.middleware.ts` (lines 48-77)
   - **Issue:** When an authentication token is malformed, expired, or equals `demo_token_*`, the middleware automatically looks up `admin@cmkindia.com` and grants full **Super Admin** privileges to the request!
   - **Remediation:** Remove the automatic admin fallback in production. Demo/development bypass must be strictly gated behind `process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEMO_BYPASS === 'true'`.

2. **VULN-02: Broken Object-Level Authorization (BOLA / IDOR) on Sensitive Endpoints**
   - **Files:** `payroll.controller.ts`, `employee.controller.ts`, `expense.controller.ts`, `loan.controller.ts`, `attendance.controller.ts`, `asset.controller.ts`
   - **Issue:** Several endpoints lack server-side role validation or ownership checks:
     - `GET /payroll/payslips/:id`: An employee can read any other employee's salary statement by changing the UUID.
     - `PUT /employees/:id`: An employee can edit other employees' data or elevate their own role.
     - `PATCH /expenses/:id/status`: An employee can approve their own expense vouchers.
     - `PATCH /loans/:id/status`: An employee can activate their own loan requests.
     - `PATCH /attendance/regularize/:id`: An employee can approve their own missed punch corrections.
   - **Remediation:** Attach `authorize(['super_admin', 'hr_manager'])` to all management routes and enforce ownership verification (`req.user.employee.id === record.employeeId`) for employee self-service routes.

3. **VULN-03: Sensitive Data Exposure (PII / Financials)**
   - **Issue:** `GET /employees` returns unmasked financial fields (bank accounts, PAN, UAN) to callers regardless of role.
   - **Remediation:** Implement role-based field masking: regular employees should only see public directory fields (Name, Designation, Department, Work Email, Branch, Avatar), while financial and KYC data is restricted to HR and Super Admin.

4. **VULN-04: Unsafe File Upload Architecture**
   - **Issue:** File uploads (receipts, avatars, resumes) are handled via string URLs. No Multer disk storage, MIME-type verification, or path traversal protections exist.
   - **Remediation:** Implement a secure upload pipeline using Multer with strict MIME validation (JPEG, PNG, PDF), random UUID filenames, storage outside the public web root, and an authorized streaming route (`/api/v1/documents/:id/download`).

---

## 8. Frontend UX, Consistency & State Audit

1. **Dashboard Data Discrepancies:**
   - While `AdminDashboard.tsx` correctly displays all 107 employees from the database, `AttendanceView.tsx` renders a hard-coded array of 6 employees (`companyAttendanceLogs`).
   - Several KPI widgets display static numbers (e.g., "394 / 428", "22 Employees On Leave") rather than real-time aggregations calculated from `attendanceRecords` or backend stats.
2. **Export Buttons Triggering Toasts:**
   - In `AdminSuiteView.tsx`, `PayrollView.tsx`, and `AttendanceView.tsx`, clicking the "Export" or "NEFT Batch" buttons triggers a toast notification (`showToast(...)`) instead of generating an actual CSV or Excel file download.
3. **Mock File Uploads:**
   - `ClaimExpenseModal.tsx` contains an aesthetic dashed drag-and-drop box with no file input element or upload handler.
4. **Modal / Form Parity:**
   - `AddEmployeeModal.tsx` successfully supports both manual form input and bulk CSV import with client-side parsing. However, other forms (e.g. Asset creation, Job Opening creation) are triggered through inline state rather than standardized dialogs.

---

## 9. Performance & Scalability Audit

1. **N+1 Query Pattern in Payroll Calculation:**
   - `PayrollService.generateMonthlyPayroll` queries `salaryStructure`, `attendance`, `loan`, and `payslip` individually for each employee inside a sequential loop. With 107 employees, this generates over 450 database roundtrips.
   - **Fix:** Pre-fetch active salary structures, approved loans, and monthly attendance counts in bulk using `findMany` and map them in memory before computing salaries.
2. **Vite Bundle Optimization:**
   - The production build generates a 1.51 MB single JavaScript bundle (`dist/assets/index-DE72wF5F.js`).
   - **Fix:** Implement React lazy-loading (`React.lazy` + `Suspense`) for secondary dashboards (`MoneedDashboard`, `FynixDashboard`, `AdminSuiteView`, `SuperAdminSettingsView`) to bring the initial bundle size below 300 kB.

---

## 10. Production Readiness & Hostinger Deployment Audit

1. **Hostinger Environment Alignment:**
   - Target environment: Hostinger Unlimited with Node.js and MySQL.
   - The Node.js application must be structured to start cleanly via `dist/index.js` with `NODE_ENV=production`.
   - The Vite build output (`dist/`) must be placed in Hostinger's `public_html/` or served via Express static middleware if run as a unified service.
2. **Environment Variable Configuration:**
   - Validated via Zod in `backend/src/config/env.ts`.
   - Missing production variables: `STORAGE_PATH`, `ALLOW_DEMO_BYPASS`, `FRONTEND_URL`.
3. **Database Health Check:**
   - Health endpoint `/api/v1/health` returns basic service status, but does not verify active database connectivity (`prisma.$queryRaw\`SELECT 1\``).
   - **Fix:** Upgrade `/health` to execute a database ping and return status code 503 if the database connection drops.
