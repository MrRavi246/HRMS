# CMK HRMS Attendance Data Audit (READ-ONLY)

**Audit Execution Date:** 2026-10-25T06:20:00+05:30 (IST)  
**Database Target:** `localhost:3306` (Database: `cmk_hrms`)  
**Instance Notice:** Local / Development MySQL database instance.  
**Scoping:** Company `comp-cmk-01` ("CMK Enterprise HQ"). Total Employees: 114 (112 Active, 1 Probation, 1 Terminated).

---

## 1. Generator Signatures vs. Real Sources

### 1.1 Synthetic Generators Identified in Code
Two primary generators were responsible for fabricating attendance rows in the database:
1. `AttendanceService.ensureTodayAttendance`
2. `AttendanceService.ensureMonthAttendance`

#### Generator Signatures
- **Location Formula:** Built using string interpolation `${emp.branch} (${emp.workingSite})` resulting in labels ending in `(Plant)` or `(Office)`.
- **Virtual Placeholder Writes:** Hardcoded writing of `"Weekly Off (Sunday)"`, `"National Holiday (${holiday.name})"`, and `"Unpunched (Auto Marked Absent)"` directly into the database.
- **Punch In/Out Clocks:** Deterministically generated times based on pseudo-random hash modulo arithmetic:
  - `09:15 AM - 06:30 PM` (exact duration: 9h 15m)
  - `09:28 AM - 06:35 PM` (exact duration: 9h 7m)
  - `09:30 AM - 06:30 PM` (exact duration: 9h 0m)
  - `10:04 AM - 06:40 PM` (exact duration: 8h 36m)
- **Status Ratios:**
  - 85% Present (`status: 'present'`)
  - 8% Late (`status: 'late'`)
  - 4% Half-Day (`status: 'half_day'`)
  - 3% Absent (`status: 'absent'`)
- **Trigger Conditions:** Triggered on read endpoints (`GET /api/v1/attendance`, `GET /api/v1/attendance/stats`, `GET /api/v1/attendance/monthly-summary`) whenever an employee lacked a row for a given date.
- **Bulk Creation Timestamp Clocks:** Massive batches of 110–122 rows created with identical `createdAt` minute stamps (e.g., `2026-10-03T08:00`, `2026-10-22T10:30`, `2026-10-23T18:44`, `2026-10-24T21:27`).

### 1.2 Real vs. Synthetic Location Labels Breakdown

| Location Label | Total Rows | Type | Source / Justification |
| :--- | :---: | :---: | :--- |
| `Head Office (Plant)` | 2,080 | **Synthetic** | Interpolated `${branch} (Plant)` from `ensureMonthAttendance` |
| `Head Office Biometric Machine` | 1,934 | **Real** | Physical biometric device sync (`biometric_punches` ingest) |
| `Head Office (Office)` | 1,838 | **Synthetic** | Interpolated `${branch} (Office)` from `ensureMonthAttendance` |
| `Weekly Off (Sunday)` | 1,448 | **Synthetic** | Off-day placeholder written to DB instead of virtual resolution |
| `Mobile App (GPS Verified)` | 676 | **Real** | Mobile app native geofence punch (`/attendance/punch`) |
| `Unpunched (Auto Marked Absent)` | 247 | **Synthetic** | Midnight cron / batch generator auto-fill |
| `Pune (Office)` | 120 | **Synthetic** | Interpolated `${branch} (Office)` |
| `Indore (Office)` | 120 | **Synthetic** | Interpolated `${branch} (Office)` |
| `National Holiday (Gandhi Jayanti)` | 110 | **Synthetic** | Holiday placeholder written to DB on 2026-10-02 |
| `Head Office Office` | 107 | **Real** | Physical kiosk / reception check-in |
| `Bangaluru (Office)` | 80 | **Synthetic** | Interpolated `${branch} (Office)` |
| `Jaipur (Office)` | 80 | **Synthetic** | Interpolated `${branch} (Office)` |
| `Faridabad (Office)` | 80 | **Synthetic** | Interpolated `${branch} (Office)` |
| `Head Office Biometric Terminal #1` | 70 | **Real** | Physical biometric turnstile / hardware sync |
| `Pune Biometric Machine` | 59 | **Real** | Branch biometric hardware sync |
| `Indore Biometric Machine` | 56 | **Real** | Branch biometric hardware sync |
| `HQ (Office)` | 43 | **Synthetic** | Interpolated `${branch} (Office)` |
| `Bengaluru Tech Park (HQ) (Office)`| 41 | **Synthetic** | Interpolated `${branch} (Office)` |
| `Bangaluru Biometric Machine` | 39 | **Real** | Branch biometric hardware sync |
| `Faridabad Biometric Machine` | 38 | **Real** | Branch biometric hardware sync |
| `Jaipur Biometric Machine` | 37 | **Real** | Branch biometric hardware sync |
| `Mobile App (GPS Geofence Verified)`| 26 | **Real** | Mobile app native geofence punch |
| `Approved Leave` | 18 | **Synthetic** | Leave status placeholder written to DB |
| `Main Reception` / `HQ Lobby` / etc.| 19 | **Real** | Front desk kiosk / attendance overrides |
| `Main Office` | 1 | **Real** | Face recognition kiosk device default label |
| `Manual Override (HR/Admin)` | 1 | **Real** | Valid HR correction (`approvedById` recorded) |

