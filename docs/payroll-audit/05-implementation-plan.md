# HRMS Payroll Remediation Implementation Plan

**Audit Date:** October 2026  
**Auditor:** Senior Payroll Systems Auditor & Software Engineer  
**Status:** PROPOSAL ONLY — Pending User Review & Approval before any execution  
**Rule:** No fixes will be implemented until this plan is explicitly approved.

---

## 1. Phased Remediation Roadmap

The plan is structured into 3 sequential phases ordered by business severity, legal compliance risk, and technical dependency:

```mermaid
gantt
    title Payroll Remediation Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Critical Wrong-Pay & Security
    Employer PF & Divisor Fixes (PAY-001, PAY-002)     :p1_1, 2026-10-15, 3d
    Loan Idempotency & Holiday Credit (PAY-003, PAY-004) :p1_2, after p1_1, 2d
    Security IDOR Access Controls (PAY-005, PAY-006)    :p1_3, 2026-10-15, 2d
    Data Correction Script for Past Months               :p1_4, after p1_2, 2d
    section Phase 2: Structural & Lifecycle Fixes
    Worker Daily Wages & Overtime (PAY-007, PAY-009)     :p2_1, after p1_4, 3d
    Joiners/Leavers & CTC Revisions (PAY-008, PAY-012)   :p2_2, after p2_1, 3d
    Attendance & Leave Overlap Guard (PAY-010, PAY-011)  :p2_3, after p2_2, 2d
    Regularization & Late Marks (PAY-013, PAY-014)       :p2_4, after p2_3, 2d
    Diwali Bonus & Negative Pay Guard (PAY-015, PAY-016) :p2_5, after p2_4, 2d
    section Phase 3: Hardening & Compliance Exports
    Statutory Slabs Alignment (PF/ESIC/PT/TDS)           :p3_1, after p2_5, 3d
    Audit Trail, Payslip Mocks & Locks (PAY-023 to 026)  :p3_2, after p3_1, 3d
    EPFO ECR, ESIC & PT Challan Exports                  :p3_3, after p3_2, 3d
```

---

## Phase 1: Critical Correctness & Security Fixes

**Objective:** Stop financial loss, cease unlawful wage cuts, protect confidential salary data from horizontal privilege escalation, and fix past distorted loan records.

### 1.1 Tasks & Scope
1. **Remove Employer PF from Employee Net Deductions (`PAY-001`):**
   - Update `payroll.service.ts`: exclude `employerPf` from `totalDeductions`.
   - Update `export.service.ts` and `PayrollView.tsx` to stop subtracting `employerPf` from Net Salary.
2. **Dynamic Calendar Days Divisor & Cap (`PAY-002`):**
   - Replace hardcoded `workingDays = 30` with dynamic `totalDaysInMonth`.
   - Replace `Math.min(30, ...)` with `Math.min(totalDaysInMonth, ...)`.
   - Compute `perDayWage = structure.grossSalary / totalDaysInMonth` (or company approved divisor, see Open Questions).
3. **Idempotent Loan Repayment Recovery (`PAY-003`):**
   - Check existing `LoanRepayment` for `(loanId, deductedMonth)` before creating a new record or updating `loan.balanceAmount`.
   - Prevent double-deduction on re-run.
4. **Credit Public Holidays in Duty Credits (`PAY-004`):**
   - Query `prisma.holiday` for the active month and branch.
   - Credit gazetted holidays falling on non-Sundays as paid duty credits.
5. **Enforce Strict RBAC on Salary Structure & Payslips (`PAY-005`, `PAY-006`):**
   - Attach `authorize(['super_admin', 'hr_manager'])` to `GET /payroll/structure/:employeeId`. If caller is `employee`, allow only if `req.params.employeeId === req.user.employee.id`.
   - In `PayrollController.getPayslips`, disallow regular employees from passing an arbitrary `employeeId` query parameter.

### 1.2 Files to Change
- `backend/src/services/payroll.service.ts`
- `backend/src/services/export.service.ts`
- `backend/src/controllers/payroll.controller.ts`
- `backend/src/routes/payroll.routes.ts`
- `src/components/dashboards/PayrollView.tsx`
- `src/utils/employeeExtendedData.ts`

### 1.3 DB Migrations
- Add unique compound constraint on `LoanRepayment`:
  ```prisma
  // backend/prisma/schema.prisma
  model LoanRepayment {
    // ...
    @@unique([loanId, deductedMonth])
  }
  ```

