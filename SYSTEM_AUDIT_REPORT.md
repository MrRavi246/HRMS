# CMK HRMS + Face Kiosk System Audit Report

**Audit mode:** Read-only source and configuration inspection
**Audit date:** 2026-10-07
**Audited roots:**
- `HRMS copy/` - React web application, Node/Express backend, Prisma/MySQL project
- `face-kiosk/` - sibling Expo/React Native kiosk application

No source code, schema, API, dependency, database, or mobile files were changed. Secret values are intentionally omitted.

## Executive Summary

| Area | Finding |
|---|---|
| System | React 18 + Vite web application; Node.js/TypeScript + Express 4 REST API; Prisma 5; MySQL; Expo 57/React Native 0.86 kiosk |
| Current face model | Server: OpenCV Zoo YuNet face detector plus SFace recognition model, both loaded as ONNX through `onnxruntime-node`. Mobile fallback: custom JavaScript HOG-like 128D descriptor, not the server model. |
| Database | MySQL through `backend/prisma/schema.prisma`; 35 Prisma models were found, including `Employee`, `Attendance`, `FaceEnrollment`, and kiosk/integration models. |
| Backend | API mounted under `/api/v1`; Express serves REST, uploads, optional built web SPA, and Socket.IO. |
| Mobile | Expo kiosk with native-stack navigation, `expo-camera`, SecureStore for kiosk credentials, AsyncStorage for local biometric profiles, and Zustand state. |
| Face recognition | Server recognition is local to the Node process, CPU ONNX inference. It detects, aligns, embeds, L2-normalizes, and compares with cosine similarity. |
| Main confirmed problem | Face routes are declared with comments saying they are authenticated, but `face.routes.ts` does not mount `authenticate` or `authorize`. Tenant resolution can also accept a caller-provided company header or first active company fallback. |
| Likely recognition root cause | Online and offline recognition use different feature pipelines and thresholds (`SFace`/`0.363` server versus custom HOG-like descriptor/`0.75` mobile), so results can disagree. Camera quality and local fallback behavior add operational inconsistency. |
| Recommended next step | Preserve Node as the attendance/tenant authority. Introduce a separately authenticated Python face service behind Node only after writing contract and biometric-data requirements; do not let the mobile client write attendance directly. |

## 1. Project Structure

The workspace contains two actual project roots rather than a single `web/`, `backend/`, `mobile/` directory layout.

```text
WORKSPACE
|
+-- Apps/hrms-mobile/face-kiosk/                 React Native / Expo kiosk
|   +-- App.tsx                                  App bootstrap
|   +-- app.json                                 Expo application configuration
|   +-- babel.config.js                          Babel and path aliases
|   +-- index.ts                                 Native entry point
|   +-- package.json                             Mobile dependencies and scripts
|   +-- assets/                                  App assets
|   +-- src/
|       +-- navigation/index.tsx                 Native stack
|       +-- screens/                             Kiosk, admin, setup screens
|       +-- components/                          Camera overlays and UI primitives
|       +-- services/api/                        Axios client and face orchestration
|       +-- services/face/                       Local biometric implementation
|       +-- store/                               Zustand kiosk state
|       +-- theme/                               Colors, typography, spacing
|       +-- types/                               Mobile data types
|
+-- Websites/HRMS copy/                          HRMS web/backend project root
    +-- src/                                    React/Vite web application
    |   +-- App.tsx, main.tsx
    |   +-- routes/AppRouter.tsx
    |   +-- components/                         Dashboards, auth, common UI, modals
    |   +-- context/                             HRMS and theme contexts
    |   +-- data/                                Initial/fallback data
    |   +-- hooks/                               React Query hooks
    |   +-- services/                            API and Socket.IO clients
    |   +-- store/                              Auth/UI Zustand stores
    |   +-- utils/                              Client helpers
    +-- backend/                                Node/Express/Prisma backend
    |   +-- src/index.ts                         Express and HTTP bootstrap
    |   +-- src/routes/                          REST route registration
    |   +-- src/controllers/                     HTTP request handlers
    |   +-- src/services/                        Business logic
    |   +-- src/services/face/                   Server face recognition
    |   +-- src/services/biometric/              Device biometric ingestion
    |   +-- src/middleware/                      Auth, RBAC, validation, upload, errors
    |   +-- src/validators/                      Zod validation schemas
    |   +-- src/config/                          Environment and Prisma setup
    |   +-- src/utils/                           JWT, logging, responses, employee resolution
    |   +-- src/scripts/                         Seed, import, export, verification scripts
    |   +-- prisma/schema.prisma                 Authoritative Prisma schema
    |   +-- prisma/generated/client/             Generated Prisma client output
    |   +-- uploads/                             Backend upload storage directory
    +-- prisma/                                 Root generated client/package artifacts
    +-- public/                                 Public web assets and deployment files
    +-- images/                                Project images
    +-- uploads/                               Root upload directory
    +-- scripts/                               Packaging and utility scripts
    +-- docs/specs/                            Referenced specification location; contents not mapped here
    +-- *.sql                                  Schema, production, patch, and import SQL artifacts
    +-- *.md                                   Deployment, audit, readiness, and operational documentation
    +-- package.json                           Web/root scripts and dependencies
    +-- vite.config.ts, tailwind.config.js     Frontend build and styling configuration
    +-- server.js                              Production launcher for compiled backend
    +-- index.html                             Vite HTML entry
    +-- .env.example, .env.production          Environment configuration files; values not reproduced
```

### Responsibility classification

| Concern | Actual location |
|---|---|
| React HRMS web app | `HRMS copy/src/`, `index.html`, `vite.config.ts`, `tailwind.config.js` |
| Node.js backend | `HRMS copy/backend/` |
| Express API | `backend/src/index.ts`, `backend/src/routes/`, `backend/src/controllers/` |
| Prisma | `backend/prisma/schema.prisma`, `backend/src/config/prisma.ts`, generated client directories |
| Database definition/artifacts | `backend/prisma/schema.prisma`, root/backend SQL files, `DATABASE_URL` |
| React Native kiosk | `face-kiosk/`, especially `face-kiosk/src/` |
| Server face recognition | `backend/src/services/face/FaceRecognitionService.ts`, `backend/models/face/` expected model location |
| Local kiosk face recognition | `face-kiosk/src/services/face/localBiometrics.ts` |
| Authentication | Web `src/services/api.ts`; backend `auth.service.ts`, `auth.middleware.ts`, `jwt.ts`; kiosk `client.ts`, `kioskStore.ts` |
| Shared utilities | Web `src/utils/`, backend `src/utils/`; no shared package was found |
| Configuration | `.env.example`, `.env.production`, `backend/src/config/`, Expo `app.json`, package/build configs |
| Assets | Web `public/`, `images/`, root `assets`-like files; kiosk `assets/` |
| Scripts | `backend/src/scripts/`, root `scripts/` |
| Deployment | `server.js`, `.htaccess` files, `DEPLOYMENT.md`, `HOSTINGER_DEPLOYMENT_GUIDE.md`, `hostinger-deploy/` |

## 2. Technology Stack

### Web

| Concern | Actual implementation |
|---|---|
| React | `^18.3.1` |
| Language | TypeScript 5.9, `.ts` and `.tsx` |
| Build tool | Vite `^5.4.11` with `@vitejs/plugin-react` |
| UI/CSS | Tailwind CSS 3.4, utility classes, local UI components, Lucide React |
| State | `HRMSContext`, `ThemeContext`, Zustand stores `useAuthStore` and `useUIStore`, React Query hooks |
| Routing | `react-router-dom` 7; route declarations in `src/routes/AppRouter.tsx` |
| API client | Axios in `src/services/api.ts`; JSON REST under `/api/v1` |
| Realtime | `socket.io-client` in `src/services/socket.ts` |
| Validation/forms | `react-hook-form`, `zod`, `@hookform/resolvers` |

### Backend

| Concern | Actual implementation |
|---|---|
| Node version | `>=18.0.0` in root and backend package manifests; exact deployed runtime NOT FOUND - NEEDS VERIFICATION |
| Express | `^4.21.1` |
| Language | TypeScript, ESM modules, compiled with `tsc`; development through `tsx` |
| Prisma | `^5.22.0`; generated client output is `backend/prisma/generated/client` |
| Database | MySQL, configured by Prisma datasource `provider = "mysql"` |
| Authentication | JWT Bearer tokens; `jsonwebtoken`; password hashing with `bcryptjs` |
| Token expiration | `JWT_EXPIRES_IN`, default fallback exists but value is omitted here |
| Validation | Zod schemas through `validate.middleware.ts` |
| Uploads | Multer; memory storage for face images, disk storage middleware for document uploads |
| Storage | Local filesystem for uploads; face descriptors and optional base64/photo URL in MySQL |
| Security middleware | Helmet, CORS, global/login rate limits, centralized error/not-found handlers |
| Realtime | Socket.IO attached to the HTTP server |
| Face inference | `onnxruntime-node`, `jpeg-js`; CPU execution providers |

### Mobile kiosk

| Concern | Actual implementation |
|---|---|
| React Native | `0.86.3` |
| Framework | Expo `~57.0.24` |
| React | `19.2.3` |
| Language | TypeScript |
| Navigation | `@react-navigation/native` 7 and native-stack 7 |
| Camera | `expo-camera` `~16.1.7`, `CameraView`, `useCameraPermissions` |
| Detection/recognition library | No native face detector or ML library found in kiosk dependencies. Local implementation is custom TypeScript/JavaScript pixel/gradient processing. Server uses YuNet/SFace. |
| Model files in mobile | NOT FOUND - NEEDS VERIFICATION; no ONNX/TFLite face model dependency or model asset was found in kiosk package manifest |
| State | Zustand 5 |
| Storage | Expo SecureStore for token/device/config on native; browser localStorage on web; AsyncStorage for local biometric records |
| API client | Axios 1.20 |
| Styling | React Native `StyleSheet`, NativeWind/Tailwind dependency, theme files; most inspected screens use StyleSheet |
| Animations/UI | Reanimated dependency, React Native Animated, Expo Linear Gradient, SVG, Haptics |

