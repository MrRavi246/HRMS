# CMK HRMS - Enterprise Architecture & System Context

> **Auditor Notice**: This document is an authoritative, dense, read-only architectural specification of the **CMK HRMS** codebase. It contains complete database schemas, API contracts, execution flows, business formulas, and known risks necessary for any engineer or AI agent to debug, extend, and operate the system without prior codebase familiarity.

---

## 1. Project Overview

### 1.1 Product Purpose
CMK HRMS is a multi-tenant, enterprise-grade Human Resource Management System built for manufacturing, corporate, and multi-campus enterprise operations. It delivers unified workforce management across physical biometrics, daily attendance tracking, statutory payroll compliance, employee profile verification, leave approvals, task workflows, and field operations.

Key capabilities:
- **Biometric & Face Kiosk Attendance**: Dual AI-powered facial recognition terminal (YuNet face detection + SFace feature extraction with cosine matching via ONNX Runtime), hardware biometric turnstiles (Realtime PRO1100B adapter), and mobile GPS geo-fenced clock-ins.
- **Statutory Indian Payroll Engine**: Automated monthly gross-to-net salary computation including EPF (Employee & Employer), ESIC wage ceilings, Professional Tax schedules, TDS income tax withholding, Diwali Bonus voluntary savings fund accrual, and active Loan EMI recoveries.
- **Attendance Permissions**: Granular monthly self-service quota allowing up to 2 Early Going (1 hr max each) and 3 Late Coming (1 hr max each) permissions per month with automatic late penalty clearance upon approval.
- **Two-Stage Leave Workflows**: 1.5 days/month accrual with cumulative rollover; maximum 3 consecutive days per application; 2-stage approval (Department Manager $\rightarrow$ HR Manager); dedicated Outdoor Duty (OD) tracking that marks attendance without debiting leave balances.
- **Employee Master & Life-Cycle**: 101-field master tracker monitoring KYC status, Aadhaar, PAN, UAN, ESIC, bank verification, emergency contacts, education, and onboarding completion percentage.
- **Daily Activity Reporting (DAR)**: Strict 24-hour daily submission window (cut-off 23:59:59 IST) with draft, submission, review, and rejection/revision loops.
- **Tasks & Project Collaboration**: Hierarchical project and task delegation with assignee lists, subtasks, file attachments, and automated 24-hour deadline reminder scanners.

### 1.2 User Roles & Access Boundaries
| Role Identifier | Display Name | Access Scope & Capabilities |
| :--- | :--- | :--- |
| `super_admin` | Director / Super Administrator | Global tenant bypass, multi-company configuration, branch creation, system settings, global audit logs, direct leave/task override. |
| `hr_manager` | HR Manager / HR Executive | Full company lifecycle operations, employee creation/exit, payroll generation & disbursement, stage-2 leave approval, face enrollment, biometric device management. |
| `department_manager` | Department Manager / HOD | Department-scoped oversight, stage-1 leave recommendation (`pending_hr`), DAR review and rejection, team task delegation and review sign-off. |
| `employee` | Regular Employee (Staff / Worker) | Employee Self-Service (ESS): Mobile punch, permission requests, leave applications, DAR submissions, personal todos, payslip access, ID card viewing. |
| `kiosk_device` | Physical Kiosk Terminal | Headless authenticated client identity for office Android/iPad terminals. Restricted to face matching, punch logging, and device health reporting. |

### 1.3 Repository Layout
The repository is structured as a fullstack TypeScript monorepo with client SPA and REST backend separated cleanly:
- `src/`: Client-side single page application built with React 18, Vite, Tailwind CSS, TanStack Query, and Lucide React.
- `backend/`: REST API server built with Express 4, Prisma ORM 5, MySQL, Socket.io, and ONNX Runtime.
- `server.js`: Root production entry point designed for Hostinger LiteSpeed/Node.js selector, loading `./backend/dist/index.js`.
- `public/` & `backend/public/`: Static web assets, fallback avatars, and kiosk audio prompts.
- `uploads/`: Secured disk storage for uploaded employee KYC documents, resignation letters, and expense receipts.

### 1.4 How to Run & Build
All scripts are managed via root `package.json` and `backend/package.json`:

```bash
# 1. Install dependencies across root and backend
npm install
npm --prefix backend install

# 2. Start development servers concurrently (Frontend: 5173, Backend: 5001)
npm run dev

# Or run separately:
npm run dev:frontend   # Runs 'vite'
npm run dev:backend    # Runs 'npm --prefix backend run dev' (tsx watch src/index.ts)

# 3. Database synchronization and seeding
npm run db:push        # Runs 'prisma db push --schema=prisma/schema.prisma'
npm run db:seed        # Runs 'tsx src/seed.ts' in backend

# 4. Generate Prisma Client
npm run prisma:generate # Runs 'prisma generate --schema=prisma/schema.prisma'

# 5. Production build
npm run build          # Builds Vite SPA, generates Prisma client, and compiles backend TypeScript
npm start              # Boots 'node server.js' (launches backend/dist/index.js)
```

---

## 2. Tech Stack & Exact Versions

Verified against root [`package.json`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/package.json) and [`backend/package.json`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/package.json):

### 2.1 Core Runtime & Languages
| Technology | Package Name | Workspace | Exact Version | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| Node.js | `node` | Root / Backend | `>=18.0.0` | Server runtime environment |
| TypeScript | `typescript` | Root / Backend | `^5.9.3` / `^5.6.3` | Type-safe static compilation |
| Dev TS Execution | `tsx` | Backend | `^4.23.15` | Zero-config TypeScript watcher & runner |
| Process Concurrency | `concurrently` | Root Dev | `^10.0.5` | Simultaneous frontend and backend dev boot |

### 2.2 Backend Stack
| Technology | Package Name | Exact Version | Purpose |
| :--- | :--- | :--- | :--- |
| Web Framework | `express` | `^4.21.1` | REST API routing and middleware pipeline |
| ORM & Data Layer | `prisma` & `@prisma/client` | `^5.22.0` | Schema mapping, connection pooling & MySQL query builder |
| Real-Time Engine | `socket.io` | `^4.8.4` | Bi-directional WebSocket communication & room broadcasting |
| Authentication | `jsonwebtoken` | `^9.0.2` | Cryptographic JWT signing and bearer token verification |
| Password Hashing | `bcryptjs` | `^2.4.3` | Salted SHA-512 password hashing |
| Machine Learning | `onnxruntime-node` | `^1.30.0` | Native C++ ONNX runtime for YuNet & SFace models |
| Image Decoding | `jpeg-js` / `pngjs` | `^0.4.4` / `^7.0.0` | Pure JS/Native raw pixel buffer decoders for biometric pipeline |
| Security & Headers | `helmet` | `^8.0.0` | Secure HTTP response headers (configured with CSP disabled) |
| Rate Limiting | `express-rate-limit` | `^7.4.1` | Per-token / IP brute force prevention and kiosk throttling |
| Gzip Compression | `compression` | `^1.8.2` | Deflate/gzip response compression (~70% payload reduction) |
| File Uploads | `multer` | `^2.4.0` | Multi-part form data parser with strict MIME disk storage |
| Spreadsheet Engine| `xlsx` | `^0.18.5` | Excel workbook parser for bulk CTC, bonus, and holiday imports |
| Data Validation | `zod` | `^3.23.8` | Schema validation for HTTP bodies and environment configs |
| Config Management | `dotenv` | `^16.4.5` | Environment variable extraction from candidate paths |

### 2.3 Frontend Stack
| Technology | Package Name | Exact Version | Purpose |
| :--- | :--- | :--- | :--- |
| View Layer | `react` & `react-dom` | `^18.3.1` | UI component tree and reactivity |
| Bundler & Dev Server| `vite` | `^5.4.11` | ESM bundler, dev proxy, and code-splitter |
| CSS Framework | `tailwindcss` | `^3.4.15` | Utility-first design tokens and fluid theme variables |
| PostCSS Pipeline | `postcss` / `autoprefixer` | `^8.4.49` / `^10.4.20` | CSS transformation and vendor prefixing |
| Asset Pre-compression| `vite-plugin-compression` | `^0.5.1` | Build-time gzip and brotli pre-compression |
| Server State | `@tanstack/react-query` | `^5.102.8` | Async caching, background refetching, and query invalidation |
| Client State | `zustand` | `^5.0.15` | Persistent store for authentication session and modal triggers |
| Client Routing | `react-router-dom` | `^7.18.3` | SPA browser routing and history synchronization |
| Icons | `lucide-react` | `^1.16.0` | Unified SVG iconography |
| Data Visualization | `recharts` | `^3.10.1` | Responsive SVG charts for attendance and payroll trends |
| Form Management | `react-hook-form` | `^7.87.0` | Performant uncontrolled form state |
| Form Validation | `@hookform/resolvers` / `zod` | `^5.9.1` / `^3.25.76` | Zod resolver integration for form schemas |
| Headless UI | `@radix-ui/react-*` | `^1.2.0 - ^2.3.8` | Accessible primitives (Dialog, Select, Checkbox, Switch, Label) |
| Network Client | `axios` | `^1.20.0` | HTTP request client with Bearer token & dedupe interceptors |
| Real-Time Client | `socket.io-client` | `^4.8.4` | WebSocket subscription client |
| Utility Classes | `clsx` / `tailwind-merge` | `^2.1.1` / `^2.5.4` | Conditional className resolution and Tailwind conflict merging |
| Canvas & QR | `html2canvas` / `qrcode` | `^1.4.1` / `^1.5.4` | Client-side ID card rendering and QR code generation |

---

## 3. Folder Structure

```
HRMS/
├── server.js                          # Hostinger Node.js production startup file (loads backend/dist/index.js)
├── index.html                         # SPA HTML entry point with viewport & font configurations
├── vite.config.ts                     # Vite build, proxy, and manual rollup chunking configuration
├── tailwind.config.js                 # Tailwind design tokens, brand palettes, and CSS variable bindings
├── tsconfig.json                      # Root TypeScript compiler configuration with @ path aliases
├── package.json                       # Root monorepo dependency and script definitions
├── backend/                           # Express REST API Server
│   ├── package.json                   # Backend dependencies, tsx runner, and Prisma script hooks
│   ├── tsconfig.json                  # Backend ESNext/Node16 TypeScript compiler configuration
│   ├── api.htaccess                   # Apache/LiteSpeed URL rewrites for production API routing
│   ├── models/                        # Pre-trained ONNX models (YuNet detection, SFace 128-d recognition)
│   ├── prisma/
│   │   ├── schema.prisma              # Master database schema (48 models, MySQL provider)
│   │   ├── seed-dynamic-dashboard.ts  # Seed script for realistic dashboard metrics
│   │   └── generated/client/          # Custom Prisma client generation target directory
│   └── src/
│       ├── index.ts                   # Express server bootstrap, middleware chain, cron jobs & graceful shutdown
│       ├── bootstrap-env.ts           # Thread limiter enforcement (OMP=1, UV=2) before native bindings load
│       ├── config/
│       │   ├── env.ts                 # Zod-validated environment variable loader with production safeguards
│       │   └── prisma.ts              # Global PrismaClient singleton with graceful query logging
│       ├── middleware/
│       │   ├── auth.middleware.ts     # JWT cryptographic verification & active user session loading
│       │   ├── rbac.middleware.ts     # Role authorization guards (authorize, authorizeSelfOrRoles)
│       │   ├── taskRbac.middleware.ts # Task creation & status state-machine transition guard
│       │   ├── faceAuth.middleware.ts # Dual JWT authenticator for Kiosk device tokens and User Bearer tokens
│       │   ├── integrationAuth.middleware.ts # SHA-256 device key validator for local sync agents
│       │   ├── rateLimiter.ts         # Global, auth, kiosk registration, and biometric scan rate limiters
│       │   ├── errorHandler.ts        # Centralized error handler and 404 unmatched route fallback
│       │   ├── validate.middleware.ts # Zod schema request body/query/params validator
│       │   └── upload.middleware.ts   # Multer file upload handler with strict MIME validation & UUID naming
│       ├── routes/                    # 32 modular Express routers mounted under /api/v1
│       │   ├── index.ts               # Root router aggregation & health check endpoints
│       │   ├── auth.routes.ts         # Login, logout, profile update, password change
│       │   ├── employee.routes.ts     # Employee CRUD, compensation, workplace, exit, password reset
│       │   ├── attendance.routes.ts   # Punching, regularization, monthly summaries, auto-close EOD
│       │   ├── face.routes.ts         # Kiosk registration, face match-punch, multi-angle enrollment
│       │   ├── leave.routes.ts        # Leave application, balances, and multi-stage status workflows
│       │   ├── payroll.routes.ts      # Payslip generation, disbursement, structures, and Diwali bonus
│       │   ├── task.routes.ts         # Task CRUD, review sign-offs, subtasks, attachments, comments
│       │   └── ...                    # Other functional route files (ctc, dar, reports, events, etc.)
│       ├── controllers/               # 31 Express request handlers extracting parameters & returning JSON
│       ├── services/                  # 35 Business logic implementations & Prisma database queries
│       │   ├── face/                  # Facial recognition engine (YuNet, SFace, alignment, quality score)
│       │   ├── biometric/             # Hardware biometric turnstile log ingestion & adapter layer
│       │   ├── socket.service.ts      # Socket.io room broadcaster (company and user rooms)
│       │   ├── payroll.service.ts     # Gross-to-net calculation engine, loan deductions, and payslips
│       │   ├── attendance.service.ts  # Attendance logging, shift evaluation, late penalties, auto-close EOD
│       │   ├── bulkCtcUpload.service.ts # Excel parsing, employee matching, diff generation, atomic apply
│       │   └── ...                    # Dedicated service modules (dar, leave, notification, reports)
│       ├── utils/
│       │   ├── facePunchRules.ts      # Pure punch classification engine, shift resolution, and cooldown logic
│       │   ├── jwt.ts                 # JWT signing and verification wrappers
│       │   ├── response.ts            # Standardized JSON response builders (sendSuccess, sendError, etc.)
│       │   └── logger.ts              # Structured console/process logger
│       └── validators/                # 7 Zod validation schemas (auth, employee, leave, attendance, etc.)
├── src/                               # Frontend React 18 Application
│   ├── main.tsx                       # ReactDOM client root mounting with QueryClientProvider
│   ├── App.tsx                        # Global layout frame, modal orchestrator, and Toast provider
│   ├── queryClient.ts                 # TanStack QueryClient instance configuration
│   ├── index.css                      # Global Tailwind directives, theme variables, glassmorphism utilities
│   ├── routes/
│   │   └── AppRouter.tsx              # React Router mapping paths to views, with role dashboard routing
│   ├── components/
│   │   ├── layout/                    # Pinned Header, Navigation Sidebar, and Mobile Drawer
│   │   ├── dashboards/                # 33 View dashboards (Admin, HR, Employee, Attendance, Payroll, etc.)
│   │   ├── modals/                    # 27 Lazy-loaded interactive modals (ApplyLeave, AddEmployee, etc.)
│   │   ├── common/                    # Reusable primitives (Card, Button, Badge, Modal, MetricCard)
│   │   ├── auth/                      # LoginPage with persona fast-switchers
│   │   └── ai/                        # AIPanel insights and natural language HR querying
│   ├── context/
│   │   ├── HRMSContext.tsx            # Monolithic global state provider & socket invalidation listener
│   │   └── ThemeContext.tsx           # Dark/light theme state provider
│   ├── store/
│   │   ├── useAuthStore.ts            # Zustand persistent store for active user and auth token
│   │   └── useUIStore.ts              # Zustand store for active tab, sidebar toggle, and modal states
│   ├── hooks/
│   │   └── useHRMSQueries.ts          # TanStack Query custom hooks for all API endpoints
│   ├── services/
│   │   ├── api.ts                     # Centralized Axios client, deduplication map, and service exports
│   │   └── socket.ts                  # Socket.io client singleton and useLiveSocket turnstile hook
│   ├── types/
│   │   └── hrms.ts                    # Complete TypeScript domain interfaces and type definitions
│   └── utils/                         # Currency formatters, date helpers, number-to-words, employee scoping
├── uploads/                           # Uploaded employee documents, photos, and expense attachments
└── dist/                              # Compiled static production bundle (Vite output)
```

---

## 4. Environment & Configuration

### 4.1 Complete Environment Variable Dictionary
| Variable Name | Required? | Default Value | Target Scope | Description |
| :--- | :---: | :--- | :--- | :--- |
| `PORT` | Yes | `5001` | Backend | HTTP listen port, or Unix socket path string when hosted behind Phusion Passenger. |
| `NODE_ENV` | Yes | `production` | Backend / Root | Application runtime environment (`development`, `production`, `test`). |
| `DATABASE_URL` | Yes | `mysql://...` | Backend / Prisma | MySQL connection URL. Must include connection pool parameters on constrained hosts: `?connection_limit=3&pool_timeout=10`. |
| `JWT_SECRET` | Yes | *Redacted* | Backend | Cryptographic secret key for signing session and kiosk tokens. Strictly required $\ge 32$ chars in production. |
| `JWT_EXPIRES_IN` | No | `7d` | Backend | Expiration duration for signed bearer tokens. |
| `CORS_ORIGIN` | Yes | `https://cmkhr.com,...` | Backend | Comma-separated list of allowed origins. Also dynamically whitelists localhost, 127.0.0.1, and private LAN IPs (`192.168.*`, `10.*`, `172.16-31.*`). |
| `ALLOW_DEMO_AUTH` | No | `false` | Backend | Boolean flag allowing demo tokens (`demo`, `auth_emp_*`) to bypass JWT verification in development. |
| `STORAGE_PATH` | No | `./uploads` | Backend | Absolute or relative path to store uploaded PDFs, employee avatars, and expense receipts. |
| `OMP_NUM_THREADS` | No | `1` | Backend Native | OpenMP thread limit enforced in `bootstrap-env.ts` to prevent ONNX Runtime from breaching host thread caps. |
| `UV_THREADPOOL_SIZE`| No | `2` | Backend Native | Node.js libuv worker pool size enforced in `bootstrap-env.ts` to conserve OS threads under CloudLinux LVE. |
| `KIOSK_ADMIN_PIN` | No | `1234` | Backend Face | Master PIN required to register a physical tablet device as an authorized kiosk terminal. |
| `FACE_COSINE_THRESHOLD` | No | `0.65` | Backend Face | Minimum cosine similarity score required for a 1:N facial biometric match. |
| `FACE_MATCH_MARGIN` | No | `0.08` | Backend Face | Minimum score difference required between top candidate and second-best candidate to prevent ambiguity. |
| `FACE_DUPLICATE_THRESHOLD`| No| `0.55` | Backend Face | Maximum similarity allowed to another employee when enrolling a new face to avoid biometric duplication. |
| `LUNCH_WINDOW_START` | No | `12:00` | Backend Attendance | Start of lunch period (HH:mm) for automatic punch classification. |
| `LUNCH_WINDOW_END` | No | `14:00` | Backend Attendance | End of lunch period (HH:mm) for automatic punch classification. |
| `FACE_PUNCH_COOLDOWN_SECONDS`| No| `60` | Backend Attendance | Debounce period preventing rapid duplicate scans by the same person standing in front of the kiosk. |
| `LATE_GRACE_MINUTES` | No | `10` | Backend Attendance | Grace minutes past shift start time before attendance is tagged as `late`. |
| `MIN_GAP_AFTER_LUNCH_IN_MINUTES`| No| `5` | Backend Attendance | Minimum waiting minutes required after return from lunch before check-out is permitted. |
| `SHIFT_END_EARLY_TOLERANCE_MINUTES`| No| `30` | Backend Attendance | Minutes before shift end where punches classify as final `CHECK_OUT` rather than `LUNCH_OUT`. |
| `VITE_API_BASE_URL` | No | `https://api.cmkhr.com/api/v1` | Frontend Vite | Client REST endpoint. Defaults to `http://localhost:5001/api/v1` in dev mode. |
| `VITE_BACKEND_URL` | No | `http://localhost:5001` | Frontend Dev | Proxy destination used by Vite development server for `/api` requests. |
| `CLIENT_DIST_PATH` | No | *Auto-detected* | Backend Static | Optional file-system path override for static frontend distribution build directory. |

### 4.2 Configuration Loading Architecture
1. **Thread Limiting Bootstrap** ([`backend/src/bootstrap-env.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/bootstrap-env.ts)):
   Executes before any other module loads. Enforces `process.env.OMP_NUM_THREADS = '1'` and `process.env.UV_THREADPOOL_SIZE = '2'`. This is essential on CloudLinux LVE shared environments (like Hostinger) with strict 120-thread process execution caps.
2. **Environment Validation** ([`backend/src/config/env.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/config/env.ts)):
   Scans candidate `.env` paths (`process.cwd()/.env`, `backend/.env`, `../../.env`). Validates variables against a strict Zod schema. If in production and `JWT_SECRET` is missing or $<32$ characters, the process immediately crashes with a fatal error.
3. **Database Connection Initialization** ([`backend/src/config/prisma.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/config/prisma.ts)):
   Initializes the `PrismaClient` singleton with debounced query error logging.
4. **Vite Development Proxy** ([`vite.config.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/vite.config.ts)):
   Configures dev server on port `5173`. Proxies `/api` calls to `http://localhost:5001`. Configures manual rollup vendor chunks (`vendor`, `icons`, `charts`, `query`, `forms`, `radix`, `socket`, `state`).


---

## 5. Database (Prisma ORM & MySQL)

The data layer uses **Prisma ORM 5.22.0** with **MySQL 8.0 / MariaDB 10.x**. The schema defines **48 models**, **0 Prisma enums** (all statuses and types use `VARCHAR` with application-layer TypeScript/Zod validation), and **90 explicit relational foreign keys**.

