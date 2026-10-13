# 01. HRMS Architecture & System Inventory

> **Audit Metadata**
> - **Application**: CMK Enterprise Human Resource Management System (HRMS)
> - **Audit Mode**: Strict Read-Only Static & Code-Tracing Audit
> - **Date of Audit**: October 13, 2026
> - **Lead Auditor**: Senior QA Lead, Security Reviewer & Software Architect

## 1. System Technology Stack

| Layer | Technology | Version | Purpose & Architecture Role |
| :--- | :--- | :--- | :--- |
| **Runtime** | Node.js | v18+ (tested on v26) | Server runtime for backend services |
| **Language** | TypeScript | v5.3+ | Strict typing across client and server |
| **Frontend Core** | React | v18.2.0 | Single-page enterprise portal application |
| **Frontend Bundler** | Vite | v5.1.4 | ESM-based fast build and HMR tool |
| **UI Styling** | Tailwind CSS | v3.4.1 | Utility-first responsive design system |
| **Icons** | Lucide React | v0.344.0 | Consistent SVG iconography |
| **Server Framework** | Express | v4.18.2 | REST API routing and HTTP middleware pipeline |
| **Database ORM** | Prisma ORM | v5.10.2 | Typed schema, database migrations & query generation |
| **Database Engine** | MySQL | 8.0+ | Relational persistence with foreign keys |
| **Realtime WebSockets**| Socket.io | v4.7.4 | Bi-directional attendance push, kiosk sync, notifications |
| **Data Export/Import** | SheetJS (xlsx) | v0.18.5 | Excel payroll, attendance, CTC, and employee import/export |
| **File Uploads** | Multer | v1.4.5-lts.1 | Multipart form upload handling |

## 2. System Architecture & Directory Map

The repository follows a unified full-stack monorepo structure with distinct frontend client (`src/`) and backend REST server (`backend/`):

```
HRMS-Root/
├── backend/                          # Express REST API Server
│   ├── prisma/                       # Database schema & migrations
│   │   ├── schema.prisma             # 45 relational models
│   │   └── seed.ts                   # Initial company, admin & master data seeder
│   ├── src/
│   │   ├── config/                   # Environment & runtime config (env.ts)
│   │   ├── controllers/              # 30 HTTP Request/Response controllers
│   │   ├── middleware/               # Auth, RBAC, Upload, RateLimit, Error
│   │   ├── routes/                   # 30 Route definition files (176 endpoints)
│   │   ├── services/                 # Core domain logic & Prisma database transactions
│   │   ├── tests/                    # 6 Jest/Supertest automated test suites
│   │   ├── utils/                    # Password hashing, response formatters, JWT
│   │   └── index.ts                  # Server entrypoint, cron timers & socket setup
├── src/                              # Vite + React Frontend Application
│   ├── components/
│   │   ├── ai/                       # AI Analytics & conversational panels
│   │   ├── auth/                     # Login & password management modals
│   │   ├── common/                   # Shared UI primitives, alerts & buttons
│   │   ├── crm/                      # Client relationship management views
│   │   ├── dashboards/               # 33 role-based and domain dashboard views
│   │   │   └── employee-detail/      # 4 deep-dive employee history tabs
│   │   ├── idcard/                   # Employee printable ID card generator
│   │   ├── layout/                   # Header, Sidebar, Navigation bar
│   │   ├── modals/                   # 24 Action, approval & creation dialogs
│   │   └── settings/                 # System, company, and preference settings
│   ├── context/                      # HRMSContext (Global state, auth & API dispatch)
│   ├── routes/                       # AppRouter.tsx with lazy code-split routes
│   ├── services/                     # Axios/Fetch API client wrappers
│   └── types/                        # TypeScript domain definitions
└── docs/hrms-audit/                  # System Audit Deliverables
```

## 3. Frontend Route Inventory

The frontend application utilizes React Router v6 with 28 configured navigation paths, protected via role-based access checks in `AppRouter.tsx` and `HRMSContext`:

| Route Path | Tab Identifier | Target View Component | Permitted User Roles | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `/` or `/overview` | `overview` | `SuperAdminDashboard` / `HRDashboard` / `DeptManagerDashboard` / `EmployeeDashboard` | All Roles (Rendered dynamically) | Main role-specific executive dashboard |
| `/employees` | `employees` | `AdminDashboard` | Super Admin, HR Manager | Employee directory, search, filter & profiles |
| `/employee-master` | `employee_master` | `EmployeeMasterTrackerView` | Super Admin, HR Manager | Comprehensive 100-field employee master tracker |
| `/my-master-profile` | `my_master_profile` | `EmployeeDashboard (master)` | All Roles | Personal master profile review & self-update |
| `/attendance` | `attendance` | `AttendanceView` | All Roles | Punch logs, calendar view, regularization requests |
| `/leaves` | `leaves` | `LeaveView` | All Roles | Leave balances, leave applications, manager approvals |
| `/payroll` | `payroll` | `PayrollView` | Super Admin, HR Manager, Employee | Salary processing, payslip downloads, disbursements |
| `/employer-pf` | `employer_pf` | `EmployerPFView` | Super Admin, HR Manager | Statutory Provident Fund & ECR generation |
| `/recruitment` | `recruitment` | `RecruitmentView` | Super Admin, HR Manager | Job requisitions, applicant pipeline & status |
| `/expenses` | `expenses` | `ExpensesView` | All Roles | Expense reimbursements, receipts & approvals |
| `/assets` | `assets` | `AssetsView` | Super Admin, HR Manager, Employee | IT asset inventory, allocations & returns |
| `/tasks` | `tasks` | `TasksView` | All Roles | Project tasks, subtasks, deadlines & checklists |
| `/admin` | `admin_suite` | `AdminSuiteView` | Super Admin, HR Manager | Departments, designations, branches & shifts |
| `/integrations` | `integrations` | `AttendanceSyncView` | Super Admin, HR Manager | Biometric device sync logs, agents & errors |
| `/branches` | `branches` | `BranchManagementView` | Super Admin, HR Manager | Branch offices, physical locations & geofences |
| `/settings` | `settings` | `SuperAdminSettingsView` | Super Admin | Company preferences, policy rules & branding |
| `/ai-insights` | `ai_insights` | `AIPanel` | Super Admin, HR Manager | AI-driven attrition, attendance & cost analytics |
| `/moneed` | `moneed_view` | `MoneedDashboard` | Super Admin, HR Manager | Financial & salary advance dashboard |
| `/employee-detail` | `employee_detail` | `EmployeeDetailView` | Super Admin, HR Manager, Dept Manager | Deep-dive 360° employee history (attendance, leaves, payslips, loans) |
| `/hierarchy` | `hierarchy` | `HierarchyView` | All Roles | Visual organizational reporting chart |
| `/shifts` | `shifts` | `ShiftManagementView` | Super Admin, HR Manager | Shift rosters, rotational timings & grace periods |
| `/dar` | `dar` | `DARView` | All Roles | Daily Activity Reports submission & tracking |
| `/upcoming-events` | `upcoming_events` | `UpcomingEventsView` | All Roles | Birthdays, work anniversaries & company events |
| `/face-auth` | `face_auth` | `FaceAuthView` | Kiosk, Admin, All | Web camera face recognition attendance punch |
| `/reports` | `reports` | `ReportsView` | Super Admin, HR Manager | Excel & PDF reports (Attendance, Leave, Payroll, Form 16) |
| `/logs` | `audit_logs` | `AuditLogsView` | Super Admin, HR Manager | System change audit trail & activity logs |