## 3. Environment Variables

Only names are documented. Values from environment files and source fallbacks are not reproduced.

| Variable | Evidence/status |
|---|---|
| `PORT` | Backend referenced; `.env`/environment value not reproduced |
| `NODE_ENV` | Backend referenced |
| `DATABASE_URL` | Prisma datasource and backend config referenced |
| `JWT_SECRET` | Backend JWT configuration referenced |
| `JWT_EXPIRES_IN` | Backend config referenced |
| `CORS_ORIGIN` | Backend CORS configuration referenced |
| `ALLOW_DEMO_AUTH` | Backend auth middleware/config referenced |
| `STORAGE_PATH` | Backend upload storage referenced |
| `CLIENT_DIST_PATH` | Backend static client path referenced |
| `KIOSK_ADMIN_PIN` | Backend kiosk registration referenced |
| `DEBUG_BIOMETRICS` | Backend biometric diagnostic logging referenced |
| `VITE_API_BASE_URL` | Web Vite API client referenced |
| `EXPO_PUBLIC_API_URL` | Kiosk API client referenced |
| `EXPO_PUBLIC_ADMIN_EMAIL` | Kiosk auth fallback referenced |
| `EXPO_PUBLIC_ADMIN_PASSWORD` | Kiosk auth fallback referenced |
| `EXPO_PUBLIC_DEFAULT_ADMIN_PIN` | Kiosk admin PIN fallback/store referenced |

The repository contains `.env.production`, `.env.example`, and `backend/.env.example`. Secret values are intentionally not included in this report.

## 4. React Web Application

### Authentication and shell

- Login screen: `src/components/auth/LoginPage.tsx`.
- Main application entry: `src/App.tsx` and `src/main.tsx`.
- App state/session context: `src/context/HRMSContext.tsx`.
- Browser token storage: `localStorage` key `hrms_auth_token` in `src/services/api.ts` and auth store code.
- Layout: `src/components/layout/Sidebar.tsx` and `Header.tsx`.
- Lazy route loading: `React.lazy()` plus `Suspense` in `src/routes/AppRouter.tsx`.

### Route table

All routes below are client-side React routes. The application selects dashboard content by active role; backend authorization is the actual API enforcement boundary.

| Route | Screen | Purpose | Main API area | Auth required |
|---|---|---|---|---|
| `/` | Role dashboard | Role-specific overview | Multiple dashboard APIs | Yes through app session |
| `/overview` | Role dashboard | Alias for overview | Multiple | Yes |
| `/employees` | `AdminDashboard` | Employee list and management | `/employees`, admin APIs | Yes |
| `/employee-master` | `EmployeeMasterTrackerView` | Master-data completion/tracking | `/employee-masters` | Yes |
| `/my-master-profile` | `EmployeeDashboard` master tab | Employee master profile | `/employees/:id/master` | Yes |
| `/attendance` | `AttendanceView` | Attendance logs, summary, punching/regularization | `/attendance` | Yes |
| `/leaves` | `LeaveView` | Leave balances, requests, approvals | `/leaves` | Yes |
| `/payroll` | `PayrollView` | Payslips, generation, disbursement | `/payroll` | Yes |
| `/employer-pf` | `EmployerPFView` | Employer PF reporting | Payroll APIs | Yes |
| `/recruitment` | `RecruitmentView` | Jobs and candidates | `/recruitment` | Yes |
| `/expenses` | `ExpensesView` | Expense claims and approvals | `/expenses` | Yes |
| `/assets` | `AssetsView` | Asset inventory and assignment | `/assets` | Yes |
| `/tasks` | `TasksView` | Tasks and subtasks | `/tasks` | Yes |
| `/admin` | `AdminSuiteView` | Users, roles, org administration | `/admin` | Yes |
| `/integrations` | `AttendanceSyncView` | Integration devices and sync logs | `/integrations` | Yes |
| `/branches` | `BranchManagementView` | Branch management | `/admin/branches` | Yes |
| `/settings` | `SuperAdminSettingsView` | System settings and theme | `/admin/settings`, preferences | Yes |
| `/ai-insights` | `AIPanel` | AI-oriented panel | NOT FOUND - NEEDS VERIFICATION for dedicated backend API | Yes |
| `/moneed` | `MoneedDashboard` | Moneed dashboard | Component-specific/NOT FOUND - NEEDS VERIFICATION | Yes |
| `/employee-detail` | `EmployeeDetailView` | Employee detail view | Employee APIs | Yes |
| `/admin-detail` | `AdminDashboard` | Admin dashboard alias | Admin APIs | Yes |
| `/hierarchy` | `HierarchyView` | Organization hierarchy | `/admin/org-hierarchy` | Yes |
| `/shifts` | `ShiftManagementView` | Shift CRUD | `/shifts` | Yes |
| `/dar` | `DARView` | Daily activity reports | `/dar` | Yes |
| `/upcoming-events` | `UpcomingEventsView` | Events, celebrations, achievements | `/events` | Yes |
| `*` | Role dashboard | Catch-all fallback | Multiple | Yes |

## 5. Node + Express Backend

### Runtime and request path

1. `server.js` starts `backend/dist/index.js` for the production launcher.
2. `backend/src/index.ts` creates the Express app and HTTP server.
3. Helmet, CORS, JSON/urlencoded parsing, rate limiting, and request logging are registered.
4. `backend/src/routes/index.ts` is mounted at `/api/v1`.
5. Route modules call controllers, which call services and Prisma.
6. Socket.IO is initialized on the same HTTP server.
7. The server can serve static web assets when an `index.html` is found in configured candidate paths.
8. An interval performs 23:55 IST end-of-day attendance processing.

### Route registration and endpoint inventory

The following are the discovered endpoints. Unless noted as public/unguarded, route middleware is inherited from the route module. `AUTH` means `authenticate` is mounted; `RBAC` lists explicit role restrictions. Controller names are the actual route handler symbols.

#### Root and authentication

| Method | Path | Controller/purpose | Auth | Database |
|---|---|---|---|---|
| GET | `/api/v1/` | API health/info | Public | None |
| GET | `/api/v1/health` | Live DB health ping | Public | Raw `SELECT 1` |
| POST | `/api/v1/auth/login` | Login | Public, login rate limit, Zod | User, Role, AuditLog |
| GET | `/api/v1/auth/me` | Current profile | AUTH | User, Employee |
| PUT | `/api/v1/auth/profile` | Update profile | AUTH | User |
| POST | `/api/v1/auth/logout` | Logout/audit flow | AUTH | Auth-related data |

#### Employees, employee master, and administration

| Method | Path | Controller | Auth/RBAC |
|---|---|---|---|
| GET | `/api/v1/employees` | `EmployeeController.index` | Route-level auth in file |
| GET | `/api/v1/employees/:id` | `EmployeeController.show` | Route-level auth |
| PUT | `/api/v1/employees/:id` | `EmployeeController.update` | Route-level auth |
| GET | `/api/v1/employees/:id/master` | `EmployeeMasterController.show` | Route-level auth |
| PUT | `/api/v1/employees/:id/master` | `EmployeeMasterController.update` | Route-level auth |
| PUT | `/api/v1/employees/:id/compensation` | `EmployeeController.updateCompensation` | `super_admin`, `hr_manager` |
| PUT | `/api/v1/employees/:id/workplace` | `EmployeeController.updateWorkingSite` | `super_admin`, `hr_manager` |
| POST | `/api/v1/employees/:id/exit` | `EmployeeController.exitEmployee` | `super_admin`, `hr_manager` |
| DELETE | `/api/v1/employees/:id` | `EmployeeController.delete` | `super_admin`, `hr_manager` |
| GET | `/api/v1/employee-masters/pending-tracker` | `EmployeeMasterController.getPendingTracker` | `super_admin`, `hr_manager`, `department_manager` |
| GET | `/api/v1/employee-masters/:id` | `EmployeeMasterController.show` | Route-level auth |
| PUT | `/api/v1/employee-masters/:id` | `EmployeeMasterController.update` | Route-level auth |
| POST | `/api/v1/employee-masters/:id/verify` | `EmployeeMasterController.verify` | `super_admin`, `hr_manager` |
| POST | `/api/v1/employee-masters/:id/remind` | `EmployeeMasterController.remind` | `super_admin`, `hr_manager` |
| GET | `/api/v1/admin/roles` | `AdminController.getRoles` | Route-level auth |
| GET | `/api/v1/admin/users` | `AdminController.getUsers` | `super_admin`, `hr_manager` |
| PUT | `/api/v1/admin/users/:id/role` | `AdminController.updateUserRoleAndPermissions` | `super_admin`, `hr_manager` |
| POST | `/api/v1/admin/users` | `AdminController.createUser` | `super_admin`, `hr_manager` |
| POST | `/api/v1/admin/users/bulk` | `AdminController.createBulkUsers` | `super_admin`, `hr_manager` |
| POST | `/api/v1/admin/users/:id/toggle-status` | `AdminController.toggleUserStatus` | `super_admin`, `hr_manager` |
| GET | `/api/v1/admin/departments` | `AdminController.getDepartments` | Route-level auth |
| POST | `/api/v1/admin/departments` | `AdminController.createDepartment` | `super_admin`, `hr_manager` |
| GET | `/api/v1/admin/branches` | `AdminController.getBranches` | Route-level auth |
| POST | `/api/v1/admin/branches` | `AdminController.createBranch` | `super_admin`, `hr_manager` |
| DELETE | `/api/v1/admin/branches/:id` | `AdminController.deleteBranch` | `super_admin`, `hr_manager` |
| GET | `/api/v1/admin/branches/:id/employees` | `AdminController.getBranchEmployees` | `super_admin`, `hr_manager` |
| GET | `/api/v1/admin/designations` | `AdminController.getDesignations` | Route-level auth |
| POST | `/api/v1/admin/designations` | `AdminController.createDesignation` | `super_admin`, `hr_manager` |
| GET | `/api/v1/admin/org-hierarchy` | `AdminController.getOrgHierarchy` | Route-level auth |
| GET | `/api/v1/admin/audit-logs` | `AdminController.getAuditLogs` | `super_admin` |
| GET | `/api/v1/admin/settings` | `AdminController.getSettings` | `super_admin`, `hr_manager` |
| POST | `/api/v1/admin/settings` | `AdminController.updateSettings` | `super_admin` |