### 5.1 Multi-Tenancy & Tenant Scoping Pattern
The system enforces strict multi-tenancy through **`companyId`** foreign keys:
- **43 of 48 models** contain a direct `companyId` column referencing `Company.id` with `onDelete: Cascade`.
- The remaining 5 models are either global system singletons (`Role`), or child records scoped indirectly through their parent relation:
  - `LoanRepayment` $\rightarrow$ scoped through `loanId` $\rightarrow$ `Loan.companyId`.
  - `ProjectMember` $\rightarrow$ scoped through `projectId` $\rightarrow$ `Project.companyId`.
  - `TaskAssignee` & `Subtask` $\rightarrow$ scoped through `taskId` $\rightarrow$ `Task.companyId`.
  - `UserPreference` $\rightarrow$ scoped directly to `userId` $\rightarrow$ `User.companyId`.
- **Query Convention**: Every Prisma repository query MUST include `where: { companyId, ... }` to guarantee multi-tenant data isolation.

### 5.2 Soft-Delete & Audit Fields Pattern
- **Soft-Delete**:
  - `Task` and `Project` feature explicit soft-delete columns: `isDeleted Boolean @default(false)` with index on `isDeleted`.
  - `Employee` models lifecycle exits via state machine (`status = 'resigned' | 'terminated'`) rather than hard deletion, with metadata stored in `EmployeeLifecycleEvent`.
  - Child transactional records (such as attendance punches and payslips) use hard deletes cascading from the parent `Employee` or `Company`.
- **Audit Columns**:
  - `createdAt DateTime @default(now())` is present on 44 models.
  - `updatedAt DateTime @updatedAt` is present on 34 models.
  - Granular reviewer audit trails: `submittedAt`, `reviewedById`, `reviewedByName`, `reviewedAt`, `approvedById`, `approvedAt`, `rejectionReason`.

### 5.3 Complete Entity Relationship Diagram (Mermaid)
```mermaid
erDiagram
    Company ||--o{ User : "has"
    Company ||--o{ Employee : "employs"
    Company ||--o{ Department : "contains"
    Company ||--o{ Branch : "operates"
    Company ||--o{ WorkingSite : "maintains"
    Company ||--o{ Shift : "schedules"
    Company ||--o{ Holiday : "observes"
    Company ||--o{ Attendance : "logs"
    Company ||--o{ LeaveRequest : "manages"
    Company ||--o{ Payslip : "issues"
    Company ||--o{ Project : "owns"

    Role ||--o{ User : "defines"
    User ||--o| Employee : "profile_for"
    User ||--o| UserPreference : "customizes"

    Department ||--o{ Employee : "assigns"
    Department ||--o{ Designation : "structures"
    Branch ||--o{ Employee : "stations"
    Shift ||--o{ Employee : "regulates"
    WorkingSite ||--o{ Employee : "deploys"

    Employee ||--o| SalaryStructure : "earns"
    Employee ||--o| EmployeeMaster : "tracks"
    Employee ||--o| FaceEnrollment : "biometrics"
    Employee ||--o{ FingerprintEnrollment : "biometrics"
    Employee ||--o{ Attendance : "punches"
    Employee ||--o{ AttendancePermission : "requests"
    Employee ||--o{ LeaveBalance : "accumulates"
    Employee ||--o{ LeaveRequest : "applies"
    Employee ||--o{ Payslip : "receives"
    Employee ||--o{ Loan : "borrows"
    Employee ||--o{ ExpenseClaim : "claims"
    Employee ||--o{ Document : "submits"
    Employee ||--o{ DailyActivityReport : "files"
    Employee ||--o{ TaskAssignee : "assigned"
    Employee ||--o{ ProjectMember : "participates"

    Loan ||--o{ LoanRepayment : "repaid_by"
    Payslip ||--o{ LoanRepayment : "deducts"
    Project ||--o{ Task : "groups"
    Task ||--o{ Subtask : "breaks_into"
    Task ||--o{ TaskAssignee : "delegates"

    AttendanceIntegrationDevice ||--o{ AttendanceSyncLog : "records"
    AttendanceIntegrationDevice ||--o{ AttendanceSyncError : "fails"
    AttendanceIntegrationDevice ||--o{ AttendancePunchLog : "streams"
```

### 5.4 Complete Model Catalog (48 Models)

#### 1. Core Tenant & Identity Models
| Model Name | SQL Table | Key Fields, Types & Defaults | Unique Constraints & Indexes | Relations & Cascades |
| :--- | :--- | :--- | :--- | :--- |
| **`Company`** | `companies` | `id` (UUID PK), `name` (VarChar 191), `slug` (VarChar 191), `domain` (VarChar 191 nullable), `status` (VarChar 50, default "active"), `createdAt`, `updatedAt` | `@unique(slug)` | Has-many: User, Employee, Department, Attendance, LeaveRequest, LeaveBalance, Payslip, JobOpening, Candidate, ExpenseClaim, Asset, AuditLog, Branch, WorkingSite, Shift, Document, Holiday, Project, Task, AttendanceIntegrationDevice, etc. |
| **`Role`** | `roles` | `id` (Int PK autoincrement), `name` (VarChar 50), `description` (VarChar 191 nullable), `permissions` (Json nullable), `createdAt`, `updatedAt` | `@unique(name)` | Has-many: User |
| **`User`** | `users` | `id` (UUID PK), `companyId` (UUID FK), `roleId` (Int FK), `name` (VarChar 191), `email` (VarChar 191), `password` (VarChar 191), `avatar` (VarChar 191 nullable), `phone` (VarChar 50 nullable), `status` (VarChar 50, default "active"), `customPermissions` (Json nullable), `createdAt`, `updatedAt` | `@unique([companyId, email])`, `@@index([companyId])`, `@@index([roleId])`, `@@index([email])` | `company` (Cascade), `role` (Restrict), Has-one: Employee, UserPreference; Has-many: AuditLog, PersonalTodo, Notification |
| **`UserPreference`** | `user_preferences` | `id` (UUID PK), `userId` (UUID FK), `theme` (VarChar 20, default "light"), `compactMode` (Boolean, default false), `accentColor` (VarChar 20, default "slate"), `createdAt`, `updatedAt` | `@unique(userId)` | `user` (Cascade) |

#### 2. Organizational Hierarchy Models
| Model Name | SQL Table | Key Fields, Types & Defaults | Unique Constraints & Indexes | Relations & Cascades |
| :--- | :--- | :--- | :--- | :--- |
| **`Department`** | `departments` | `id` (UUID PK), `companyId` (UUID FK), `name` (VarChar 191), `code` (VarChar 50), `hodName` (VarChar 191 nullable), `hodDesignation` (VarChar 191 nullable), `membersCount` (Int, default 0), `status` (VarChar 50, default "active"), `createdAt`, `updatedAt` | `@unique([companyId, code])`, `@@index([companyId])` | `company` (Cascade), Has-many: Employee, Designation |
| **`Branch`** | `branches` | `id` (UUID PK), `companyId` (UUID FK), `code` (VarChar 50), `name` (VarChar 191), `address`, `city`, `state`, `timezone` (default "Asia/Kolkata"), `geofenceLat`, `geofenceLng`, `geofenceRadius` (Float default 100), `isHeadOffice` (Boolean default false), `status` (VarChar 50 default "active"), `createdAt`, `updatedAt` | `@unique([companyId, code])`, `@@index([companyId])` | `company` (Cascade), Has-many: Employee, Holiday |
| **`WorkingSite`** | `working_sites` | `id` (UUID PK), `companyId` (UUID FK), `name` (VarChar 191), `code` (VarChar 50 nullable), `type` (VarChar 50 default "factory"), `address` (Text nullable), `status` (VarChar 50 default "active"), `createdAt`, `updatedAt` | `@unique([companyId, name])`, `@@index([companyId])` | `company` (Cascade), Has-many: Employee |
| **`Designation`** | `designations` | `id` (UUID PK), `companyId` (UUID FK), `departmentId` (UUID FK nullable), `code` (VarChar 50), `title` (VarChar 191), `level` (Int default 1), `description` (Text nullable), `status` (VarChar 50 default "active"), `createdAt`, `updatedAt` | `@unique([companyId, code])`, `@@index([companyId])`, `@@index([departmentId])` | `company` (Cascade), `department` (SetNull), Has-many: Employee |
| **`Shift`** | `shifts` | `id` (UUID PK), `companyId` (UUID FK), `code` (VarChar 50), `name` (VarChar 100), `inTime` (VarChar 20), `outTime` (VarChar 20), `cutoffTime` (VarChar 20 nullable), `workingHours` (Float default 9.0), `status` (VarChar 50 default "active"), `createdAt`, `updatedAt` | `@unique([companyId, code])`, `@@index([companyId])` | `company` (Cascade), Has-many: Employee |

#### 3. Employee & Master Profile Models
| Model Name | SQL Table | Key Fields, Types & Defaults | Unique Constraints & Indexes | Relations & Cascades |
| :--- | :--- | :--- | :--- | :--- |
| **`Employee`** | `employees` | `id` (UUID PK), `companyId` (UUID FK), `userId` (UUID FK), `employeeCode` (VarChar 50), `department` (VarChar 191), `departmentId` (UUID FK nullable), `branch` (VarChar 191), `branchId` (UUID FK nullable), `workingSite` (VarChar 191 nullable), `workingSiteId` (UUID FK nullable), `designation` (VarChar 191), `designationId` (UUID FK nullable), `shift` (VarChar 191), `shiftId` (UUID FK nullable), `reportingManagerId` (UUID nullable), `reportingManagerName` (VarChar 191 nullable), `joiningDate` (Date), `phone` (VarChar 50 nullable), `status` (VarChar 50 default "active" - active/resigned/terminated), `allowMobilePunch` (Boolean default false), `panNumber`, `aadharNumber`, `uanNumber`, `esicNumber`, `kycStatus` (VarChar 50 default "pending"), `avatar` (Text nullable), `facePhotoUrl` (Text nullable), `createdAt`, `updatedAt` | `@unique([companyId, employeeCode])`, `@unique(userId)`, `@@index([companyId])`, `@@index([department])`, `@@index([status])`, `@@index([companyId, status])` | `company` (Cascade), `user` (Cascade), `departmentRel` (SetNull), `branchRel` (SetNull), `workingSiteRel` (SetNull), `designationRel` (SetNull), `shiftRel` (SetNull); Has-many: Attendance, Leaves, Payslips, Documents, DARs, Tasks, etc. |
| **`EmployeeMaster`** | `employee_masters` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), 101 comprehensive HR fields: Personal details (fatherName, motherName, dob, bloodGroup, maritalStatus, religion), Current/Permanent Address (full street, city, pin, state), Bank info (bankName, accountNo, ifsc, branch, accountType), Statutory numbers (pan, aadhar, uan, pfNo, esicNo), Work metadata (division, grade, costCenter, probationMonths, confirmationDate, noticeDays), Verification fields (`completionPercentage` Int default 0, `verificationStatus` default "pending", verifiedAt, verifiedBy), `createdAt`, `updatedAt` | `@unique(employeeId)`, `@@index([companyId])`, `@@index([employeeId])`, `@@index([completionPercentage])`, `@@index([verificationStatus])` | `employee` (Cascade) |
| **`EmployeeLifecycleEvent`** | `employee_lifecycle_events` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `eventType` (VarChar 50 - resignation, termination, transfer, promotion), `eventDate` (Date), `noticePeriodDays` (Int nullable), `lastWorkingDate` (Date nullable), `reason` (Text nullable), `remarks` (Text nullable), `recordedById` (UUID nullable), `createdAt` | `@@index([companyId])`, `@@index([employeeId])`, `@@index([eventType])` | `company` (Cascade), `employee` (Cascade) |
| **`Document`** | `documents` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `title` (VarChar 191), `category` (VarChar 50 - kyc, contract, education, experience, medical, resignation, other), `fileUrl` (Text), `fileName` (VarChar 255), `fileSize` (Int), `mimeType` (VarChar 100), `isVerified` (Boolean default false), `verifiedById` (UUID nullable), `verifiedAt` (DateTime nullable), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([employeeId])`, `@@index([category])` | `company` (Cascade), `employee` (Cascade) |

#### 4. Attendance, Biometrics & Permissions Models
| Model Name | SQL Table | Key Fields, Types & Defaults | Unique Constraints & Indexes | Relations & Cascades |
| :--- | :--- | :--- | :--- | :--- |
| **`Attendance`** | `attendances` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `date` (Date), `punchIn` (VarChar 20 nullable), `punchOut` (VarChar 20 nullable), `workingHours` (VarChar 50 nullable), `status` (VarChar 50 default "present" - present/late/half_day/absent/on_leave/holiday/weekly_off), `location` (VarChar 191 nullable), `geofenceValid` (Boolean default false), `overtimeMinutes` (Int default 0), `regularizationStatus` (VarChar 50 nullable - pending/approved/rejected), `regularizationReason` (Text nullable - stores JSON session timeline & metadata), `approvedById` (UUID nullable), `createdAt`, `updatedAt` | `@unique([employeeId, date])`, `@@index([companyId])`, `@@index([date])`, `@@index([status])`, `@@index([companyId, date, status])` | `company` (Cascade), `employee` (Cascade) |
| **`AttendancePermission`** | `attendance_permissions` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `type` (VarChar 50 - late_coming / early_going), `date` (Date), `durationMinutes` (Int default 60), `expectedTime` (VarChar 20 nullable), `shiftTiming` (VarChar 100 nullable), `reason` (Text), `status` (VarChar 50 default "pending" - pending/approved/rejected), `approvedById` (UUID nullable), `approvedAt` (DateTime nullable), `rejectionReason` (Text nullable), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([employeeId, date])`, `@@index([companyId, status])` | `company` (Cascade), `employee` (Cascade) |
| **`FaceEnrollment`** | `face_enrollments` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `embedding` (Json - 128-dim Float array from SFace), `qualityScore` (Float default 1.0), `frontPhotoUrl` (Text nullable), `leftPhotoUrl` (Text nullable), `rightPhotoUrl` (Text nullable), `variationPhotoUrl` (Text nullable), `enrolledById` (UUID nullable), `enrolledAt` (DateTime default now()), `updatedAt` | `@unique(employeeId)`, `@@index([companyId])` | `company` (Cascade), `employee` (Cascade) |
| **`FingerprintEnrollment`** | `fingerprint_enrollments` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `fingerIndex` (Int - 0 to 9), `templateData` (Text - ISO 19794-2 template), `templateFormat` (VarChar 50 default "ISO19794_2"), `qualityScore` (Float default 100), `enrolledAt` (DateTime default now()), `updatedAt` | `@unique([companyId, employeeId, fingerIndex])`, `@@index([companyId, employeeId])` | `company` (Cascade), `employee` (Cascade) |
| **`BiometricAuditLog`** | `biometric_audit_logs` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK nullable), `action` (VarChar 50 - enroll, unenroll, match, reject, override), `modality` (VarChar 50 - face, fingerprint), `deviceId` (VarChar 100 nullable), `confidence` (Float nullable), `ipAddress` (VarChar 50 nullable), `performedById` (UUID nullable), `metadata` (Json nullable), `createdAt` | `@@index([companyId, employeeId])`, `@@index([createdAt])` | `company` (Cascade), `employee` (SetNull) |
| **`AttendanceIntegrationDevice`** | `attendance_integration_devices` | `id` (UUID PK), `companyId` (UUID FK), `deviceId` (VarChar 100), `deviceName` (VarChar 191), `deviceType` (VarChar 50 default "turnstile_biometric"), `vendor` (VarChar 100 default "Realtime"), `model` (VarChar 100 default "PRO1100B"), `apiKeyHash` (VarChar 255 - SHA-256), `apiKeyPrefix` (VarChar 20), `ipAddress` (VarChar 64 nullable), `port` (Int nullable), `lastSeenAt` (DateTime nullable), `status` (VarChar 50 default "active"), `syncRequested` (Boolean default false), `syncSchedule` (VarChar 50 default "realtime"), `createdAt`, `updatedAt` | `@unique([companyId, deviceId])`, `@@index([companyId])`, `@@index([status])` | `company` (Cascade), Has-many: SyncLog, SyncError, PunchLog |
| **`AttendanceSyncLog`** | `attendance_sync_logs` | `id` (UUID PK), `companyId` (UUID FK), `deviceId` (UUID FK), `startedAt` (DateTime default now()), `completedAt` (DateTime nullable), `status` (VarChar 50 - in_progress, success, partial, failed), `totalRecordsFetched` (Int default 0), `newRecordsInserted` (Int default 0), `duplicateRecordsSkipped` (Int default 0), `errorRecordsCount` (Int default 0), `durationMs` (Int default 0), `errorMessage` (Text nullable), `createdAt` | `@@index([companyId])`, `@@index([deviceId])`, `@@index([startedAt])` | `company` (Cascade), `device` (Cascade) |
| **`AttendanceSyncError`** | `attendance_sync_errors` | `id` (UUID PK), `companyId` (UUID FK), `deviceId` (UUID FK nullable), `employeeCode` (VarChar 50 nullable), `rawRecordPayload` (Text), `errorMessage` (Text), `errorType` (VarChar 50 - employee_not_found, parse_error, db_error), `receivedAt` (DateTime default now()), `isResolved` (Boolean default false), `resolvedAt` (DateTime nullable), `resolvedBy` (UUID nullable) | `@@index([companyId])`, `@@index([deviceId])`, `@@index([employeeCode])`, `@@index([receivedAt])` | `company` (Cascade), `device` (SetNull), Has-many: PunchLog |
| **`AttendancePunchLog`** | `attendance_punch_logs` | `id` (UUID PK), `companyId` (UUID FK), `deviceId` (UUID FK nullable), `employeeCode` (VarChar 50), `punchDateTime` (DateTime), `direction` (VarChar 20 - In / Out), `verificationMode` (VarChar 50 - Fingerprint / Face / Card / PIN), `sourceRecordId` (VarChar 100 nullable), `rawPayload` (Text nullable), `isProcessed` (Boolean default false), `processedAttendanceId` (UUID nullable), `createdAt` | `@unique([companyId, sourceRecordId])`, `@@index([companyId, employeeCode])`, `@@index([punchDateTime])` | `company` (Cascade), `device` (SetNull) |

#### 5. Leave & Holiday Models
| Model Name | SQL Table | Key Fields, Types & Defaults | Unique Constraints & Indexes | Relations & Cascades |
| :--- | :--- | :--- | :--- | :--- |
| **`LeaveBalance`** | `leave_balances` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `type` (VarChar 50 default "LEAVE"), `allocated` (Float default 18.0), `used` (Float default 0.0), `pending` (Float default 0.0), `remaining` (Float default 18.0), `monthlyAccrual` (Float default 1.5), `year` (Int default 2026), `createdAt`, `updatedAt` | `@unique([employeeId, type, year])`, `@@index([companyId])` | `company` (Cascade), `employee` (Cascade) |
| **`LeaveRequest`** | `leave_requests` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `type` (VarChar 100), `startDate` (Date), `endDate` (Date), `days` (Float), `session` (VarChar 20 default "full"), `reason` (Text), `status` (VarChar 50 default "pending_manager" - pending_manager / pending_hr / approved / rejected / cancelled), `managerApprovalStatus` (VarChar 50 default "pending"), `managerApprovedAt` (DateTime nullable), `managerApprovedById` (UUID nullable), `hrApprovalStatus` (VarChar 50 default "pending"), `hrApprovedAt` (DateTime nullable), `hrApprovedById` (UUID nullable), `appliedOn` (DateTime default now()), `rejectionReason` (Text nullable), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([employeeId])`, `@@index([status])` | `company` (Cascade), `employee` (Cascade) |
| **`Holiday`** | `holidays` | `id` (UUID PK), `companyId` (UUID FK), `branchId` (UUID FK nullable), `branchName` (VarChar 191 default "All"), `name` (VarChar 191), `date` (Date), `type` (VarChar 50 default "National"), `description` (Text nullable), `year` (Int default 2026), `status` (VarChar 50 default "active"), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([branchId])`, `@@index([date])` | `company` (Cascade), `branch` (SetNull) |