## 4. Backend API Route & Endpoint Inventory

The backend exposes **176 REST endpoints** across 30 domain routes:

| HTTP Method | Endpoint Path | Auth Required | Required Roles / Permissions | Handler File : Line | Route Handler Snippet |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/roles` | Bearer JWT | `Authenticated (Any Role)` | `admin.routes.ts:13` | `router.get('/roles', AdminController.getRoles);` |
| `GET` | `/users` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:16` | `router.get('/users', authorize(['super_admin', 'hr_manager']), AdminController.getUsers);` |
| `PUT` | `/users/:id/role` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:17` | `router.put('/users/:id/role', authorize(['super_admin', 'hr_manager']), AdminController.updateUserRoleAndPermissions);` |
| `POST` | `/users` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:20` | `router.post('/users', authorize(['super_admin', 'hr_manager']), validate(createUserSchema), AdminController.createUser);` |
| `POST` | `/users/bulk` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:21` | `router.post('/users/bulk', authorize(['super_admin', 'hr_manager']), AdminController.createBulkUsers);` |
| `POST` | `/users/:id/toggle-status` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:24` | `router.post('/users/:id/toggle-status', authorize(['super_admin', 'hr_manager']), AdminController.toggleUserStatus);` |
| `GET` | `/departments` | Bearer JWT | `Authenticated (Any Role)` | `admin.routes.ts:27` | `router.get('/departments', AdminController.getDepartments);` |
| `POST` | `/departments` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:28` | `router.post('/departments', authorize(['super_admin', 'hr_manager']), AdminController.createDepartment);` |
| `GET` | `/branches` | Bearer JWT | `Authenticated (Any Role)` | `admin.routes.ts:29` | `router.get('/branches', AdminController.getBranches);` |
| `POST` | `/branches` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:30` | `router.post('/branches', authorize(['super_admin', 'hr_manager']), AdminController.createBranch);` |
| `DELETE` | `/branches/:id` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:31` | `router.delete('/branches/:id', authorize(['super_admin', 'hr_manager']), AdminController.deleteBranch);` |
| `GET` | `/branches/:id/employees` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:32` | `router.get('/branches/:id/employees', authorize(['super_admin', 'hr_manager']), AdminController.getBranchEmployees);` |
| `GET` | `/designations` | Bearer JWT | `Authenticated (Any Role)` | `admin.routes.ts:33` | `router.get('/designations', AdminController.getDesignations);` |
| `POST` | `/designations` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:34` | `router.post('/designations', authorize(['super_admin', 'hr_manager']), AdminController.createDesignation);` |
| `GET` | `/org-hierarchy` | Bearer JWT | `Authenticated (Any Role)` | `admin.routes.ts:35` | `router.get('/org-hierarchy', AdminController.getOrgHierarchy);` |
| `GET` | `/audit-logs/stats` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:38` | `router.get('/audit-logs/stats', authorize(['super_admin', 'hr_manager']), AdminController.getAuditStats);` |
| `GET` | `/audit-logs` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:39` | `router.get('/audit-logs', authorize(['super_admin', 'hr_manager']), AdminController.getAuditLogs);` |
| `GET` | `/settings` | Bearer JWT | `super_admin,hr_manager` | `admin.routes.ts:42` | `router.get('/settings', authorize(['super_admin', 'hr_manager']), AdminController.getSettings);` |
| `POST` | `/settings` | Bearer JWT | `super_admin` | `admin.routes.ts:43` | `router.post('/settings', authorize(['super_admin']), AdminController.updateSettings);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `asset.routes.ts:10` | `router.get('/', AssetController.getAssets);` |
| `POST` | `/` | Bearer JWT | `super_admin,hr_manager` | `asset.routes.ts:11` | `router.post('/', authorize(['super_admin', 'hr_manager']), AssetController.create);` |
| `POST` | `/:id/assign` | Bearer JWT | `super_admin,hr_manager` | `asset.routes.ts:12` | `router.post('/:id/assign', authorize(['super_admin', 'hr_manager']), AssetController.assign);` |
| `PATCH` | `/:id/status` | Bearer JWT | `super_admin,hr_manager` | `asset.routes.ts:13` | `router.patch('/:id/status', authorize(['super_admin', 'hr_manager']), AssetController.updateStatus);` |
| `DELETE` | `/:id` | Bearer JWT | `super_admin,hr_manager` | `asset.routes.ts:14` | `router.delete('/:id', authorize(['super_admin', 'hr_manager']), AssetController.delete);` |
| `POST` | `/biometric-webhook` | Bearer JWT | `Authenticated (Any Role)` | `attendance.routes.ts:9` | `router.post('/biometric-webhook', AttendanceController.biometricWebhook);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `attendance.routes.ts:13` | `router.get('/', AttendanceController.index);` |
| `GET` | `/monthly-summary` | Bearer JWT | `Authenticated (Any Role)` | `attendance.routes.ts:14` | `router.get('/monthly-summary', AttendanceController.getMonthlySummary);` |
| `POST` | `/punch` | Bearer JWT | `Authenticated (Any Role)` | `attendance.routes.ts:15` | `router.post('/punch', AttendanceController.punch);` |
| `POST` | `/regularize` | Bearer JWT | `Authenticated (Any Role)` | `attendance.routes.ts:16` | `router.post('/regularize', AttendanceController.regularize);` |
| `PATCH` | `/regularize/:id` | Bearer JWT | `super_admin,hr_manager,department_manager` | `attendance.routes.ts:17` | `router.patch('/regularize/:id', authorize(['super_admin', 'hr_manager', 'department_manager']), AttendanceController.updateRegularization);` |
| `GET` | `/today` | Bearer JWT | `Authenticated (Any Role)` | `attendance.routes.ts:18` | `router.get('/today', AttendanceController.getToday);` |
| `GET` | `/my-stats` | Bearer JWT | `Authenticated (Any Role)` | `attendance.routes.ts:19` | `router.get('/my-stats', AttendanceController.getMyStats);` |
| `GET` | `/stats` | Bearer JWT | `super_admin,hr_manager,department_manager` | `attendance.routes.ts:20` | `router.get('/stats', authorize(['super_admin', 'hr_manager', 'department_manager']), AttendanceController.getStats);` |
| `POST` | `/modify` | Bearer JWT | `super_admin,hr_manager` | `attendance.routes.ts:23` | `router.post('/modify', authorize(['super_admin', 'hr_manager']), AttendanceController.modifyAttendance);` |
| `PUT` | `/modify` | Bearer JWT | `super_admin,hr_manager` | `attendance.routes.ts:24` | `router.put('/modify', authorize(['super_admin', 'hr_manager']), AttendanceController.modifyAttendance);` |
| `PATCH` | `/modify` | Bearer JWT | `super_admin,hr_manager` | `attendance.routes.ts:25` | `router.patch('/modify', authorize(['super_admin', 'hr_manager']), AttendanceController.modifyAttendance);` |
| `POST` | `/biometric-sync` | Bearer JWT | `super_admin,hr_manager` | `attendance.routes.ts:28` | `router.post('/biometric-sync', authorize(['super_admin', 'hr_manager']), AttendanceController.biometricSync);` |
| `POST` | `/auto-close-day` | Bearer JWT | `super_admin,hr_manager` | `attendance.routes.ts:29` | `router.post('/auto-close-day', authorize(['super_admin', 'hr_manager']), AttendanceController.autoCloseDay);` |
| `GET` | `/my-balance` | Bearer JWT | `Authenticated (Any Role)` | `attendancePermission.routes.ts:11` | `router.get('/my-balance', AttendancePermissionController.getMyBalance);` |
| `POST` | `/apply` | Bearer JWT | `Authenticated (Any Role)` | `attendancePermission.routes.ts:14` | `router.post('/apply', AttendancePermissionController.apply);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `attendancePermission.routes.ts:17` | `router.get('/', AttendancePermissionController.list);` |
| `DELETE` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `attendancePermission.routes.ts:27` | `router.delete('/:id', AttendancePermissionController.delete);` |
| `GET` | `/stats` | Bearer JWT | `super_admin,hr_manager` | `auditLog.routes.ts:12` | `router.get('/stats', AdminController.getAuditStats);` |
| `GET` | `/` | Bearer JWT | `super_admin,hr_manager` | `auditLog.routes.ts:13` | `router.get('/', AdminController.getAuditLogs);` |
| `POST` | `/login` | None (Public) | `public/unprotected` | `auth.routes.ts:10` | `router.post('/login', authLimiter, validate(loginSchema), AuthController.login);` |
| `GET` | `/me` | Bearer JWT | `Authenticated (Any Role)` | `auth.routes.ts:11` | `router.get('/me', authenticate, AuthController.me);` |
| `PUT` | `/profile` | Bearer JWT | `Authenticated (Any Role)` | `auth.routes.ts:12` | `router.put('/profile', authenticate, AuthController.updateProfile);` |
| `POST` | `/change-password` | Bearer JWT | `Authenticated (Any Role)` | `auth.routes.ts:13` | `router.post('/change-password', authenticate, validate(changePasswordSchema), AuthController.changePassword);` |
| `POST` | `/logout` | Bearer JWT | `Authenticated (Any Role)` | `auth.routes.ts:14` | `router.post('/logout', authenticate, AuthController.logout);` |
| `POST` | `/submit` | Bearer JWT | `Authenticated (Any Role)` | `dar.routes.ts:12` | `router.post('/submit', DARController.submit);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `dar.routes.ts:15` | `router.get('/', DARController.getAll);` |
| `GET` | `/pending` | Bearer JWT | `super_admin,hr_manager,department_manager` | `dar.routes.ts:18` | `router.get('/pending', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.getPending);` |
| `GET` | `/summary` | Bearer JWT | `Authenticated (Any Role)` | `dar.routes.ts:21` | `router.get('/summary', DARController.getSummary);` |
| `GET` | `/trends` | Bearer JWT | `super_admin,hr_manager,department_manager` | `dar.routes.ts:24` | `router.get('/trends', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.getTrends);` |
| `POST` | `/:id/review` | Bearer JWT | `super_admin,hr_manager,department_manager` | `dar.routes.ts:27` | `router.post('/:id/review', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.review);` |
| `POST` | `/:id/reject` | Bearer JWT | `super_admin,hr_manager,department_manager` | `dar.routes.ts:30` | `router.post('/:id/reject', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.reject);` |
| `POST` | `/remind` | Bearer JWT | `super_admin,hr_manager,department_manager` | `dar.routes.ts:33` | `router.post('/remind', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.remind);` |
| `GET` | `/overview` | Bearer JWT | `super_admin,hr_manager,admin` | `dashboard.routes.ts:11` | `router.get('/overview', authorize(['super_admin', 'hr_manager', 'admin']), DashboardController.getOverview);` |
| `GET` | `/manager` | Bearer JWT | `super_admin,hr_manager,admin,department_manager` | `dashboard.routes.ts:14` | `router.get('/manager', authorize(['super_admin', 'hr_manager', 'admin', 'department_manager']), DashboardController.getManagerOverview);` |
| `GET` | `/me` | Bearer JWT | `Authenticated (Any Role)` | `dashboard.routes.ts:17` | `router.get('/me', DashboardController.getMyOverview);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `document.routes.ts:12` | `router.get('/', DocumentController.index);` |
| `GET` | `/:id/download` | Bearer JWT | `Authenticated (Any Role)` | `document.routes.ts:13` | `router.get('/:id/download', DocumentController.download);` |
| `GET` | `/:id/view` | Bearer JWT | `Authenticated (Any Role)` | `document.routes.ts:14` | `router.get('/:id/view', DocumentController.view);` |
| `POST` | `/upload` | Bearer JWT | `Authenticated (Any Role)` | `document.routes.ts:17` | `router.post('/upload', uploadMiddleware.single('file'), DocumentController.upload);` |
| `PATCH` | `/:id/verify` | Bearer JWT | `super_admin,hr_manager` | `document.routes.ts:20` | `router.patch('/:id/verify', authorize(['super_admin', 'hr_manager']), DocumentController.verify);` |
| `DELETE` | `/:id` | Bearer JWT | `super_admin,hr_manager` | `document.routes.ts:21` | `router.delete('/:id', authorize(['super_admin', 'hr_manager']), DocumentController.destroy);` |
| `POST` | `/generate-letter` | Bearer JWT | `super_admin,hr_manager` | `document.routes.ts:24` | `router.post('/generate-letter', authorize(['super_admin', 'hr_manager']), DocumentController.generateLetter);` |
| `GET` | `/:id/photo` | Bearer JWT | `Authenticated (Any Role)` | `employee.routes.ts:11` | `router.get('/:id/photo', EmployeeController.getPhoto);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `employee.routes.ts:15` | `router.get('/', EmployeeController.index);` |
| `GET` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `employee.routes.ts:16` | `router.get('/:id', EmployeeController.show);` |
| `PUT` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `employee.routes.ts:17` | `router.put('/:id', EmployeeController.update);` |
| `GET` | `/:id/master` | Bearer JWT | `Authenticated (Any Role)` | `employee.routes.ts:18` | `router.get('/:id/master', EmployeeMasterController.show);` |
| `PUT` | `/:id/master` | Bearer JWT | `Authenticated (Any Role)` | `employee.routes.ts:19` | `router.put('/:id/master', EmployeeMasterController.update);` |
| `PUT` | `/:id/compensation` | Bearer JWT | `super_admin,hr_manager` | `employee.routes.ts:20` | `router.put('/:id/compensation', authorize(['super_admin', 'hr_manager']), EmployeeController.updateCompensation);` |
| `PUT` | `/:id/workplace` | Bearer JWT | `super_admin,hr_manager` | `employee.routes.ts:21` | `router.put('/:id/workplace', authorize(['super_admin', 'hr_manager']), EmployeeController.updateWorkingSite);` |
| `POST` | `/:id/reset-password` | Bearer JWT | `super_admin,hr_manager` | `employee.routes.ts:22` | `router.post('/:id/reset-password', authorize(['super_admin', 'hr_manager']), EmployeeController.resetPassword);` |
| `POST` | `/:id/exit` | Bearer JWT | `super_admin,hr_manager` | `employee.routes.ts:23` | `router.post('/:id/exit', authorize(['super_admin', 'hr_manager']), EmployeeController.exitEmployee);` |
| `DELETE` | `/:id` | Bearer JWT | `super_admin,hr_manager` | `employee.routes.ts:24` | `router.delete('/:id', authorize(['super_admin', 'hr_manager']), EmployeeController.delete);` |
| `GET` | `/pending-tracker` | Bearer JWT | `super_admin,hr_manager,department_manager` | `employeeMaster.routes.ts:11` | `router.get('/pending-tracker', authorize(['super_admin', 'hr_manager', 'department_manager']), EmployeeMasterController.getPendingTracker);` |
| `POST` | `/:id/verify` | Bearer JWT | `super_admin,hr_manager` | `employeeMaster.routes.ts:14` | `router.post('/:id/verify', authorize(['super_admin', 'hr_manager']), EmployeeMasterController.verify);` |
| `POST` | `/:id/remind` | Bearer JWT | `super_admin,hr_manager` | `employeeMaster.routes.ts:15` | `router.post('/:id/remind', authorize(['super_admin', 'hr_manager']), EmployeeMasterController.remind);` |
| `GET` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `employeeMaster.routes.ts:18` | `router.get('/:id', EmployeeMasterController.show);` |
| `PUT` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `employeeMaster.routes.ts:19` | `router.put('/:id', EmployeeMasterController.update);` |
| `GET` | `/celebrations/summary` | Bearer JWT | `Authenticated (Any Role)` | `event.routes.ts:12` | `router.get('/celebrations/summary', EventController.getCelebrationsSummary);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `event.routes.ts:15` | `router.get('/', EventController.getEvents);` |
| `POST` | `/` | Bearer JWT | `super_admin,hr_manager` | `event.routes.ts:18` | `router.post('/', authorize(['super_admin', 'hr_manager']), EventController.createEvent);` |
| `PUT` | `/:id` | Bearer JWT | `super_admin,hr_manager` | `event.routes.ts:21` | `router.put('/:id', authorize(['super_admin', 'hr_manager']), EventController.updateEvent);` |
| `DELETE` | `/:id` | Bearer JWT | `super_admin,hr_manager` | `event.routes.ts:24` | `router.delete('/:id', authorize(['super_admin', 'hr_manager']), EventController.deleteEvent);` |
| `POST` | `/:id/rsvp` | Bearer JWT | `Authenticated (Any Role)` | `event.routes.ts:27` | `router.post('/:id/rsvp', EventController.rsvpEvent);` |
| `GET` | `/achievements` | Bearer JWT | `Authenticated (Any Role)` | `event.routes.ts:30` | `router.get('/achievements', EventController.getAchievements);` |
| `POST` | `/achievements` | Bearer JWT | `super_admin,hr_manager` | `event.routes.ts:33` | `router.post('/achievements', authorize(['super_admin', 'hr_manager']), EventController.createAchievement);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `expense.routes.ts:10` | `router.get('/', ExpenseController.getClaims);` |
| `POST` | `/claim` | Bearer JWT | `Authenticated (Any Role)` | `expense.routes.ts:11` | `router.post('/claim', ExpenseController.submit);` |
| `PATCH` | `/:id/status` | Bearer JWT | `super_admin,hr_manager,department_manager` | `expense.routes.ts:12` | `router.patch('/:id/status', authorize(['super_admin', 'hr_manager', 'department_manager']), ExpenseController.updateStatus);` |
| `GET` | `/employees` | Bearer JWT | `super_admin,hr_manager` | `export.routes.ts:11` | `router.get('/employees', ExportController.exportEmployees);` |
| `GET` | `/payroll/register` | Bearer JWT | `super_admin,hr_manager` | `export.routes.ts:12` | `router.get('/payroll/register', ExportController.exportPayrollRegister);` |
| `GET` | `/payroll-register-csv` | Bearer JWT | `super_admin,hr_manager` | `export.routes.ts:13` | `router.get('/payroll-register-csv', ExportController.exportPayrollRegister);` |
| `GET` | `/payroll/neft` | Bearer JWT | `super_admin,hr_manager` | `export.routes.ts:14` | `router.get('/payroll/neft', ExportController.exportNeftBatch);` |
| `GET` | `/neft-batch` | Bearer JWT | `super_admin,hr_manager` | `export.routes.ts:15` | `router.get('/neft-batch', ExportController.exportNeftBatch);` |
| `GET` | `/attendance` | Bearer JWT | `super_admin,hr_manager` | `export.routes.ts:16` | `router.get('/attendance', ExportController.exportAttendance);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `holiday.routes.ts:12` | `router.get('/', HolidayController.getHolidays);` |
| `POST` | `/` | Bearer JWT | `super_admin,hr_manager` | `holiday.routes.ts:15` | `router.post('/', authorize(['super_admin', 'hr_manager']), HolidayController.createHoliday);` |
| `POST` | `/bulk` | Bearer JWT | `super_admin,hr_manager` | `holiday.routes.ts:16` | `router.post('/bulk', authorize(['super_admin', 'hr_manager']), HolidayController.bulkImport);` |
| `DELETE` | `/:id` | Bearer JWT | `super_admin,hr_manager` | `holiday.routes.ts:17` | `router.delete('/:id', authorize(['super_admin', 'hr_manager']), HolidayController.deleteHoliday);` |
| `POST` | `/heartbeat` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:14` | `router.post('/heartbeat', authenticateIntegration, IntegrationController.heartbeat);` |
| `POST` | `/attendance/sync` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:17` | `router.post('/attendance/sync', authenticateIntegration, IntegrationController.attendanceSync);` |
| `GET` | `/devices` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:27` | `router.get('/devices', IntegrationController.listDevices);` |
| `POST` | `/devices` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:28` | `router.post('/devices', IntegrationController.registerDevice);` |
| `GET` | `/devices/:id` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:29` | `router.get('/devices/:id', IntegrationController.getDevice);` |
| `PATCH` | `/devices/:id` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:30` | `router.patch('/devices/:id', IntegrationController.updateDevice);` |
| `DELETE` | `/devices/:id` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:31` | `router.delete('/devices/:id', IntegrationController.deleteDevice);` |
| `POST` | `/devices/:id/regenerate-key` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:32` | `router.post('/devices/:id/regenerate-key', IntegrationController.regenerateKey);` |
| `POST` | `/devices/:id/sync-request` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:33` | `router.post('/devices/:id/sync-request', IntegrationController.requestSync);` |
| `GET` | `/sync-logs` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:36` | `router.get('/sync-logs', IntegrationController.getSyncLogs);` |
| `GET` | `/sync-errors` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:37` | `router.get('/sync-errors', IntegrationController.getSyncErrors);` |
| `POST` | `/sync-errors/:id/resolve` | Bearer JWT | `super_admin,hr_manager` | `integration.routes.ts:38` | `router.post('/sync-errors/:id/resolve', IntegrationController.resolveSyncError);` |
| `GET` | `/balances` | Bearer JWT | `Authenticated (Any Role)` | `leave.routes.ts:12` | `router.get('/balances', LeaveController.getBalances);` |
| `GET` | `/requests` | Bearer JWT | `Authenticated (Any Role)` | `leave.routes.ts:13` | `router.get('/requests', LeaveController.getRequests);` |
| `POST` | `/apply` | Bearer JWT | `Authenticated (Any Role)` | `leave.routes.ts:14` | `router.post('/apply', validate(applyLeaveSchema), LeaveController.apply);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `loan.routes.ts:10` | `router.get('/', LoanController.getLoans);` |
| `POST` | `/apply` | Bearer JWT | `super_admin,hr_manager` | `loan.routes.ts:11` | `router.post('/apply', authorize(['super_admin', 'hr_manager']), LoanController.apply);` |
| `PATCH` | `/:id/emi` | Bearer JWT | `super_admin,hr_manager` | `loan.routes.ts:12` | `router.patch('/:id/emi', authorize(['super_admin', 'hr_manager']), LoanController.updateEmi);` |
| `PATCH` | `/:id/status` | Bearer JWT | `super_admin,hr_manager` | `loan.routes.ts:13` | `router.patch('/:id/status', authorize(['super_admin', 'hr_manager']), LoanController.updateStatus);` |
| `GET` | `/summary` | Bearer JWT | `super_admin,hr_manager` | `loan.routes.ts:14` | `router.get('/summary', authorize(['super_admin', 'hr_manager']), LoanController.getSummary);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `notification.routes.ts:10` | `router.get('/', NotificationController.index);` |
| `GET` | `/unread-count` | Bearer JWT | `Authenticated (Any Role)` | `notification.routes.ts:11` | `router.get('/unread-count', NotificationController.unreadCount);` |
| `PATCH` | `/read-all` | Bearer JWT | `Authenticated (Any Role)` | `notification.routes.ts:12` | `router.patch('/read-all', NotificationController.markAllRead);` |
| `PATCH` | `/:id/read` | Bearer JWT | `Authenticated (Any Role)` | `notification.routes.ts:13` | `router.patch('/:id/read', NotificationController.markRead);` |
| `POST` | `/register-token` | Bearer JWT | `Authenticated (Any Role)` | `notification.routes.ts:16` | `router.post('/register-token', NotificationController.registerToken);` |
| `GET` | `/payslips` | Bearer JWT | `Authenticated (Any Role)` | `payroll.routes.ts:11` | `router.get('/payslips', PayrollController.getPayslips);` |
| `GET` | `/payslips/:id` | Bearer JWT | `Authenticated (Any Role)` | `payroll.routes.ts:12` | `router.get('/payslips/:id', PayrollController.getPayslipById);` |
| `POST` | `/generate` | Bearer JWT | `super_admin,hr_manager` | `payroll.routes.ts:15` | `router.post('/generate', authorize(['super_admin', 'hr_manager']), PayrollController.generate);` |
| `POST` | `/disburse` | Bearer JWT | `super_admin,hr_manager` | `payroll.routes.ts:16` | `router.post('/disburse', authorize(['super_admin', 'hr_manager']), PayrollController.disburse);` |
| `GET` | `/summary` | Bearer JWT | `super_admin,hr_manager` | `payroll.routes.ts:19` | `router.get('/summary', authorize(['super_admin', 'hr_manager']), PayrollController.getSummary);` |
| `GET` | `/diwali-bonus` | Bearer JWT | `super_admin,hr_manager` | `payroll.routes.ts:20` | `router.get('/diwali-bonus', authorize(['super_admin', 'hr_manager']), PayrollController.getDiwaliBonusSummary);` |
| `GET` | `/structure/:employeeId` | Bearer JWT | `Authenticated (Any Role)` | `payroll.routes.ts:23` | `router.get('/structure/:employeeId', PayrollController.getSalaryStructure);` |
| `PUT` | `/structure/:employeeId` | Bearer JWT | `super_admin,hr_manager` | `payroll.routes.ts:24` | `router.put('/structure/:employeeId', authorize(['super_admin', 'hr_manager']), PayrollController.updateSalaryStructure);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `personalTodo.routes.ts:10` | `router.get('/', PersonalTodoController.index);` |
| `POST` | `/` | Bearer JWT | `Authenticated (Any Role)` | `personalTodo.routes.ts:11` | `router.post('/', PersonalTodoController.create);` |
| `POST` | `/clear-completed` | Bearer JWT | `Authenticated (Any Role)` | `personalTodo.routes.ts:12` | `router.post('/clear-completed', PersonalTodoController.clearCompleted);` |
| `POST` | `/reorder` | Bearer JWT | `Authenticated (Any Role)` | `personalTodo.routes.ts:13` | `router.post('/reorder', PersonalTodoController.reorder);` |
| `PATCH` | `/:id/toggle` | Bearer JWT | `Authenticated (Any Role)` | `personalTodo.routes.ts:14` | `router.patch('/:id/toggle', PersonalTodoController.toggle);` |
| `PATCH` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `personalTodo.routes.ts:15` | `router.patch('/:id', PersonalTodoController.update);` |
| `DELETE` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `personalTodo.routes.ts:16` | `router.delete('/:id', PersonalTodoController.delete);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `preference.routes.ts:9` | `router.get('/', PreferenceController.getPreferences);` |
| `PUT` | `/` | Bearer JWT | `Authenticated (Any Role)` | `preference.routes.ts:10` | `router.put('/', PreferenceController.updatePreferences);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `project.routes.ts:10` | `router.get('/', ProjectController.index);` |
| `POST` | `/` | Bearer JWT | `Authenticated (Any Role)` | `project.routes.ts:11` | `router.post('/', requireTaskCreationPermission, ProjectController.create);` |
| `GET` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `project.routes.ts:12` | `router.get('/:id', ProjectController.show);` |
| `PUT` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `project.routes.ts:13` | `router.put('/:id', ProjectController.update);` |
| `DELETE` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `project.routes.ts:14` | `router.delete('/:id', ProjectController.delete);` |
| `POST` | `/:id/members` | Bearer JWT | `Authenticated (Any Role)` | `project.routes.ts:17` | `router.post('/:id/members', ProjectController.addMembers);` |
| `DELETE` | `/:id/members/:employeeId` | Bearer JWT | `Authenticated (Any Role)` | `project.routes.ts:18` | `router.delete('/:id/members/:employeeId', ProjectController.removeMember);` |
| `GET` | `/jobs` | Bearer JWT | `Authenticated (Any Role)` | `recruitment.routes.ts:10` | `router.get('/jobs', RecruitmentController.getJobs);` |
| `POST` | `/jobs` | Bearer JWT | `super_admin,hr_manager` | `recruitment.routes.ts:11` | `router.post('/jobs', authorize(['super_admin', 'hr_manager']), RecruitmentController.createJob);` |
| `GET` | `/candidates` | Bearer JWT | `Authenticated (Any Role)` | `recruitment.routes.ts:12` | `router.get('/candidates', RecruitmentController.getCandidates);` |
| `POST` | `/candidates` | Bearer JWT | `super_admin,hr_manager` | `recruitment.routes.ts:13` | `router.post('/candidates', authorize(['super_admin', 'hr_manager']), RecruitmentController.createCandidate);` |
| `PATCH` | `/candidates/:id/status` | Bearer JWT | `super_admin,hr_manager` | `recruitment.routes.ts:14` | `router.patch('/candidates/:id/status', authorize(['super_admin', 'hr_manager']), RecruitmentController.updateCandidateStatus);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `shift.routes.ts:10` | `router.get('/', ShiftController.getShifts);` |
| `POST` | `/` | Bearer JWT | `super_admin,hr_manager` | `shift.routes.ts:11` | `router.post('/', authorize(['super_admin', 'hr_manager']), ShiftController.createShift);` |
| `PUT` | `/:id` | Bearer JWT | `super_admin,hr_manager` | `shift.routes.ts:12` | `router.put('/:id', authorize(['super_admin', 'hr_manager']), ShiftController.updateShift);` |
| `DELETE` | `/:id` | Bearer JWT | `super_admin,hr_manager` | `shift.routes.ts:13` | `router.delete('/:id', authorize(['super_admin', 'hr_manager']), ShiftController.deleteShift);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:13` | `router.get('/', TaskController.index);` |
| `POST` | `/` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:14` | `router.post('/', requireTaskCreationPermission, TaskController.create);` |
| `GET` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:15` | `router.get('/:id', TaskController.show);` |
| `PUT` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:16` | `router.put('/:id', TaskController.update);` |
| `DELETE` | `/:id` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:17` | `router.delete('/:id', TaskController.delete);` |
| `PATCH` | `/:id/status` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:18` | `router.patch('/:id/status', TaskController.updateStatus);` |
| `POST` | `/:id/comments` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:21` | `router.post('/:id/comments', TaskController.addComment);` |
| `POST` | `/:id/attachments` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:22` | `router.post('/:id/attachments', uploadMiddleware.array('files', 5), TaskController.uploadAttachments);` |
| `PATCH` | `/:id/toggle` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:25` | `router.patch('/:id/toggle', TaskController.toggle);` |
| `PATCH` | `/:id/review` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:26` | `router.patch('/:id/review', TaskController.updateReview);` |
| `PATCH` | `/subtasks/:subtaskId/toggle` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:27` | `router.patch('/subtasks/:subtaskId/toggle', TaskController.toggleSubtask);` |
| `PATCH` | `/:taskId/subtasks/:subtaskId/toggle` | Bearer JWT | `Authenticated (Any Role)` | `task.routes.ts:28` | `router.patch('/:taskId/subtasks/:subtaskId/toggle', TaskController.toggleSubtask);` |
| `GET` | `/` | Bearer JWT | `Authenticated (Any Role)` | `workingSite.routes.ts:10` | `router.get('/', WorkingSiteController.getWorkingSites);` |
| `POST` | `/` | Bearer JWT | `super_admin,hr_manager` | `workingSite.routes.ts:11` | `router.post('/', authorize(['super_admin', 'hr_manager']), WorkingSiteController.createWorkingSite);` |

## 5. Database Schema Inventory (Prisma ORM)

The database consists of **45 relational models** in MySQL managed by Prisma:

| Model Name | Field Count | Index Count | Multi-Tenant & Relational Scoping | Missing Indexes & Integrity Observations |
| :--- | :--- | :--- | :--- | :--- |
| `Company` | 43 | 1 |  | Well indexed |
| `Role` | 8 | 1 |  | Well indexed |
| `User` | 19 | 4 | Tenant (Company) | Well indexed |
| `Department` | 14 | 2 | Tenant (Company) | Well indexed |
| `Employee` | 60 | 5 | Tenant (Company) | Well indexed |
| `Attendance` | 19 | 6 | Tenant (Company), Employee scoped | Well indexed |
| `AttendancePermission` | 17 | 4 | Tenant (Company), Employee scoped | Well indexed |
| `LeaveBalance` | 15 | 3 | Tenant (Company), Employee scoped | Well indexed |
| `LeaveRequest` | 22 | 4 | Tenant (Company), Employee scoped | Well indexed |
| `Payslip` | 34 | 4 | Tenant (Company), Employee scoped | Well indexed |
| `SalaryStructure` | 33 | 2 | Tenant (Company), Employee scoped | Well indexed |
| `SalaryRevision` | 21 | 4 | Tenant (Company), Employee scoped | Well indexed |
| `BulkCtcUpload` | 19 | 3 | Tenant (Company) | Well indexed |
| `CtcChangeHistory` | 15 | 4 | Tenant (Company), Employee scoped | Well indexed |
| `Loan` | 18 | 4 | Tenant (Company), Employee scoped | Well indexed |
| `LoanRepayment` | 8 | 3 |  | Well indexed |
| `JobOpening` | 14 | 2 | Tenant (Company) | Well indexed |
| `Candidate` | 18 | 3 | Tenant (Company) | Well indexed |
| `ExpenseClaim` | 14 | 3 | Tenant (Company), Employee scoped | Well indexed |
| `Asset` | 14 | 2 | Tenant (Company), Employee scoped | Well indexed |
| `Task` | 28 | 6 | Tenant (Company) | Well indexed |
| `Project` | 18 | 4 | Tenant (Company) | Well indexed |
| `ProjectMember` | 7 | 3 | , Employee scoped | Well indexed |
| `TaskAssignee` | 7 | 3 | , Employee scoped | Well indexed |
| `Subtask` | 7 | 2 |  | Well indexed |
| `AuditLog` | 10 | 4 | Tenant (Company) | Well indexed |
| `Notification` | 11 | 4 | Tenant (Company) | Well indexed |
| `Branch` | 18 | 3 | Tenant (Company) | Well indexed |
| `WorkingSite` | 11 | 3 | Tenant (Company) | Well indexed |
| `Designation` | 13 | 4 | Tenant (Company) | Well indexed |
| `Document` | 20 | 4 | Tenant (Company), Employee scoped | Well indexed |
| `EmployeeLifecycleEvent` | 12 | 4 | Tenant (Company), Employee scoped | Well indexed |
| `UserPreference` | 7 | 1 |  | Well indexed |
| `Shift` | 13 | 3 | Tenant (Company) | Well indexed |
| `EmployeeMaster` | 100 | 5 | Tenant (Company), Employee scoped | Well indexed |
| `Holiday` | 15 | 4 | Tenant (Company) | Well indexed |
| `DailyActivityReport` | 22 | 6 | Tenant (Company), Employee scoped | Well indexed |
| `CompanyEvent` | 24 | 4 | Tenant (Company) | Well indexed |
| `EmployeeAchievement` | 16 | 4 | Tenant (Company), Employee scoped | Well indexed |
| `PersonalTodo` | 16 | 4 | Tenant (Company) | Well indexed |
| `AttendanceIntegrationDevice` | 24 | 4 | Tenant (Company) | Well indexed |
| `AttendanceSyncLog` | 20 | 4 | Tenant (Company) | Well indexed |
| `AttendanceSyncError` | 17 | 5 | Tenant (Company) | Well indexed |
| `AttendancePunchLog` | 20 | 4 | Tenant (Company), Employee scoped | Well indexed |
| `FaceEnrollment` | 14 | 2 | Tenant (Company), Employee scoped | Well indexed |

## 6. Role & Permission Matrix

| Functional Module | Action / Capability | Super Admin | HR Manager | Department Manager | Employee | Biometric / Kiosk |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Authentication** | Login & Profile Fetch | ✅ | ✅ | ✅ | ✅ | ❌ |
| | Password Change | ✅ | ✅ | ✅ | ✅ | ❌ |
| | Force Reset Employee Password | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Employee Management**| View Directory | ✅ | ✅ | ✅ (Scoped) | ✅ (Directory) | ❌ |
| | Create / Onboard Employee | ✅ | ✅ | ❌ | ❌ | ❌ |
| | Edit Employee Details | ✅ | ✅ | ❌ | ❌ | ❌ |
| | Deactivate / Terminate | ✅ | ✅ | ❌ | ❌ | ❌ |
| | View Full 100-Field Master | ✅ | ✅ | ❌ | ✅ (Own Only) | ❌ |
| **Attendance** | Punch In / Punch Out | ✅ | ✅ | ✅ | ✅ | ✅ (Kiosk Token) |
| | Regularization Request | ✅ | ✅ | ✅ | ✅ | ❌ |
| | Regularization Approval | ✅ | ✅ | ✅ | ❌ | ❌ |
| | Admin Modify Attendance Punch| ✅ | ✅ | ❌ | ❌ | ❌ |
| | Biometric Webhook Sync | ✅ | ✅ | ❌ | ❌ | ✅ (Unprotected) |
| **Leave Management** | Apply Leave Request | ✅ | ✅ | ✅ | ✅ | ❌ |
| | Approve / Reject Leaves | ✅ | ✅ | ✅ (Dept Only) | ❌ | ❌ |
| | Modify Leave Balances | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Compensation & CTC** | View Company Salary Structure| ✅ | ✅ | ❌ (Vulnerable) | ❌ | ❌ |
| | Update CTC & Revisions | ✅ | ✅ | ❌ | ❌ | ❌ |
| | Bulk CTC Excel Upload | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Payroll Processing** | Run Monthly Salary Calculation| ✅ | ✅ | ❌ | ❌ | ❌ |
| | Disburse & Lock Payroll | ✅ | ✅ | ❌ | ❌ | ❌ |
| | Download Personal Payslip | ✅ | ✅ | ✅ (Own) | ✅ (Own) | ❌ |
| **Expense Claims** | Submit Expense Claim | ✅ | ✅ | ✅ | ✅ | ❌ |
| | Approve / Reject Claims | ✅ | ✅ | ❌ | ❌ | ❌ |
| | View All Claims | ✅ | ✅ | ❌ (IDOR leak) | ❌ (IDOR leak) | ❌ |
| **Tasks & Projects** | Create / Update Project | ✅ | ✅ | ✅ | ✅ (Unrestricted)| ❌ |
| | Assign Tasks | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Reports & Exports** | Generate Payroll/PF/ESIC | ✅ | ✅ | ❌ | ❌ | ❌ |
| | Export Attendance Summary | ✅ | ✅ | ✅ (Dept) | ❌ | ❌ |
| **System Settings** | Branch, Shift, Department Masters| ✅ | ✅ | ❌ | ❌ | ❌ |
| | Company Settings & Branding | ✅ | ❌ | ❌ | ❌ | ❌ |
| | Audit Trail Logs | ✅ | ✅ | ❌ | ❌ | ❌ |

## 7. External Integrations Inventory

1. **Biometric Hardware Sync Agent (ZK-Teco / eSSL)**:
   - **Endpoint**: `POST /api/v1/attendance/biometric-webhook`
   - **Data Ingested**: Device Serial, User Enroll ID, Timestamp, Punch Mode (In/Out/Break).
   - **State**: Vulnerable. Lacks signature verification and device API key authentication.

2. **Webcam Face Recognition Kiosk**:
   - **Routes**: `/face-auth`, `/face-kiosk`
   - **Models**: `FaceEnrollment`, `AttendancePunchLog`
   - **Capabilities**: Enrolls 128-d biometric facial descriptor tensors; verifies punch in realtime.

3. **Banking NEFT / Bulk Salary Payment**:
   - **Formats**: Standard CSV / TXT Bank batch format (Account Number, IFSC, Employee Name, Net Salary).
   - **Handler**: `PayrollController.exportBankFile` in `backend/src/controllers/payroll.controller.ts`.

4. **Statutory EPFO & ESIC ECR Export**:
   - **Formats**: EPFO ECR text format (`#~#` delimiter), ESIC monthly excel file.
   - **Handler**: `ReportsController.exportEcr` in `backend/src/controllers/reports.controller.ts`.

5. **Local File System Storage & Static Mount**:
   - **Storage Directory**: `backend/uploads/` (configurable via `STORAGE_PATH`)
   - **Mounted At**: `app.use('/uploads', express.static(uploadsDir))`
   - **State**: Critical exposure. Static unauthenticated delivery of confidential KYC documents.