#### Attendance

| Method | Path | Controller | Auth/RBAC | Database |
|---|---|---|---|---|
| GET | `/api/v1/attendance` | `AttendanceController.index` | Route-level auth | `Attendance`, Employee |
| GET | `/api/v1/attendance/monthly-summary` | `AttendanceController.getMonthlySummary` | Route-level auth | Attendance/Employee |
| POST | `/api/v1/attendance/punch` | `AttendanceController.punch` | Route-level auth | Employee, Attendance |
| POST | `/api/v1/attendance/regularize` | `AttendanceController.regularize` | Route-level auth | Attendance |
| PATCH | `/api/v1/attendance/regularize/:id` | `AttendanceController.updateRegularization` | `super_admin`, `hr_manager`, `department_manager` | Attendance |
| GET | `/api/v1/attendance/today` | `AttendanceController.getToday` | Route-level auth | Attendance |
| GET | `/api/v1/attendance/my-stats` | `AttendanceController.getMyStats` | Route-level auth | Attendance |
| GET | `/api/v1/attendance/stats` | `AttendanceController.getStats` | `super_admin`, `hr_manager`, `department_manager` | Attendance |
| POST | `/api/v1/attendance/biometric-webhook` | `AttendanceController.biometricWebhook` | No explicit auth in route | Attendance/integration data |
| POST | `/api/v1/attendance/biometric-sync` | `AttendanceController.biometricSync` | `super_admin`, `hr_manager` | Attendance/integration data |
| POST | `/api/v1/attendance/auto-close-day` | `AttendanceController.autoCloseDay` | `super_admin`, `hr_manager` | Attendance |

#### Face and kiosk endpoints

These are declared in `backend/src/routes/face.routes.ts`. The file imports `authenticate` and `authorize` but does not use either middleware. The comments describe authentication, but the routes are currently unguarded at this layer.

| Method | Path | Controller | Observed auth | Database/side effects |
|---|---|---|---|---|
| POST | `/api/v1/face/match-punch` | `FaceController.matchAndPunch` | Unguarded | FaceEnrollment, Attendance, Socket.IO |
| POST | `/api/v1/face/match` | `FaceController.match` | Unguarded | FaceEnrollment/Employee reads |
| POST | `/api/v1/face/kiosk/register` | `FaceController.registerKiosk` | Unguarded | Signs JWT; does not create integration device |
| POST | `/api/v1/face/enroll` | `FaceController.enroll` | Unguarded | FaceEnrollment upsert |
| POST | `/api/v1/face/employee/create-and-enroll` | `FaceController.createEmployeeAndEnroll` | Unguarded | User, Employee, FaceEnrollment transaction |
| DELETE | `/api/v1/face/enroll/:employeeId` | `FaceController.unenroll` | Unguarded | FaceEnrollment delete |
| GET | `/api/v1/face/enrolled` | `FaceController.getEnrolled` | Unguarded | FaceEnrollment/Employee reads |
| GET | `/api/v1/face/employees` | `FaceController.listEmployees` | Unguarded | Employee, User, FaceEnrollment reads |

#### Leave, payroll, and financial modules

| Method | Path | Controller | Auth/RBAC |
|---|---|---|---|
| GET | `/api/v1/leaves/balances` | `LeaveController.getBalances` | AUTH |
| GET | `/api/v1/leaves/requests` | `LeaveController.getRequests` | AUTH |
| POST | `/api/v1/leaves/apply` | `LeaveController.apply` | AUTH + Zod |
| PATCH | `/api/v1/leaves/requests/:id/status` | `LeaveController.updateStatus` | `super_admin`, `hr_manager`, `department_manager` + Zod |
| GET | `/api/v1/payroll/payslips` | `PayrollController.getPayslips` | Route-level auth |
| GET | `/api/v1/payroll/payslips/:id` | `PayrollController.getPayslipById` | Route-level auth |
| POST | `/api/v1/payroll/generate` | `PayrollController.generate` | `super_admin`, `hr_manager` |
| POST | `/api/v1/payroll/disburse` | `PayrollController.disburse` | `super_admin`, `hr_manager` |
| GET | `/api/v1/payroll/summary` | `PayrollController.getSummary` | `super_admin`, `hr_manager` |
| GET | `/api/v1/payroll/diwali-bonus` | `PayrollController.getDiwaliBonusSummary` | `super_admin`, `hr_manager` |
| GET | `/api/v1/payroll/structure/:employeeId` | `PayrollController.getSalaryStructure` | Route-level auth |
| PUT | `/api/v1/payroll/structure/:employeeId` | `PayrollController.updateSalaryStructure` | `super_admin`, `hr_manager` |
| GET | `/api/v1/loans` | `LoanController.getLoans` | Route-level auth |
| POST | `/api/v1/loans/apply` | `LoanController.apply` | `super_admin`, `hr_manager` |
| PATCH | `/api/v1/loans/:id/emi` | `LoanController.updateEmi` | `super_admin`, `hr_manager` |
| PATCH | `/api/v1/loans/:id/status` | `LoanController.updateStatus` | `super_admin`, `hr_manager` |
| GET | `/api/v1/loans/summary` | `LoanController.getSummary` | `super_admin`, `hr_manager` |
| GET | `/api/v1/expenses` | `ExpenseController.getClaims` | Route-level auth |
| POST | `/api/v1/expenses/claim` | `ExpenseController.submit` | Route-level auth |
| PATCH | `/api/v1/expenses/:id/status` | `ExpenseController.updateStatus` | `super_admin`, `hr_manager`, `department_manager` |

#### Admin modules and application features

| Method | Path | Controller | Auth/RBAC |
|---|---|---|---|
| GET | `/api/v1/assets` | `AssetController.getAssets` | Route-level auth |
| POST | `/api/v1/assets` | `AssetController.create` | `super_admin`, `hr_manager` |
| POST | `/api/v1/assets/:id/assign` | `AssetController.assign` | `super_admin`, `hr_manager` |
| PATCH | `/api/v1/assets/:id/status` | `AssetController.updateStatus` | `super_admin`, `hr_manager` |
| DELETE | `/api/v1/assets/:id` | `AssetController.delete` | `super_admin`, `hr_manager` |
| GET | `/api/v1/tasks` | `TaskController.index` | Route-level auth |
| POST | `/api/v1/tasks` | `TaskController.create` | Route-level auth |
| PATCH | `/api/v1/tasks/:id/toggle` | `TaskController.toggle` | Route-level auth |
| PATCH | `/api/v1/tasks/:id/review` | `TaskController.updateReview` | Route-level auth |
| PATCH | `/api/v1/tasks/subtasks/:subtaskId/toggle` | `TaskController.toggleSubtask` | Route-level auth |
| PATCH | `/api/v1/tasks/:taskId/subtasks/:subtaskId/toggle` | `TaskController.toggleSubtask` | Route-level auth |
| GET | `/api/v1/recruitment/jobs` | `RecruitmentController.getJobs` | Route-level auth |
| POST | `/api/v1/recruitment/jobs` | `RecruitmentController.createJob` | `super_admin`, `hr_manager` |
| GET | `/api/v1/recruitment/candidates` | `RecruitmentController.getCandidates` | Route-level auth |
| POST | `/api/v1/recruitment/candidates` | `RecruitmentController.createCandidate` | `super_admin`, `hr_manager` |
| PATCH | `/api/v1/recruitment/candidates/:id/status` | `RecruitmentController.updateCandidateStatus` | `super_admin`, `hr_manager` |
| GET | `/api/v1/documents` | `DocumentController.index` | Route-level auth |
| GET | `/api/v1/documents/:id/download` | `DocumentController.download` | Route-level auth |
| GET | `/api/v1/documents/:id/view` | `DocumentController.view` | Route-level auth |
| POST | `/api/v1/documents/upload` | `DocumentController.upload` | Route-level auth + Multer |
| PATCH | `/api/v1/documents/:id/verify` | `DocumentController.verify` | `super_admin`, `hr_manager` |
| DELETE | `/api/v1/documents/:id` | `DocumentController.destroy` | `super_admin`, `hr_manager` |
| POST | `/api/v1/documents/generate-letter` | `DocumentController.generateLetter` | `super_admin`, `hr_manager` |
| GET | `/api/v1/working-sites` | `WorkingSiteController.getWorkingSites` | Route-level auth |
| POST | `/api/v1/working-sites` | `WorkingSiteController.createWorkingSite` | `super_admin`, `hr_manager` |
| GET | `/api/v1/preferences` | `PreferenceController.getPreferences` | Route-level auth |
| PUT | `/api/v1/preferences` | `PreferenceController.updatePreferences` | Route-level auth |
| GET | `/api/v1/shifts` | `ShiftController.getShifts` | Route-level auth |
| POST | `/api/v1/shifts` | `ShiftController.createShift` | `super_admin`, `hr_manager` |
| PUT | `/api/v1/shifts/:id` | `ShiftController.updateShift` | `super_admin`, `hr_manager` |
| DELETE | `/api/v1/shifts/:id` | `ShiftController.deleteShift` | `super_admin`, `hr_manager` |
| POST | `/api/v1/notifications/register-token` | `NotificationController.registerToken` | Route-level auth |
| GET | `/api/v1/holidays` | `HolidayController.getHolidays` | Route-level auth |
| POST | `/api/v1/holidays` | `HolidayController.createHoliday` | `super_admin`, `hr_manager` |
| POST | `/api/v1/holidays/bulk` | `HolidayController.bulkImport` | `super_admin`, `hr_manager` |
| DELETE | `/api/v1/holidays/:id` | `HolidayController.deleteHoliday` | `super_admin`, `hr_manager` |