### 1.4 Data Correction Script for Historical Months (August & September 2026)
Create `backend/src/scripts/remediate_payroll_phase1.ts`:
- **Step 1: Backup Step:** Export current `payslips`, `loans`, and `loan_repayments` tables to JSON snapshot in `backend/backups/pre_phase1_payroll_backup_<timestamp>.json`.
- **Step 2: Dry-Run Mode:**
  - Detect duplicate `loan_repayments` records generated for the same month.
  - Calculate the exact amount over-deducted from loans and restore `loan.balanceAmount`.
  - Recalculate historical payslips without `employerPf` deduction; display diff (Old Net vs Correct Net).
- **Step 3: Execution Mode (with `--apply` flag):**
  - Delete duplicate loan repayment entries.
  - Restore correct loan balances.
  - Update historical payslips to correct `netSalary`.

### 1.5 Tests to Add
- Unit test in `backend/src/tests/payrollCalculation.test.ts`:
  - `test('Employer PF is not deducted from Net Salary')`
  - `test('February 28-day month produces zero LOP on full attendance')`
  - `test('31-day month correctly penalizes 1 absent day')`
  - `test('Re-running payroll 3 times does not duplicate loan repayments')`
  - `test('Regular employee cannot view colleague salary structure (HTTP 403)')`

### 1.6 Rollback Plan
- Git revert commits for Phase 1.
- Restore tables from JSON snapshot using restore helper script `backend/src/scripts/restore_payroll_backup.ts`.

### 1.7 Effort Estimate
- **Development & Verification:** 3 days.

---

## Phase 2: Structural, Lifecycle & Calculation Improvements

**Objective:** Support daily-wage workers, correct mid-month joiners/leavers, fix leave and regularization edge cases, and stop unauthorized bonus deductions.

### 2.1 Tasks & Scope
1. **Daily Wage Rate for Workers (`PAY-007`):**
   - Add `wageType: 'monthly' | 'daily'` and `dailyRate: Float?` to `SalaryStructure`.
   - Update `PayrollService` to compute worker wages as `dailyRate * payableDays`.
2. **CTC Revisions Integration (`PAY-008`):**
   - Query effective `SalaryRevision` by date range in `generateMonthlyPayroll`.
   - Stop `BulkCtcUploadService` from overwriting live `SalaryStructure` when mode is `next_month`.
3. **Overtime Pay Computation (`PAY-009`):**
   - Pull overtime minutes from `AttendanceService` into `PayrollService`.
   - Compute OT wage rate (2x hourly rate for factory workers under Factories Act, 1948).
4. **Fractional Leave & Overlap Deduplication (`PAY-010`, `PAY-011`):**
   - Increment `paidLeaveDays` by `l.days` (0.5 for half-day leave).
   - Unify daily status resolution to prevent double-counting on overlapping attendance and leave.
5. **Joiner & Leaver Proration (`PAY-012`):**
   - Add `exitDate: DateTime?` to `Employee`.
   - Prorate salary based on days between `joiningDate` (or start of month) and `exitDate` (or end of month).
6. **Regularization Integrity (`PAY-013`):**
   - Leave status as `absent` when regularization is submitted; only transition to `present` upon explicit HR approval.
7. **Late-Mark Policy Implementation (`PAY-014`):**
   - Integrate late mark thresholds (e.g. 3 late marks = 0.5 day LOP).
8. **Diwali Bonus Classification (`PAY-015`):**
   - Make Diwali bonus deduction an explicit voluntary scheme or employer accrual.
9. **Solvent Loan Recovery (`PAY-016`):**
   - Cap `loanEmi` to net disposable earnings; carry over deficit as loan arrear.

### 2.2 Files to Change
- `backend/prisma/schema.prisma`
- `backend/src/services/payroll.service.ts`
- `backend/src/services/bulkCtcUpload.service.ts`
- `backend/src/services/attendance.service.ts`
- `backend/src/services/leave.service.ts`
- `backend/src/services/employee.service.ts`
- `src/components/modals/EditCompensationModal.tsx`
- `src/components/modals/BulkCtcUploadModal.tsx`

### 2.3 DB Migrations
- Add fields to `schema.prisma`:
  ```prisma
  model SalaryStructure {
    // ...
    wageType     String   @default("monthly") @db.VarChar(20) // monthly, daily
    dailyRate    Float?   @default(0)
  }

  model Employee {
    // ...
    exitDate     DateTime? @db.Date
    noticePeriodDays Int?  @default(30)
  }
  ```

### 2.4 Effort Estimate
- **Development & Verification:** 5 days.

---

## Phase 3: Statutory Hardening, Audit Trail & Compliance Exports

**Objective:** Align statutory PF/ESIC/PT/TDS rules with government norms, seal audit trails, remove fictitious UI data, and provide compliance filing exports.