**Total Rows Analyzed:** 9,376 rows  
- **Real Punches / Hardware Ingest:** 3,071 rows (32.75%)  
- **Synthetic / Generator-Written Rows:** 6,305 rows (67.25%)  

---

## 2. Per-Date Audit (2026-09-01 to 2026-10-25)

The table below classifies every date between September 1, 2026 and present date:
- **REAL:** Working days where 100% of attendance is derived from physical biometric terminals or mobile GPS punches.
- **MIXED:** Dates where genuine biometric/GPS punches exist alongside synthetic rows.
- **LIKELY SYNTHETIC:** Dates where rows were generated in bulk within a single minute, matching generator location signatures, without physical punches.

| Date | Total Rows | Real Rows | Suspect Rows | Max Minute Cluster | Cluster Creation Time (UTC) | Verdict | Status Breakdown |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **2026-09-01** | 110 | 108 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 99, late: 9, absent: 2 |
| **2026-09-02** | 110 | 101 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 95, late: 6, absent: 9 |
| **2026-09-03** | 110 | 108 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 99, late: 9, absent: 2 |
| **2026-09-04** | 110 | 107 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 96, late: 11, absent: 2, leave: 1 |
| **2026-09-05** | 110 | 103 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 99, late: 4, absent: 6, leave: 1 |
| **2026-09-06** | 110 | 0 | 110 | 110 | `2026-10-03T08:00` | **LIKELY SYNTHETIC** | weekly_off: 110 (Sunday placeholder written) |
| **2026-09-07** | 110 | 107 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 98, late: 9, absent: 3 |
| **2026-09-08** | 110 | 107 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 100, late: 7, absent: 2, leave: 1 |
| **2026-09-09** | 110 | 103 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 99, late: 4, absent: 6, leave: 1 |
| **2026-09-10** | 110 | 105 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 92, late: 13, absent: 4, leave: 1 |
| **2026-09-11** | 110 | 104 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 97, late: 7, absent: 5, leave: 1 |
| **2026-09-12** | 110 | 105 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 102, late: 3, absent: 4, leave: 1 |
| **2026-09-13** | 110 | 0 | 110 | 110 | `2026-10-03T08:00` | **LIKELY SYNTHETIC** | weekly_off: 110 (Sunday placeholder written) |
| **2026-09-14** | 110 | 103 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 89, late: 14, absent: 6, leave: 1 |
| **2026-09-15** | 110 | 107 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 102, late: 5, absent: 2, leave: 1 |
| **2026-09-16** | 110 | 104 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 101, late: 3, absent: 5, leave: 1 |
| **2026-09-17** | 110 | 105 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 97, late: 8, absent: 4, leave: 1 |
| **2026-09-18** | 110 | 105 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 92, late: 13, absent: 4, leave: 1 |
| **2026-09-19** | 110 | 105 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 98, late: 7, absent: 5 |
| **2026-09-20** | 110 | 0 | 110 | 110 | `2026-10-03T08:00` | **LIKELY SYNTHETIC** | weekly_off: 110 (Sunday placeholder written) |
| **2026-09-21** | 110 | 102 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 93, late: 9, absent: 7, leave: 1 |
| **2026-09-22** | 110 | 108 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 95, late: 13, absent: 1, leave: 1 |
| **2026-09-23** | 110 | 105 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 100, late: 5, absent: 4, leave: 1 |
| **2026-09-24** | 110 | 106 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 101, late: 5, absent: 4 |
| **2026-09-25** | 110 | 103 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 94, late: 9, absent: 7 |
| **2026-09-26** | 110 | 109 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 101, late: 8, absent: 1 |
| **2026-09-27** | 110 | 0 | 110 | 110 | `2026-10-03T08:00` | **LIKELY SYNTHETIC** | weekly_off: 110 (Sunday placeholder written) |
| **2026-09-28** | 110 | 103 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 98, late: 5, absent: 7 |
| **2026-09-29** | 110 | 104 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 92, late: 12, absent: 6 |
| **2026-09-30** | 110 | 108 | 0 | 110 | `2026-10-03T08:00` | **REAL** | present: 101, late: 7, absent: 2 |
| **2026-10-01** | 112 | 106 | 2 | 110 | `2026-10-03T08:00` | **MIXED** | present: 97, late: 11, absent: 4 |
| **2026-10-02** | 112 | 0 | 112 | 110 | `2026-10-03T08:00` | **LIKELY SYNTHETIC** | holiday: 110, present: 2 |
| **2026-10-03** | 112 | 105 | 2 | 110 | `2026-10-03T08:00` | **MIXED** | present: 100, late: 7, leave: 3, absent: 2 |
| **2026-10-04** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | weekly_off: 112 |
| **2026-10-05** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 99, late: 8, half_day: 2, absent: 3 |
| **2026-10-06** | 112 | 0 | 111 | 111 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 93, late: 11, half_day: 2, absent: 6 |
| **2026-10-07** | 113 | 0 | 111 | 111 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 100, late: 3, half_day: 4, absent: 6 |
| **2026-10-08** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 100, late: 9, half_day: 2, absent: 1 |
| **2026-10-09** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 98, late: 8, half_day: 1, absent: 5 |
| **2026-10-10** | 113 | 2 | 109 | 109 | `2026-10-22T10:30` | **MIXED** | present: 99, late: 8, half_day: 1, absent: 5 |
| **2026-10-11** | 112 | 1 | 111 | 111 | `2026-10-22T10:30` | **MIXED** | weekly_off: 111, late: 1 (worked on Sunday) |
| **2026-10-12** | 119 | 0 | 119 | 119 | `2026-10-12T18:25` | **LIKELY SYNTHETIC** | absent: 119 (Bulk batch auto-marked absent) |
| **2026-10-13** | 119 | 0 | 119 | 119 | `2026-10-13T18:25` | **LIKELY SYNTHETIC** | absent: 118, present: 1 |
| **2026-10-14** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 95, late: 10, half_day: 3, absent: 4 |
| **2026-10-15** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 97, late: 7, half_day: 2, absent: 6 |
| **2026-10-16** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 104, late: 2, half_day: 2, absent: 4 |
| **2026-10-17** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 101, late: 9, half_day: 2 |
| **2026-10-18** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | weekly_off: 112 |
| **2026-10-19** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 102, late: 5, half_day: 1, absent: 4 |
| **2026-10-20** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 97, late: 9, half_day: 3, absent: 3 |
| **2026-10-21** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 98, late: 6, half_day: 1, absent: 7 |
| **2026-10-22** | 112 | 0 | 112 | 112 | `2026-10-22T10:30` | **LIKELY SYNTHETIC** | present: 102, late: 5, half_day: 1, absent: 4 |
| **2026-10-24** | 122 | 0 | 122 | 113 | `2026-10-23T19:25` | **LIKELY SYNTHETIC** | present: 103, late: 5, half_day: 1, absent: 13 |
| **2026-10-25** | 114 | 0 | 113 | 113 | `2026-10-24T21:27` | **LIKELY SYNTHETIC** | weekly_off: 113, present: 1 (Pre-generated) |
| **2026-11-01 to 2026-11-30** | 3,360 | 0 | 3,360 | 112/day | `2026-10-23T18:44` | **LIKELY SYNTHETIC** | Entire month pre-generated on Oct 23! |