#### DAR, events, todos, exports, and integrations

| Method | Path | Controller | Auth/RBAC |
|---|---|---|---|
| POST | `/api/v1/dar/submit` | `DARController.submit` | Route-level auth |
| GET | `/api/v1/dar` | `DARController.getAll` | Route-level auth |
| GET | `/api/v1/dar/pending` | `DARController.getPending` | `super_admin`, `hr_manager`, `department_manager` |
| GET | `/api/v1/dar/summary` | `DARController.getSummary` | Route-level auth |
| POST | `/api/v1/dar/:id/review` | `DARController.review` | `super_admin`, `hr_manager`, `department_manager` |
| POST | `/api/v1/dar/remind` | `DARController.remind` | `super_admin`, `hr_manager`, `department_manager` |
| GET | `/api/v1/events/celebrations/summary` | `EventController.getCelebrationsSummary` | Route-level auth |
| GET | `/api/v1/events` | `EventController.getEvents` | Route-level auth |
| POST | `/api/v1/events` | `EventController.createEvent` | `super_admin`, `hr_manager` |
| PUT | `/api/v1/events/:id` | `EventController.updateEvent` | `super_admin`, `hr_manager` |
| DELETE | `/api/v1/events/:id` | `EventController.deleteEvent` | `super_admin`, `hr_manager` |
| POST | `/api/v1/events/:id/rsvp` | `EventController.rsvpEvent` | Route-level auth |
| GET | `/api/v1/events/achievements` | `EventController.getAchievements` | Route-level auth |
| POST | `/api/v1/events/achievements` | `EventController.createAchievement` | `super_admin`, `hr_manager` |
| GET | `/api/v1/personal-todos` | `PersonalTodoController.index` | Route-level auth |
| POST | `/api/v1/personal-todos` | `PersonalTodoController.create` | Route-level auth |
| POST | `/api/v1/personal-todos/clear-completed` | `PersonalTodoController.clearCompleted` | Route-level auth |
| POST | `/api/v1/personal-todos/reorder` | `PersonalTodoController.reorder` | Route-level auth |
| PATCH | `/api/v1/personal-todos/:id/toggle` | `PersonalTodoController.toggle` | Route-level auth |
| PATCH | `/api/v1/personal-todos/:id` | `PersonalTodoController.update` | Route-level auth |
| DELETE | `/api/v1/personal-todos/:id` | `PersonalTodoController.delete` | Route-level auth |
| GET | `/api/v1/export/employees` | `ExportController.exportEmployees` | Route-level auth |
| GET | `/api/v1/export/payroll/register` | `ExportController.exportPayrollRegister` | Route-level auth |
| GET | `/api/v1/export/payroll-register-csv` | `ExportController.exportPayrollRegister` | Route-level auth |
| GET | `/api/v1/export/payroll/neft` | `ExportController.exportNeftBatch` | Route-level auth |
| GET | `/api/v1/export/neft-batch` | `ExportController.exportNeftBatch` | Route-level auth |
| GET | `/api/v1/export/attendance` | `ExportController.exportAttendance` | Route-level auth |
| POST | `/api/v1/integrations/heartbeat` | `IntegrationController.heartbeat` | `authenticateIntegration` |
| POST | `/api/v1/integrations/attendance/sync` | `IntegrationController.attendanceSync` | `authenticateIntegration` |
| GET | `/api/v1/integrations/devices` | `IntegrationController.listDevices` | Route-level auth in module |
| POST | `/api/v1/integrations/devices` | `IntegrationController.registerDevice` | Route-level auth in module |
| GET | `/api/v1/integrations/devices/:id` | `IntegrationController.getDevice` | Route-level auth in module |
| PATCH | `/api/v1/integrations/devices/:id` | `IntegrationController.updateDevice` | Route-level auth in module |
| DELETE | `/api/v1/integrations/devices/:id` | `IntegrationController.deleteDevice` | Route-level auth in module |
| POST | `/api/v1/integrations/devices/:id/regenerate-key` | `IntegrationController.regenerateKey` | Route-level auth in module |
| POST | `/api/v1/integrations/devices/:id/sync-request` | `IntegrationController.requestSync` | Route-level auth in module |
| GET | `/api/v1/integrations/sync-logs` | `IntegrationController.getSyncLogs` | Route-level auth in module |
| GET | `/api/v1/integrations/sync-errors` | `IntegrationController.getSyncErrors` | Route-level auth in module |
| POST | `/api/v1/integrations/sync-errors/:id/resolve` | `IntegrationController.resolveSyncError` | Route-level auth in module |

## 6. Prisma Database

### Datasource and generation

- Provider: MySQL.
- Connection: `env("DATABASE_URL")`.
- Client generator: `prisma-client-js`.
- Generated output: `backend/prisma/generated/client`.
- Binary targets include native and several Linux OpenSSL/musl targets.
- No database was changed or queried as part of this audit.

### All discovered Prisma models

`Company`, `Role`, `User`, `Department`, `Employee`, `Attendance`, `LeaveBalance`, `LeaveRequest`, `Payslip`, `SalaryStructure`, `Loan`, `LoanRepayment`, `JobOpening`, `Candidate`, `ExpenseClaim`, `Asset`, `Task`, `Subtask`, `AuditLog`, `Branch`, `WorkingSite`, `Designation`, `Document`, `EmployeeLifecycleEvent`, `UserPreference`, `Shift`, `EmployeeMaster`, `Holiday`, `DailyActivityReport`, `CompanyEvent`, `EmployeeAchievement`, `PersonalTodo`, `AttendanceIntegrationDevice`, `AttendanceSyncLog`, `AttendanceSyncError`, `AttendancePunchLog`, `FaceEnrollment`.

### Important model details

| Model | Key fields | Primary key/unique/indexes | Relationships and notes |
|---|---|---|---|
| `Company` | `id`, `name`, `slug`, `domain`, `status` | UUID id; unique slug | Tenant root; relates to users, employees, HR modules, devices, faces |
| `Role` | `id`, `name`, `displayName`, `permissions` | Autoincrement id; unique name | User role and granular permission JSON |
| `User` | `id`, `companyId`, `roleId`, `name`, `email`, `password`, status | UUID id; unique email; indexes company/role/email | Belongs to company/role; optional 1:1 Employee |
| `Department` | `id`, `companyId`, `name`, `code` | UUID id; company index | Company and employees/designations |
| `Employee` | `id`, `companyId`, `userId`, `employeeCode`, department/designation/branch/shift fields, status | UUID id; unique userId; unique employeeCode; tenant/status indexes | Belongs to User and Company; attendance, master, face, payroll, leave, and other relations |
| `Attendance` | `id`, `companyId`, `employeeId`, `date`, `punchIn`, `punchOut`, `workingHours`, `status`, `location`, geofence/regularization fields | UUID id; unique `[employeeId, date]`; company/date/status indexes | Employee daily attendance record |
| `FaceEnrollment` | `id`, `companyId`, `employeeId`, `faceDescriptor`, `facePhotoUrl`, `confidenceThreshold`, punch/match timestamps, `enrolledBy` | UUID id; unique employeeId; company index | One face enrollment per employee; descriptor is JSON text in `LongText` |
| `AttendanceIntegrationDevice` | device identity, `apiKeyHash`, prefix, status, host/OS/IP, sync counters | Unique `[companyId, deviceId]`; company/status indexes | Integration device with sync logs/errors/punch logs |
| `AttendancePunchLog` | `companyId`, employee, `employeeCode`, device, `sourceRecordId`, datetime, direction, raw payload | Unique `[companyId, sourceRecordId]`; company/employee-code/time indexes | Idempotent external punch ingestion |
| `AttendanceSyncLog` | request, device, received/inserted/duplicate/rejected counters, cursor, status | company/device/start indexes | Sync execution history |
| `AttendanceSyncError` | source record, employee code, error code/message, raw data, resolution | company/device/employee/time indexes | Sync error queue |
| `EmployeeMaster` | `employeeId`, identity/contact/employment/hierarchy/recruitment/education JSON fields, completion and verification | UUID id; unique employeeId; completion/status indexes | 1:1 employee master record |
| `Branch` | code/name/address/timezone/geofence fields/status | Unique `[companyId, code]`; company index | Company branch and employee/holiday relation |
| `WorkingSite` | name/code/type/address/status | Unique `[companyId, name]`; company index | Employee working-site relation |
| `Designation` | department/title/code/level/status | Unique `[companyId, code]`; company/department indexes | Department and employee relation |
| `Shift` | code/name/in/out/cutoff/working hours/status | Unique `[companyId, code]`; company index | Employee shift relation |
| `LeaveBalance` | employee/type/year and allocated/used/pending/remaining | Unique `[employeeId, type, year]`; company index | Employee leave balance |
| `LeaveRequest` | employee/type/dates/days/reason/status/approval fields | company/employee/status indexes | Employee leave workflow |
| `Payslip` | employee/month/year earnings/deductions/net/status | company/employee/month-year indexes | Employee payroll and loan repayment relation |
| `SalaryStructure` | employee CTC, salary components, statutory flags, bank fields | Unique employeeId; company index | Employee salary structure |
| `Loan` / `LoanRepayment` | loan amount/EMI/tenure/status and repayment links | Employee/status/loan/payslip indexes | Payroll deduction flow |
| `JobOpening` / `Candidate` | recruitment fields/status | Company/status indexes | Recruitment module |
| `ExpenseClaim` | employee/title/category/amount/date/status/receipt | company/employee indexes | Expense workflow |
| `Asset` | asset code/name/category/serial/assignment/status | Unique assetCode; company index | Optional employee assignment |
| `Task` / `Subtask` | task ownership/status/progress and subtask done state | company/assigned/task indexes | Employee task workflow |
| `AuditLog` | company/user/event/IP/user agent/payload | company/user/event indexes | Authentication and administrative audit trail |
| `Document` | employee/title/category/path/name/type/size/verification | company/employee/category indexes | Local file path storage and verification |
| `EmployeeLifecycleEvent` | employee event type, old/new JSON, effective date | company/employee/event indexes | Employee lifecycle history |
| `UserPreference` | user/theme/accent | Unique userId | Per-user appearance settings |
| `Holiday` | company/branch/name/date/type/year/status | company/branch/date indexes | Holiday calendar |
| `DailyActivityReport` | employee/date/tasks JSON/hours/status/review | Unique `[employeeId, date]`; company/date/status indexes | DAR workflow |
| `CompanyEvent` | event title/type/date/audience/venue/status | company/date/type indexes | Events and RSVP counters |
| `EmployeeAchievement` | employee/title/category/award date | company/employee/date indexes | Employee achievements |
| `PersonalTodo` | user/title/category/priority/due/completed/order | company/user/completed indexes | User task list |