#### 6. Compensation, Payroll & Loans Models
| Model Name | SQL Table | Key Fields, Types & Defaults | Unique Constraints & Indexes | Relations & Cascades |
| :--- | :--- | :--- | :--- | :--- |
| **`SalaryStructure`** | `salary_structures` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `ctc` (Float), `grossSalary` (Float), `basicSalary` (Float), `hra` (Float), `conveyance` (Float default 0), `specialAllowance` (Float default 0), `pfApplicable` (Boolean default true), `pfType` (VarChar 20 default "percentage"), `pfValue` (Float default 12.0), `employerPfApplicable` (Boolean default true), `employerPfType` (VarChar 20 default "percentage"), `employerPfValue` (Float default 13.0), `esicApplicable` (Boolean default false), `ptApplicable` (Boolean default true), `ptAmount` (Float default 200), `tdsMonthly` (Float default 0), `diwaliBonusApplicable` (Boolean default true), `diwaliBonusType` (VarChar 20 default "percentage"), `diwaliBonusValue` (Float default 8.33), `bankName`, `accountNumber`, `ifscCode`, `createdAt`, `updatedAt` | `@unique(employeeId)`, `@@index([companyId])` | `company` (Cascade), `employee` (Cascade) |
| **`Payslip`** | `payslips` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `month` (VarChar 50), `year` (Int), `grossSalary` (Float), `basicSalary` (Float), `hra` (Float), `conveyance` (Float default 0), `specialAllowance` (Float default 0), `overtimePay` (Float default 0), `diwaliBonusPayout` (Float default 0), `totalEarnings` (Float), `pf` (Float), `employerPf` (Float default 0), `esic` (Float), `pt` (Float), `tds` (Float default 0), `loanEmi` (Float default 0), `diwaliBonusDeduction` (Float default 0), `lopDeduction` (Float default 0), `gratuity` (Float default 0), `totalDeductions` (Float), `netSalary` (Float), `workingDays` (Int default 30), `unpaidDays` (Int default 0), `remarks` (Text nullable), `status` (VarChar 50 default "processed" - processed / paid), `paidOn` (VarChar 50 nullable), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([employeeId])`, `@@index([companyId, month, year])` | `company` (Cascade), `employee` (Cascade), Has-many: LoanRepayment |
| **`SalaryRevision`** | `salary_revisions` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `effectiveFrom` (Date), `effectiveTo` (Date nullable), `previousCtc` (Float), `newCtc` (Float), `previousGross` (Float), `newGross` (Float), `previousBasic` (Float), `newBasic` (Float), `revisionType` (VarChar 50 default "increment"), `reason` (Text nullable), `revisedById` (UUID nullable), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([employeeId])`, `@@index([effectiveFrom, effectiveTo])` | `company` (Cascade), `employee` (Cascade) |
| **`BulkCtcUpload`** | `bulk_ctc_uploads` | `id` (UUID PK), `companyId` (UUID FK), `token` (VarChar 100), `fileName` (VarChar 255), `uploadedBy` (UUID), `status` (VarChar 50 default "scanned" - scanned / applied / rejected), `mode` (VarChar 50 default "next_month"), `totalRows` (Int), `matchedCount` (Int), `missingCount` (Int), `errorCount` (Int), `warningCount` (Int), `appliedAt` (DateTime nullable), `createdAt`, `updatedAt` | `@unique(token)`, `@@index([companyId])`, `@@index([token])` | `company` (Cascade), Has-many: CtcChangeHistory |
| **`CtcChangeHistory`** | `ctc_change_histories` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `bulkUploadId` (UUID FK nullable), `effectiveDate` (Date), `oldCtc` (Float), `newCtc` (Float), `difference` (Float), `changedBy` (UUID), `changeSource` (VarChar 50 default "bulk_upload"), `createdAt` | `@@index([companyId])`, `@@index([employeeId])`, `@@index([bulkUploadId])` | `company` (Cascade), `employee` (Cascade), `bulkUpload` (SetNull) |
| **`BonusRecord`** | `bonus_records` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `year` (Int), `annualBasicSalary` (Float default 0), `bonusPercentage` (Float default 8.33), `bonusAmount` (Float), `disbursed` (Boolean default false), `disbursedAt` (DateTime nullable), `remarks` (Text nullable), `createdAt`, `updatedAt` | `@unique([companyId, employeeId, year])`, `@@index([companyId])`, `@@index([employeeId])`, `@@index([year])` | `company` (Cascade), `employee` (Cascade) |
| **`Loan`** | `loans` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `loanType` (VarChar 50 default "salary_advance"), `principalAmount` (Float), `tenureMonths` (Int), `monthlyEmi` (Float), `balanceAmount` (Float), `totalPaid` (Float default 0), `paidMonths` (Int default 0), `status` (VarChar 50 default "active" - active / completed / rejected), `disbursedDate` (Date), `reason` (Text nullable), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([employeeId])`, `@@index([status])` | `company` (Cascade), `employee` (Cascade), Has-many: LoanRepayment |
| **`LoanRepayment`** | `loan_repayments` | `id` (UUID PK), `loanId` (UUID FK), `payslipId` (UUID FK nullable), `amount` (Float), `deductedMonth` (VarChar 50), `deductedDate` (DateTime default now()), `createdAt` | `@@index([loanId])`, `@@index([payslipId])` | `loan` (Cascade), `payslip` (SetNull) |

#### 7. Operations, Projects, Tasks & Collaboration Models
| Model Name | SQL Table | Key Fields, Types & Defaults | Unique Constraints & Indexes | Relations & Cascades |
| :--- | :--- | :--- | :--- | :--- |
| **`Project`** | `projects` | `id` (UUID PK), `companyId` (UUID FK), `name` (VarChar 191), `code` (VarChar 50 nullable), `description` (Text nullable), `status` (VarChar 50 default "active"), `startDate` (Date nullable), `endDate` (Date nullable), `ownerId` (UUID nullable), `isDeleted` (Boolean default false), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([ownerId])`, `@@index([isDeleted])` | `company` (Cascade), Has-many: Task, ProjectMember |
| **`ProjectMember`** | `project_members` | `id` (UUID PK), `projectId` (UUID FK), `employeeId` (UUID FK), `role` (VarChar 50 default "member"), `joinedAt` (DateTime default now()), `createdAt` | `@unique([projectId, employeeId])`, `@@index([projectId])` | `project` (Cascade), `employee` (Cascade) |
| **`Task`** | `tasks` | `id` (UUID PK), `companyId` (UUID FK), `projectId` (UUID FK nullable), `title` (VarChar 200), `description` (Text nullable), `status` (VarChar 30 default "todo" - todo / in_progress / under_review / completed / closed), `priority` (VarChar 30 default "medium"), `dueDate` (Date nullable), `deadline` (DateTime nullable), `progress` (Int default 0), `completed` (Boolean default false), `assignedToId` (UUID FK), `assignedById` (UUID nullable), `createdById` (UUID nullable), `department` (VarChar 100 nullable), `attachments` (Json nullable), `comments` (Json nullable), `taskType` (VarChar 50 default "task"), `reviewerId` (UUID nullable), `reviewStatus` (VarChar 50 default "none"), `isDeleted` (Boolean default false), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([assignedToId])`, `@@index([status])`, `@@index([isDeleted])`, `@@index([projectId])` | `company` (Cascade), `assignedTo` (Cascade), `project` (SetNull); Has-many: Subtask, TaskAssignee |
| **`TaskAssignee`** | `task_assignees` | `id` (UUID PK), `taskId` (UUID FK), `employeeId` (UUID FK), `assignedAt` (DateTime default now()), `createdAt` | `@unique([taskId, employeeId])`, `@@index([taskId])` | `task` (Cascade), `employee` (Cascade) |
| **`Subtask`** | `subtasks` | `id` (UUID PK), `taskId` (UUID FK), `title` (VarChar 255), `completed` (Boolean default false), `order` (Int default 0), `createdAt`, `updatedAt` | `@@index([taskId])` | `task` (Cascade) |
| **`DailyActivityReport`** | `daily_activity_reports` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `date` (Date), `tasksCompleted` (Json), `totalHoursWorked` (Float default 8.0), `summary` (Text), `challenges` (Text nullable), `nextDayPlan` (Text nullable), `attachments` (Json nullable), `status` (VarChar 50 default "submitted" - draft / submitted / late / reviewed / approved / rejected), `submittedAt` (DateTime default now()), `reviewedById` (VarChar 100 nullable), `reviewedByName` (VarChar 100 nullable), `reviewedAt` (DateTime nullable), `reviewRemarks` (Text nullable), `rejectionReason` (Text nullable), `revisionCount` (Int default 0), `createdAt`, `updatedAt` | `@unique([employeeId, date])`, `@@index([companyId])`, `@@index([date])`, `@@index([status])`, `@@index([companyId, date])` | `company` (Cascade), `employee` (Cascade) |
| **`CompanyEvent`** | `company_events` | `id` (UUID PK), `companyId` (UUID FK), `title` (VarChar 200), `description` (Text nullable), `eventType` (VarChar 50 default "celebration"), `eventDate` (Date), `eventTime` (VarChar 50 nullable), `location` (VarChar 191 nullable), `bannerUrl` (Text nullable), `rsvpCount` (Int default 0), `rsvpEmployeeIds` (Json nullable), `status` (VarChar 50 default "published"), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([eventDate])`, `@@index([eventType])` | `company` (Cascade) |
| **`EmployeeAchievement`** | `employee_achievements` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `title` (VarChar 200), `category` (VarChar 50 default "star_of_month"), `awardDate` (Date), `citation` (Text nullable), `badgeUrl` (Text nullable), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([employeeId])`, `@@index([awardDate])` | `company` (Cascade), `employee` (Cascade) |
| **`PersonalTodo`** | `personal_todos` | `id` (UUID PK), `companyId` (UUID FK), `userId` (UUID FK), `title` (VarChar 255), `description` (Text nullable), `category` (VarChar 50 default "general"), `priority` (VarChar 30 default "medium"), `dueDate` (Date nullable), `dueTime` (VarChar 20 nullable), `completed` (Boolean default false), `order` (Int default 0), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([userId])`, `@@index([completed])` | `company` (Cascade), `user` (Cascade) |