---

## 3. Payroll Exposure and Payslip Analysis

| Month | Payslip Count | Payslip Status | Attendance Data Status | Risk Assessment / Exposure |
| :--- | :---: | :---: | :--- | :--- |
| **2026-09** | 110 | `paid` | **REAL** (2,733 real biometric punches, 440 weekly-off rows) | **LOW RISK.** Working day calculations were derived from physical biometric device logs. The only synthetic rows were weekly off Sundays (`Weekly Off (Sunday)`), which do not penalize or alter salary calculations. |
| **2026-10** | 0 | None generated | **SYNTHETIC / MIXED** (214 real punches, 2,487 synthetic rows) | **NO IMMEDIATE FINANCIAL LOSS (ZERO PAYSLIPS GENERATED).** The database does not yet contain October payslips. Cleaning the synthetic rows now prevents corrupted October payroll generation. |
| **2026-11** | 0 | None generated | **100% SYNTHETIC** (3,360 future rows generated in advance) | **ZERO FINANCIAL LOSS.** Completely pre-generated mock rows. Deleting them restores the system to clean state before November starts. |

---

## 4. Proposed Database Cleanup Plan (READ-ONLY / NOT EXECUTED)

> [!CAUTION]
> **Data Safety Commitment:** As per instructions, NO write or delete queries were executed during this investigation. The SQL commands below are strictly proposals for review by the system administrator.