### Face storage

- `FaceEnrollment.employeeId` is the only unique face-to-employee link.
- `faceDescriptor` is `LongText` containing serialized JSON. The server writes an envelope with `descriptors`, `count`, `model`, and `updatedAt`.
- The server supports one or multiple 128-element descriptor arrays.
- `facePhotoUrl` is also `LongText` and can contain a truncated base64 data URI or an image URL.
- There is no separate biometric model table or binary vector column.
- Local kiosk profiles are separate from Prisma and are stored under AsyncStorage key `@cmk_face_kiosk_biometrics_v3`.

## 7. Employee Data Flow

### Authoritative identity fields

The canonical employee identity is:

- Database employee primary key: `Employee.id`.
- Human-facing identifier: `Employee.employeeCode`.
- User relation: `Employee.userId` points to `User.id`.
- Face relationship: `FaceEnrollment.employeeId` points to `Employee.id` and is unique.
- Attendance relationship: `Attendance.employeeId` points to `Employee.id`.

The API often returns `employeeCode` as `employeeId` for kiosk compatibility. The mobile client also has a local `Employee.id` and `Employee.employeeId`/code shape. This normalization is important because the two names are not always the same underlying field.

### Creation and consumption path

```text
Web employee creation/admin flow
    -> POST /api/v1/admin/users or employee management API
    -> User + Employee records
    -> Employee.id and Employee.employeeCode
    -> /api/v1/employees and /api/v1/face/employees
    -> kiosk Employee object
    -> FaceEnrollment.employeeId when linked
    -> Attendance.employeeId when punched
```

The kiosk can also call `/face/employee/create-and-enroll`, where the backend creates a User and Employee inside a Prisma transaction and creates the face enrollment. The kiosk has a local fallback that can create a fabricated `emp-local-*` identity if the remote call fails; that local identity is not a database employee.

## 8. Attendance Flow

### Server-controlled online path

```text
Kiosk camera JPEG
  -> POST /api/v1/face/match-punch
  -> FaceController.matchAndPunch
  -> FaceRecognitionService.matchAndPunch
  -> matchFace / FaceEnrollment descriptors
  -> employee.id
  -> determine today's IST Attendance record
  -> infer in/out
  -> AttendanceService.punch(companyId, employeeId, type, location)
  -> Attendance record create/update
  -> SocketService.emitPunch
  -> FaceEnrollment punch counters/timestamps
  -> kiosk result and web realtime refresh
```

### Attendance rules found in source

- Day boundary is normalized to Asia/Kolkata in `AttendanceService.getISTDate()` and face punch code.
- `Attendance` has one record per employee per date through unique `[employeeId, date]`.
- If no record or no `punchIn`, the face service selects `in`.
- If `punchIn` exists and `punchOut` does not, it selects `out`.
- If both exist, it selects `out` and updates the latest punch-out behavior.
- Face service applies a 90-second cooldown using `FaceEnrollment.lastPunchAt`.
- `AttendanceService` also determines late/present from shift cutoff and recalculates working duration.
- General shift grace cutoff is 09:45 for a 09:30 start; 09:00 shift cutoff is 09:15; 08:00 shift cutoff is 08:15.
- Working time rules found in the punch implementation: under 120 minutes absent, 120-269 half day, 270+ present/late.
- Location/device metadata is passed as a location string; no strict kiosk device record validation was found in the face punch path.
- A 23:55 IST interval invokes `AttendanceService.autoCloseDay` for each company.

### Important alternate path

`face-kiosk/src/services/api/faceService.ts` falls back to local matching when the face endpoint is unreachable. It calls `LocalBiometricsService.recordPunch`, then attempts `/attendance/punch`. If that request fails, it still returns `success: true` with a local synthetic attendance record. No durable offline queue or reconciliation worker was found. This is a confirmed consistency risk.

## 9. Face Enrollment Flow

### Server enrollment flow

```text
Admin kiosk
  -> employee selected from /employees or /face/employees
  -> camera captures primary plus optional left/right images
  -> POST /api/v1/face/enroll multipart face + employeeId + additionalImagesBase64
  -> FaceController.enroll
  -> FaceRecognitionService.enrollFace
  -> YuNet detection/quality gate for each image
  -> five-point alignment
  -> SFace 128D normalized embedding
  -> FaceEnrollment upsert by employeeId
  -> Socket.IO enrollment event
```

### Enrollment step table

| Step | File | Function | Input | Output |
|---|---|---|---|---|
| Admin screen setup | `face-kiosk/src/screens/AdminEnrollScreen.tsx` | Screen capture handlers and submit flow | Employee selection, camera, front/left/right samples | Base64 JPEG samples |
| Employee lookup | `face-kiosk/src/services/api/faceService.ts` | `getEmployees` | Search text | Normalized Employee list from `/employees` or `/face/employees` |
| Local enrollment | `face-kiosk/src/services/api/faceService.ts` | `enrollFace` | Employee + base64 samples | Local AsyncStorage enrollment |
| Local descriptor | `face-kiosk/src/services/face/localBiometrics.ts` | `saveEnrollment` / `prepareFaceForEmbedding` | Base64 JPEG | One or more custom 128D descriptors |
| Remote request | `face-kiosk/src/services/api/faceService.ts` | `enrollFace` | Multipart JPEG, employeeId, additional images | Server enrollment result or swallowed failure |
| HTTP extraction | `backend/src/controllers/face.controller.ts` | `extractImageFromRequest`, `extractAdditionalImagesFromRequest` | Multer file/body strings | Buffer/string image inputs |
| Server embedding | `backend/src/services/face/FaceRecognitionService.ts` | `enrollFace`, `extractDescriptor`, `extractFace` | JPEG buffer/base64 | SFace 128D descriptors |
| Persistence | `backend/src/services/face/FaceRecognitionService.ts` | Prisma `faceEnrollment.upsert` | JSON descriptor envelope and optional photo URI | `FaceEnrollment` row |
| Realtime notification | `backend/src/services/socket.service.ts` | `emitFaceEnrollmentUpdated` | Company and enrollment metadata | Socket.IO event |

### Enrollment behavior and risks

- The server accepts additional samples but silently skips additional images that fail quality extraction.
- The kiosk saves local enrollment before remote enrollment and treats remote failure as local success.
- The kiosk can synthesize a local employee object when it cannot resolve the selected employee.
- The server's create-and-enroll operation creates User and Employee records in a Prisma transaction after embedding extraction; the mobile local fallback is not transactional with the server.

## 10. Face Verification Flow

### Online server flow

```text
CameraView.takePictureAsync(base64 JPEG)
  -> kiosk local quality gate (for early rejection)
  -> multipart POST /face/match-punch or /face/match
  -> JPEG decode with jpeg-js
  -> YuNet 640x640 BGR tensor
  -> face candidate decode and NMS
  -> one-face, size, brightness gates
  -> five facial landmarks
  -> similarity transform to 112x112
  -> SFace ONNX `fc1`
  -> L2 normalization
  -> cosine similarity against FaceEnrollment descriptors
  -> threshold 0.363
  -> Employee.id/employeeCode
  -> attendance punch for match-punch
```

### Offline/local flow

```text
CameraView JPEG
  -> jpeg-js decode
  -> custom skin-pixel localization and quality heuristic
  -> crop with padding
  -> bilinear luminance resample to 64x64
  -> 4x4 cells x 8 unsigned gradient bins = 128D
  -> zero-mean + clipped/L2-Hys normalization
  -> dot-product similarity against AsyncStorage vectors
  -> threshold 0.75
  -> local employee object
```

The local and server pipelines are not interchangeable. The mobile path does not generate SFace embeddings and cannot compare correctly with server SFace vectors.

## 11. Face Recognition Model Details

### Server model