### 2.1 Tasks & Scope
1. **Configurable Statutory Ceilings (`PAY-017`, `PAY-018`, `PAY-019`, `PAY-020`):**
   - Support statutory ₹15,000 / ₹1,800 PF mode alongside actual basic mode.
   - Enforce ₹21,000 ESIC hard ceiling.
   - Implement state-wise PT schedules (Gujarat, Maharashtra with February ₹300 bump, Karnataka).
   - Document TDS slab estimator.
2. **Negative Leave Guard (`PAY-021`):**
   - Convert excess leave requests beyond accrued balance into unpaid leave (LOP).
3. **Open Single Punch Auto-Reconciliation (`PAY-022`):**
   - Add end-of-day reconciliation to convert forgotten out-punches to missing punch / half-day.
4. **Payroll Lock Enforcement (`PAY-023`, `PAY-026`):**
   - Block backdated attendance and leave modifications for months where `Payslip.status === 'paid'` unless explicit unlock workflow is run.
5. **Real Payslip Attendance Data (`PAY-024`):**
   - Replace synthetic hardcoded metrics (`weeklyOffDays: 5`, `presentDays = workingDays - unpaidDays - 6`) with verified attendance summary data.
6. **Salary Structure Audit Trail (`PAY-025`):**
   - Create `AuditLog` entry on every `updateSalaryStructure` call recording actor, timestamp, old values, and new values.
7. **Statutory Exports (`PAY-029`):**
   - Add EPFO ECR text format export (`#~#` delimiter).
   - Add ESIC monthly contribution return export.
   - Add Professional Tax Form 5 / PT-5 challan export.

### 2.2 Files to Change
- `backend/src/services/payrollConfig.service.ts`
- `backend/src/services/payroll.service.ts`
- `backend/src/services/export.service.ts`
- `backend/src/services/audit.service.ts`
- `backend/src/services/leave.service.ts`
- `backend/src/services/attendance.service.ts`

### 2.3 Effort Estimate
- **Development & Verification:** 4 days.

---

## 3. Ambiguous Business Rules & Open Questions for Management

Before proceeding to implementation, the following key policy choices require explicit business decisions. Recommended defaults are listed based on standard Indian corporate practice:

| # | Business Policy Area | Ambiguity in Current Code | Option A | Option B | Recommended Default | Rationale |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **Q1** | **Monthly Divisor Basis** | Code hardcodes 30 days divisor for all months, causing February and 31-day bugs. | **Calendar Days:** Divisor = actual days in month (28/29/30/31). Per-day rate varies slightly by month. | **26 Working Days:** Standard industrial practice (excluding 4 Sundays). Per-day rate = Gross / 26. | **Option A: Calendar Days (Actual Days in Month)** | Common standard for salaried white-collar & mixed workforce in India; guarantees that full attendance always pays exactly 100% of gross salary across all 12 months. |
| **Q2** | **Week-Off Sandwich Policy** | Code unconditionally pays Sundays even if Friday and Monday are absent. | **Sandwich Rule:** If employee is absent on both adjacent working days (e.g. Sat & Mon), intervening Sunday is treated as LOP. | **No Sandwich:** Sundays/Weekly offs are always paid regardless of adjacent absence. | **Option B: No Sandwich Policy (unless explicit factory rule requested)** | Standard corporate practice; easier for employee morale and avoids dispute over casual absences. If factory union requires sandwich, enable per worker category. |
| **Q3** | **Late Mark Penalty Policy** | Code awards 100% full pay for any number of late arrivals. | **3 Late Marks = 0.5 Day LOP:** Common Indian threshold. | **Grace Minutes Pool:** 60-120 minutes free late grace per month, thereafter per-minute or half-day deduction. | **Option A: 3 Late Marks = 0.5 Day LOP** (with approved `AttendancePermission` exempting the punch). | Balances punctuality discipline with operational flexibility. |
| **Q4** | **Diwali Bonus Deduction Legality** | Code deducts 8.33% Basic from monthly salary. | **Voluntary Savings Scheme:** Keep deduction, but obtain explicit employee opt-in and re-label on payslip as "Employee Festive Savings". | **Employer Accrual:** Stop deducting from employee salary; treat bonus as employer annual liability paid at Diwali. | **Option A: Re-label as "Voluntary Festive Savings Fund" with opt-in toggle** | If the business model relies on withholding to amass the festival payout, legal compliance requires explicit voluntary consent. |
| **Q5** | **PF Deduction Base on High Earners** | Code deducts fixed ₹3,000 on Basic >= ₹25,000. | **Statutory Cap:** 12% on ₹15,000 = ₹1,800/month cap. | **Actual Basic:** 12% on full basic salary (no cap). | **Confirm with Company CA / HR:** Recommended default is Statutory Cap (₹1,800) for worker grades, with option for actual basic. | Prevents non-standard ₹3,000 deduction that does not match standard EPFO challan receipts. |