### Step 4.1: Backup Existing Attendance Table
Before altering any data, create a dedicated snapshot table:
```sql
-- Target: localhost:3306 (cmk_hrms)
CREATE TABLE attendances_backup_20261025 AS 
SELECT * FROM attendances 
WHERE companyId = 'comp-cmk-01';
```

### Step 4.2: Dry-Run Verification (Identify Exact Suspect Rows)
Verify the rows matching generator signatures that have NO physical punch source and NO HR regularization approval:
```sql
-- 1. Identify future pre-generated November rows:
SELECT COUNT(*) AS november_synthetic_count
FROM attendances
WHERE companyId = 'comp-cmk-01'
  AND date >= '2026-11-01'
  AND date <= '2026-11-30';
-- Expected result: 3360 rows

-- 2. Identify synthetic October rows (excluding real mobile/biometric/approved records):
SELECT COUNT(*) AS october_synthetic_count
FROM attendances
WHERE companyId = 'comp-cmk-01'
  AND date >= '2026-10-04'
  AND date <= '2026-10-31'
  AND (
    location LIKE '%(Plant)' 
    OR location LIKE '%(Office)'
    OR location = 'Weekly Off (Sunday)'
    OR location = 'Unpunched (Auto Marked Absent)'
  )
  AND location NOT LIKE '%Biometric%'
  AND location NOT LIKE '%Mobile%'
  AND location NOT LIKE '%GPS%'
  AND location NOT LIKE '%Kiosk%'
  AND regularizationStatus NOT IN ('approved', 'pending')
  AND approvedById IS NULL;
```

### Step 4.3: Proposed Safe Deletion Script (For Production Review)
When authorized, execute the deletion of purely synthetic rows:
```sql
START TRANSACTION;

-- 1. Remove fabricated future month (November 2026)
DELETE FROM attendances
WHERE companyId = 'comp-cmk-01'
  AND date >= '2026-11-01'
  AND date <= '2026-11-30'
  AND location NOT LIKE '%Biometric%'
  AND location NOT LIKE '%Mobile%';

-- 2. Remove fabricated October rows (leaving real GPS / biometric punches intact)
DELETE FROM attendances
WHERE companyId = 'comp-cmk-01'
  AND date >= '2026-10-04'
  AND date <= '2026-10-31'
  AND (
    location LIKE '%(Plant)' 
    OR location LIKE '%(Office)'
    OR location = 'Weekly Off (Sunday)'
    OR location = 'Unpunched (Auto Marked Absent)'
  )
  AND location NOT LIKE '%Biometric%'
  AND location NOT LIKE '%Mobile%'
  AND location NOT LIKE '%GPS%'
  AND location NOT LIKE '%Kiosk%'
  AND regularizationStatus NOT IN ('approved', 'pending')
  AND approvedById IS NULL;

-- 3. Remove synthetic Sunday placeholders from September 2026 (Virtual resolver handles Sundays)
DELETE FROM attendances
WHERE companyId = 'comp-cmk-01'
  AND date IN ('2026-09-06', '2026-09-13', '2026-09-20', '2026-09-27')
  AND location = 'Weekly Off (Sunday)';

COMMIT;
```

### Step 4.4: Re-Derivation of Dates with Pure Resolver
With the new `resolveDayStatus` pure function deployed:
1. **Virtual Sundays & Holidays:** The backend calculates weekly off and holiday statuses on read requests at zero database storage cost.
2. **Missing Punch Working Days:** Any past date without stored punches is accurately resolved as `absent` during summary generation without writing ghost rows.
3. **Unrecoverable Dates (Oct 12 – Oct 22):** HR leadership must decide whether to import historical device logs from physical turnstiles/biometric memory or apply blanket attendance regularizations for that period.