| Property | Actual finding |
|---|---|
| Detection library | ONNX Runtime Node (`onnxruntime-node`) with custom output decoding |
| Recognition library | ONNX Runtime Node |
| Model names | `face_detection_yunet_2023mar.onnx`; `face_recognition_sface_2021dec.onnx` |
| Model location | Candidates include `process.cwd()/models/face`, compiled-relative model directories; exact deployed presence NOT FOUND - NEEDS VERIFICATION |
| Model format | ONNX |
| Detection input | Float32 tensor `[1, 3, 640, 640]` |
| Recognition input | Float32 tensor `[1, 3, 112, 112]` |
| Channel order | BGR for both server tensors; SFace comment explicitly says BGR |
| Detection preprocessing | JPEG decode, nearest-neighbor-like resampling to 640x640, RGB bytes reordered BGR; no mean/std normalization found |
| Recognition preprocessing | Five-point similarity alignment to canonical landmarks, bilinear warp, BGR tensor; no mean/std normalization found |
| Output | SFace output `fc1`; code requires exactly 128 values |
| Embedding dimension | 128 |
| Embedding normalization | L2 normalization after SFace output |
| Similarity | Dot product of L2-normalized vectors, equivalent to cosine similarity |
| Threshold | `SFACE_COSINE_THRESHOLD = 0.363` |
| Display confidence | Custom mapping from raw similarity to approximately 0.50-0.99 above threshold; this is not the decision formula |
| Stored form | JSON descriptor envelope in `FaceEnrollment.faceDescriptor` |
| Quality gates | YuNet score > 0.6, one face, face >= 45x45, ROI brightness 30..240, NMS IoU 0.45 |

The formula implemented by `computeSimilarity` is:

```text
similarity = sum(candidate[i] * stored[i])
```

Because both vectors are L2-normalized, this is cosine similarity. The source does not implement Euclidean distance or a true percentage match for the acceptance decision.

### Mobile local model/descriptor

| Property | Actual finding |
|---|---|
| Detection library/model | No trained detector found. Custom skin-color and image-statistics localization in TypeScript |
| Recognition model | No trained model. Custom HOG-like gradient descriptor |
| Input | JPEG base64 decoded to pixels |
| Canonical input | Luminance crop resampled to 64x64 |
| Channel order | RGB bytes converted to luma; no BGR model tensor |
| Normalization | Zero-mean, clipped at 0.24, then L2-Hys-style renormalization |
| Output | 128-dimensional vector |
| Similarity | Dot product, clamped to 0..1 |
| Threshold | `FACE_MATCH_THRESHOLD = 0.75` |
| Storage | AsyncStorage JSON, multiple descriptor arrays per employee |

## 12. Face Data Storage

```text
Employee.id
   1:0
FaceEnrollment.employeeId (unique)
   + faceDescriptor: JSON LongText, one or multiple 128D SFace vectors
   + facePhotoUrl: optional LongText base64 data URI/URL

Kiosk local profile
   AsyncStorage @cmk_face_kiosk_biometrics_v3
   + employeeId
   + copied Employee object
   + descriptors: one or multiple custom 128D vectors
   + punch counters/timestamps
```

Confirmed storage characteristics:

- Server stores embeddings as JSON text, not binary vectors.
- Server can store multiple enrollment samples in one JSON envelope.
- Server optionally stores a truncated base64 image or image URL in `facePhotoUrl`.
- Kiosk stores biometric vectors and employee metadata in AsyncStorage, not SecureStore.
- No retention/deletion/consent policy was found in the inspected code. Status: NOT FOUND - NEEDS VERIFICATION.

## 13. Face Recognition Problems

### Confirmed problems

1. **Different online and offline biometric systems.** The server uses YuNet/SFace while the kiosk fallback uses custom pixel/gradient descriptors. Their vectors are not compatible.
2. **Threshold mismatch.** Server accepts at raw cosine `0.363`; local accepts at `0.75`. The same camera image may match online and fail offline, or vice versa.
3. **Offline success without durable attendance.** `faceService.matchAndPunch` returns success after local matching even when `/attendance/punch` fails, with no sync queue.
4. **Local biometric data is in AsyncStorage.** This is weaker than SecureStore for sensitive biometric data on shared, compromised, rooted, or debug devices.
5. **Face endpoints lack route middleware.** `/face/enroll`, `/face/match`, `/face/match-punch`, `/face/enrolled`, `/face/employees`, and kiosk registration are not protected by the imported auth/RBAC middleware.
6. **Tenant selection is caller-influenced.** `FaceController.resolveCompanyId` trusts `req.user.companyId`, then `X-Company-Id`, then first active company. On unguarded routes this is not a trustworthy tenant boundary.
7. **Model availability is operationally fragile.** The server searches several relative paths and throws if either ONNX file is missing. Deployed model presence was not verified.
8. **Server does not validate a registered kiosk device for face punch.** `deviceId` is accepted as body/header metadata; the registration endpoint signs a JWT but does not create an `AttendanceIntegrationDevice` row.

### Possible problems requiring targeted verification

1. **Alignment/preprocessing compatibility.** The code uses a custom similarity-transform implementation and BGR input but does not document whether it exactly matches the selected SFace model's training preprocessing. This can reduce accuracy; validate against known test images.
2. **YuNet input resampling.** The server maps every source image directly to 640x640 without preserving aspect ratio/padding. This may distort faces when source aspect ratios vary.
3. **Small face/camera quality.** A 45x45 server minimum and kiosk 8% area gate may reject distant faces; camera `skipProcessing: true` may affect orientation/quality depending on device.
4. **Local detector false positives/negatives.** Skin-color heuristics are not a trained face detector and are sensitive to lighting, skin tone, background, and camera color processing.
5. **No liveness/anti-spoofing found.** Presentation-attack resistance is NOT FOUND - NEEDS VERIFICATION outside the inspected source tree.
6. **Single-process CPU inference.** Each server capture runs CPU ONNX inference; concurrency and latency under multiple kiosks are NOT FOUND - NEEDS VERIFICATION.
7. **Face storage exposure.** Optional base64 photo data and raw embeddings are stored in application database fields; encryption at rest and access auditing are NOT FOUND - NEEDS VERIFICATION.

## 14. React Native Screen Map

| Screen | Route/name | Purpose | Entry | Exit | API | Status |
|---|---|---|---|---|---|---|
| `KioskAttendanceScreen` | `Kiosk` | Continuous camera verification and punch | Initial route | Admin PIN or remains kiosk | `/face/match-punch`, `/attendance/today` fallback | Implemented |
| `AdminPinScreen` | `AdminPin` | Local admin gate | Kiosk settings/admin action | Admin dashboard or back | No required API; local store | Implemented; default PIN fallbacks present |
| `AdminDashboardScreen` | `AdminDashboard` | Admin controls and navigation | Successful PIN | Enrollment, enrolled employees, kiosk | Employee/face APIs through services | Implemented |
| `AdminEnrollScreen` | `AdminEnroll` | Employee selection, multi-angle capture, link/create enrollment | Admin dashboard | Admin dashboard/back | `/employees`, `/face/employees`, `/face/match`, `/face/enroll`, create-and-enroll | Implemented |
| `EnrolledEmployeesScreen` | `EnrolledEmployees` | View/remove local/server linked profiles | Admin dashboard | Admin dashboard/back | Enrolled and unenroll APIs | Implemented |
| `SetupScreen` | `Setup` | Device configuration/registration | Navigation or first-time setup | Kiosk/admin | `/auth/login`, `/face/kiosk/register` through client | Implemented |

No separate mobile `Verification` or `Attendance` screen was found; those responsibilities are within `KioskAttendanceScreen`.

## 15. React Native Navigation

Actual tree from `face-kiosk/src/navigation/index.tsx`:

```text
NavigationContainer
  +-- Kiosk (initial)
  +-- AdminPin
  +-- AdminDashboard
  |     +-- AdminEnroll
  |     +-- EnrolledEmployees
  |     +-- Setup (available in stack)
  +-- AdminEnroll
  +-- EnrolledEmployees
  +-- Setup
```

The stack uses native-stack, hides headers, and uses fade animation. The kiosk screen is the initial route and the admin flow is protected by the local Zustand `isAdminUnlocked` behavior rather than a separate navigation guard.

## 16. UI/UX Architecture

### Web

- Tailwind CSS utility styling and CSS/theme variables.
- Shared components under `src/components/common` and `src/components/ui`.
- Theme state in `ThemeContext`, preference service, and `UserPreference` model.
- Lucide icons.
- Dashboard views are lazy loaded.
- Modal, card, button, badge, input, command palette, and header/sidebar primitives exist.

### Mobile

- Theme files: `src/theme/colors.ts`, `typography.ts`, `spacing.ts`, `index.ts`.
- Font dependencies include Inter and Plus Jakarta Sans.
- Common components: `Button`, `Badge`, `Card`, `Header`, `ClockWidget`, `FaceOverlay`, `ResultCard`.
- Most screen layout uses `StyleSheet`; NativeWind/Tailwind is installed and configured but is not the dominant style mechanism in inspected screens.
- Camera and overlays use `StyleSheet.absoluteFill`, gradients, z-index, elevation, and animations.
- Loading/error states exist for camera permission, scanning, failed match, success, and admin lists.
- ScrollView is used for admin/dashboard/setup/enrollment forms; FlatList is used for employee lists.
- Safe-area library is a dependency, but widespread `SafeAreaView`/`useSafeAreaInsets` use was not found in the inspected screen snippets. Exact device-specific behavior needs verification.

## 17. Known UI Risks

No screenshots were supplied in the audit context, so these are code-supported suspects rather than visual confirmations.

- `AdminPinScreen.tsx` contains an absolutely positioned input with `opacity: 0.01`; this is intentional for custom PIN entry but can appear invisible or become difficult to interact with if stacking/touch behavior changes.
- `KioskAttendanceScreen.tsx`, `FaceOverlay.tsx`, and `ResultCard.tsx` use absolute positioning and z-index/elevation layers over the camera. Incorrect platform stacking can hide controls or text.
- `AdminEnrollScreen.tsx` has multiple ScrollView/FlatList/form/modal layers, absolute camera overlays, z-index values up to 99, and overflow-hidden containers. Long employee names and bottom actions should be tested on small-height devices.
- `ResultCard.tsx` begins with animated opacity 0 and relies on an effect to animate to visible; interrupted navigation or stale animation state could make a result appear invisible.
- `KioskAttendanceScreen.tsx` uses full-screen absolute camera plus top/bottom scrims and content overlays. Scrims can affect contrast for text and controls if dimensions differ from expected portrait layout.
- The mobile code uses fixed pixel sizes in several styles and does not provide an automated responsive/UI test in the inspected tree. Exact clipping behavior is NOT FOUND - NEEDS VERIFICATION.
- `FlatList` is used for employee lists, which is appropriate, but actual key stability, list item width, and long-name truncation require device testing.

