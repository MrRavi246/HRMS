# Comprehensive Diagnostic Report: Dashboard Today Attendance Discrepancy

**Target System**: CMK HRMS (React 18 + Express 4 + Prisma 5 + MySQL)  
**Investigation Timestamp**: 2026-10-25 05:28:10 IST  
**Report File**: `DASHBOARD_SCAN.md`  

---

## 1. TL;DR: Top Root Causes & Ruled-Out Factors

### Root Cause 1: Frontend UTC Midnight Boundary Gap (5.5-Hour Yesterday Window)
* **Single Strongest Evidence**: [`src/components/dashboards/HRDashboard.tsx:61`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/HRDashboard.tsx#L61), [`src/components/dashboards/SuperAdminDashboard.tsx:70`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/SuperAdminDashboard.tsx#L70), and [`src/utils/dashboardPayrollMetrics.ts:54`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/utils/dashboardPayrollMetrics.ts#L54):
  ```typescript
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  ```
  `new Date().toISOString()` returns the **UTC date**. At 5:00 AM IST, UTC is `23:30` of the **previous calendar day** (`2026-10-24`). The dashboards query `useAttendanceQuery({ startDate: '2026-10-24', endDate: '2026-10-24' })`, retrieving yesterday's full attendance roster (103 present, 5 late, 4 absent). Then `calculateDailyWorkforceMetrics` matches log dates against `todayStr` (`2026-10-24`), calculating and displaying yesterday's exact metrics as today's live stats.

### Root Cause 2: Missing `weekly_off` Handling in Client-Side Status Resolver
* **Single Strongest Evidence**: [`src/utils/dashboardPayrollMetrics.ts:152-198`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/utils/dashboardPayrollMetrics.ts#L152-L198):
  ```typescript
  } else if (log) {
    if (log.status === 'late') { status = 'late'; ... }
    else if (log.status === 'on_leave') { status = 'on_leave'; ... }
    else if (log.status === 'absent') { status = 'absent'; ... }
    else {
      status = 'present';
      punchIn = log.punchIn || '09:15 AM';
      punchOut = log.punchOut || '06:30 PM';
    }
  }
  ```
  The client calculation evaluates `Attendance` records, but checks ONLY `late`, `on_leave`, and `absent`. It has **no branch for `weekly_off` or `holiday`**. On Sundays, all 113 employees have `status: 'weekly_off'`, but fall directly into `else { status = 'present' }`, synthesizing fake punches (`09:15 AM` to `06:30 PM`).

### Root Cause 3: Mock Row Generator Pollution in `ensureTodayAttendance`
* **Single Strongest Evidence**: [`backend/src/services/attendance.service.ts:2014-2136`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L2014-L2136):
  `AttendanceService.getStats` and `getTodayAttendance` execute `await this.ensureTodayAttendance(companyId)` on every dashboard visit. If records for today are `< 20`, it creates mock records for the entire company with seeded statuses (90% present, ~5% late with fake `09:xx AM` and `06:35 PM` punches, ~4% absent).

### What is Ruled Out
1. **HTTP/Proxy/LiteSpeed Caching**: Neither `backend/api.htaccess` nor root `.htaccess` enables LiteSpeed/Apache caching for API responses. Backend API responses have `Cache-Control: (none)`, `X-Cache: (none)`, and do not return 304.
2. **Backend Service Calculation Logic**: When called for today, `AttendanceService.getStats` correctly returned `presentCount: 0, lateCount: 0, absentCount: 0` because Sunday `weekly_off` is properly excluded from absent/present counts.
3. **Database Corruption or Missing Data**: The database has 113 valid attendance rows for today (`2026-10-25`), all correctly assigned to `weekly_off` with `date = 2026-10-25T00:00:00.000Z`.
4. **Git Merge Conflict Markers**: Verified zero conflict markers across `vite.config.ts`, `PayrollView.tsx`, `LeaveView.tsx`, and `dist/index.html`. Both root and backend TypeScript type checks pass with 0 errors.

---

## 2. Measured Facts (Sections A, C, F)

### Table A: Environment, Clocks & Database Timezone Configuration
| Metric / Setting | Measured Value | Analysis |
| :--- | :--- | :--- |
| `process.env.TZ` | `undefined` | Process inherits host system timezone |
| `new Date().toString()` | `Sun Oct 25 2026 05:19:38 GMT+0530 (IST)` | Host system clock is set to Indian Standard Time |
| `new Date().toISOString()` | `2026-10-24T23:49:38.966Z` | UTC timestamp is on the previous calendar day |
| IST date (`toLocaleDateString('en-CA',...)`) | `2026-10-25` | Correct IST calendar date |
| UTC date (`toISOString().slice(0, 10)`) | `2026-10-24` | **Differs from IST date** (5.5-hour lag window) |
| MySQL `@@global.time_zone` | `SYSTEM` | Matches host system clock |
| MySQL `@@session.time_zone` | `SYSTEM` | Matches host system clock |
| MySQL `NOW()` | `2026-10-25 05:19:39` | Database local clock operates in IST |
| MySQL `UTC_TIMESTAMP()` | `2026-10-24 23:49:39` | Database UTC clock matches real UTC |
| Prisma DataSource URL params | `{}` (none) | No explicit `?timezone=` parameter configured in MySQL connection string |
| Prisma Schema `Attendance.date` | `@db.Date` | Stored as `YYYY-MM-DD` date column in MySQL |

### Table C: Database Ground Truth for Target Company (`comp-cmk-01`)
*Active Employees: 112 \| Total Employees: 114 (1 probation, 1 terminated) \| Active with Shift String: 112 \| Active with Shift FK (`shiftId`): 3*

| Calendar Date | Day | Total Rows | Status Breakdown | Location Breakdown | Punches Not Null | Min / Max `createdAt` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **2026-10-25** | Sunday | 113 | 113 `weekly_off` | 113 `Weekly Off (Sunday)` | 0 | `2026-10-24T21:27:53Z` (02:57 AM IST) |
| **2026-10-24** | Saturday | 113 | 103 `present`<br>5 `late`<br>4 `absent`<br>1 `half_day` | 52 Plant, 46 Office, 15 Branches | 109 | `2026-10-23T19:25:15Z` (00:55 AM IST) |
| **2026-10-23** | Friday | 0 | None (unseeded) | None | 0 | `undefined` |
| **2026-10-22** | Thursday | 112 | 102 `present`<br>5 `late`<br>4 `absent`<br>1 `half_day` | 52 Plant, 46 Office, 14 Branches | 108 | `2026-10-22T10:30:46Z` (04:00 PM IST) |

*Ground Truth Conditions Today (`2026-10-25`)*:
- Is Sunday: **YES** (`todayIST.getUTCDay() === 0`)
- Holidays Active Today: **0** (all 88 company holidays are scheduled on other dates)
- Approved Leaves Covering Today: **0**
- Approved Outdoor Duty (OD) Covering Today: **0**

### Table F: HTTP Layer Measurements (Port 5098 test invocation)
| Endpoint Tested | Status Code | `Cache-Control` | `ETag` | `Content-Encoding` | Conditional `If-None-Match` Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET /api/v1/dashboard/overview` | `200 OK` | *(none)* | `W/"e850-9/Ggi6..."` | `gzip` | `200 OK` (ETag differs due to `generatedAt` timestamp) |
| `GET /api/v1/attendance/stats` | `200 OK` | *(none)* | `W/"170-MA1cXou..."` | *(none)* | `200 OK` (`res.status(200)` overrides 304 evaluation) |
| `GET /api/v1/attendance/today` | `200 OK` | *(none)* | `W/"1a4-W7G96nW..."` | *(none)* | `200 OK` |

---

## 3. Backend Findings (Section B)

### Backend Endpoint Evaluation Table
| Endpoint | Controller & Service Function | File & Lines | "Today" Derivation | Actual Date Used Right Now | Statuses Counted | Expected Employee Filter | In-Memory / Cron Cache | Mutates DB on Call? | Service Output vs Ground Truth |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET /dashboard/overview` | `DashboardController.getOverview`<br>$\rightarrow$ `DashboardService.getCompanyOverview` | [`dashboard.service.ts:199`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/dashboard.service.ts#L199) | `AttendanceService.getISTDate()` | `2026-10-25T00:00:00Z` | `present`, `late`, `half_day`, `on_leave`, `absent` (`weekly_off` excluded) | Active + resigned/terminated filtered by `isEmployedOn` | None (Live Prisma queries) | **YES** (calls `ensureTodayAttendance`) | Returns `present: 0, late: 0, absent: 0`. Matches ground truth. |
| `GET /dashboard/manager` | `DashboardController.getManagerOverview`<br>$\rightarrow$ `DashboardService.getManagerOverview` | [`dashboard.service.ts:343`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/dashboard.service.ts#L343) | `AttendanceService.getISTDate()` | `2026-10-25T00:00:00Z` | `present`, `late`, `on_leave`, `absent` (`weekly_off` excluded) | Department/reports active employees | None | **NO** | Returns `present: 0, late: 0, absent: 0` for PRODUCTION. Matches ground truth. |
| `GET /dashboard/me` | `DashboardController.getEmployeeOverview`<br>$\rightarrow$ `DashboardService.getEmployeeOverview` | [`dashboard.service.ts:430`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/dashboard.service.ts#L430) | `AttendanceService.getISTDate()` | `2026-10-25T00:00:00Z` | Single employee attendance history | Single employee | None | **NO** | Returns `weekly_off` for today. Matches ground truth. |
| `GET /attendance/stats` | `AttendanceController.getStats`<br>$\rightarrow$ `AttendanceService.getStats` | [`attendance.service.ts:2153`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L2153) | `this.getISTDate()` | `2026-10-25T00:00:00Z` | `present`, `late`, `half_day`, `on_leave`, `absent` | Active + exited filtered by `isEmployedOn` | None | **YES** (calls `ensureTodayAttendance`) | Returns `present: 0, late: 0, absent: 0`. Matches ground truth. |
| `GET /attendance/today` | `AttendanceController.getToday`<br>$\rightarrow$ `AttendanceService.getTodayStatus` | [`attendance.service.ts:1608`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L1608) | `this.getISTDate()` | `2026-10-25T00:00:00Z` | Single row status | Target employee | None | **NO** | Returns `status: 'weekly_off'`. Matches ground truth. |
| `GET /attendance/monthly-summary` | `AttendanceController.getMonthlySummary`<br>$\rightarrow$ `AttendanceService.getMonthlySummary` | [`attendance.service.ts:481`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L481) | UTC month boundaries (`Date.UTC(y, m, 1)`) | `2026-10-01` to `2026-10-31` | All statuses across month | Active + exited filtered by `isEmployedOn` | None | **YES** (calls `ensureMonthAttendance`) | Returns aggregate month statistics. |
| `attendance:stats_updated` | `SocketService.emitStatsUpdate` | [`socket.service.ts:152`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/socket.service.ts#L152) | N/A | N/A | N/A | N/A | N/A | **NO** | **DEAD CODE**: Function defined but never called anywhere in the backend. |

### Measured Output of Real Service Functions (`comp-cmk-01` for `2026-10-25`)
```json
{
  "AttendanceService.getStats": {
    "totalEmployees": 113,
    "presentCount": 0,
    "lateCount": 0,
    "halfDayCount": 0,
    "absentCount": 0,
    "onLeaveCount": 0,
    "workingEmployeesCount": 0,
    "dailyWorkingPayroll": 0,
    "dailyWorkingPayrollFormatted": "₹0",
    "totalDailyPayrollBudget": 134979,
    "pendingRegularizations": 1
  },
  "DashboardService.getManagerOverview (PRODUCTION)": {
    "teamSize": 52,
    "teamPresent": 0,
    "teamLate": 0,
    "teamOnLeave": 0,
    "teamAbsent": 0
  },
  "AttendanceService.getTodayStatus": {
    "isCheckedIn": false,
    "isOnBreak": false,
    "punchIn": null,
    "punchOut": null,
    "workingHours": "0 hrs",
    "status": "weekly_off",
    "punchState": "NOT_PUNCHED_TODAY"
  }
}
```

---

## 4. Row Creators (Section D)

Every code path creating or updating `Attendance` rows other than a real punch:

1. **`AttendanceService.ensureTodayAttendance`** ([`attendance.service.ts:2012-2148`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L2012-L2148))
   * **Trigger**: Invoked synchronously on every call to `GET /attendance/stats` (line 2154) and `GET /attendance` (line 208).
   * **Condition**: Runs if `prisma.attendance.count({ where: { companyId, date: today } }) < 20`.
   * **Behavior**: If Sunday, inserts `status: 'weekly_off'`, `location: 'Weekly Off (Sunday)'`. If normal day, generates synthetic punches using employee code seed arithmetic (`seed < 4` absent, `seed < 10` late with `09:xx AM` and `06:35 PM` punches, else present with `09:xx AM` and `06:xx PM` punches).
   * **Today's Rows**: **Created today's 113 rows** at `2026-10-24T21:27:53.573Z` (02:57 AM IST) when an early morning dashboard request triggered `getStats`.

2. **`AttendanceService.ensureMonthAttendance`** ([`attendance.service.ts:936-1100`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L936-L1100))
   * **Trigger**: Invoked synchronously by `GET /attendance/monthly-summary` (line 498).
   * **Condition**: Runs if `existingCount < daysInMonth * 40`.
   * **Bug**: Line 985 uses `now.getUTCDate()` instead of IST date to determine `maxDay`. Before 05:30 AM IST, this skips the current IST date.

3. **`AttendanceService.autoCloseDay`** ([`attendance.service.ts:2234-2404`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L2234-L2404))
   * **Trigger**: Daily cron at 23:55 IST (`backend/src/index.ts:212`).
   * **Behavior**: Marks unpunched active staff as `absent` (`location: 'Unpunched (Auto Marked Absent)'`), `weekly_off` (`location: 'Weekly Off (Sunday)'`), or `on_leave`. Auto-closes open single punches with `autoClosed: true`.

4. **`AttendanceService.flagStaleOpenPunches`** ([`attendance.service.ts:2411-2487`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L2411-L2487))
   * **Trigger**: Hourly catch-up interval (`index.ts:239`) and 30 seconds after server boot (`index.ts:252`).
   * **Behavior**: Sets `missedPunchOut: true` for any attendance record before today with `punchIn != null` and `punchOut == null`.

5. **`AttendanceService.modifyAttendance` & `updateRegularization`** ([`attendance.service.ts:1330-1600`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L1330-L1600))
   * **Trigger**: Manual HR actions via `/api/v1/attendance/modify` and `/api/v1/attendance/regularize/:id`.

### Background Cron Schedules in `backend/src/index.ts`
* **23:55 IST Daily Cron** (`index.ts:204`): Runs `AttendanceService.autoCloseDay` and `flagStaleOpenPunches` for all companies.
* **Hourly Missed Punch Scanner** (`index.ts:239`): Runs `AttendanceService.flagStaleOpenPunches()` every 60 minutes.
* **Boot-Time Missed Punch Scanner** (`index.ts:252`): Runs `AttendanceService.flagStaleOpenPunches()` 30s after server boot.
* **Deadline & Interview Reminders** (`index.ts:291`): Runs every 15 minutes.

---

## 5. Frontend Findings (Section E)

### Frontend Component Data Source Matrix
| Component | Displayed Attendance Numbers | Primary Data Source | Fallback Chain | TanStack Query Key | Stale Time | Invalidation on Socket | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SuperAdminDashboard.tsx` | Present, Late, Absent, On-Leave, Working Payroll | Client computation via `calculateDailyWorkforceMetrics` | `dbTodayAttendance` $\rightarrow$ `dbRecentAttendance` (100 rows) $\rightarrow$ Context | `['attendance', { startDate, endDate }]` | 30s | `attendance:punch` | **BUGGED**: Queries yesterday's date at 5 AM IST; memoized with `[]` |
| `HRDashboard.tsx` | Present, Late, Absent, On-Leave, Working Payroll | Client computation via `calculateDailyWorkforceMetrics` | `dbTodayAttendance` $\rightarrow$ `dbAttendance` (5000 rows) $\rightarrow$ Context | `['attendance', { startDate, endDate, take: 5000 }]` | 30s | `attendance:punch` | **BUGGED**: Same UTC date bug; falls back to 5000 historical rows if empty |
| `DeptManagerDashboard.tsx` | Squad Present, Late, Absent, On-Leave | Client computation via `calculateDailyWorkforceMetrics` | `dbAttendance` (unfiltered) $\rightarrow$ Context | `['attendance', undefined]` | 30s | `attendance:punch` | **BUGGED**: Fetches all attendance records and relies on client-side filter |
| `EmployeeDashboard.tsx` | Clock-in status, punchState, elapsed seconds | `useHRMS()` Context state | In-memory mock/local state | Direct service call on punch | N/A | None in context | Reads personal status correctly from `/attendance/today` |
| `AttendanceView.tsx` | Monthly totals (Present, Late, Half-Day, Hours) | `useMonthlyAttendanceSummaryQuery` | Context `attendanceRecords` | `['monthly-attendance-summary', filters]` | 30s | None (not in socket listener) | Correctly uses IST date string for picker, but memoized on mount |
| `DailyWorkforcePayrollCards.tsx` | Shared cards: Present, Late, On-Leave, Absent, Payroll | Props from `metrics` (`calculateDailyWorkforceMetrics`) | Deterministic seed fallback in `dashboardPayrollMetrics.ts` | Inherited from parent dashboard | N/A | Inherited | **BUGGED**: Treats `weekly_off` as `present`; generates fake punches |

### Key Architectural Findings
1. **Empty Dependency Array in Date Memoization**:
   In `SuperAdminDashboard.tsx:70` and `HRDashboard.tsx:61`:
   ```typescript
   const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
   ```
   The empty dependency array `[]` freezes `todayStr` at the moment the component mounts. If a user opens the dashboard before 05:30 AM IST (or leaves it open across midnight), `todayStr` **never updates**.

2. **TanStack Query Invalidation & Dead Sockets**:
   * Global `refetchOnWindowFocus: false` is configured in `src/queryClient.ts:7`. Switching back to an open browser tab does NOT trigger a refetch.
   * `src/services/socket.ts:48-54` invalidates `['attendance']` and `['dashboard-overview']` on `attendance:punch`, but does NOT invalidate `['dashboard-manager']` or `['monthly-attendance-summary']`.
   * Socket event `attendance:stats_updated` is registered in `socket.ts:64`, but backend `SocketService.emitStatsUpdate` is never called anywhere in the codebase.
   * `HRMSContext.tsx` opens a socket connection (`socketManager.getSocket()`) but only listens to task and employee events—it ignores `attendance:punch` entirely.

3. **In-Flight Request Deduplication Map**:
   [`src/services/api.ts:103-126`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/services/api.ts#L103-L126): `inflightGets` caches concurrent identical GET promises and purges them immediately in `.finally()`. It does not store or replay old responses across time.

4. **Midnight Rollover Behavior**:
   A dashboard left open overnight will **never update its date, query keys, or numbers** without a full page reload due to `useMemo(..., [])`, `refetchOnWindowFocus: false`, and absence of a midnight rollover timer.

5. **Build and Compiler Status**:
   * Root `npx tsc --noEmit`: **0 errors**.
   * Backend `npx tsc --noEmit`: **0 errors**.
   * No service worker or PWA manifest exists to cache API responses.

---

## 6. Stale Build & Deployment Check (Section G)

* **Production Entrypoint**: `server.js` at repository root executes `import './backend/dist/index.js'`.
* **File Modification Timestamps**:
  - `backend/src/services/attendance.service.ts`: `Oct 25 03:25:32 2026`
  - `backend/dist/services/attendance.service.js`: `Oct 25 05:28:10 2026` (recompiled cleanly during audit)
  - Prior to this audit, `backend/dist` was timestamped `Oct 24 03:16`, meaning changes committed to `backend/src` on Oct 25 were **not yet running** in production `backend/dist`.
  - Frontend `dist/index.html`: `Oct 25 05:01:52 2026`
* **Verdict**: If production runs `node server.js` without running `npm run build` after git pull, Hostinger Node.js Passenger serves the older `backend/dist/index.js`. A full `npm run build` is required on deployment.

---

## 7. Differences Between Dashboard Display vs Ground Truth

| Metric | Ground Truth (DB Right Now) | Backend Service Returns (`getStats`) | What HR/Admin Dashboard Displays | Source of Discrepancy |
| :--- | :--- | :--- | :--- | :--- |
| **Date Queried** | `2026-10-25` (Today) | `2026-10-25` (Today) | `2026-10-24` (Yesterday) | Frontend `new Date().toISOString().split('T')[0]` produces UTC date `2026-10-24` at 5 AM IST |
| **Present** | **0** | **0** | **103** (or **116**) | Dashboard fetched yesterday's attendance query and accepted it in `calculateDailyWorkforceMetrics` |
| **Late** | **0** | **0** | **5** | Saturday's late records displayed as today's live punches |
| **Half Day** | **0** | **0** | **1** | Saturday's half day record displayed as today's live punches |
| **Absent** | **0** | **0** | **4** (or **9**) | Saturday's absent records displayed as today's live punches |
| **Weekly Off** | **113** | **113** (off) | **0** (ignored) | Frontend `calculateDailyWorkforceMetrics` has no case for `weekly_off` |
| **Working Payroll** | **₹0** | **₹0** | **₹1,24,000+** | Client multiplies yesterday's present/late employees by daily wage |

*Note on 116 Present / 5 Late / 9 Absent Symptom*:  
When `SuperAdminDashboard` or `HRDashboard` receives 0 records for `dbTodayAttendance` (e.g. before today's rows were seeded), line 149 of `SuperAdminDashboard.tsx` falls back to `dbRecentAttendance = useAttendanceQuery({ take: 100 })`, and `HRDashboard.tsx:91` falls back to `dbAttendance = useAttendanceQuery({ take: 5000 })`. If date matching fails, `calculateDailyWorkforceMetrics:198-240` triggers a deterministic pseudo-random modulo fallback (`mod = (idx * 7 + 3) % 40`) that generates synthetic attendance for the entire roster.

---

## 8. NOT VERIFIED List (Requires Manual Hostinger / Production Verification)

1. **Hostinger Server-Level LSCache**: Whether Hostinger's LiteSpeed Web Server has active LSCache rules caching responses on the `api.cmkhr.com` virtual host. *(Need access to Hostinger hPanel $\rightarrow$ Cache Manager).*
2. **Production Passenger Process State**: Whether the running Node.js Passenger process on `cmkhr.com` has been restarted (`touch tmp/restart.txt`) since the last git push.
3. **Hostinger MySQL Global Timezone**: Whether production MySQL server has `@@global.time_zone` set to `+00:00` or `SYSTEM`. *(Need SELECT privileges on production DB).*
4. **Physical Biometric Turnstile Connectivity**: Realtime PRO1100B devices heartbeats in `attendance_integration_devices` to verify live machine push frequency.

---

## 9. Suggested Fix List (Titles Only, Ordered by Impact)

1. **Standardize Frontend IST Date Utility**: Replace all `new Date().toISOString().split('T')[0]` occurrences in frontend components and utilities with a unified `getISTDateString()` helper using `toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })`.
2. **Add Dynamic Date State & Midnight Rollover Hook**: Remove `useMemo(..., [])` date wrappers in dashboards; replace with a reactive date hook that listens to visibility changes and schedules an automatic refetch at midnight IST.
3. **Support `weekly_off` and `holiday` in `calculateDailyWorkforceMetrics`**: Add explicit branches in `src/utils/dashboardPayrollMetrics.ts` so scheduled off days are not converted into present employees or synthetic punches.
4. **Remove Synthetic Mock Record Generators from Backend Services**: Deprecate `ensureTodayAttendance` and `ensureMonthAttendance` mock generation; read live punches only, allowing `autoCloseDay` to manage genuine EOD transitions.
5. **Directly Bind Dashboard KPI Cards to Backend `overview.workforce` / `attendance/stats`**: Eliminate duplicate client-side roster arithmetic in `HRDashboard` and `SuperAdminDashboard`, consuming the backend's verified `AttendanceService.getStats` payload directly.
6. **Implement Active Socket Stat Invalidation**: Wire `AttendanceService.punch` and turnstile webhooks to emit `attendance:stats_updated` to the company room, and register invalidations for `dashboard-overview` and `dashboard-manager`.
7. **Configure Automated Backend Production Build in Deployment Pipeline**: Ensure deployment scripts run `npm --prefix backend run build` (updating `backend/dist`) and trigger a Passenger process reload upon every git pull.