#### 8. Assets, Expenses, Recruitment & System Audit Models
| Model Name | SQL Table | Key Fields, Types & Defaults | Unique Constraints & Indexes | Relations & Cascades |
| :--- | :--- | :--- | :--- | :--- |
| **`ExpenseClaim`** | `expense_claims` | `id` (UUID PK), `companyId` (UUID FK), `employeeId` (UUID FK), `category` (VarChar 50), `amount` (Float), `date` (Date), `description` (Text), `receiptUrl` (Text nullable), `status` (VarChar 50 default "pending" - pending / approved / rejected), `approvedById` (UUID nullable), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([employeeId])` | `company` (Cascade), `employee` (Cascade) |
| **`Asset`** | `assets` | `id` (UUID PK), `companyId` (UUID FK), `name` (VarChar 191), `type` (VarChar 50), `serialNumber` (VarChar 100), `assignedToId` (UUID FK nullable), `assignedDate` (Date nullable), `condition` (VarChar 50 default "good"), `status` (VarChar 50 default "available" - available / assigned / maintenance / retired), `createdAt`, `updatedAt` | `@unique([companyId, serialNumber])`, `@@index([companyId])` | `company` (Cascade), `assignedTo` (SetNull) |
| **`JobOpening`** | `job_openings` | `id` (UUID PK), `companyId` (UUID FK), `title` (VarChar 191), `department` (VarChar 191), `location` (VarChar 191), `experience` (VarChar 50), `openings` (Int default 1), `description` (Text), `status` (VarChar 50 default "open"), `createdAt`, `updatedAt` | `@@index([companyId])` | `company` (Cascade), Has-many: Candidate |
| **`Candidate`** | `candidates` | `id` (UUID PK), `companyId` (UUID FK), `jobOpeningId` (UUID FK nullable), `name` (VarChar 191), `email` (VarChar 191), `phone` (VarChar 50), `position` (VarChar 191), `experience` (VarChar 50), `resumeUrl` (Text nullable), `currentCompany` (VarChar 191 nullable), `status` (VarChar 50 default "applied" - applied / screening / interview / offered / hired / rejected), `interviewDate` (DateTime nullable), `notes` (Text nullable), `createdAt`, `updatedAt` | `@@index([companyId])`, `@@index([status])` | `company` (Cascade), `jobOpening` (SetNull) |
| **`AuditLog`** | `audit_logs` | `id` (UUID PK), `companyId` (UUID FK), `userId` (UUID FK nullable), `event` (VarChar 100), `module` (VarChar 50), `ipAddress` (VarChar 50 nullable), `userAgent` (Text nullable), `details` (Json nullable), `createdAt` | `@@index([companyId])`, `@@index([userId])`, `@@index([event])` | `company` (Cascade), `user` (SetNull) |
| **`Notification`** | `notifications` | `id` (UUID PK), `companyId` (UUID), `userId` (UUID), `type` (VarChar 50), `title` (VarChar 200), `body` (Text), `entityType` (VarChar 50 nullable), `entityId` (VarChar 100 nullable), `isRead` (Boolean default false), `readAt` (DateTime nullable), `createdAt` | `@@index([companyId, userId, isRead])`, `@@index([userId, createdAt])`, `@@index([entityId])` | Scoped via explicit foreign IDs |

### 5.5 Migration History Summary & Raw SQL Scripts
1. **No Standard `prisma/migrations` Folder**:
   The repository does not use Prisma Migrate CLI (`prisma migrate dev`). Database synchronization is executed via **`prisma db push`** (`npm run db:push`).
2. **Raw SQL Migrations & Stored Procedures**:
   Incremental database upgrades on production Hostinger servers were applied using versioned SQL patch scripts in the repository root and `backend/`:
   - `database_schema_complete.sql` (62 KB): Complete snapshot of the production MySQL database structure.
   - `hostinger_master_schema_patch_v8.sql` (20 KB): Dynamic idempotent patch creating stored procedures:
     - `cmk_add_col_safe(table, col, col_def)`: Adds column only if not exists in `INFORMATION_SCHEMA`.
     - `cmk_modify_col_safe(table, col, col_def)`: Safely alters column definition.
     - `cmk_add_idx_safe(table, idx_name, idx_cols)`: Creates index only if missing.
     - `cmk_add_fk_safe(...)`: Conditionally adds relational foreign key constraints.
   - `database_migration_bonus_and_avatar.sql`: Adds avatar resolutions and Diwali bonus tracking columns.
   - `patch_fix_attendance_and_leaves_500.sql`: Patches attendance permission and leave approval columns to prevent null-pointer 500 crashes.
   - `patch_fix_face_kiosk_accuracy.sql`: Adds `confidence`, `diagnostics`, and multi-photo columns for face matching.
3. **Database Views & Triggers**:
   **None exist in MySQL**. All virtual analytics, monthly attendance summaries, and aggregations are computed directly in TypeScript service queries to prevent database vendor lock-in.


---

## 6. Backend Architecture

### 6.1 App Bootstrap & Middleware Pipeline
The application lifecycle begins in [`backend/src/bootstrap-env.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/bootstrap-env.ts) and bootstraps through [`backend/src/index.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/index.ts).

```mermaid
graph TD
    A[Incoming HTTP Request] --> B[app.set trust proxy 1]
    B --> C[Helmet Security Headers]
    C --> D[Dynamic CORS Resolver + Preflight OPTIONS 204]
    D --> E[Compression Gzip/Deflate]
    E --> F[Express JSON & URL-Encoded 10MB Limits]
    F --> G[Global Rate Limiter 3000 req / 15m]
    G --> H[Request Duration Logger]
    H --> I{URL Prefix}
    I -->|/api/v1| J[API Subrouters + Auth / RBAC / Validate]
    I -->|/uploads| K[authenticate + Protected Static File Serving]
    I -->|Non-API / SPA| L[Static Assets / SPA Fallback to index.html]
    J --> M[notFoundHandler 404]
    M --> N[Centralized errorHandler 500]
```

1. **Proxy Trust**: `app.set('trust proxy', 1)` enables reverse proxies (LiteSpeed, Nginx, Cloudflare) to forward accurate client IP addresses and protocols (`X-Forwarded-For`).
2. **Security Headers**: `helmet()` with `contentSecurityPolicy: false` (to support development embedding) and `crossOriginResourcePolicy: { policy: 'cross-origin' }`.
3. **CORS Configuration**: Dynamic evaluation supporting `env.CORS_ORIGIN`, known domains (`https://cmkhr.com`, `https://www.cmkhr.com`), local development ports, and a regular expression allowing private LAN subnets (`192.168.*`, `10.*`, `172.16-31.*`) for office tablets running Expo/Kiosks. Rejects unauthorized origins with `callback(null, false)` to avoid HTTP 500 preflight crashes.
4. **Body Parsing**: `express.json({ limit: '10mb' })` and `express.urlencoded({ extended: true, limit: '10mb' })` to accommodate base64 photos and large Excel payloads.
5. **Rate Limiting**: `globalLimiter` enforces 3,000 requests per 15 minutes keyed by Bearer token suffix or IP.
6. **Request Logging**: Middleware logs `METHOD /path [status] - durationMs`.
7. **Static & SPA Serving**: If a client build directory containing `index.html` is found (`dist/` or `public_html/`), static assets in `/assets/` are served with 1-year immutable caching, and all unmatched non-API routes fallback to `index.html`.
8. **Error Handling**: Centralized error middleware ([`backend/src/middleware/errorHandler.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/errorHandler.ts)) logs stack traces, obfuscates internal errors in production, and formats standardized JSON error envelopes. Unmatched API routes trigger `notFoundHandler` (HTTP 404 `ENDPOINT_NOT_FOUND`).

### 6.2 Authentication & Session Architecture
- **Login Flow** (`POST /api/v1/auth/login`):
  1. Handled by `authLimiter` (10 requests/min per IP) and validated by `loginSchema` via Zod.
  2. Queries `User` by `email` and validates `password` using `bcrypt.compare`.
  3. Verifies that the user and their associated `Company` are active, and checks that linked employee is not `resigned` or `terminated`.
  4. Signs a JWT token via `jsonwebtoken` with 7-day expiration containing: `{ userId, companyId, role, email, name }`.
- **Token Type & Headers**: Bearer JWT passed in standard `Authorization: Bearer <token>` header.
- **Token Refresh**: **NOT IMPLEMENTED / NOT FOUND**. The API does not provide a `/refresh` endpoint. Tokens remain valid for 7 days. When an expired token is sent, the server responds with HTTP 401, triggering frontend local storage clearance and session expiration event dispatch.
- **Password Storage**: Bcrypt salt rounds $= 10$ using `bcryptjs`.
- **Client Session Storage**: The JWT is saved in `localStorage.setItem('hrms_auth_token', token)` and `localStorage.setItem('hrms_user_data', JSON.stringify(user))`.

### 6.3 Role-Based Access Control (RBAC)
Role protection is enforced through dedicated middleware layers:
1. **`authenticate`** ([`backend/src/middleware/auth.middleware.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/auth.middleware.ts)):
   Verifies cryptographic JWT signature against `env.JWT_SECRET`. Resolves the active user, their role, and linked employee details from MySQL. Injects `req.user` into the Express request context.
2. **`authorize(allowedRoles: string[])`** ([`backend/src/middleware/rbac.middleware.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/rbac.middleware.ts)):
   Checks if `req.user.role` matches `allowedRoles`. `super_admin` possesses universal bypass privileges across all routes.
3. **`authorizeSelfOrRoles(allowedElevatedRoles, getTargetEmployeeId)`** ([`backend/src/middleware/rbac.middleware.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/rbac.middleware.ts)):
   Restricts regular employees to inspecting/modifying their own employee records, while granting elevated roles unrestricted organizational visibility.
4. **`taskRbac.middleware.ts`**:
   Implements task authorization rules:
   - `requireTaskCreationPermission`: Forbids `employee` role from creating or assigning tasks.
   - `isAssignmentAllowed`: Prohibits Department Managers from assigning tasks to Super Admins, HR Managers, or peers outside their department.
   - `isStatusTransitionAllowed`: Enforces forward state-machine progression (`todo` $\rightarrow$ `in_progress` $\rightarrow$ `under_review`). Forbids regular employees from marking tasks as `completed` or `closed` without reviewer sign-off.
5. **`authenticateFaceClient`** ([`backend/src/middleware/faceAuth.middleware.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/faceAuth.middleware.ts)):
   Dual authenticator accepting both standard User Bearer JWTs and dedicated Kiosk Terminal JWTs (`role: 'kiosk_device'`). Guarantees `req.companyId` is authenticated cryptographically.
6. **`authenticateIntegration`** ([`backend/src/middleware/integrationAuth.middleware.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/integrationAuth.middleware.ts)):
   Authenticates local biometric sync daemons via `X-Integration-Key` header, validating against SHA-256 hashed keys stored in `AttendanceIntegrationDevice.apiKeyHash`.

### 6.4 Module-by-Module Breakdown (All 26 Modules)

```
[Auth / Identity] ─────────┐
[Admin & Org Hierarchy] ───┼──> [Employee Profile] ──> [Employee Master Tracker (101 fields)]
[Shifts & Branches] ───────┘            │
                                        ├──> [Attendance] <── [Face Kiosk & Hardware Turnstile]
                                        ├──> [Leaves & Holidays] ──> (Overlaps & Attendance Sync)
                                        ├──> [Payroll & CTC Engine] <── [Loans / Deductions]
                                        ├──> [DAR (Daily Reports)]
                                        ├──> [Tasks & Projects]
                                        └──> [Reports & Analytics]
```

#### 1. Authentication & Session Module
- **Purpose**: User login, password changes, authenticated user profile extraction, and session termination.
- **Files**: [`routes/auth.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/auth.routes.ts), [`controllers/auth.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/auth.controller.ts), [`services/auth.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/auth.service.ts), [`validators/auth.validator.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/validators/auth.validator.ts).
- **Prisma Models**: `User`, `Role`, `Employee`, `Company`.
- **Dependencies**: `jwt.ts`, `crypto.ts`, `rateLimiter.ts` (`authLimiter`).
- **Key Functions**: `login`, `getMe`, `updateProfile`, `changePassword`, `logout`.

#### 2. Employee Profile Module
- **Purpose**: Employee directory, individual profile CRUD, status changes (resignation/termination), compensation updates, workplace assignments, password resets.
- **Files**: [`routes/employee.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/employee.routes.ts), [`controllers/employee.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/employee.controller.ts), [`services/employee.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/employee.service.ts), [`validators/employee.validator.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/validators/employee.validator.ts).
- **Prisma Models**: `Employee`, `User`, `SalaryStructure`, `SalaryRevision`, `EmployeeLifecycleEvent`, `Document`, `Attendance`.
- **Dependencies**: `SocketService` (`emitEmployeeUpdated`), `AuditService`.
- **Key Functions**: `getEmployees`, `getEmployeeById`, `updateEmployee`, `updateCompensation`, `updateWorkingSite`, `resetPassword`, `exitEmployee`, `deleteEmployee`, `getPhoto`.

#### 3. Employee Master Module (101-Field Tracker)
- **Purpose**: Enterprise master profile management tracking 101 verification fields, KYC status, completion percentages, address details, statutory identifiers, and HR verification approvals.
- **Files**: [`routes/employeeMaster.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/employeeMaster.routes.ts), [`controllers/employeeMaster.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/employeeMaster.controller.ts), [`services/employeeMaster.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/employeeMaster.service.ts).
- **Prisma Models**: `EmployeeMaster`, `Employee`, `User`.
- **Dependencies**: `SocketService`, `NotificationService`.
- **Key Functions**: `getPendingTracker`, `getEmployeeMaster`, `updateEmployeeMaster`, `verifyEmployeeMaster`, `remindEmployee`.

#### 4. Attendance & Clock-In/Out Module
- **Purpose**: Mobile GPS clock-in, turnstile punch recording, manual regularizations, attendance statistics, and automated End-of-Day auto-close cron.
- **Files**: [`routes/attendance.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/attendance.routes.ts), [`controllers/attendance.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/attendance.controller.ts), [`services/attendance.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts), [`utils/facePunchRules.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts).
- **Prisma Models**: `Attendance`, `Employee`, `Shift`, `LeaveRequest`, `Holiday`, `Company`.
- **Dependencies**: `SocketService` (`emitPunch`, `emitStatsUpdate`), `NotificationService`.
- **Key Functions**: `getAttendanceLogs`, `getMonthlySummary`, `punch`, `regularize`, `updateRegularizationStatus`, `modifyAttendance`, `getStats`, `autoCloseDay`.

#### 5. Attendance Permissions Module (Early Going & Late Coming)
- **Purpose**: Self-service 1-hour late coming and early going permission requests with automated monthly quota management (max 2 early going, max 3 late coming per month).
- **Files**: [`routes/attendancePermission.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/attendancePermission.routes.ts), [`controllers/attendancePermission.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/attendancePermission.controller.ts), [`services/attendancePermission.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendancePermission.service.ts).
- **Prisma Models**: `AttendancePermission`, `Attendance`, `Employee`, `Shift`.
- **Dependencies**: `AttendanceService`.
- **Key Functions**: `getMyBalance`, `applyPermission`, `listPermissions`, `updatePermissionStatus`, `deletePermission`.

#### 6. Biometrics: Facial Recognition Kiosk Module
- **Purpose**: High-throughput 1:N facial recognition using YuNet face detection and SFace 128-dimensional embedding generation via ONNX Runtime. Supports kiosk registration, multi-angle sample enrollment, similarity matching, anti-bounce debounce, and punch auto-classification.
- **Files**: [`routes/face.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/face.routes.ts), [`controllers/face.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/face.controller.ts), [`services/face/FaceRecognitionService.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/face/FaceRecognitionService.ts), [`utils/facePunchRules.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts).
- **Prisma Models**: `FaceEnrollment`, `Attendance`, `AttendancePunchLog`, `BiometricAuditLog`, `Employee`.
- **Dependencies**: `onnxruntime-node`, `jpeg-js`, `pngjs`, `SocketService` (`emitPunch`, `emitFaceEnrollmentUpdated`).
- **Key Functions**: `registerKiosk`, `matchAndPunch`, `match`, `validateSample`, `enroll`, `createEmployeeAndEnroll`, `unenroll`, `fallbackPunch`, `reassignPunch`.

#### 7. Biometrics: Fingerprint Module
- **Purpose**: Hardware fingerprint matching and template enrollment using ISO/IEC 19794-2 biometric standards.
- **Files**: [`routes/fingerprint.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/fingerprint.routes.ts), [`controllers/fingerprint.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/fingerprint.controller.ts), [`services/fingerprint/FingerprintRecognitionService.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/fingerprint/FingerprintRecognitionService.ts).
- **Prisma Models**: `FingerprintEnrollment`, `Attendance`, `AttendancePunchLog`, `BiometricAuditLog`, `Employee`.
- **Key Functions**: `matchAndPunch`, `match`, `enroll`, `unenroll`, `getEnrolled`, `getSummary`.

#### 8. Device Integrations & Turnstile Sync Module
- **Purpose**: Hardware turnstile controller sync adapter (Realtime PRO1100B) for bi-directional punch ingestion, heartbeat monitoring, and error reconciliation.
- **Files**: [`routes/integration.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/integration.routes.ts), [`controllers/integration.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/integration.controller.ts), [`services/integration.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/integration.service.ts), [`services/biometric/BiometricIngestionService.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/biometric/BiometricIngestionService.ts).
- **Prisma Models**: `AttendanceIntegrationDevice`, `AttendanceSyncLog`, `AttendanceSyncError`, `AttendancePunchLog`, `Attendance`, `Employee`.
- **Key Functions**: `heartbeat`, `attendanceSync`, `listDevices`, `registerDevice`, `regenerateKey`, `requestSync`, `getSyncLogs`, `resolveSyncError`.

#### 9. Leave Management Module
- **Purpose**: Employee leave quota tracking (1.5 days/month accrual), 2-stage approval workflow (`pending_manager` $\rightarrow$ `pending_hr` $\rightarrow$ `approved`), max 3-day restriction, and Outdoor Duty (OD) processing.
- **Files**: [`routes/leave.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/leave.routes.ts), [`controllers/leave.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/leave.controller.ts), [`services/leave.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/leave.service.ts), [`validators/leave.validator.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/validators/leave.validator.ts).
- **Prisma Models**: `LeaveBalance`, `LeaveRequest`, `Attendance`, `Employee`.
- **Dependencies**: `SocketService` (`emitLeaveStatusChange`), `NotificationService`.
- **Key Functions**: `getBalances`, `getRequests`, `applyLeave`, `updateStatus`.

#### 10. Holidays & Branch Observance Module
- **Purpose**: Multi-branch holiday schedules, gazetted/national holiday tracking, and Excel bulk holiday importing.
- **Files**: [`routes/holiday.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/holiday.routes.ts), [`controllers/holiday.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/holiday.controller.ts), [`services/holiday.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/holiday.service.ts), [`services/bulkHolidayUpload.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/bulkHolidayUpload.service.ts).
- **Prisma Models**: `Holiday`, `Branch`, `Company`.
- **Key Functions**: `getHolidays`, `createHoliday`, `deleteHoliday`, `bulkImportHolidays`, `scanBulk`, `applyBulk`, `downloadTemplate`.

#### 11. Payroll & Salary Module
- **Purpose**: Monthly payroll batch calculation engine executing Indian statutory compliance: Employee PF, Employer PF, ESIC ceilings, PT schedules, TDS withholding, active Loan EMI recovery, and Diwali Bonus savings fund accrual.
- **Files**: [`routes/payroll.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/payroll.routes.ts), [`controllers/payroll.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/payroll.controller.ts), [`services/payroll.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts), [`services/payrollConfig.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts).
- **Prisma Models**: `Payslip`, `SalaryStructure`, `Loan`, `LoanRepayment`, `Attendance`, `LeaveRequest`, `Holiday`, `Employee`.
- **Dependencies**: `SocketService` (`emitPayslipGenerated`), `LoanService`.
- **Key Functions**: `generateMonthlyPayroll`, `getPayslips`, `getPayslipById`, `disbursePayroll`, `getPayrollSummary`, `getDiwaliBonusSummary`, `getOrCreateSalaryStructure`, `updateSalaryStructure`.

#### 12. Statutory Payroll Configuration Module
- **Purpose**: Centralized statutory rate schedule engine implementing EPF Act 1952, ESI Act 1948, Professional Tax thresholds, and Payment of Bonus Act 1965 rules.
- **Files**: [`services/payrollConfig.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts).
- **Key Functions**: `getActiveConfig`, `updateConfig`, `calculatePF`, `calculateEmployerPF`, `calculateESIC`, `calculatePT`, `calculateDiwaliBonusDeduction`.

#### 13. Bulk CTC Upload & Salary Revision Module
- **Purpose**: Two-phase bulk Excel CTC upload (Scan $\rightarrow$ Staging Token $\rightarrow$ Employee Diff Review $\rightarrow$ Atomic Apply) with salary revision audit trails.
- **Files**: [`routes/ctc.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/ctc.routes.ts), [`controllers/ctc.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/ctc.controller.ts), [`services/bulkCtcUpload.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/bulkCtcUpload.service.ts).
- **Prisma Models**: `BulkCtcUpload`, `CtcChangeHistory`, `SalaryStructure`, `SalaryRevision`, `Employee`.
- **Dependencies**: `xlsx`, `crypto`.
- **Key Functions**: `scan`, `apply`, `downloadTemplate`.

#### 14. Bulk Diwali Bonus Module
- **Purpose**: Bulk scanning, annual bonus calculation, template distribution, and disbursement recording for festive Diwali bonuses.
- **Files**: [`routes/bonus.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/bonus.routes.ts), [`controllers/bonus.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/bonus.controller.ts), [`services/bulkBonusUpload.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/bulkBonusUpload.service.ts).
- **Prisma Models**: `BonusRecord`, `Employee`, `SalaryStructure`.
- **Key Functions**: `scan`, `apply`, `downloadTemplate`, `getBonusList`.

#### 15. Loans & Salary Advances Module
- **Purpose**: Disburses company loans and salary advances, tracks remaining balances, and automatically recovers monthly EMIs inside the payroll transaction.
- **Files**: [`routes/loan.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/loan.routes.ts), [`controllers/loan.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/loan.controller.ts), [`services/loan.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/loan.service.ts).
- **Prisma Models**: `Loan`, `LoanRepayment`, `Employee`.
- **Key Functions**: `getLoans`, `apply`, `updateEmi`, `updateStatus`, `getSummary`.

#### 16. Expense Claims Module
- **Purpose**: Employee travel, food, and corporate expense reimbursement claims with receipt upload and managerial status approval.
- **Files**: [`routes/expense.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/expense.routes.ts), [`controllers/expense.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/expense.controller.ts), [`services/expense.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/expense.service.ts), [`validators/expense.validator.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/validators/expense.validator.ts).
- **Prisma Models**: `ExpenseClaim`, `Employee`.
- **Key Functions**: `getClaims`, `submit`, `updateStatus`.

#### 17. Asset Management Module
- **Purpose**: Company hardware and equipment inventory tracking, serial number assignment, and employee return handovers.
- **Files**: [`routes/asset.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/asset.routes.ts), [`controllers/asset.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/asset.controller.ts), [`services/asset.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/asset.service.ts).
- **Prisma Models**: `Asset`, `Employee`.
- **Key Functions**: `getAssets`, `create`, `assign`, `updateStatus`, `delete`.

#### 18. Task Management Module
- **Purpose**: Hierarchical task tracking, assignee delegation, subtasks, comment timelines, file attachments, and reviewer sign-offs with role-guarded status state machines.
- **Files**: [`routes/task.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/task.routes.ts), [`controllers/task.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/task.controller.ts), [`services/task.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/task.service.ts), [`middleware/taskRbac.middleware.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/taskRbac.middleware.ts).
- **Prisma Models**: `Task`, `Subtask`, `TaskAssignee`, `Project`, `Employee`.
- **Dependencies**: `SocketService` (`emitTaskCreated`, `emitTaskStatusChanged`, etc.), `NotificationService`.
- **Key Functions**: `index`, `create`, `show`, `update`, `delete`, `updateStatus`, `addComment`, `uploadAttachments`, `toggleSubtask`.

#### 19. Project Management Module
- **Purpose**: Groups related deliverables, assigns project leads and team members, and tracks aggregate completion.
- **Files**: [`routes/project.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/project.routes.ts), [`controllers/project.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/project.controller.ts), [`services/project.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/project.service.ts).
- **Prisma Models**: `Project`, `ProjectMember`, `Task`, `Employee`.
- **Key Functions**: `index`, `create`, `show`, `update`, `delete`, `addMembers`, `removeMember`.

#### 20. Recruitment & Candidate Pipeline Module
- **Purpose**: Job postings and applicant lifecycle tracking across pipeline stages (`applied` $\rightarrow$ `screening` $\rightarrow$ `interview` $\rightarrow$ `offered` $\rightarrow$ `hired`).
- **Files**: [`routes/recruitment.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/recruitment.routes.ts), [`controllers/recruitment.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/recruitment.controller.ts), [`services/recruitment.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/recruitment.service.ts).
- **Prisma Models**: `JobOpening`, `Candidate`.
- **Key Functions**: `getJobs`, `createJob`, `getCandidates`, `createCandidate`, `updateCandidateStatus`.

#### 21. Daily Activity Report (DAR) Module
- **Purpose**: Enforces end-of-day employee task reporting within a strict 24-hour submission window (cutoff 23:59:59 IST), supporting draft saving, supervisor reviews, and rejection revisions.
- **Files**: [`routes/dar.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/dar.routes.ts), [`controllers/dar.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/dar.controller.ts), [`services/dar.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/dar.service.ts).
- **Prisma Models**: `DailyActivityReport`, `Employee`, `User`.
- **Dependencies**: `SocketService` (`emitDARSubmitted`, `emitDARReviewed`, `emitDARRejected`, `emitDARReminder`).
- **Key Functions**: `submitDAR`, `getDARs`, `getPendingDARs`, `getDARSummary`, `getDARTrends`, `reviewDAR`, `rejectDAR`, `sendReminder`.

#### 22. Events & Celebrations Module
- **Purpose**: Company townhalls, festival announcements, RSVP tracking, milestone celebrations, and employee star achievement badges.
- **Files**: [`routes/event.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/event.routes.ts), [`controllers/event.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/event.controller.ts), [`services/event.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/event.service.ts).
- **Prisma Models**: `CompanyEvent`, `EmployeeAchievement`, `Employee`.
- **Key Functions**: `getEvents`, `createEvent`, `updateEvent`, `deleteEvent`, `rsvpEvent`, `getAchievements`, `createAchievement`, `getCelebrationsSummary`.

#### 23. Personal Todos Module
- **Purpose**: Private user checklist with category tags, urgency levels, due date tracking, and drag-and-drop ordering.
- **Files**: [`routes/personalTodo.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/personalTodo.routes.ts), [`controllers/personalTodo.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/personalTodo.controller.ts), [`services/personalTodo.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/personalTodo.service.ts).
- **Prisma Models**: `PersonalTodo`, `User`.
- **Key Functions**: `index`, `create`, `toggle`, `update`, `delete`, `reorder`, `clearCompleted`.

#### 24. Multi-Campus Branches & Working Sites Module
- **Purpose**: Multi-location geographic configuration, geo-fence boundaries (latitude, longitude, radius in meters), and factory working site deployment.
- **Files**: [`routes/admin.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/admin.routes.ts), [`routes/workingSite.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/workingSite.routes.ts), [`controllers/admin.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/admin.controller.ts), [`controllers/workingSite.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/workingSite.controller.ts), [`services/admin.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/admin.service.ts), [`services/workingSite.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/workingSite.service.ts).
- **Prisma Models**: `Branch`, `WorkingSite`, `Employee`.
- **Key Functions**: `getBranches`, `createBranch`, `deleteBranch`, `getWorkingSites`, `createWorkingSite`.

#### 25. Reports & Analytics Engine (42 Reports)
- **Purpose**: Centralized analytics querying 42 predefined report definitions across 6 enterprise categories with on-the-fly XLSX and CSV export streaming.
- **Files**: [`routes/reports.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/reports.routes.ts), [`controllers/reports.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/reports.controller.ts), [`services/reports.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/reports.service.ts).
- **Prisma Models**: `Employee`, `Attendance`, `LeaveRequest`, `Payslip`, `ExpenseClaim`, `Asset`, `Loan`.
- **Key Functions**: `getCatalog`, `generateReport`, `exportReport`.

#### 26. Administration, Org Hierarchy, Audit Logs & Preferences Module
- **Purpose**: Super admin configuration, department setup, organizational chart hierarchy compilation, security audit logging, and dashboard aggregation views.
- **Files**: [`routes/admin.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/admin.routes.ts), [`routes/auditLog.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/auditLog.routes.ts), [`routes/dashboard.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/dashboard.routes.ts), [`routes/preference.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/preference.routes.ts), [`controllers/admin.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/admin.controller.ts), [`controllers/dashboard.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/dashboard.controller.ts), [`services/admin.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/admin.service.ts), [`services/dashboard.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/dashboard.service.ts).
- **Prisma Models**: `User`, `Role`, `Department`, `Designation`, `AuditLog`, `UserPreference`, `Company`.
- **Key Functions**: `getUsers`, `createUser`, `updateUserRoleAndPermissions`, `toggleUserStatus`, `getDepartments`, `createDepartment`, `getOrgHierarchy`, `getAuditLogs`, `getAuditStats`, `getOverview`, `getManagerOverview`, `getMyOverview`.


### 6.5 Complete REST API Endpoint Directory (212 Endpoints)

All endpoints are mounted with prefix **`/api/v1`** via [`backend/src/routes/index.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/index.ts).

#### 1. System Health & Diagnostics
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/` | Public | Inline route | None | `{ status: 'healthy', service, version, health }` |
| `GET` | `/health` | Public | Inline route | None | `{ status: 'healthy', database: 'connected', dbLatencyMs }` |
| `GET` | `/health/threads` | `authenticate`, `authorize(admin)` | Inline route | None | `{ threads: string, uptime: number, rss: number }` |

#### 2. Authentication (`/auth`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | `authLimiter`, `validate(loginSchema)` | `AuthController.login` | Body: `{ email, password, remember_me?, device_name? }` | `{ token, token_type: 'Bearer', expires_at, user: UserData }` |
| `GET` | `/auth/me` | `authenticate` | `AuthController.me` | None | `{ user: DetailedUserProfile }` |
| `PUT` | `/auth/profile` | `authenticate` | `AuthController.updateProfile` | Body: `{ name?, phone?, avatar? }` | `{ user: UpdatedUser }` |
| `POST` | `/auth/change-password` | `authenticate`, `validate(changePasswordSchema)` | `AuthController.changePassword` | Body: `{ currentPassword, newPassword }` | `{ success: true, message: 'Password updated' }` |
| `POST` | `/auth/logout` | `authenticate` | `AuthController.logout` | None | `{ success: true, message: 'Logged out' }` |

#### 3. Employee Management (`/employees`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/employees/:id/photo` | `authenticate` | `EmployeeController.getPhoto` | Params: `id` | Streams raw JPEG binary buffer or redirects to default avatar |
| `GET` | `/employees` | `authenticate` | `EmployeeController.index` | Query: `department?`, `status?`, `search?` | `BackendEmployee[]` |
| `GET` | `/employees/:id` | `authenticate` | `EmployeeController.show` | Params: `id` | `BackendEmployee` |
| `PUT` | `/employees/:id` | `authenticate` | `EmployeeController.update` | Body: Partial employee update payload | `BackendEmployee` |
| `GET` | `/employees/:id/master` | `authenticate` | `EmployeeMasterController.show` | Params: `id` | `EmployeeMasterData` (101 fields) |
| `PUT` | `/employees/:id/master` | `authenticate` | `EmployeeMasterController.update` | Body: Partial 101 master fields | `EmployeeMasterData` |
| `PUT` | `/employees/:id/compensation` | `authorize(['super_admin', 'hr_manager'])` | `EmployeeController.updateCompensation` | Body: `{ ctc, grossSalary, basicSalary, hra, pfValue, ... }` | `SalaryStructure` |
| `PUT` | `/employees/:id/workplace` | `authorize(['super_admin', 'hr_manager'])` | `EmployeeController.updateWorkingSite` | Body: `{ workingSite, workingSiteId? }` | `{ success: true, employee }` |
| `POST` | `/employees/:id/reset-password` | `authorize(['super_admin', 'hr_manager'])` | `EmployeeController.resetPassword` | Body: `{ newPassword? }` | `{ success: true, message, defaultPassword? }` |
| `POST` | `/employees/:id/exit` | `authorize(['super_admin', 'hr_manager'])` | `EmployeeController.exitEmployee` | Body: `{ exitType, remarks, noticePeriod?, lastWorkingDate? }` | `{ success: true, employee }` |
| `DELETE` | `/employees/:id` | `authorize(['super_admin', 'hr_manager'])` | `EmployeeController.delete` | Params: `id` | `{ success: true, message: 'Employee deleted' }` |

#### 4. Employee Master Tracker (`/employee-masters`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/employee-masters/pending-tracker` | `authorize(elevated)` | `EmployeeMasterController.getPendingTracker` | Query: `status?`, `department?`, `branch?`, `search?` | `{ metrics: MasterTrackerMetrics, records: MasterTrackerRecord[] }` |
| `POST` | `/employee-masters/:id/verify` | `authorize(['super_admin', 'hr_manager'])` | `EmployeeMasterController.verify` | Body: `{ verificationStatus: 'verified' \| 'rejected', remarks? }` | `EmployeeMasterData` |
| `POST` | `/employee-masters/:id/remind` | `authorize(['super_admin', 'hr_manager'])` | `EmployeeMasterController.remind` | Params: `id` | `{ success: true, message: 'Reminder dispatched' }` |
| `GET` | `/employee-masters/:id` | `authenticate` | `EmployeeMasterController.show` | Params: `id` | `EmployeeMasterData` |
| `PUT` | `/employee-masters/:id` | `authenticate` | `EmployeeMasterController.update` | Body: Partial master fields | `EmployeeMasterData` |

#### 5. Attendance & Regularization (`/attendance`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/attendance/biometric-webhook` | `authenticate` | `AttendanceController.biometricWebhook` | Body: Device log payload | `{ status: 'success', processedCount }` |
| `GET` | `/attendance` | `authenticate` | `AttendanceController.index` | Query: `startDate?`, `endDate?`, `month?`, `year?`, `employeeId?` | `AttendanceRecord[]` |
| `GET` | `/attendance/monthly-summary` | `authenticate` | `AttendanceController.getMonthlySummary` | Query: `month?`, `year?`, `department?`, `search?` | `{ summaryRecords: MonthlySummaryItem[] }` |
| `POST` | `/attendance/punch` | `authenticate` | `AttendanceController.punch` | Body: `{ type: 'in' \| 'out', location?, employeeId? }` | `{ success: true, attendance: AttendanceRecord }` |
| `POST` | `/attendance/regularize` | `authenticate` | `AttendanceController.regularize` | Body: `{ date, punchIn, punchOut, reason }` | `{ success: true, record: AttendanceRecord }` |
| `PATCH` | `/attendance/regularize/:id` | `authorize(elevated)` | `AttendanceController.updateRegularization` | Body: `{ status: 'approved' \| 'rejected' }` | `{ success: true, attendance: AttendanceRecord }` |
| `GET` | `/attendance/today` | `authenticate` | `AttendanceController.getToday` | Query: `employeeId?` | `{ status: string, punchIn, punchOut, workingHours }` |
| `GET` | `/attendance/my-stats` | `authenticate` | `AttendanceController.getMyStats` | Query: `employeeId?`, `month?`, `year?` | `{ presentDays, lateDays, halfDays, absentDays, attendancePercentage }` |
| `GET` | `/attendance/stats` | `authorize(elevated)` | `AttendanceController.getStats` | None | `{ presentToday, lateToday, onLeaveToday, totalEmployees }` |
| `POST/PUT/PATCH` | `/attendance/modify` | `authorize(['super_admin', 'hr_manager'])` | `AttendanceController.modifyAttendance` | Body: `{ employeeId, date, status, punchIn?, punchOut?, remarks }` | `{ success: true, attendance: AttendanceRecord }` |
| `POST` | `/attendance/biometric-sync` | `authorize(['super_admin', 'hr_manager'])` | `AttendanceController.biometricSync` | None | `{ success: true, syncedRecordsCount }` |
| `POST` | `/attendance/auto-close-day` | `authorize(['super_admin', 'hr_manager'])` | `AttendanceController.autoCloseDay` | Body: `{ date? }` | `{ date, processedCompaniesCount, results }` |

#### 6. Attendance Permissions (`/attendance-permissions`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/attendance-permissions/my-balance` | `authenticate` | `AttendancePermissionController.getMyBalance` | Query: `year?`, `month?` | `PermissionBalanceResponse` |
| `POST` | `/attendance-permissions/apply` | `authenticate` | `AttendancePermissionController.apply` | Body: `ApplyPermissionPayload` | `AttendancePermissionItem` |
| `GET` | `/attendance-permissions` | `authenticate` | `AttendancePermissionController.list` | Query: `employeeId?`, `status?`, `type?`, `month?`, `year?` | `AttendancePermissionItem[]` |
| `PATCH` | `/attendance-permissions/:id/status` | `authorize(elevated)` | `AttendancePermissionController.updateStatus` | Body: `{ status: 'approved' \| 'rejected', rejectionReason? }` | `AttendancePermissionItem` |
| `DELETE` | `/attendance-permissions/:id` | `authenticate` | `AttendancePermissionController.delete` | Params: `id` | `{ success: true, message: 'Permission cancelled' }` |

#### 7. Facial Recognition Biometrics (`/face`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/face/kiosk/register` | `kioskRegisterLimiter` | `FaceController.registerKiosk` | Body: `{ adminPin, deviceId, deviceName?, location? }` | `{ success: true, token: KioskJWT, deviceId }` |
| `POST` | `/face/match-punch` | `faceMatchLimiter`, `authenticateFaceClient`, Multer | `FaceController.matchAndPunch` | Multipart file: `face` | `KioskPunchOutput` (toggle punch decision & audio) |
| `POST` | `/face/match` | `faceMatchLimiter`, `authenticateFaceClient`, Multer | `FaceController.match` | Multipart file: `face` | `FaceMatchOutput` (candidate scores & diagnostics) |
| `POST` | `/face/validate-sample` | `faceMatchLimiter`, `authenticateFaceClient`, Multer | `FaceController.validateSample` | Multipart file: `face` | `{ isValid, qualityScore, brightness, feedback }` |
| `POST` | `/face/enroll` | `faceEnrollLimiter`, `authenticateFaceClient`, Multer | `FaceController.enroll` | Multipart files: `face`, `front`, `left`, `right`, `variation` | `{ success: true, enrollment: FaceEnrollmentData }` |
| `POST` | `/face/employee/create-and-enroll` | `faceEnrollLimiter`, `authenticateFaceClient`, Multer | `FaceController.createEmployeeAndEnroll` | Multipart files + employee metadata | `{ success: true, employee, enrollment }` |
| `DELETE` | `/face/enroll/:employeeId` | `authenticateFaceClient` | `FaceController.unenroll` | Params: `employeeId` | `{ success: true, message: 'Face un-enrolled' }` |
| `GET` | `/face/enrolled` | `authenticateFaceClient` | `FaceController.getEnrolled` | None | `{ enrolledCount: number, employees: FaceEmployeeItem[] }` |
| `GET` | `/face/employees` | `authenticateFaceClient` | `FaceController.listEmployees` | Query: `search?`, `take?` | `FaceEmployeeItem[]` |
| `GET` | `/face/summary` | `authenticateFaceClient` | `FaceController.getSummary` | None | `FaceKioskSummary` |
| `POST` | `/face/fallback-punch` | `faceMatchLimiter`, `authenticateFaceClient` | `FaceController.fallbackPunch` | Body: `{ employeeCode, pin? }` | `KioskPunchOutput` |
| `GET` | `/face/audit-biometrics` | `authenticateFaceClient` | `FaceController.auditBiometrics` | None | `{ totalAudited, anomaliesFound: any[] }` |
| `POST` | `/face/cleanup-duplicate-enrollments` | `authenticateFaceClient` | `FaceController.cleanupDuplicateEnrollments` | None | `{ success: true, removedCount }` |
| `GET` | `/face/punch-review` | `authenticateFaceClient` | `FaceController.getPunchReview` | Query: `date?` | `{ unassignedPunches: any[] }` |
| `POST` | `/face/reassign-punch` | `authenticateFaceClient` | `FaceController.reassignPunch` | Body: `{ punchLogId, targetEmployeeId }` | `{ success: true, reassignedAttendance }` |

#### 8. Fingerprint Biometrics (`/fingerprint`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/fingerprint/match-punch` | `faceMatchLimiter`, `authenticateFaceClient` | `FingerprintController.matchAndPunch` | Body: `{ templateData, fingerIndex? }` | `KioskPunchOutput` |
| `POST` | `/fingerprint/match` | `faceMatchLimiter`, `authenticateFaceClient` | `FingerprintController.match` | Body: `{ templateData }` | `{ matched: boolean, employeeId, score }` |
| `POST` | `/fingerprint/enroll` | `faceEnrollLimiter`, `authenticateFaceClient` | `FingerprintController.enroll` | Body: `{ employeeId, fingerIndex, templateData }` | `{ success: true, enrollment }` |
| `DELETE` | `/fingerprint/enroll/:employeeId` | `authenticateFaceClient` | `FingerprintController.unenroll` | Params: `employeeId` | `{ success: true, message: 'Fingerprints deleted' }` |
| `GET` | `/fingerprint/enrolled` | `authenticateFaceClient` | `FingerprintController.getEnrolled` | None | `{ totalEnrolled: number, records: any[] }` |
| `GET` | `/fingerprint/summary` | `authenticateFaceClient` | `FingerprintController.getSummary` | None | `{ totalEnrolledFingerprints, uniqueEmployeesCount }` |

#### 9. Hardware Biometric Integrations (`/integrations`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/integrations/heartbeat` | `authenticateIntegration` | `IntegrationController.heartbeat` | Body: `{ status, firmwareVersion?, timestamp? }` | `{ success: true, syncRequested: boolean }` |
| `POST` | `/integrations/attendance/sync` | `authenticateIntegration` | `IntegrationController.attendanceSync` | Body: `{ logs: RawBiometricPunch[] }` | `IngestionResult` |
| `GET` | `/integrations/devices` | `authenticate` | `IntegrationController.listDevices` | None | `AttendanceIntegrationDevice[]` |
| `POST` | `/integrations/devices` | `authenticate` | `IntegrationController.registerDevice` | Body: `{ deviceId, deviceName, deviceType, vendor, model }` | `{ device, plainApiKey: 'cmk_sync_...' }` |
| `GET` | `/integrations/devices/:id` | `authenticate` | `IntegrationController.getDevice` | Params: `id` | `AttendanceIntegrationDevice` |
| `PATCH` | `/integrations/devices/:id` | `authenticate` | `IntegrationController.updateDevice` | Body: Partial device fields | `AttendanceIntegrationDevice` |
| `DELETE` | `/integrations/devices/:id` | `authenticate` | `IntegrationController.deleteDevice` | Params: `id` | `{ success: true, message: 'Device deleted' }` |
| `POST` | `/integrations/devices/:id/regenerate-key` | `authenticate` | `IntegrationController.regenerateKey` | Params: `id` | `{ success: true, plainApiKey: 'cmk_sync_...' }` |
| `POST` | `/integrations/devices/:id/sync-request` | `authenticate` | `IntegrationController.requestSync` | Params: `id` | `{ success: true, message: 'Sync flag set' }` |
| `GET` | `/integrations/sync-logs` | `authenticate` | `IntegrationController.getSyncLogs` | Query: `deviceId?`, `limit?` | `AttendanceSyncLog[]` |
| `GET` | `/integrations/sync-errors` | `authenticate` | `IntegrationController.getSyncErrors` | Query: `isResolved?` | `AttendanceSyncError[]` |
| `POST` | `/integrations/sync-errors/:id/resolve` | `authenticate` | `IntegrationController.resolveSyncError` | Params: `id` | `{ success: true, resolvedError }` |

#### 10. Leaves & Holidays (`/leaves`, `/holidays`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/leaves/balances` | `authenticate` | `LeaveController.getBalances` | Query: `employeeId?` | `LeaveBalance[]` (includes 1.5d/mo accrual YTD) |
| `GET` | `/leaves/requests` | `authenticate` | `LeaveController.getRequests` | Query: `employeeId?` | `LeaveRequestItem[]` |
| `POST` | `/leaves/apply` | `validate(applyLeaveSchema)` | `LeaveController.apply` | Body: `{ type, startDate, endDate, days, reason, session? }` | `LeaveRequest` |
| `PATCH` | `/leaves/requests/:id/status` | `validate(updateLeaveStatusSchema)` | `LeaveController.updateStatus` | Body: `{ status, action?, rejectionReason? }` | `LeaveRequest` (synced to attendance & balance) |
| `GET` | `/holidays` | `authenticate` | `HolidayController.getHolidays` | Query: `branchId?`, `year?` | `HolidayItem[]` |
| `POST` | `/holidays` | `authorize(['super_admin', 'hr_manager'])` | `HolidayController.createHoliday` | Body: `{ name, date, type?, description?, branchId? }` | `HolidayItem` |
| `POST` | `/holidays/bulk` | `authorize(['super_admin', 'hr_manager'])` | `HolidayController.bulkImport` | Body: `{ rows: HolidayRow[], branchId? }` | `{ createdCount: number }` |
| `GET` | `/holidays/bulk-upload/template` | `authorize(['super_admin', 'hr_manager'])` | `HolidayController.downloadTemplate` | None | Streams Excel template file |
| `POST` | `/holidays/bulk-upload/scan` | `authorize(['super_admin', 'hr_manager'])`, Multer | `HolidayController.scanBulk` | Multipart file: `file` | `{ token, summary, matchedRows, issueCount }` |
| `POST` | `/holidays/bulk-upload/apply` | `authorize(['super_admin', 'hr_manager'])` | `HolidayController.applyBulk` | Body: `{ token, mode: 'merge' \| 'replace' }` | `{ success: true, createdCount }` |
| `DELETE` | `/holidays/:id` | `authorize(['super_admin', 'hr_manager'])` | `HolidayController.deleteHoliday` | Params: `id` | `{ success: true, message: 'Holiday deleted' }` |

#### 11. Payroll, CTC & Bonus (`/payroll`, `/bonus`, `/ctc`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/payroll/payslips` | `authenticate` | `PayrollController.getPayslips` | Query: `employeeId?`, `month?`, `year?`, `status?` | `PayslipItem[]` |
| `GET` | `/payroll/payslips/:id` | `authenticate` | `PayrollController.getPayslipById` | Params: `id` | `DetailedPayslip` |
| `POST` | `/payroll/generate` | `authorize(['super_admin', 'hr_manager'])` | `PayrollController.generate` | Body: `{ month, year, diwaliBonusPercent?, disburseNow? }` | `{ month, year, processedEmployeesCount, loanDeductions }` |
| `POST` | `/payroll/disburse` | `authorize(['super_admin', 'hr_manager'])` | `PayrollController.disburse` | Body: `{ payslipIds?: string[] }` | `{ success: true, disbursedCount, disbursementDate }` |
| `GET` | `/payroll/summary` | `authorize(['super_admin', 'hr_manager'])` | `PayrollController.getSummary` | Query: `month?`, `year?` | `{ totalEmployees, totalGross, totalNet, statutoryEscrow }` |
| `GET` | `/payroll/diwali-bonus` | `authorize(['super_admin', 'hr_manager'])` | `PayrollController.getDiwaliBonusSummary` | Query: `year?` | `DiwaliBonusFundSummary[]` |
| `GET` | `/payroll/structure/:employeeId` | `authenticate` | `PayrollController.getSalaryStructure` | Params: `employeeId` | `SalaryStructure` |
| `PUT` | `/payroll/structure/:employeeId` | `authorize(['super_admin', 'hr_manager'])` | `PayrollController.updateSalaryStructure` | Body: Partial `SalaryStructure` fields | `SalaryStructure` |
| `GET` | `/ctc/bulk-upload/template` | `authorize(elevated)` | `CtcController.downloadTemplate` | None | Streams Excel template file |
| `POST` | `/ctc/bulk-upload/scan` | `authorize(elevated)`, Multer | `CtcController.scanBulkCtc` | Multipart file: `file`, `mode?` | `BulkCtcScanResult` |
| `POST` | `/ctc/bulk-upload/apply` | `authorize(elevated)` | `CtcController.applyBulkCtc` | Body: `{ token, mode? }` | `{ success: true, updatedCount, appliedAt }` |
| `GET` | `/bonus/template` | `authorize(['super_admin', 'hr_manager'])` | `BonusController.downloadTemplate` | Query: `year?` | Streams Excel template file |
| `GET` | `/bonus/list` | `authorize(['super_admin', 'hr_manager'])` | `BonusController.getBonusList` | Query: `year?` | `BonusRecord[]` |
| `POST` | `/bonus/scan` | `authorize(['super_admin', 'hr_manager'])`, Multer | `BonusController.scanBonus` | Multipart file: `file`, `year?` | `{ token, summary, matched, issues }` |
| `POST` | `/bonus/apply` | `authorize(['super_admin', 'hr_manager'])` | `BonusController.applyBonus` | Body: `{ token, mode: 'add' \| 'replace' }` | `{ success: true, insertedCount, updatedCount }` |

#### 12. Loans & Advances (`/loans`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/loans` | `authenticate` | `LoanController.getLoans` | Query: `employeeId?`, `status?` | `LoanRecord[]` |
| `POST` | `/loans/apply` | `authorize(['super_admin', 'hr_manager'])` | `LoanController.apply` | Body: `{ employeeId, loanType, amount, tenureMonths, monthlyEmi? }` | `Loan` |
| `PATCH` | `/loans/:id/emi` | `authorize(['super_admin', 'hr_manager'])` | `LoanController.updateEmi` | Body: `{ monthlyEmi }` | `Loan` |
| `PATCH` | `/loans/:id/status` | `authorize(['super_admin', 'hr_manager'])` | `LoanController.updateStatus` | Body: `{ status: 'active' \| 'completed' \| 'rejected' }` | `Loan` |
| `GET` | `/loans/summary` | `authorize(['super_admin', 'hr_manager'])` | `LoanController.getSummary` | None | `{ totalActiveLoans, totalPrincipal, totalRecovered, balanceDue }` |

#### 13. Tasks & Projects (`/tasks`, `/projects`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/tasks` | `authenticate` | `TaskController.index` | Query: `status?`, `priority?`, `assignedToId?`, `projectId?` | `TaskItem[]` |
| `POST` | `/tasks` | `requireTaskCreationPermission` | `TaskController.create` | Body: `{ title, description?, assignedToId, priority, dueDate?, ... }` | `TaskItem` |
| `GET` | `/tasks/:id` | `authenticate` | `TaskController.show` | Params: `id` | `TaskDetailItem` |
| `PUT` | `/tasks/:id` | `authenticate` | `TaskController.update` | Body: Partial task fields | `TaskItem` |
| `DELETE` | `/tasks/:id` | `authenticate` | `TaskController.delete` | Params: `id` | `{ success: true, message: 'Task soft-deleted' }` |
| `PATCH` | `/tasks/:id/status` | `authenticate` | `TaskController.updateStatus` | Body: `{ status }` (enforces forward state machine) | `TaskItem` |
| `POST` | `/tasks/:id/comments` | `authenticate` | `TaskController.addComment` | Body: `{ message }` | `TaskComment` |
| `POST` | `/tasks/:id/attachments` | Multer (`files`, max 5) | `TaskController.uploadAttachments` | Multipart files | `{ success: true, attachments: string[] }` |
| `PATCH` | `/tasks/:id/toggle` | `authenticate` | `TaskController.toggle` | Params: `id` | `TaskItem` (toggles completed boolean) |
| `PATCH` | `/tasks/:id/review` | `authenticate` | `TaskController.updateReview` | Body: `{ reviewStatus: 'approved' \| 'changes_requested', remarks? }` | `TaskItem` |
| `PATCH` | `/tasks/subtasks/:subtaskId/toggle` | `authenticate` | `TaskController.toggleSubtask` | Params: `subtaskId` | `Subtask` |
| `PATCH` | `/tasks/:taskId/subtasks/:subtaskId/toggle` | `authenticate` | `TaskController.toggleSubtask` | Params: `subtaskId` | `Subtask` |
| `GET` | `/projects` | `authenticate` | `ProjectController.index` | Query: `status?` | `ProjectItem[]` |
| `POST` | `/projects` | `requireTaskCreationPermission` | `ProjectController.create` | Body: `{ name, code?, description?, startDate?, endDate? }` | `ProjectItem` |
| `GET` | `/projects/:id` | `authenticate` | `ProjectController.show` | Params: `id` | `ProjectDetailItem` |
| `PUT` | `/projects/:id` | `authorize(elevated)` | `ProjectController.update` | Body: Partial project fields | `ProjectItem` |
| `DELETE` | `/projects/:id` | `authorize(elevated)` | `ProjectController.delete` | Params: `id` | `{ success: true, message: 'Project soft-deleted' }` |
| `POST` | `/projects/:id/members` | `authorize(elevated)` | `ProjectController.addMembers` | Body: `{ employeeIds: string[] }` | `{ success: true, members: ProjectMember[] }` |
| `DELETE` | `/projects/:id/members/:employeeId` | `authorize(elevated)` | `ProjectController.removeMember` | Params: `id`, `employeeId` | `{ success: true, message: 'Member removed' }` |

#### 14. Daily Activity Reports (`/dar`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/dar/submit` | `authenticate` | `DARController.submit` | Body: `SubmitDARInput` (enforces 24h window) | `DailyActivityReport` |
| `GET` | `/dar` | `authenticate` | `DARController.getAll` | Query: `employeeId?`, `startDate?`, `endDate?`, `status?` | `DailyActivityReport[]` |
| `GET` | `/dar/pending` | `authorize(elevated)` | `DARController.getPending` | Query: `department?`, `date?` | `{ count: number, pendingDARs: PendingDARRecord[] }` |
| `GET` | `/dar/summary` | `authenticate` | `DARController.getSummary` | Query: `month?`, `year?` | `DARSummaryMetrics` |
| `GET` | `/dar/trends` | `authorize(elevated)` | `DARController.getTrends` | Query: `days?` | `{ dailySubmissionRate: any[] }` |
| `POST` | `/dar/:id/review` | `authorize(elevated)` | `DARController.review` | Body: `{ reviewRemarks? }` | `DailyActivityReport` (`status: 'reviewed'`) |
| `POST` | `/dar/:id/reject` | `authorize(elevated)` | `DARController.reject` | Body: `{ rejectionReason }` | `DailyActivityReport` (`status: 'rejected'`) |
| `POST` | `/dar/remind` | `authorize(elevated)` | `DARController.remind` | Body: `{ employeeId, date }` | `{ success: true, message: 'Reminder dispatched' }` |

#### 15. Reports & Data Exports (`/reports`, `/export`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/reports/catalog` | `authorize(elevated)` | `ReportsController.getCatalog` | None | `{ totalReports: 42, categories: any[], reports: any[] }` |
| `GET` | `/reports/data/:reportKey` | `authorize(elevated)` | `ReportsController.getReportData` | Params: `reportKey`; Query: Filter params | `{ reportKey, title, columns, data: any[] }` |
| `GET` | `/reports/export/:reportKey` | `authorize(elevated)` | `ReportsController.exportReport` | Query: `format: 'xlsx' \| 'csv'`, Filters | Streams binary XLSX or text/csv document |
| `GET` | `/export/employees` | `authorize(['super_admin', 'hr_manager'])` | `ExportController.exportEmployees` | None | Streams CSV document |
| `GET` | `/export/payroll/register` | `authorize(['super_admin', 'hr_manager'])` | `ExportController.exportPayrollRegister` | Query: `month`, `year` | Streams CSV payroll register document |
| `GET` | `/export/payroll/neft` | `authorize(['super_admin', 'hr_manager'])` | `ExportController.exportNeftBatch` | Query: `month`, `year` | Streams NEFT banking batch text file |
| `GET` | `/export/attendance` | `authorize(['super_admin', 'hr_manager'])` | `ExportController.exportAttendance` | Query: `month`, `year` | Streams CSV attendance matrix document |

#### 16. Operations: Expenses, Assets, Recruitment (`/expenses`, `/assets`, `/recruitment`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/expenses` | `authenticate` | `ExpenseController.getClaims` | Query: `employeeId?`, `status?` | `ExpenseClaim[]` |
| `POST` | `/expenses/claim` | `authenticate` | `ExpenseController.submit` | Body: `{ category, amount, date, description, receiptUrl? }` | `ExpenseClaim` |
| `PATCH` | `/expenses/:id/status` | `authorize(elevated)` | `ExpenseController.updateStatus` | Body: `{ status: 'approved' \| 'rejected' }` | `ExpenseClaim` |
| `GET` | `/assets` | `authenticate` | `AssetController.getAssets` | Query: `assignedToId?`, `status?` | `Asset[]` |
| `POST` | `/assets` | `authorize(['super_admin', 'hr_manager'])` | `AssetController.create` | Body: `{ name, type, serialNumber, condition? }` | `Asset` |
| `POST` | `/assets/:id/assign` | `authorize(['super_admin', 'hr_manager'])` | `AssetController.assign` | Body: `{ employeeId }` | `Asset` |
| `PATCH` | `/assets/:id/status` | `authorize(['super_admin', 'hr_manager'])` | `AssetController.updateStatus` | Body: `{ status, condition? }` | `Asset` |
| `DELETE` | `/assets/:id` | `authorize(['super_admin', 'hr_manager'])` | `AssetController.delete` | Params: `id` | `{ success: true, message: 'Asset deleted' }` |
| `GET` | `/recruitment/jobs` | `authenticate` | `RecruitmentController.getJobs` | None | `JobOpening[]` |
| `POST` | `/recruitment/jobs` | `authorize(['super_admin', 'hr_manager'])` | `RecruitmentController.createJob` | Body: `{ title, department, location, experience, openings, description }` | `JobOpening` |
| `GET` | `/recruitment/candidates` | `authenticate` | `RecruitmentController.getCandidates` | Query: `jobOpeningId?`, `status?` | `Candidate[]` |
| `POST` | `/recruitment/candidates` | `authorize(['super_admin', 'hr_manager'])` | `RecruitmentController.createCandidate` | Body: `{ jobOpeningId, name, email, phone, experience, resumeUrl? }` | `Candidate` |
| `PATCH` | `/recruitment/candidates/:id/status` | `authorize(['super_admin', 'hr_manager'])` | `RecruitmentController.updateCandidateStatus` | Body: `{ status, interviewDate?, notes? }` | `Candidate` |

#### 17. Corporate Events, Celebrations & Personal Todos (`/events`, `/personal-todos`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/events/celebrations/summary` | `authenticate` | `EventController.getCelebrationsSummary` | None | `CelebrationsSummary` |
| `GET` | `/events` | `authenticate` | `EventController.getEvents` | Query: `eventType?`, `status?` | `CompanyEvent[]` |
| `POST` | `/events` | `authorize(['super_admin', 'hr_manager'])` | `EventController.createEvent` | Body: `{ title, eventType, eventDate, eventTime?, location?, bannerUrl? }` | `CompanyEvent` |
| `PUT` | `/events/:id` | `authorize(['super_admin', 'hr_manager'])` | `EventController.updateEvent` | Body: Partial event fields | `CompanyEvent` |
| `DELETE` | `/events/:id` | `authorize(['super_admin', 'hr_manager'])` | `EventController.deleteEvent` | Params: `id` | `{ success: true, message: 'Event deleted' }` |
| `POST` | `/events/:id/rsvp` | `authenticate` | `EventController.rsvpEvent` | Params: `id` | `{ success: true, hasRsvped: boolean, rsvpCount: number }` |
| `GET` | `/events/achievements` | `authenticate` | `EventController.getAchievements` | Query: `category?` | `EmployeeAchievement[]` |
| `POST` | `/events/achievements` | `authorize(['super_admin', 'hr_manager'])` | `EventController.createAchievement` | Body: `{ employeeId, title, category, awardDate, citation?, badgeUrl? }` | `EmployeeAchievement` |
| `GET` | `/personal-todos` | `authenticate` | `PersonalTodoController.index` | None | `PersonalTodoItem[]` |
| `POST` | `/personal-todos` | `authenticate` | `PersonalTodoController.create` | Body: `{ title, description?, category?, priority?, dueDate?, dueTime? }` | `PersonalTodoItem` |
| `POST` | `/personal-todos/clear-completed` | `authenticate` | `PersonalTodoController.clearCompleted` | None | `{ success: true, clearedCount }` |
| `POST` | `/personal-todos/reorder` | `authenticate` | `PersonalTodoController.reorder` | Body: `{ orderedIds: string[] }` | `{ success: true }` |
| `PATCH` | `/personal-todos/:id/toggle` | `authenticate` | `PersonalTodoController.toggle` | Params: `id` | `PersonalTodoItem` |
| `PATCH` | `/personal-todos/:id` | `authenticate` | `PersonalTodoController.update` | Body: Partial todo fields | `PersonalTodoItem` |
| `DELETE` | `/personal-todos/:id` | `authenticate` | `PersonalTodoController.delete` | Params: `id` | `{ success: true, message: 'Todo deleted' }` |

#### 18. Admin Suite, Org Hierarchy, Working Sites & Shifts (`/admin`, `/working-sites`, `/shifts`, `/dashboard`, `/preferences`, `/documents`, `/notifications`, `/audit-logs`)
| Method | Full Path | Auth / Guard | Controller Handler | Body / Query Params | Expected Response Data Shape |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/admin/roles` | `authenticate` | `AdminController.getRoles` | None | `Role[]` |
| `GET` | `/admin/users` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.getUsers` | None | `UserWithRole[]` |
| `POST` | `/admin/users` | `authorize(['super_admin', 'hr_manager'])`, `validate(createUserSchema)` | `AdminController.createUser` | Body: `{ name, email, password, role_name, phone?, department?, ... }` | `User` |
| `POST` | `/admin/users/bulk` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.createBulkUsers` | Body: `{ employees: any[] }` | `{ createdCount: number, errors: any[] }` |
| `PUT` | `/admin/users/:id/role` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.updateUserRoleAndPermissions` | Body: `{ role_name?, role_id?, permissions? }` | `User` |
| `POST` | `/admin/users/:id/toggle-status` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.toggleUserStatus` | Params: `id` | `{ success: true, status: 'active' \| 'inactive' }` |
| `GET` | `/admin/departments` | `authenticate` | `AdminController.getDepartments` | None | `Department[]` |
| `POST` | `/admin/departments` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.createDepartment` | Body: `{ name, code, hodName?, hodDesignation? }` | `Department` |
| `GET` | `/admin/branches` | `authenticate` | `AdminController.getBranches` | None | `BranchItem[]` |
| `POST` | `/admin/branches` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.createBranch` | Body: `{ code, name, address?, city?, state?, geofenceLat?, ... }` | `BranchItem` |
| `DELETE` | `/admin/branches/:id` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.deleteBranch` | Params: `id` | `{ success: true, message: 'Branch deleted' }` |
| `GET` | `/admin/branches/:id/employees` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.getBranchEmployees` | Params: `id` | `Employee[]` |
| `GET` | `/admin/designations` | `authenticate` | `AdminController.getDesignations` | None | `Designation[]` |
| `POST` | `/admin/designations` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.createDesignation` | Body: `{ title, code, departmentId?, level? }` | `Designation` |
| `GET` | `/admin/org-hierarchy` | `authenticate` | `AdminController.getOrgHierarchy` | None | `{ nodes: OrgNode[], links: OrgLink[] }` |
| `GET` | `/admin/audit-logs` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.getAuditLogs` | Query: `module?`, `event?`, `startDate?`, `endDate?` | `AuditLog[]` |
| `GET` | `/admin/audit-logs/stats` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.getAuditStats` | None | `{ totalLogs, eventBreakdown, userActivity }` |
| `GET` | `/admin/settings` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.getSettings` | None | `{ companySettings: any }` |
| `POST` | `/admin/settings` | `authorize(['super_admin'])` | `AdminController.updateSettings` | Body: `{ settingsPayload }` | `{ success: true, settings }` |
| `GET` | `/working-sites` | `authenticate` | `WorkingSiteController.getWorkingSites` | None | `WorkingSite[]` |
| `POST` | `/working-sites` | `authorize(['super_admin', 'hr_manager'])` | `WorkingSiteController.createWorkingSite` | Body: `{ name, code?, type?, address? }` | `WorkingSite` |
| `GET` | `/shifts` | `authenticate` | `ShiftController.getShifts` | None | `ShiftItem[]` |
| `POST` | `/shifts` | `authorize(['super_admin', 'hr_manager'])` | `ShiftController.createShift` | Body: `{ code, name, inTime, outTime, workingHours? }` | `ShiftItem` |
| `PUT` | `/shifts/:id` | `authorize(['super_admin', 'hr_manager'])` | `ShiftController.updateShift` | Body: Partial shift fields | `ShiftItem` |
| `DELETE` | `/shifts/:id` | `authorize(['super_admin', 'hr_manager'])` | `ShiftController.deleteShift` | Params: `id` | `{ success: true, message: 'Shift deleted' }` |
| `GET` | `/dashboard/overview` | `authorize(['super_admin', 'hr_manager', 'admin'])` | `DashboardController.getOverview` | None | `CompanyDashboardOverview` |
| `GET` | `/dashboard/manager` | `authorize(['super_admin', 'hr_manager', 'admin', 'department_manager'])` | `DashboardController.getManagerOverview` | Query: `department?` | `ManagerDashboardOverview` |
| `GET` | `/dashboard/me` | `authenticate` | `DashboardController.getMyOverview` | None | `EmployeeDashboardOverview` |
| `GET` | `/preferences` | `authenticate` | `PreferenceController.getPreferences` | None | `UserPreference` |
| `PUT` | `/preferences` | `authenticate` | `PreferenceController.updatePreferences` | Body: `{ theme?, compactMode?, accentColor? }` | `UserPreference` |
| `GET` | `/documents` | `authenticate` | `DocumentController.index` | Query: `employeeId?`, `category?` | `Document[]` |
| `GET` | `/documents/:id/download` | `authenticate` | `DocumentController.download` | Params: `id` | Streams file attachment |
| `GET` | `/documents/:id/view` | `authenticate` | `DocumentController.view` | Params: `id` | Streams inline PDF/image |
| `POST` | `/documents/upload` | `authenticate`, Multer (`file`) | `DocumentController.upload` | Multipart file + `{ employeeId, category, title }` | `Document` |
| `PATCH` | `/documents/:id/verify` | `authorize(['super_admin', 'hr_manager'])` | `DocumentController.verify` | Body: `{ isVerified: boolean }` | `Document` |
| `DELETE` | `/documents/:id` | `authorize(['super_admin', 'hr_manager'])` | `DocumentController.destroy` | Params: `id` | `{ success: true, message: 'Document deleted' }` |
| `POST` | `/documents/generate-letter` | `authorize(['super_admin', 'hr_manager'])` | `DocumentController.generateLetter` | Body: `{ employeeId, letterType }` | `{ success: true, document }` |
| `GET` | `/notifications` | `authenticate` | `NotificationController.index` | None | `Notification[]` |
| `GET` | `/notifications/unread-count` | `authenticate` | `NotificationController.unreadCount` | None | `{ unreadCount: number }` |
| `PATCH` | `/notifications/read-all` | `authenticate` | `NotificationController.markAllRead` | None | `{ success: true, readCount }` |
| `PATCH` | `/notifications/:id/read` | `authenticate` | `NotificationController.markRead` | Params: `id` | `Notification` |
| `POST` | `/notifications/register-token` | `authenticate` | `NotificationController.registerToken` | Body: `{ token: 'ExponentPushToken[...]' }` | `{ success: true }` |
| `GET` | `/audit-logs` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.getAuditLogs` | Query: Filters | `AuditLog[]` |
| `GET` | `/audit-logs/stats` | `authorize(['super_admin', 'hr_manager'])` | `AdminController.getAuditStats` | None | `{ totalLogs, eventBreakdown }` |

### 6.6 Background Workers, Cron Jobs & Async Pipelines
All background tasks execute within the primary Node.js process using unref'd `setInterval` timers in [`backend/src/index.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/index.ts):

1. **Daily Automated End-of-Day (EOD) Attendance Cron**:
   - **Frequency**: Every 60 seconds interval polling.
   - **Trigger Time**: Evaluates at **23:55 (11:55 PM IST)** once per day.
   - **Target**: Iterates over all active companies in MySQL, executing `AttendanceService.autoCloseDay(companyId)`.
   - **Operations Executed**:
     - Unpunched active employees with approved leave $\rightarrow$ marked `on_leave` (or `present` for Outdoor Duty).
     - Unpunched active employees on Sunday $\rightarrow$ marked `weekly_off`.
     - Unpunched active employees on working days $\rightarrow$ marked `absent` (`location: 'Unpunched (Auto Marked Absent)'`).
     - Employees with open punch-ins missing punch-out $\rightarrow$ auto-closed with default `punchOut: '06:30 PM'`. Productive duration computed: $<2$ hrs $\rightarrow$ `absent`, $2-4.5$ hrs $\rightarrow$ `half_day`, $\ge 4.5$ hrs $\rightarrow$ `present`/`late`. Metadata stamped with `autoClosed: true`.
2. **Task Deadline Reminder Scanner**:
   - **Frequency**: Every 15 minutes (`15 * 60 * 1000`), with an initial pass 30 seconds after server boot.
   - **Target**: `NotificationService.runDeadlineReminders()`.
   - **Operations Executed**: Scans tasks where `deadline` is within the next 24 hours and status is not completed/closed. Deduplicates against reminders sent in the last 20 hours. Inserts `Notification` records and delivers real-time socket events (`notification:new`) and mobile push notifications to task assignees.

### 6.7 File Uploads, Document Storage & Excel/PDF Generation
1. **Disk Storage Pipeline** ([`backend/src/middleware/upload.middleware.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/upload.middleware.ts)):
   - Destination: `env.STORAGE_PATH` (default `./uploads`).
   - Limits: 10 MB maximum file size.
   - MIME / Extension Whitelist: Strict mapping for `.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`.
   - Naming: Sanitized UUID names with safe derived extensions: `${crypto.randomUUID()}${safeExt}`.
   - Access Security: Served via `/uploads` guarded by `authenticate` middleware in [`backend/src/index.ts:129`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/index.ts#L129).
2. **Memory Uploads**:
   - Multer memory storage (`multer.memoryStorage()`) is used for Excel workbook uploads (`/ctc/bulk-upload/scan`, `/bonus/scan`, `/holidays/bulk-upload/scan`) to avoid temporary file leaks on disk.
3. **Excel & CSV Ingestion / Generation**:
   - `xlsx`: Generates blank workbook templates, parses user-uploaded workbooks with multi-sheet extraction, fuzzy employee header matching, and cell value casting.
   - `export.service.ts`: Streams pure RFC-4180 CSV strings and banking NEFT batch text files with standard bank branch routing columns.


---

## 7. Real-Time Architecture (Socket.io)

### 7.1 Server Setup & Connection Lifecycle
- **Implementation**: [`backend/src/services/socket.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/socket.service.ts).
- **Initialization**: Mounted on `http.createServer(app)` in [`backend/src/index.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/index.ts) with `transports: ['websocket', 'polling']`, `pingTimeout: 30000`, `pingInterval: 25000`.
- **CORS Handling**: Matches the HTTP server whitelist, permitting mobile apps and LAN subnets.
- **Authentication Handshake**: Socket middleware extracts JWT from `socket.handshake.auth.token`, `headers.authorization`, or `query.token`. Verifies cryptographic signature against `env.JWT_SECRET` and attaches `socket.user = { id, companyId, role, email, name }`. Anonymous connections are allowed initial connection and can authenticate subsequently via the `authenticate` event.

### 7.2 Rooms & Namespaces
The server operates on the default `/` namespace and partitions clients into two dynamic rooms:
1. **`company_${companyId}`**: All authenticated users and kiosks belonging to the tenant. Receives organizational events (punches, status changes, new tasks, DAR submissions).
2. **`user_${userId}`**: Private room dedicated to a single authenticated user. Receives personal notifications, leave approval notifications, and payslip disbursement alerts.

### 7.3 Real-Time Event Catalog
| Event Name | Direction | Payload Structure | Emitter Service & File | Frontend Consumer & Effect |
| :--- | :---: | :--- | :--- | :--- |
| `authenticate` | Client $\rightarrow$ Server | `{ token: string }` or `{ companyId: string }` | Client on login | Socket joins company and user rooms, responds with `authenticated`. |
| `authenticated` | Server $\rightarrow$ Client | `{ success: true, user: UserData }` | `SocketService.init` | Confirms room joins on client. |
| `attendance:punch` | Server $\rightarrow$ Room | `KioskPunchOutput` (punch record, employee, shift, late, audio) | `SocketService.emitPunch` ([`socket.service.ts:121`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/socket.service.ts#L121)) | [`src/services/socket.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/services/socket.ts): Invalidates `['attendance']`, `['attendance-stats']`, `['dashboard-overview']`, `['dashboard-me']`.<br>[`AttendanceView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/AttendanceView.tsx): Updates live turnstile ticker. |
| `attendance:punch:broadcast` | Server $\rightarrow$ Global | `KioskPunchOutput` | `SocketService.emitPunch` | [`AttendanceView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/AttendanceView.tsx): Consumed by `useLiveSocket` for real-time turnstile feed. |
| `attendance:stats_updated` | Server $\rightarrow$ Room | `{ presentToday, lateToday, onLeaveToday }` | `SocketService.emitStatsUpdate` | [`src/services/socket.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/services/socket.ts): Invalidates `['attendance']`, `['attendance-stats']`. |
| `leave:status_changed` | Server $\rightarrow$ User & Room | `LeaveRequest` (updated status, approval timestamps, reason) | `SocketService.emitLeaveStatusChange` | [`src/services/socket.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/services/socket.ts): Invalidates `['leave-requests']`, `['leave-balances']`, `['attendance']`. |
| `payslip:generated` | Server $\rightarrow$ User & Room | `Payslip` (month, year, netSalary, status) | `SocketService.emitPayslipGenerated` | [`src/services/socket.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/services/socket.ts): Invalidates `['payslips']`, `['dashboard-overview']`. |
| `employee:updated` | Server $\rightarrow$ User & Room | `BackendEmployee` | `SocketService.emitEmployeeUpdated` | [`src/services/socket.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/services/socket.ts): Invalidates `['employees']`, `['admin-users']`, `['departments']`. |
| `face:enrolled` | Server $\rightarrow$ Room | `{ employeeId, qualityScore, photoUrl }` | `SocketService.emitFaceEnrollmentUpdated` | Invalidates `['face-kiosk-summary']`, `['face-kiosk-employees']`. |
| `notification:new` | Server $\rightarrow$ User | `Notification` (`{ id, title, body, entityType, entityId }`) | `SocketService.emitNotification` | Displays in-app unread badge and desktop banner. |
| `task:created` | Server $\rightarrow$ Room | `TaskItem` | `SocketService.emitTaskCreated` | [`HRMSContext.tsx:1162`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/context/HRMSContext.tsx#L1162): Updates task boards across active sessions. |
| `task:status_changed` | Server $\rightarrow$ Room | `{ taskId, status, progress, completed }` | `SocketService.emitTaskStatusChanged` | [`HRMSContext.tsx:1163`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/context/HRMSContext.tsx#L1163): Reorders Kanban board in real time. |
| `task:review_decided` | Server $\rightarrow$ Room | `{ taskId, reviewStatus, status }` | `SocketService.emitTaskReviewDecided` | [`HRMSContext.tsx:1164`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/context/HRMSContext.tsx#L1164): Refreshes task review column. |
| `task:subtask_toggled` | Server $\rightarrow$ Room | `{ taskId, subtaskId, completed }` | `SocketService.emitSubtaskToggled` | [`HRMSContext.tsx:1165`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/context/HRMSContext.tsx#L1165): Updates task checklist progress bar. |
| `task:deleted` | Server $\rightarrow$ Room | `{ id: taskId }` | `SocketService.emitTaskDeleted` | [`HRMSContext.tsx:1186`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/context/HRMSContext.tsx#L1186): Removes task from state. |
| `dar:submitted` | Server $\rightarrow$ Room | `{ id, employeeId, employeeName, date }` | `SocketService.emitDARSubmitted` | Updates pending DAR review badges for Department Managers. |
| `dar:reviewed` | Server $\rightarrow$ User & Room | `DailyActivityReport` | `SocketService.emitDARReviewed` | Delivers supervisor review remarks to employee. |
| `dar:rejected` | Server $\rightarrow$ User & Room | `{ id, employeeId, rejectionReason }` | `SocketService.emitDARRejected` | Prompts employee to revise rejected DAR. |
| `dar:reminder` | Server $\rightarrow$ User | `{ message, date, closesAt }` | `SocketService.emitDARReminder` | Dispatches evening 24-hour cutoff warning to employee. |

---

## 8. Frontend Architecture

### 8.1 Client Routing & Role Guard Mapping
Frontend routing is declared in [`src/routes/AppRouter.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/routes/AppRouter.tsx) using React Router 7. Unauthenticated visitors are routed to [`LoginPage.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/auth/LoginPage.tsx).

The root route `/` dynamically renders role-specific dashboards based on `activeRole` and `dashboardViewMode`:
- If `dashboardViewMode === 'ess'`, elevated users see [`EmployeeDashboard`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/EmployeeDashboard.tsx).
- Otherwise:
  - `super_admin` $\rightarrow$ [`SuperAdminDashboard.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/SuperAdminDashboard.tsx)
  - `hr_manager` $\rightarrow$ [`HRDashboard.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/HRDashboard.tsx)
  - `department_manager` $\rightarrow$ [`DeptManagerDashboard.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/DeptManagerDashboard.tsx)
  - `employee` $\rightarrow$ [`EmployeeDashboard.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/EmployeeDashboard.tsx)

#### Full Route Directory
| Route Path | View Component | Role Access | Primary Functionality |
| :--- | :--- | :--- | :--- |
| `/` & `/overview` | `renderDashboard()` | All Roles | Dynamic root overview dashboard tailored to user's active role |
| `/employees` | `AdminDashboard` | Super Admin / HR | Master employee directory, status filters, search, and user creation |
| `/employee-master` | `EmployeeMasterTrackerView` | Super Admin / HR / Dept Mgr | 101-field master profile completion tracker and KYC verification |
| `/my-master-profile` | `MyMasterProfileView` | All Roles (Self) | Employee self-service master profile completion and document upload |
| `/attendance` | `AttendanceView` | All Roles | Monthly attendance matrix, live turnstile ticker, and regularization |
| `/leaves` | `LeaveView` | All Roles | Leave quota cards, leave application, multi-stage approval queue |
| `/payroll` | `PayrollView` | Super Admin / HR / Employee | Payslip directory, batch generation, salary structure edit, bonus |
| `/employer-pf` | `EmployerPFView` | Super Admin / HR | Statutory Employer PF (13%) and EPFO electronic compliance reporting |
| `/recruitment` | `RecruitmentView` | Super Admin / HR | Job vacancies, applicant Kanban pipeline, candidate evaluation |
| `/expenses` | `ExpensesView` | All Roles | Reimbursement claim submission, receipt preview, manager sign-off |
| `/assets` | `AssetsView` | Super Admin / HR / Employee | Hardware asset directory, serial tracking, return management |
| `/tasks` | `TasksView` | All Roles | Task list/Kanban, status progression, subtasks, deadline tracking |
| `/admin` | `AdminSuiteView` | Super Admin / HR | User accounts, role assignment, departments, designations |
| `/integrations` | `AttendanceSyncView` | Super Admin / HR | Hardware biometric devices, sync logs, integration API keys |
| `/branches` | `BranchManagementView` | Super Admin / HR | Multi-campus branch setup, geofence coordinates, branch staff lists |
| `/settings` | `SuperAdminSettingsView` | Super Admin | Tenant system settings, branding, attendance policies, security |
| `/ai-insights` | `AIPanel` | All Roles | Natural language HR querying and predictive workforce analytics |
| `/moneed` | `MoneedDashboard` | Super Admin / Executive | Executive financial overview and salary disbursement analytics |
| `/employee-detail` | `EmployeeDetailView` | All Roles (Scoped) | Comprehensive 360-degree employee view (salary, attendance, docs) |
| `/admin-detail` | `AdminDashboard` | Super Admin / HR | Detailed administrative staff management |
| `/hierarchy` | `HierarchyView` | All Roles | Interactive organizational tree and department reporting hierarchy |
| `/shifts` | `ShiftManagementView` | Super Admin / HR | Work shifts, in/out timings, grace periods, working hours |
| `/dar` | `DARView` | All Roles | Daily Activity Report 24-hr submission, supervisor review queue |
| `/upcoming-events` | `UpcomingEventsView` | All Roles | Corporate townhalls, birthday/anniversary celebrations, achievements |
| `/face-auth` / `/face-kiosk`| `FaceAuthView` | All Roles / Kiosk | Face recognition enrollment and live tablet kiosk terminal mode |
| `/reports` | `ReportsView` | Super Admin / HR / Dept Mgr | 42-report analytics engine with dynamic Excel/CSV downloads |
| `/logs` / `/audit-logs` | `AuditLogsView` | Super Admin / HR | Chronological security audit trail, IP tracking, and system events |

### 8.2 Layout Architecture & Interactive Modals
- **Pinned Layout** ([`src/App.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/App.tsx)):
  - Top: [`Header.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/layout/Header.tsx) with global search, ⌘K command palette trigger, personal todo quick-dropdown, notification bell, theme toggle, and user persona switcher.
  - Left: [`Sidebar.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/layout/Sidebar.tsx) featuring category-grouped navigation links with active badge counters.
  - Center: Independently scrollable `<main>` container with automatic scroll-to-top on route changes.
- **Global Command Palette (`⌘K` / `Ctrl+K`)**:
  - Lazy-loaded in [`src/components/common/CommandPalette.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/common/CommandPalette.tsx). Provides keyboard-driven navigation across tabs, quick actions (punch in, apply leave, log task), and employee searches.
- **Lazy-Loaded Modals Directory (27 Modals)**:
  Mounted conditionally in `App.tsx` only when `modalState` has an active modal:
  `ApplyLeaveModal`, `ApplyPermissionModal`, `RegularizeAttendanceModal`, `ClaimExpenseModal`, `CreateTaskModal`, `TaskDetailModal`, `PayslipModal`, `CandidateProfileModal`, `AddEmployeeModal`, `CreateDepartmentModal`, `EditCompensationModal`, `EmployeeIdCardModal`, `UserProfileModal`, `RejectLeaveModal`, `ExitEmployeeModal`, `BulkCtcUploadModal`, `BulkSalaryUploadModal`, `BulkBonusUploadModal`, `BulkHolidayUploadModal`, `AssignAssetModal`, `CreateBranchModal`, `CreateJobModal`, `CreateShiftModal`, `EditTaskModal`, `ResetPasswordModal`.

### 8.3 Network API Layer & In-Flight Deduplication
The API client ([`src/services/api.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/services/api.ts)) configures a centralized Axios instance:
1. **Base URL Resolution**: Defaults to `https://api.cmkhr.com/api/v1` in production or `http://localhost:5001/api/v1` in development.
2. **Request Interceptor**: Extracts `hrms_auth_token` from `localStorage` and appends `Authorization: Bearer <token>`.
3. **In-Flight GET Deduplication**: Concurrent identical GET requests share a single network promise via an in-memory `inflightGets` map, preventing duplicate queries when multiple components mount simultaneously.
4. **Response Error Interceptor**: Catches HTTP 401 unauthorized errors, clears tokens, and dispatches a global `window.dispatchEvent(new CustomEvent('hrms:session-expired'))` event.
5. **Avatar URL Resolution** (`resolveAvatarUrl`): Automatically prepends active API host origins to relative employee avatar endpoints (`/api/v1/employees/:id/photo`).

### 8.4 TanStack Query Custom Hooks (`useHRMSQueries.ts`)
| Hook Name | Query Key | Target Endpoint | Stale Time | Invalidated By Mutations |
| :--- | :--- | :--- | :---: | :--- |
| `useEmployeesQuery` | `['employees', filters]` | `GET /employees` | 60s | `useCreateUserMutation`, `useToggleUserStatusMutation`, `employee:updated` |
| `useEmployeeDetailQuery` | `['employee', id]` | `GET /employees/:id` | Dynamic | Updated when employee profile edited |
| `useAdminUsersQuery` | `['admin-users']` | `GET /admin/users` | 30s | `useCreateUserMutation`, `useToggleUserStatusMutation` |
| `useDepartmentsQuery` | `['departments']` | `GET /admin/departments` | 5m | Invalidate on department creation |
| `useOrgHierarchyQuery` | `['org-hierarchy']` | `GET /admin/org-hierarchy` | 10m | Invalidate on department/employee structure change |
| `useAuditLogsQuery` | `['audit-logs']` | `GET /audit-logs` | 30s | `useCreateUserMutation` |
| `useAttendanceQuery` | `['attendance', filters]` | `GET /attendance` | 30s | `usePunchMutation`, `useRegularizeMutation`, `attendance:punch` |
| `useMonthlyAttendanceSummaryQuery`| `['monthly-attendance-summary', filters]`| `GET /attendance/monthly-summary`| 30s | Refreshed on attendance punch |
| `useAttendanceStatsQuery` | `['attendance-stats']` | `GET /attendance/stats` | 30s | `attendance:punch`, `attendance:stats_updated` |
| `useLeaveBalancesQuery` | `['leave-balances']` | `GET /leaves/balances` | 2m | `useApplyLeaveMutation`, `leave:status_changed` |
| `useLeaveRequestsQuery` | `['leave-requests']` | `GET /leaves/requests` | 30s | `useApplyLeaveMutation`, `leave:status_changed` |
| `usePayslipsQuery` | `['payslips']` | `GET /payroll/payslips` | 5m | `payslip:generated`, payroll disburse |
| `useExpenseClaimsQuery` | `['expenses']` | `GET /expenses` | 30s | `useSubmitExpenseMutation` |
| `useTasksQuery` | `['tasks']` | `GET /tasks` | 30s | `useCreateTaskMutation`, `useToggleTaskMutation`, `useDeleteTaskMutation` |
| `useEventsQuery` | `['events', params]` | `GET /events` | 30s | Updated on event creation |
| `useCelebrationsSummaryQuery` | `['celebrations-summary']` | `GET /events/celebrations/summary` | 60s | Automatic periodic refresh |
| `useAchievementsQuery` | `['achievements', params]` | `GET /events/achievements` | 30s | Updated on achievement creation |
| `useFaceSummaryQuery` | `['face-kiosk-summary']` | `GET /face/summary` | 15s | `face:enrolled` |
| `useFaceEmployeesQuery` | `['face-kiosk-employees', params]`| `GET /face/employees` | 15s | `face:enrolled` |
| `useDashboardOverviewQuery` | `['dashboard-overview']` | `GET /dashboard/overview` | 60s | `attendance:punch`, `payslip:generated`, `employee:updated` |
| `useManagerDashboardQuery` | `['dashboard-manager', dept]`| `GET /dashboard/manager` | 60s | Departmental punch & task events |
| `useEmployeeDashboardQuery` | `['dashboard-me']` | `GET /dashboard/me` | 60s | `attendance:punch`, permission approvals |
| `usePermissionBalanceQuery` | `['attendance-permission-balance', m, y]`| `GET /attendance-permissions/my-balance`| 30s | `useApplyPermissionMutation`, `useUpdatePermissionStatusMutation` |
| `useAttendancePermissionsQuery` | `['attendance-permissions', filters]`| `GET /attendance-permissions` | 30s | `useApplyPermissionMutation`, `useUpdatePermissionStatusMutation` |

### 8.5 Global State & Context Providers
The application operates with a dual-state pattern:
1. **`HRMSContext.tsx`** ([`src/context/HRMSContext.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/context/HRMSContext.tsx) - 3,910 lines):
   Acts as the central monolith provider holding active user state, persona switching, offline fallback data from `src/data/`, modal states (`modalState`), toast notifications (`showToast`), and direct CRUD handlers with optimistic state updates.
2. **Zustand Stores**:
   - `useAuthStore` ([`src/store/useAuthStore.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/store/useAuthStore.ts)): Persists `user`, `token`, `activeRole`, and `isAuthenticated` to `localStorage` under key `hrms-auth-storage`.
   - `useUIStore` ([`src/store/useUIStore.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/store/useUIStore.ts)): Controls sidebar visibility, active navigation tabs, and modal visibility flags.
3. **`ThemeContext.tsx`** ([`src/context/ThemeContext.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/context/ThemeContext.tsx)):
   Manages `'light' | 'dark'` theme modes, persisting preference to `localStorage.getItem('hrms_theme')` and setting `.dark` classes on `document.documentElement`.

### 8.6 Styling System & Design Tokens
- **Palette**: Tailwind CSS configured with custom color tokens:
  - Canvas: `bg-canvas` (mapped to theme variable `--canvas`).
  - Background: `bg-background` (mapped to `--background`).
  - Text: `text-primaryText`, `text-secondaryText`, `text-mutedText`.
  - Brand: `brand-500` (`#0284C7`), `brand-600` (`#0369A1`), emerald accents (`#A3E635` / `#10B981`).
- **Glassmorphism Primitives** ([`src/index.css`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/index.css)):
  - `.glass-dark`: `backdrop-filter: blur(16px); background: rgba(18, 20, 24, 0.75); border: 1px solid rgba(255, 255, 255, 0.1);`
  - `.shadow-glass`: `box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);`
  - `.specular-top`: Highlights card borders with top subtle gradient lines.


---

## 9. Cross-Module Data Flows

### 9.1 Module Dependency Graph (Mermaid)
```mermaid
flowchart TD
    subgraph Core
        Auth[Auth & User Session] --> Employees[Employee Profile]
        Employees --> Master[Employee Master 101 Tracker]
        Org[Departments / Branches / Shifts] --> Employees
    end

    subgraph TimeAndAttendance
        Kiosk[Face Kiosk ONNX] --> Att[Attendance Engine]
        Hardware[Biometric Hardware] --> Att
        Mobile[Mobile GPS Punch] --> Att
        Perms[Attendance Permissions 1hr] --> Att
        EOD[23:55 IST EOD Auto-Close Cron] --> Att
    end

    subgraph Workflows
        Leaves[Leave Engine 1.5d/mo] --> Att
        DAR[Daily Activity Reports] --> Tasks[Task Collaboration]
        Loans[Loans & Advances] --> Payroll[Payroll Engine]
        Att --> Payroll
        Leaves --> Payroll
        BulkCTC[Bulk CTC Excel Ingestion] --> Payroll
        BulkBonus[Diwali Bonus Accumulation] --> Payroll
    end

    subgraph Output
        Payroll --> Payslips[Payslips & Banking NEFT]
        Payroll --> EPFO[EPFO / Employer PF 13%]
        Att --> Reports[42-Report Analytics Catalog]
        Leaves --> Reports
        Payroll --> Reports
    end
```

### 9.2 End-to-End Traces for Core Workflows

#### Flow 1: Authentication & Session Initialization
1. **UI**: User inputs credentials in [`LoginPage.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/auth/LoginPage.tsx) or clicks a fast persona switcher.
2. **Hook/Service**: Triggers `authService.login({ email, password })` in [`src/services/api.ts:162`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/services/api.ts#L162).
3. **API Route**: Dispatched via `POST /api/v1/auth/login` guarded by `authLimiter` and `validate(loginSchema)` in [`backend/src/routes/auth.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/auth.routes.ts).
4. **Controller**: `AuthController.login` extracts email and password.
5. **Service**: `AuthService.login` queries `prisma.user.findFirst` including `role`, `company`, and `employee`. Validates bcrypt hash (`bcrypt.compare`).
6. **Token Generation**: Signs 7-day JWT containing `{ userId, companyId, role, email, name }`.
7. **Client Storage & State**: `useAuthStore` saves token and user to `localStorage`. `socketManager.getSocket()` initializes connection and sends `{ token }` to join `company_${companyId}` and `user_${userId}`. `AppRouter` unblocks navigation to role dashboard.

#### Flow 2: Employee Creation & Master Profile Tracking
1. **UI**: HR Manager opens `AddEmployeeModal.tsx` and submits employee details.
2. **Hook/Mutation**: Invokes `useCreateUserMutation()` in [`src/hooks/useHRMSQueries.ts:84`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/hooks/useHRMSQueries.ts#L84).
3. **API Route**: `POST /api/v1/admin/users` guarded by `authorize(['super_admin', 'hr_manager'])` and `validate(createUserSchema)`.
4. **Controller & Service**: `AdminController.createUser` calls `AdminService.createUser`.
5. **Database Transaction**:
   - Creates `User` with hashed default password (`cmk@123`).
   - Creates linked `Employee` record with generated corporate `employeeCode`.
   - Creates default `SalaryStructure` based on designation benchmarks ([`payroll.service.ts:33`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L33)).
   - Creates `EmployeeMaster` record with initial KYC completion score ($15-20\%$).
   - Creates `LeaveBalance` record initialized with annual 18 days quota (1.5 days/month accrual).
6. **Side Effects & Sockets**: Emits `SocketService.emitEmployeeUpdated`. Invalidates TanStack Query keys `['employees']`, `['admin-users']`, `['org-hierarchy']`.

#### Flow 3: Attendance Punching & Calculation
1. **Capture**:
   - **Kiosk Mode**: Video frame captured in `FaceAuthView.tsx` $\rightarrow$ `POST /api/v1/face/match-punch` with multipart image.
   - **Turnstile Hardware**: Hardware pushes record to `POST /api/v1/integrations/attendance/sync` or webhook.
   - **Mobile ESS**: Employee taps punch in `AttendanceView.tsx` $\rightarrow$ `POST /api/v1/attendance/punch` with GPS coordinates.
2. **Processing Pipeline** ([`backend/src/utils/facePunchRules.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts)):
   - Evaluates cooldown ($<20$s debounce rejects repeat scans).
   - Resolves shift: Start (e.g. `09:30 AM`), Grace (`+10m` $\rightarrow$ `09:40 AM`), End (`06:30 PM`), Early tolerance (`-30m` $\rightarrow$ `06:00 PM`).
   - Normalizes IST date boundary.
   - Decides punch type:
     - 1st punch: `CHECK_IN`. If IST time $> \text{shift.inMinutes} + 10$, status = `late`, else `present`.
     - 2nd punch: If inside lunch window (`12:00` - `14:00`) and $< 18:00 \rightarrow$ `LUNCH_OUT`. If evening $\rightarrow$ `CHECK_OUT`.
     - 3rd punch: `LUNCH_IN`.
     - 4th punch: `CHECK_OUT`. Verifies minimum 5-minute gap after lunch return.
3. **Database Write**: Upserts `Attendance` record in MySQL. Appends session timestamps to `regularizationReason` JSON metadata. Logs raw punch in `AttendancePunchLog`.
4. **Real-Time Notification**: `SocketService.emitPunch(companyId, punchData)` broadcasts to company room. `src/services/socket.ts` invalidates `['attendance']` and `['attendance-stats']`. Live Turnstile ticker updates instantly.

#### Flow 4: Leave Application $\rightarrow$ Manager Recommendation $\rightarrow$ HR Approval
1. **Application**: Employee submits form in `ApplyLeaveModal.tsx` $\rightarrow$ `POST /api/v1/leaves/apply`.
   - Validates leave days: If not Outdoor Duty and days $>3$, rejects with `MAX_LEAVE_LIMIT_EXCEEDED`.
   - Overlap check: Verifies no active approved/pending leave overlaps target dates (`OVERLAPPING_LEAVE`).
   - Inserts `LeaveRequest` with `status: 'pending_manager'`.
   - Increments `LeaveBalance.pending` hold by requested days.
2. **Stage 1 (Department Manager)**:
   - Department Manager reviews in `LeaveView.tsx` $\rightarrow$ clicks Recommend $\rightarrow$ `PATCH /api/v1/leaves/requests/:id/status`.
   - Payload: `{ status: 'pending_hr', action: 'manager_approve' }`.
   - Updates `managerApprovalStatus = 'approved'`, `managerApprovedAt = now()`.
   - Emits `leave:status_changed` socket event.
3. **Stage 2 (HR Manager / Super Admin)**:
   - HR Manager reviews in `LeaveView.tsx` $\rightarrow$ clicks Final Approve $\rightarrow$ `PATCH /api/v1/leaves/requests/:id/status`.
   - Payload: `{ status: 'approved', action: 'hr_approve' }`.
   - Updates `hrApprovalStatus = 'approved'`, `status = 'approved'`.
   - **Balance Deduction**: Deducts `LeaveBalance.remaining` and `LeaveBalance.pending`, increments `LeaveBalance.used` (Outdoor Duty bypasses deduction).
   - **Attendance Synchronization**: Iterates across all dates in range and upserts `Attendance`:
     - Regular Leave: `status = 'on_leave'`, `workingHours = '0 hrs'`, `location = 'Approved Leave'`.
     - Outdoor Duty: `status = 'present'`, `workingHours = '8 hrs 30 mins'`, `punchIn = '09:30'`, `punchOut = '18:00'`, `location = 'Gone for Outdoor Duty'`.
4. **Rejection Handling**: If rejected at any stage, `status = 'rejected'`, releases `LeaveBalance.pending` hold, and reverts any synchronized attendance records to `absent`.

#### Flow 5: Monthly Payroll Computation & Payslip Generation
1. **Trigger**: HR Manager triggers run in `PayrollView.tsx` $\rightarrow$ `POST /api/v1/payroll/generate` with `{ month: 'September 2026', year: 2026, diwaliBonusPercent: 8.33 }`.
2. **Service Pipeline** ([`backend/src/services/payroll.service.ts:185`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L185)):
   - Fetches all active employees, salary structures, active loans, attendance records, approved leaves, and gazetted holidays in month.
   - Evaluates month length: $28, 29, 30, \text{ or } 31$ days.
   - Computes scheduled employment days (prorated for mid-month joiners).
   - Computes attendance credits:
     $$\text{dutyCredits} = \text{Present} + \text{Late} + (\text{HalfDays} \times 0.5) + \text{HolidayCredits} + \text{PaidLeaves} + \text{Sundays} - \text{LatePenalties}$$
     *(Late penalty: $\lfloor \text{LateDays} / 3 \rfloor \times 0.5$ days).*
   - Computes unpaid days and LOP deduction:
     $$\text{perDayWage} = \frac{\text{GrossSalary}}{\text{TotalDaysInMonth}}$$
     $$\text{lopDeduction} = \text{perDayWage} \times \text{unpaidDays}$$
   - Computes statutory withholdings:
     - **EPF Employee**: If Basic $\ge 25,000 \rightarrow ₹3,000$; else $\text{Basic} \times 12\%$.
     - **EPF Employer**: If Basic $\ge 25,000 \rightarrow ₹3,250$; else $\text{Basic} \times 13\%$. *(Recorded for EPFO compliance, NOT deducted from net pay).*
     - **ESIC**: If Gross $\le 21,000 \rightarrow \text{Gross} \times 0.75\%$; else $0$.
     - **PT**: If Gross $\ge 12,000 \rightarrow ₹200$; else $0$.
     - **TDS**: Monthly configured tax deduction.
     - **Diwali Bonus Fund**: Accrual deduction $= \text{Basic} \times 8.33\%$.
     - **Active Loan Recovery**: Recovers $\min(\text{MonthlyEMI}, \text{LoanBalance}, \text{DisposableEarnings})$. Updates loan balance inside the transaction.
   - Computes Net Take-Home Salary:
     $$\text{NetSalary} = \text{GrossSalary} - (\text{PF} + \text{ESIC} + \text{PT} + \text{TDS} + \text{LoanEMI} + \text{DiwaliDeduction} + \text{LOPDeduction})$$
3. **Database Write**: Upserts `Payslip` in MySQL inside atomic `prisma.$transaction`. Creates `LoanRepayment` record and decrements `Loan.balanceAmount`.
4. **Disbursement**: HR Manager clicks Disburse $\rightarrow$ `POST /api/v1/payroll/disburse` updates `status = 'paid'`, generates NEFT batch file, and emits `payslip:generated`.

#### Flow 6: Bulk Excel Uploads (CTC, Bonus, Holidays)
1. **Phase 1: File Scan**:
   - HR uploads `.xlsx` via modal $\rightarrow$ `POST /api/v1/ctc/bulk-upload/scan` (handled via Multer memory storage).
   - `bulkCtcUpload.service.ts` parses workbook using `xlsx`. Matches employee rows by `employeeCode` or name against MySQL.
   - Generates diffs (Old CTC vs New CTC, delta, percentage shift).
   - Generates staging token (`crypto.randomBytes(32).toString('hex')`) and saves staging row in `BulkCtcUpload` (`status: 'scanned'`).
2. **Phase 2: Review**:
   - Frontend displays matched rows, missing employees, and validation warnings.
3. **Phase 3: Atomic Apply**:
   - User confirms $\rightarrow$ `POST /api/v1/ctc/bulk-upload/apply` with `{ token, mode: 'next_month' }`.
   - Executes inside `prisma.$transaction`:
     - Updates `SalaryStructure` records with new Basic, HRA, PF values.
     - Creates `CtcChangeHistory` audit records.
     - Creates `SalaryRevision` records.
     - Updates `BulkCtcUpload.status = 'applied'`.

#### Flow 7: Centralized Analytics & Reports Export
1. User navigates to `/reports` and selects one of 42 catalogued reports in [`ReportsView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/ReportsView.tsx).
2. Frontend calls `reportsService.exportReport(reportKey, filters, 'xlsx')`.
3. Dispatched to `GET /api/v1/reports/export/:reportKey` guarded by `authorize(elevated)`.
4. `ReportsController.exportReport` invokes `ReportsService.exportReport`.
5. Service executes targeted relational queries with column projections, generates workbook in memory via `xlsx.write`, and streams binary buffer with headers:
   `Content-Disposition: attachment; filename="${reportKey}_${date}.xlsx"`.


---

## 10. Business Rules & Formulas

A complete inventory of all calculation formulas, operational thresholds, date cutoffs, validation constraints, and status state machines discovered in the codebase:

### 10.1 Payroll & Compensation Formulas
| Rule / Formula Name | Mathematical Logic & Thresholds | Code File & Function |
| :--- | :--- | :--- |
| **Basic Salary Benchmark** | Basic is calibrated to $60\%$ of Gross Salary: `basicSalary = Math.round(grossSalary * 0.60)`. | [`backend/src/services/payroll.service.ts:52`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L52) |
| **House Rent Allowance (HRA)**| HRA is calibrated to $40\%$ of Gross Salary: `hra = Math.round(grossSalary * 0.40)`. | [`backend/src/services/payroll.service.ts:55`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L55) |
| **Employee EPF Deduction** | If `basicSalary >= 25,000`, fixed deduction of **₹3,000/month** applies. If `basicSalary < 25,000`, deduction is **$12\%$ of Basic**: `Math.round(basicSalary * 0.12)`. | [`backend/src/services/payrollConfig.service.ts:74`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L74)<br>[`backend/src/services/payroll.service.ts:423`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L423) |
| **Employer EPF Contribution** | If `basicSalary >= 25,000`, employer contribution is **₹3,250/month**. If `basicSalary < 25,000`, contribution is **$13\%$ of Basic**: `Math.round(basicSalary * 0.13)`. **CRITICAL**: Stored on payslip for EPFO compliance and CTC reporting, but NEVER subtracted from employee take-home pay. | [`backend/src/services/payrollConfig.service.ts:89`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L89)<br>[`backend/src/services/payroll.service.ts:436`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L436) |
| **ESIC Wage Ceiling** | ESIC applies only if `grossSalary <= 21,000`. Employee deduction is **$0.75\%$ of Gross**: `Math.round(grossSalary * 0.0075)`. Employer rate is $3.25\%$. | [`backend/src/services/payrollConfig.service.ts:102`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L102) |
| **Professional Tax (PT)** | If `grossSalary >= 12,000`, fixed deduction of **₹200/month** applies. Below ₹12,000, PT is ₹0. | [`backend/src/services/payrollConfig.service.ts:114`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L114) |
| **Diwali Bonus Fund Accrual** | Monthly festive savings fund deduction $= \mathbf{8.33\%}$ of Basic Salary (equivalent to 1 month's basic over 12 months): `Math.round(basicSalary * 0.0833)`. Disbursed annually during Diwali. | [`backend/src/services/payrollConfig.service.ts:124`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L124)<br>[`backend/src/services/payroll.service.ts:477`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L477) |
| **Per Day Wage Calculation** | Based on exact calendar days in the given month (28, 29, 30, or 31): `perDayWage = grossSalary / totalDaysInMonth`. | [`backend/src/services/payroll.service.ts:405`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L405) |
| **Loss of Pay (LOP) Deduction**| Deducts for unworked and unexcused days: `lopDeduction = Math.round(perDayWage * unpaidDays)`. Mid-month joiners have pre-joining unworked days deducted similarly. | [`backend/src/services/payroll.service.ts:409`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L409) |
| **Net Take-Home Salary** | `netSalary = Math.max(0, Math.round(totalEarnings - totalDeductions))`, where deductions include PF, ESIC, PT, TDS, Loan EMI, Diwali Bonus cut, and LOP. | [`backend/src/services/payroll.service.ts:488`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L488) |
| **Loan EMI Recovery Cap** | Monthly loan repayment recovery is capped at available disposable earnings: `loanEmi = Math.min(activeLoan.monthlyEmi, activeLoan.balanceAmount, maxAvailableForLoan)`. | [`backend/src/services/payroll.service.ts:472`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L472) |

### 10.2 Attendance & Punch Classification Rules
| Rule / Formula Name | Thresholds & State Logic | Code File & Function |
| :--- | :--- | :--- |
| **Late Mark Grace Period** | Grace window $= \mathbf{10\text{ minutes}}$ past shift start (e.g. up to `09:40 AM` for a `09:30 AM` shift). Punches after grace are marked `status = 'late'`. | [`backend/src/utils/facePunchRules.ts:339`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts#L339) |
| **Late Penalty Conversion** | Every **3 late marks** in a month results in a **0.5-day LOP salary deduction**: `latePenaltyDays = Math.floor(lateDays / 3) * 0.5`. | [`backend/src/services/payroll.service.ts:383`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L383) |
| **Lunch Window Windowing** | Lunch punches are restricted to **12:00 PM to 02:00 PM IST**. First punch in this window classifies as `LUNCH_OUT`, subsequent punch as `LUNCH_IN`. | [`backend/src/utils/facePunchRules.ts:321`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts#L321) |
| **Post-Lunch Gap Enforcement** | Check-out is blocked until **at least 5 minutes** have elapsed after `LUNCH_IN` to prevent accidental double-punching. | [`backend/src/utils/facePunchRules.ts:427`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts#L427) |
| **Early Departure Threshold** | Early leaving is flagged if punch-out occurs before scheduled shift end: `isEarlyLeave = nowMinutes < shift.outMinutes`. Evening punches within **30 minutes** of shift end qualify as `CHECK_OUT` rather than `LUNCH_OUT`. | [`backend/src/utils/facePunchRules.ts:362`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts#L362) |
| **Rapid Scan Debounce** | Scans within **15–20 seconds** (kiosk toggle) or **60 seconds** (standard) return a cooldown notice without altering database state. | [`backend/src/utils/facePunchRules.ts:295`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts#L295)<br>[`backend/src/utils/facePunchRules.ts:557`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts#L557) |
| **EOD Daily Cutoff (23:55 IST)**| Productive duration thresholds applied at 23:55 IST:<br>• Duration $< 120\text{ mins}$ ($<2$ hrs) $\rightarrow$ `absent`<br>• $120\text{ mins} \le \text{Duration} < 270\text{ mins}$ ($2-4.5$ hrs) $\rightarrow$ `half_day`<br>• Duration $\ge 270\text{ mins}$ ($\ge 4.5$ hrs) $\rightarrow$ `present` (or `late`). | [`backend/src/services/attendance.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts) (`autoCloseDay`) |

### 10.3 Leave & Permission Quota Rules
| Rule / State Machine | Operational Logic | Code File & Function |
| :--- | :--- | :--- |
| **Monthly Leave Accrual** | Accrues at **1.5 days per month** ($18\text{ days/year}$). Unused balance accumulates and rolls over into subsequent months within the calendar year. Accrued YTD $= \text{CurrentMonth} \times 1.5$. | [`backend/src/services/leave.service.ts:10`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/leave.service.ts#L10) |
| **Application Day Ceiling** | Employees can request a **maximum of 3 days** per application (`payload.days > 3` throws `MAX_LEAVE_LIMIT_EXCEEDED`), even if their available balance is higher. Outdoor Duty is exempt from this limit. | [`backend/src/services/leave.service.ts:90`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/leave.service.ts#L90) |
| **Date Overlap Guard** | Disallows new leave applications that collide with existing `pending_manager`, `pending_hr`, or `approved` leaves for the same employee (`OVERLAPPING_LEAVE`). | [`backend/src/services/leave.service.ts:95`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/leave.service.ts#L95) |
| **Two-Stage Leave Approval** | State Machine: `pending_manager` $\xrightarrow{\text{Manager Approve}}$ `pending_hr` $\xrightarrow{\text{HR / Super Admin Approve}}$ `approved`. Rejection at either stage transitions to `rejected`. | [`backend/src/services/leave.service.ts:144`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/leave.service.ts#L144) |
| **Outdoor Duty (OD) Policy** | Does **NOT** debit leave balances. When approved, updates `Attendance` table to `status = 'present'`, `workingHours = '8 hrs 30 mins'`, `punchIn = '09:30'`, `punchOut = '18:00'`, `location = 'Gone for Outdoor Duty'`. | [`backend/src/services/leave.service.ts:86`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/leave.service.ts#L86)<br>[`backend/src/services/leave.service.ts:214`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/leave.service.ts#L214) |
| **Attendance Permission Caps** | Monthly self-service limit: **Max 2 Early Going** (1 hr max each) and **Max 3 Late Coming** (1 hr max each) per month. Maximum duration is strictly 60 minutes. Approved Late Coming permissions automatically clear late attendance marks to `present`. | [`backend/src/services/attendancePermission.service.ts:3`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendancePermission.service.ts#L3) |

### 10.4 DAR (Daily Activity Report) Rules
| Rule / State Machine | Operational Logic | Code File & Function |
| :--- | :--- | :--- |
| **24-Hour Submission Window** | Employees must submit their daily report before **23:59:59 IST** of the target date (`isSubmissionWindowOpen`). Late submissions outside this window are flagged or rejected. | [`backend/src/services/dar.service.ts:23`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/dar.service.ts#L23) |
| **Review & Revision Loop** | State Machine: `draft` $\rightarrow$ `submitted` $\rightarrow$ `reviewed` / `approved`. If supervisor rejects (`rejected`), revision counter increments (`revisionCount++`), clearing rejection reason upon re-submission. | [`backend/src/services/dar.service.ts:80`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/dar.service.ts#L80) |

### 10.5 Task Workflow & Role Progression Rules
| Rule / State Machine | Operational Logic | Code File & Function |
| :--- | :--- | :--- |
| **Role Assignment Hierarchy** | Employees cannot assign tasks. Department Managers can only assign tasks to team members within their own department. HR can assign to anyone except Super Admin. | [`backend/src/middleware/taskRbac.middleware.ts:20`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/taskRbac.middleware.ts#L20) |
| **Forward Status Machine** | Strict progression order: `todo` $\rightarrow$ `in_progress` $\rightarrow$ `under_review` $\rightarrow$ `completed` $\rightarrow$ `closed`. Employees can only advance tasks forward up to `under_review`. Marking `completed` or `closed` requires reviewer/manager sign-off. | [`backend/src/middleware/taskRbac.middleware.ts:72`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/taskRbac.middleware.ts#L72) |

---

## 11. Conventions & Patterns

### 11.1 Standardized API Response Envelopes
All Express controllers return responses adhering to the following structure ([`backend/src/utils/response.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/response.ts)):

```typescript
// Success Response (HTTP 200, 201)
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { ... } // Or Array [ ... ]
}

// Error Response (HTTP 400, 401, 403, 404, 500)
{
  "success": false,
  "message": "Human readable error description",
  "data": null,
  "error": "STANDARD_ERROR_CODE"
}

// Validation Error Response (HTTP 422)
{
  "success": false,
  "message": "Request validation failed",
  "data": null,
  "error": "VALIDATION_ERROR",
  "errors": {
    "email": ["Invalid email address format"],
    "password": ["Password must contain at least 6 characters"]
  }
}
```

### 11.2 Date & Timezone Conventions
- **Timezone**: The official operational timezone is **Asia/Kolkata (Indian Standard Time, UTC+05:30)**.
- **Date Normalization**: Calendar-day boundaries for attendance, holidays, leaves, and DARs must be stored at **UTC Midnight (00:00:00.000Z)** of the corresponding IST date.
  ```typescript
  // Standard IST date normalization pattern:
  const istDateStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // "YYYY-MM-DD"
  const [y, m, d] = istDateStr.split('-').map(Number);
  const normalizedDate = new Date(Date.UTC(y, m - 1, d)); // Guaranteed unique index match
  ```
- **Display Strings**: Time values for punches and shift cutoffs are formatted as 12-hour strings (`"hh:mm A"` e.g. `"09:30 AM"`, `"06:30 PM"`).

### 11.3 Pagination, Sorting & Filtering Conventions
- List endpoints accept query parameters: `search`, `status`, `department`, `branch`, `startDate`, `endDate`, `month`, `year`, `page` (default 1), `limit` (default 50 or unpaginated when `paginated=false`).
- Multi-column ordering: Prisma queries standardly order by primary date descending: `orderBy: [{ date: 'desc' }, { createdAt: 'desc' }]`.

### 11.4 Developer Checklist: Adding a New Feature Module
To introduce a new functional domain (e.g. `training`):
1. **Prisma Schema**: Declare model in [`backend/prisma/schema.prisma`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma) with `id` (UUID PK), `companyId` (UUID FK), audit timestamps, and table mapping `@@map("table_name")`. Add `Training[]` relation to `Company`.
2. **Database Push**: Execute `npm run db:push` to synchronize MySQL tables.
3. **Zod Validator**: Create `backend/src/validators/training.validator.ts` declaring schemas for creation and status mutations.
4. **Service**: Create `backend/src/services/training.service.ts` implementing tenant-scoped queries with Prisma.
5. **Controller**: Create `backend/src/controllers/training.controller.ts` unpacking parameters and calling `sendSuccess`/`sendError`.
6. **Router**: Create `backend/src/routes/training.routes.ts` mounting `authenticate` and `authorize(roles)`. Register route under [`backend/src/routes/index.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/index.ts) (`router.use('/training', trainingRoutes)`).
7. **Frontend Service**: Append service methods to [`src/services/api.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/services/api.ts) (`export const trainingService = { ... }`).
8. **TanStack Hook**: Add custom query and mutation hooks in [`src/hooks/useHRMSQueries.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/hooks/useHRMSQueries.ts) with appropriate cache invalidations.
9. **UI View & Router**: Create `src/components/dashboards/TrainingView.tsx`, register tab constant in `TAB_ROUTES` and `PATH_TO_TAB` in [`src/routes/AppRouter.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/routes/AppRouter.tsx), and add link to [`src/components/layout/Sidebar.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/layout/Sidebar.tsx).

---

## 12. Known Issues & Architectural Risks

### 12.1 Critical Build Gaps: Git Merge Conflict Markers
Four active files contain unresolved Git merge conflict markers (`<<<<<<< HEAD`, `=======`, `>>>>>>> main`), preventing clean production builds and runtime execution:
1. **[`vite.config.ts:25`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/vite.config.ts#L25)**: Conflicts between local dev proxy configuration and remote production API URL target (`https://api.cmkhr.com`).
2. **[`src/components/dashboards/PayrollView.tsx:49`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/PayrollView.tsx#L49)**: Unresolved import statement conflict between `useEmployeesQuery` and `bonusUploadService`.
3. **[`src/components/dashboards/LeaveView.tsx:15`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/LeaveView.tsx#L15)**: Import statement conflict between `formatDate` utilities and `BulkHolidayUploadModal`.
4. **`dist/index.html:1`**: Compiled output contains conflict markers from a previous dirty build attempt.

### 12.2 State Architecture Duplication & Drift
- The frontend features severe duplication between **`HRMSContext.tsx`** (3,910 lines containing massive client-side in-memory mock datasets and state) and the modern **TanStack Query + Zustand** infrastructure (`useHRMSQueries.ts`, `useAuthStore.ts`).
- Some views mutate state in `HRMSContext`, while others query `useHRMSQueries`. This can lead to cache divergence where updates performed in one view fail to reflect in another until a full page reload occurs.

### 12.3 Absence of Automated Test Suites
- Neither the root `package.json` nor `backend/package.json` contains a test framework (no Jest, Vitest, Cypress, or Playwright).
- Testing is entirely manual, posing significant regression risk during payroll calculation, leave approval, and biometric matching updates.

### 12.4 Missing Token Refresh Mechanism
- The backend does not expose a `/refresh` token endpoint. JWTs are hardcoded to expire in 7 days (`JWT_EXPIRES_IN="7d"`).
- If an employee's session expires during an active work shift, in-flight mutation requests fail with HTTP 401, abruptly logging them out.

### 12.5 Hostinger CloudLinux LVE Thread Cap Sensitivity
- CloudLinux environments enforce a rigid **120 concurrent OS thread cap** per cPanel user.
- Native C++ modules (`onnxruntime-node`) and Prisma's Rust query engine can quickly spawn dozens of threads if unconstrained.
- The thread mitigations in [`backend/src/bootstrap-env.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/bootstrap-env.ts) (`OMP_NUM_THREADS='1'`, `UV_THREADPOOL_SIZE='2'`) and `?connection_limit=3` in `DATABASE_URL` must NEVER be removed or bypassed, otherwise the server will crash with `EAGAIN: Resource temporarily unavailable`.

### 12.6 Database Migration Versioning Gap
- The repository does not maintain version-controlled Prisma migration folders (`backend/prisma/migrations` does not exist).
- Schema changes rely on `prisma db push`, which can inadvertently drop columns or alter types if executed against divergent staging/production databases.
- Production schema patches depend on manual execution of SQL scripts (`hostinger_master_schema_patch_v8.sql`).

### 12.7 Monolithic Code Bloat
- Several critical service and view files have grown exceedingly large:
  - [`backend/src/services/face/FaceRecognitionService.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/face/FaceRecognitionService.ts): **3,182 lines** (bundles image decoding, landmark alignment, quality scoring, cosine matching, diagnostics, and kiosk toggles).
  - [`src/components/dashboards/PayrollView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/PayrollView.tsx): **2,647 lines** (bundles payslip grids, batch processing, summary cards, and manual overrides).
  - [`backend/src/services/attendance.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts): **2,151 lines**.

---

## 13. Quick-Find Index

| What are you trying to do? | Key Schema Models | Primary Backend Files | Primary Frontend Files |
| :--- | :--- | :--- | :--- |
| **Fix or alter Payroll computation formulas** (PF, ESIC, PT, TDS, Net Pay) | `Payslip`, `SalaryStructure`, `Loan`, `LoanRepayment` | [`services/payroll.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts)<br>[`services/payrollConfig.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts) | [`dashboards/PayrollView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/PayrollView.tsx)<br>[`modals/PayslipModal.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/modals/PayslipModal.tsx) |
| **Modify Face Kiosk recognition threshold or matching logic** | `FaceEnrollment`, `BiometricAuditLog`, `AttendancePunchLog` | [`services/face/FaceRecognitionService.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/face/FaceRecognitionService.ts)<br>[`utils/facePunchRules.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts) | [`dashboards/FaceAuthView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/FaceAuthView.tsx) |
| **Change Attendance punch rules** (late grace, lunch window, check-out tolerance) | `Attendance`, `Shift` | [`utils/facePunchRules.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts)<br>[`services/attendance.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts) | [`dashboards/AttendanceView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/AttendanceView.tsx) |
| **Update End-of-Day (EOD) auto-close behavior** | `Attendance`, `LeaveRequest` | [`services/attendance.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts) (`autoCloseDay`)<br>[`index.ts:196`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/index.ts#L196) | None (Background Cron) |
| **Change Leave rules** (accrual rate, 3-day max cap, 2-stage approval) | `LeaveRequest`, `LeaveBalance`, `Attendance` | [`services/leave.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/leave.service.ts)<br>[`controllers/leave.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/leave.controller.ts) | [`dashboards/LeaveView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/LeaveView.tsx)<br>[`modals/ApplyLeaveModal.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/modals/ApplyLeaveModal.tsx) |
| **Change Early Going / Late Coming permission caps** | `AttendancePermission`, `Attendance` | [`services/attendancePermission.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendancePermission.service.ts) | [`modals/ApplyPermissionModal.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/modals/ApplyPermissionModal.tsx) |
| **Add a field to Employee Master Profile** | `EmployeeMaster` (101 fields), `Employee` | [`backend/prisma/schema.prisma`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma)<br>[`services/employeeMaster.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/employeeMaster.service.ts) | [`dashboards/EmployeeMasterTrackerView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/EmployeeMasterTrackerView.tsx)<br>[`dashboards/MyMasterProfileView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/MyMasterProfileView.tsx) |
| **Modify Bulk CTC Excel parsing or applying logic** | `BulkCtcUpload`, `CtcChangeHistory`, `SalaryStructure` | [`services/bulkCtcUpload.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/bulkCtcUpload.service.ts) | [`modals/BulkCtcUploadModal.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/modals/BulkCtcUploadModal.tsx) |
| **Add or update an Analytics Report in Catalog** | `Employee`, `Attendance`, `Payslip`, `LeaveRequest` | [`services/reports.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/reports.service.ts) | [`dashboards/ReportsView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/ReportsView.tsx) |
| **Modify DAR daily submission cutoff or review** | `DailyActivityReport` | [`services/dar.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/dar.service.ts) | [`dashboards/DARView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/DARView.tsx) |
| **Adjust Task status progression or assignee permissions** | `Task`, `TaskAssignee`, `Subtask` | [`middleware/taskRbac.middleware.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/taskRbac.middleware.ts)<br>[`services/task.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/task.service.ts) | [`dashboards/TasksView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/TasksView.tsx)<br>[`modals/TaskDetailModal.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/modals/TaskDetailModal.tsx) |
| **Configure a new Hardware Biometric Turnstile Device** | `AttendanceIntegrationDevice`, `AttendanceSyncLog` | [`services/integration.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/integration.service.ts)<br>[`middleware/integrationAuth.middleware.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/integrationAuth.middleware.ts) | [`dashboards/AttendanceSyncView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/AttendanceSyncView.tsx) |
| **Add a new Frontend Dashboard Tab / Page** | N/A | None | [`routes/AppRouter.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/routes/AppRouter.tsx)<br>[`components/layout/Sidebar.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/layout/Sidebar.tsx)<br>[`components/dashboards/`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/) |