## 18. Performance Architecture

### Confirmed or directly observable risks

- Kiosk attendance takes a full base64 camera picture roughly every 3 seconds and uploads it for server inference.
- Kiosk enrollment preview/capture logic contains repeated camera capture activity in the 400-600 ms range in the inspected screen implementation.
- Server face recognition resamples every image to 640x640, scans detector outputs, aligns, and runs CPU ONNX inference.
- Server match loads all company face enrollments and loops through every stored descriptor; there is no vector index or approximate nearest-neighbor service.
- Local enrollment stores full employee objects and potentially multiple descriptor arrays in one AsyncStorage JSON value.
- `AttendanceService` includes date/month preparation and can retrieve large attendance ranges; a 5000-record upper bound was observed in the audit pass.
- React route code-splits with `React.lazy`, which reduces initial route bundle cost.

### Possible risks needing measurement

- Repeated camera capture, base64 encoding, JPEG decoding, and CPU inference can increase mobile memory/thermal load.
- Socket.IO plus polling attendance refresh may duplicate updates depending on view behavior; runtime request counts need profiling.
- Face matching latency with many employees is linear in enrolled descriptors; no production benchmark was found.
- Context updates in `HRMSContext` may rerender broad dashboard trees; no profiler result was available.
- Large JSON `FaceEnrollment.faceDescriptor` values and base64 photo fields may increase database row size and response cost if included in broad queries.
- Some route/service queries should be checked for tenant composite indexes and selected fields under production data volume; this audit did not run a database query plan.

## 19. API Connection Map

### Web to Node

```text
React web src/services/api.ts
  -> VITE_API_BASE_URL or /api/v1 in production
  -> Axios Authorization: Bearer <localStorage token>
  -> Node/Express /api/v1
  -> controllers/services/Prisma/MySQL
```

The web client calls authentication, employees, admin, attendance, leaves, payroll, loans, expenses, assets, tasks, recruitment, documents, exports, sites, preferences, shifts, notifications, DAR, events, todos, and integration APIs. The complete backend endpoint inventory is in Section 5.

### Kiosk to Node

```text
React Native face-kiosk/src/services/api/client.ts
  -> EXPO_PUBLIC_API_URL or https://api.cmkhr.com/api/v1
  -> Axios request interceptor
  -> SecureStore/localStorage kiosk token and device id
  -> Node/Express face, attendance, employee, and auth APIs
```

Kiosk API paths found in `faceService.ts` and `client.ts` include:

- `/auth/login`
- `/face/kiosk/register`
- `/face/match-punch`
- `/face/match`
- `/face/enroll`
- `/face/employee/create-and-enroll`
- `/face/enroll/:employeeId`
- `/employees`
- `/face/employees`
- `/attendance/today`
- `/attendance/punch`

### Face recognition location

- Primary face recognition is server-side inside the Node process in `FaceRecognitionService.ts`.
- Offline fallback recognition is local JavaScript in the kiosk.
- No Python service or separate face microservice was found.

## 20. Authentication Architecture

### Web user authentication

1. Web calls `POST /api/v1/auth/login`.
2. `AuthService.login` finds by email or employee code, checks status, compares bcrypt password, and signs a JWT.
3. Web stores token and user data in browser localStorage.
4. Axios attaches `Authorization: Bearer` to requests.
5. 401 removes token/user data and dispatches `hrms:session-expired`.
6. Backend `authenticate` verifies JWT and loads the User, Role, and Employee from Prisma.
7. `authorize` applies role checks on protected operations.

### Kiosk authentication

- The client first looks for `kiosk_device_token` in SecureStore or web localStorage.
- It attempts admin login using environment-configured credentials or source fallback values; values are omitted here.
- It then falls back to `/face/kiosk/register` using an admin PIN.
- Kiosk token is stored in SecureStore/native or localStorage/web.
- Device ID is stored similarly under `kiosk_device_id`.
- Interceptors add `X-App-Source` and `X-Kiosk-Device-Id`.
- The registration JWT contains `deviceId`, `companyId`, `role: kiosk_device`, name, and location, but standard `authenticate` expects a JWT with `userId` and loads a User. Therefore this token is not a normal HRMS user token.

### Confirmed auth concerns

- Face routes are unguarded despite auth-related comments/imports.
- Backend environment config supplies insecure fallback values if `DATABASE_URL` or `JWT_SECRET` is absent; actual values are omitted.
- `AuthService.login` contains universal role/password fallbacks in source.
- Mobile source contains default admin PIN/password fallback behavior and the admin screen displays a default PIN/password hint.
- Web JWT storage in localStorage is vulnerable to token theft if the web app has an XSS vulnerability.
- No refresh-token flow was found.
- JWT expiration is configured through `JWT_EXPIRES_IN`; exact runtime value is withheld.

## 21. Device/Kiosk Architecture

There are two device concepts:

1. **Face kiosk token/device ID:** created by `/face/kiosk/register`, persisted in kiosk storage, and sent as a Bearer token plus `X-Kiosk-Device-Id`.
2. **Integration device:** represented by Prisma `AttendanceIntegrationDevice`, authenticated by a hashed `X-Integration-Key` or bearer integration key, and used for heartbeat and batch attendance synchronization.

The face kiosk registration path does not create an `AttendanceIntegrationDevice`. Consequently, the kiosk token/device ID is not tied to the integration-device table or its active/revoked status checks.

`AttendanceIntegrationDevice` stores a hash and prefix rather than a plaintext integration key and is the stronger device-auth pattern in the repository. It is used by `authenticateIntegration` for `/integrations/heartbeat` and `/integrations/attendance/sync`.

## 22. Complete Data Flow

### Current HRMS

```text
React Web
   -> Axios REST + Socket.IO
Node/Express /api/v1
   -> Controllers and services
Prisma Client
   -> MySQL
```

### Current face kiosk

```text
React Native Expo kiosk
   -> Axios face/employee/attendance APIs
Node/Express
   -> FaceRecognitionService (ONNX YuNet + SFace)
   -> AttendanceService
Prisma
   -> MySQL
```

### Current offline fallback

```text
React Native camera
   -> LocalBiometricsService custom descriptor
   -> AsyncStorage local employee/biometric data
   -> best-effort Node attendance request
```

### Future Python insertion point

A Python service can be inserted behind Node without changing the HRMS client contract:

```text
React Native kiosk
   -> Node/Express face endpoints
      -> authenticated Python face service
         -> model inference/embedding/match
      <- employee identity + match decision
   -> Node AttendanceService
   -> Prisma/MySQL
```

Node should remain responsible for tenant resolution, authorization, employee validation, attendance direction, duplicate prevention, audit, and persistence. Python should not connect directly to MySQL or create attendance records.

## 23. Security Audit

### Confirmed concerns

- Face route middleware gap exposes enrollment, deletion, directory, matching, and kiosk registration at the route layer.
- `X-Company-Id` and first-active-company fallback can determine tenant on unguarded face requests.
- Kiosk registration accepts a missing `adminPin` because validation only rejects a supplied incorrect PIN; a default fallback is accepted.
- Source contains universal password fallbacks for roles.
- Backend has default secret/database configuration fallbacks when environment values are missing.
- Kiosk local admin unlock accepts configured PIN, environment/default PIN, literal `1234`, and literal `admin`.
- No visible PIN attempt counter, lockout, or rate limit was found in the local kiosk unlock path.
- Local biometric descriptors and employee metadata are stored in AsyncStorage.
- Face photo data may be stored as base64 in a database `LongText` field.
- Local fallback can display successful attendance despite failed server persistence.
- A newly fabricated local employee can exist only on the kiosk if remote creation fails.
- `SocketService` permits anonymous connection behavior and company-room joining based on supplied company ID in the inspected code; production exploitability needs verification.
- CORS allowed headers do not list `X-App-Source`, `X-Kiosk-Device-Id`, `X-Company-Id`, or `X-Integration-Key`. Native requests without an Origin may work, while browser kiosk preflight behavior needs verification.

### Not found / needs verification

- HTTPS enforcement at every deployment/reverse proxy.
- Database encryption at rest and field-level biometric encryption.
- Biometric retention, consent, deletion, and regulatory controls.
- Whether SQL dumps, password-named files, and deployment artifacts are tracked in version control.
- Production model-file packaging.
- Server-side liveness/anti-spoofing outside this source tree.
- Complete audit coverage for face enrollment/deletion/punch requests.

## 24. Deployment

### Development

| Component | Intended command/config |
|---|---|
| Web | `npm run dev:frontend` or root `npm run dev`; Vite dev server, commonly port 5173 |
| Backend | `npm run dev:backend`; `tsx watch src/index.ts`, backend default `PORT` fallback is 5001 |
| Both | Root `npm run dev` uses `concurrently` |
| Mobile | `npm run start`, `npm run android`, `npm run ios`, or `npm run web` in `face-kiosk` |
| Database | MySQL through `DATABASE_URL`; `npm run db:push` invokes Prisma db push |

### Production

- Root `npm run build` builds Vite, generates Prisma client, and compiles backend.
- Root `server.js` expects `backend/dist/index.js` and is the production launcher.
- Backend can serve the built SPA when a candidate static path contains `index.html`.
- `DEPLOYMENT.md` and `HOSTINGER_DEPLOYMENT_GUIDE.md` describe both unified and separated frontend/API layouts. The single authoritative production layout is NOT FOUND - NEEDS VERIFICATION.
- Backend HTTP port is controlled by `PORT`; default fallback is present but value is not repeated here.
- Web API uses `VITE_API_BASE_URL` or relative `/api/v1` in production.
- Kiosk uses `EXPO_PUBLIC_API_URL` or a production API fallback in `src/services/api/client.ts`.
- Backend static paths include `CLIENT_DIST_PATH`, compiled-relative `dist` candidates, current `dist`, parent `dist`, and `public_html`.
- Uploads are served under `/uploads` from `STORAGE_PATH`.
- `.htaccess` files exist in root/public/dist deployment surfaces.

## 25. Dependency Audit

### Web/root important dependencies

- React 18, React DOM, React Router DOM 7.
- Vite 5, TypeScript 5.9, Tailwind 3.4.
- Axios, TanStack React Query, Zustand.
- Express 4, Prisma 5, `@prisma/client` 5.
- `jsonwebtoken`, `bcryptjs`, `cors`, `helmet`, `express-rate-limit`, `multer`.
- Socket.IO client/server.
- Lucide React, React Hook Form, Zod, XLSX, QRCode, html2canvas.

### Backend important dependencies

- Express 4.21, Prisma 5.22, MySQL Prisma datasource.
- `onnxruntime-node` 1.30, `jpeg-js` for server face processing.
- `jsonwebtoken`, `bcryptjs`, `multer`, `helmet`, `cors`, rate limiting.
- TypeScript, `tsx`, XLSX.

### Kiosk important dependencies

- Expo 57, React Native 0.86, React 19.
- `expo-camera`, `expo-secure-store`, `expo-constants`, `expo-font`, `expo-image`, Haptics, Linear Gradient.
- React Navigation native stack.
- Axios, Zustand, TanStack React Query, React Hook Form, Zod.
- AsyncStorage, `jpeg-js`, `base64-js` imported by source but not listed as a direct kiosk dependency in the inspected `package.json`; whether it is available transitively is NOT FOUND - NEEDS VERIFICATION.
- No ONNX Runtime, TensorFlow Lite, MediaPipe, face-api, or other trained face library was found in the kiosk manifest.

No dependencies were installed or upgraded. Dependency age/compatibility beyond the observed configuration was not benchmarked.

## 26. Most Important Files

| File | Purpose | Why important |
|---|---|---|
| `backend/src/services/face/FaceRecognitionService.ts` | Server detection, alignment, SFace embedding, similarity, enrollment, match, punch orchestration | Primary production face behavior and attendance bridge |
| `backend/src/controllers/face.controller.ts` | Face HTTP request extraction, tenant resolution, kiosk registration, employee directory | Controls input and exposes the face security boundary |
| `backend/src/routes/face.routes.ts` | Face endpoint declarations | Shows the missing route middleware gap |
| `backend/src/services/attendance.service.ts` | Attendance date/time/status/punch logic | Authoritative attendance rules and persistence |
| `backend/prisma/schema.prisma` | Database models and relations | Authoritative Employee, Attendance, FaceEnrollment, and device schema |
| `backend/src/middleware/auth.middleware.ts` | JWT verification and user resolution | Standard user authentication contract |
| `backend/src/middleware/integrationAuth.middleware.ts` | Hashed integration-key device auth | Separate stronger device-auth pattern |
| `backend/src/services/auth.service.ts` | Login/password/JWT issuance | User login behavior and hard-coded fallback risks |
| `backend/src/config/env.ts` | Environment loading and defaults | Runtime configuration and fallback secret risk |
| `backend/src/index.ts` | Express/bootstrap/CORS/uploads/static server/Socket.IO/EOD timer | Backend composition and deployment behavior |
| `backend/src/routes/index.ts` | API route module registration | Complete route surface and `/api/v1` prefix |
| `src/services/api.ts` | Web Axios client and service methods | Web-to-backend contract and localStorage token handling |
| `src/routes/AppRouter.tsx` | Web route and dashboard mapping | Complete HRMS screen surface |
| `face-kiosk/src/navigation/index.tsx` | Mobile stack navigation | Actual kiosk/admin/setup navigation tree |
| `face-kiosk/src/screens/KioskAttendanceScreen.tsx` | Camera loop, quality gate, result UI | Capture frequency and kiosk attendance behavior |
| `face-kiosk/src/screens/AdminEnrollScreen.tsx` | Multi-sample enrollment UI | Enrollment capture and employee linking flow |
| `face-kiosk/src/services/api/faceService.ts` | Online/local recognition orchestration | Offline fallback and local-success consistency risk |
| `face-kiosk/src/services/api/client.ts` | Kiosk base URL, token, device ID, auth retry | Mobile API connection and credential behavior |
| `face-kiosk/src/services/face/localBiometrics.ts` | Local descriptor, storage, match, punch stats | Non-server biometric implementation |
| `face-kiosk/src/store/kioskStore.ts` | PIN/config/device state | Local admin authorization and credential storage |
| `face-kiosk/package.json` | Mobile dependency inventory | Confirms no native face ML library/model dependency |
| `server.js` | Production launcher | Determines expected compiled backend entry |
| `DEPLOYMENT.md` and `HOSTINGER_DEPLOYMENT_GUIDE.md` | Deployment instructions | Show unresolved production layout alternatives |

## 27. Recommended Future Python Face Service

### Current

```text
React Native kiosk
  -> Node/Express face endpoints
  -> Node FaceRecognitionService (YuNet/SFace ONNX)
  -> AttendanceService
  -> Prisma/MySQL
```

### Proposed

```text
React Native kiosk
  -> Node/Express `/face/*` endpoints
  -> authenticated Python face service
  -> Node/Express match result and policy enforcement
  -> AttendanceService
  -> Prisma/MySQL
```

### Suggested ownership

**Existing files that would change later:**

- `backend/src/services/face/FaceRecognitionService.ts`: replace direct model inference with an authenticated client to Python, or introduce a new adapter while preserving its public match/enroll contract.
- `backend/src/controllers/face.controller.ts`: preserve request/tenant/auth handling and translate Python responses.
- `backend/src/config/env.ts`: add only service URL/credential names after the service contract is defined.
- `face-kiosk/src/services/api/faceService.ts`: ideally remain pointed at Node; do not point the kiosk directly at Python.
- Deployment configuration and documentation: add the Python process/container and health checks.

**Files that should remain the authority:**

- `backend/src/services/attendance.service.ts`: attendance direction, date/time, duplicate protection, status, and persistence.
- `backend/prisma/schema.prisma`: employee and attendance relations; any biometric schema change should be separately designed and migrated.
- Web API/client routes: keep the public client contract stable where possible.
- Kiosk navigation and camera UI: should not need to know Python exists.

**New service:**

- A Python HTTP service with an explicit internal authentication mechanism, health endpoint, model version, input contract, output contract, timeout, and bounded request size.
- It should own model loading, detection, alignment, embedding, similarity, threshold policy, and liveness if later introduced.
- It should return a stable result containing `matched`, `employeeId` or enrollment candidate ID, model/version metadata, raw similarity only if policy permits, and quality/error codes.

**Employee ID flow:**

1. Node receives the kiosk request and resolves the authenticated company/device.
2. Node sends image plus a tenant-scoped list or enrollment references to Python, depending on the chosen design.
3. Python returns the matched `Employee.id` reference or a face-enrollment identifier; it must not invent local employee IDs.
4. Node verifies the employee belongs to the company and is active.
5. Node calls `AttendanceService.punch` with the verified `Employee.id`.

**Embedding storage options:**

- Short term: retain the existing `FaceEnrollment.faceDescriptor` JSON contract while Python uses the same model/version and dimension.
- Better long term: explicitly version embeddings and model metadata, decide whether to store encrypted vectors, and support multiple samples per employee.
- Do not store Python-local identities that cannot be resolved to `Employee.id`.

**Attendance control:**

- Python should return recognition evidence only.
- Node should remain the only component allowed to decide tenant, employee status, punch direction, duplicate cooldown, attendance status, and database write.
- Mobile should receive success only after Node confirms durable persistence, or receive a distinct queued/offline state backed by a real durable sync queue.

## 28. Audit Limitations and Verification Queue

The following could not be established without deployment access, database access, runtime profiling, or files outside the inspected source path:

- Exact production environment values and deployed host topology.
- Whether face ONNX model files are packaged in the running backend artifact.
- Whether generated Prisma client and deployed schema are synchronized.
- Whether local kiosk-only punches are reconciled externally.
- Whether sensitive SQL/password-named files are tracked in version control.
- Production HTTPS/reverse-proxy enforcement.
- Production Socket.IO authorization behavior.
- Exact end-user UI defects without screenshots/device reproduction.
- Runtime latency, CPU, memory, thermal behavior, and large-workforce matching benchmarks.
- Biometric retention, consent, deletion, encryption, and compliance policy.

## 29. Final Summary

The system is a full HRMS with a React/Vite frontend, Express/TypeScript REST backend, Prisma/MySQL persistence, Socket.IO updates, and a separate Expo kiosk. The canonical server face implementation is YuNet plus SFace ONNX in `FaceRecognitionService.ts`; the kiosk also contains a custom local HOG-like fallback that is not compatible with server embeddings.

Employee identity is anchored by `Employee.id`, with `employeeCode` as the human-facing code. Attendance is stored as one `Attendance` row per employee/date and is normally controlled by `AttendanceService`. Face enrollment is one unique `FaceEnrollment` row per employee with JSON descriptor arrays and optional base64/photo data.

The most urgent code-supported audit findings are the unguarded face routes, caller-influenced tenant resolution, permissive/default kiosk authentication, universal password fallbacks, and local success states that can diverge from server attendance persistence. The main recognition-quality concern is the split biometric architecture: online SFace at threshold `0.363` and offline custom descriptors at threshold `0.75`.

The safest future architecture is to keep the existing web and kiosk clients talking to Node/Express, place Python behind authenticated Node face endpoints, and keep all employee validation, tenant policy, attendance decisions, and Prisma writes in Node.
