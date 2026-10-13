# Actual Business Rules Extracted from Code

**Audit Date:** October 2026  
**Auditor:** Senior Payroll Systems Auditor & Software Engineer  
**Scope:** Extraction of actual business logic currently running in HRMS code vs legal and standard payroll expectations.  
**Rule Status:** Cites exact `file:line`, hardcoded status, documentation status, and cross-module inconsistencies.

---

## 1. Summary Matrix of Business Rules As Implemented

| Domain / Concept | Code Implementation Rule | Exact Location (`file:line`) | Hardcoded? | Documented? | Inconsistent Across Modules? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Working Days Basis** | Hardcoded to **30 days** across all 12 calendar months (regardless of whether month has 28, 29, 30, or 31 days). | [`backend/src/services/payroll.service.ts:328`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L328)<br>[`backend/src/services/payroll.service.ts:450`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L450) | **YES** (`const workingDays = 30`) | Undocumented | **YES**: In [`payroll.service.ts:592-593`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L592-L593) defaults `workingDays` to `31`. |
| **Per-Day Salary Rate** | Calculated as `structure.grossSalary / 30`. Staff and workers alike are divided by 30 flat. | [`backend/src/services/payroll.service.ts:350`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L350) | **YES** (Divisor `30` is hardcoded) | Undocumented | **YES**: In UI fallback [`PayrollView.tsx:454`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/PayrollView.tsx#L454) divides by 30; in reports divisor is not explicitly applied. |
| **Duty Credits Formula** | `dutyCredits = presentDays + lateDays + (halfDays * 0.5) + paidLeaveDays + weeklyOffDays`. | [`backend/src/services/payroll.service.ts:337`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L337) | **YES** | Undocumented | **YES**: Public holidays are omitted completely from `dutyCredits`. |
| **Payable Days & LOP Days** | `payableDays = Math.max(0, Math.min(30, Math.round(dutyCredits)))`.<br>`unpaidDays = Math.max(0, 30 - payableDays)`.<br>`lopDeduction = Math.round(perDayWage * unpaidDays)`. | [`backend/src/services/payroll.service.ts:338-351`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L338-L351) | **YES** (`Math.min(30, ...)` hardcoded cap) | Undocumented | **YES**: In 31-day months, 1 absent day produces 0 LOP. In 28-day February, full attendance produces 2 days LOP! |
| **Weekly Offs (Sundays)** | Only Sundays are counted: `if (dt.getUTCDay() === 0) weeklyOffDays++`. Sundays are unconditionally added to `dutyCredits` regardless of whether adjacent days were present or absent. | [`backend/src/services/payroll.service.ts:205-209`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L205-L209) | **YES** (Sunday only; 2nd/4th Saturday or company weekly-off setting ignored) | Undocumented | **YES**: `EmployeeMaster.weeklyOff` (`schema.prisma:980`) is ignored by payroll engine. In `getPayslips` L594, weekly off is hardcoded to `5`. |
| **Public Holidays** | Public holidays from `Holiday` table are **completely omitted** from payroll calculations. If marked in attendance as status `'holiday'`, they receive **0 duty credit**. | [`backend/src/services/payroll.service.ts:310-313`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L310-L313) | **YES** (Excluded from query & logic) | Undocumented | **YES**: `HolidayService` defines 15 national/regional holidays, but payroll ignores them, penalizing employees as unpaid LOP in 30-day months. |
| **Half-Day Attendance** | Counts as `0.5` duty credit in payroll calculation. Converted from punch logs when productive minutes are between 120m and 269m (2h to 4.5h). | [`backend/src/services/payroll.service.ts:337`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L337)<br>[`backend/src/services/attendance.service.ts:944`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L944) | **YES** (Thresholds 120m, 270m hardcoded) | Undocumented | **NO** (Consistent between attendance service and payroll duty credit). |
| **Late Mark Penalties** | `late` punch status receives **100% full duty credit** (`presentDays + lateDays`). Zero monetary deduction or LOP penalty is applied for late punches, regardless of frequency. | [`backend/src/services/payroll.service.ts:311`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L311)<br>[`backend/src/services/payroll.service.ts:337`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L337) | **YES** (Full pay for late arrivals) | Undocumented | **YES**: Attendance module flags late arrivals with grace period rules (`facePunchRules.ts:27`), but payroll completely ignores the flag. |
| **Overtime (OT) Pay** | Hardcoded to **`₹0`** in payroll generation: `const overtimePay = 0`. | [`backend/src/services/payroll.service.ts:359`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L359) | **YES** (`const overtimePay = 0`) | Undocumented | **YES**: `AttendanceService` calculates `overtimeMinutes` (L137), but `PayrollService` discards it and pays ₹0. `reports.service.ts:512` offers an "Overtime Salary Report" that always shows ₹0. |
| **Leave -> Duty Credit** | Iterates approved `leaveRequest` records and increments `paidLeaveDays++` for every day where day is not Sunday. Half-day leave (`days = 0.5`) is counted as a full `1.0` day credit. Unpaid leave (LOP) is also credited as paid leave. | [`backend/src/services/payroll.service.ts:317-326`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L317-L326) | **YES** | Undocumented | **YES**: `LeaveBalance` is not checked during payroll; negative balances are ignored; half-day leaves overpay by 0.5 day. |
| **Employee PF Calculation** | If `basicSalary >= 25000`, fixed **`₹3,000`**. If `basicSalary < 25000`, **`12%`** of Basic. Or fixed amount from `pfValue` if `pfType === 'amount'`. | [`backend/src/services/payroll.service.ts:365-374`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L365-L374)<br>[`backend/src/services/payrollConfig.service.ts:74-82`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L74-L82) | **YES** (Hardcoded ₹25,000 threshold and ₹3,000 cap) | Undocumented | **YES**: Statutory EPF ceiling in India is ₹15,000 basic (₹1,800 cap). The code uses a non-statutory ₹25,000 / ₹3,000 rule. |
| **Employer PF Treatment** | If `basicSalary >= 25000`, fixed **`₹3,250`**. If `< 25000`, **`13%`** of Basic.<br>**CRITICAL:** Employer PF is **deducted from employee Net Take-Home Salary!** | [`backend/src/services/payroll.service.ts:377-387`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L377-L387)<br>[`backend/src/services/payroll.service.ts:423`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L423) | **YES** (Deducted from employee pay) | **YES** (Explicit code comment L422: *"Employer-side PF is cut from gross salary alongside employee PF"*) | **YES**: In `reports.service.ts:1594`, employer PF defaults to `12%` instead of `13%` or ₹3,250. |
| **ESIC Slabs & Ceiling** | Employee rate is `0.75%` of Gross Salary if `grossSalary <= 21000` or `structure.esicApplicable === true`. Employer ESIC is 0% (never calculated). | [`backend/src/services/payrollConfig.service.ts:102-109`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L102-L109)<br>[`backend/src/services/payroll.service.ts:389`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L389) | **YES** (Wage ceiling ₹21,000; employer side omitted) | Undocumented | **YES**: If `esicApplicable` is true on an employee earning ₹100,000, ESIC is deducted on full ₹100,000, violating statutory ceiling. |
| **Professional Tax (PT)** | Deducts flat **`₹200`** if `grossSalary >= 12000` (from `payrollConfig.service.ts:44`) or whatever `structure.ptAmount` specifies (default ₹200). | [`backend/src/services/payroll.service.ts:390`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L390)<br>[`backend/src/services/payrollConfig.service.ts:114-119`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L114-L119) | **YES** (Flat ₹200) | Undocumented | **YES**: State schedules (Gujarat, Maharashtra, Karnataka) are ignored. Gender exemptions and Maharashtra February ₹300 rule are ignored. |
| **TDS (Tax Deducted at Source)** | Deducts whatever static number is stored in `structure.tdsMonthly` (default `0`, or `gross > 75000 ? gross * 0.08 : 0`). | [`backend/src/services/payroll.service.ts:79`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L79)<br>[`backend/src/services/payroll.service.ts:391`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L391) | **YES** (Flat 8% heuristic for gross > ₹75k) | Undocumented | **YES**: No tax slab calculation (New Regime Sec 115BAC / Old Regime, Standard Deduction, 87A rebate). |
| **Diwali / Festive Bonus** | Forcibly **deducts 8.33% of Basic Salary** from the employee's monthly salary as a "Diwali Bonus Monthly Deduction" savings cut! | [`backend/src/services/payroll.service.ts:413-423`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L413-L423) | **YES** (Deducted from monthly earnings) | Undocumented | **YES**: Payment of Bonus Act mandates employer payout; deducting it from employee gross is non-compliant unless formalized as voluntary savings. |
| **Loan EMI Recovery** | Recovers `Math.min(activeLoan.monthlyEmi, activeLoan.balanceAmount)`. Updates loan balance inside payroll run. | [`backend/src/services/payroll.service.ts:406-409`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L406-L409)<br>[`backend/src/services/payroll.service.ts:472-495`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L472-L495) | **NO** | Undocumented | **CRITICAL IDEMPOTENCY BUG**: Re-running payroll decrements loan balance and inserts duplicate repayment records multiple times! |
| **Negative Net Pay** | `netSalary = Math.max(0, Math.round(totalEarnings - totalDeductions))`. Clamped to 0. | [`backend/src/services/payroll.service.ts:424`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L424) | **YES** (Clamped to 0) | Undocumented | **YES**: Unrecovered deductions vanish; loan is marked paid even if employee received ₹0 and deductions exceeded earnings! |
| **Rounding Policy** | Independent rounding via `Math.round()` on each component (PF, ER-PF, ESIC, LOP, Net). | [`backend/src/services/payroll.service.ts:351, 373, 386, 389, 424`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L351) | **YES** | Undocumented | **YES**: `totalEarnings - totalDeductions` can differ from `netSalary` by ±₹1 or ±₹2 due to multi-step rounding. |
| **Joiner / Leaver Proration** | `Employee.joiningDate` is **never checked**. Terminated employees are excluded (`status: 'active'`). No exit date exists on `Employee`. | [`backend/src/services/payroll.service.ts:195-196`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L195-L196) | **YES** | Undocumented | **YES**: Mid-month joiners receive 30 days full pay (if prospective) or heavy LOP (if attendance exists). Mid-month leavers get ₹0 if terminated. |
| **Staff vs Worker Differentiation** | Workers are **NOT paid on a daily wage rate**. All workers are assigned a monthly gross (default ₹26,000) and calculated identically to staff. | [`backend/src/services/payroll.service.ts:48-50`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L48-L50)<br>[`backend/prisma/schema.prisma:347-385`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma#L347-L385) | **YES** (Hardcoded default gross ₹26,000) | Undocumented | **YES**: `BulkCtcUploadService` parses `perDay` rate and `employeeType` (Worker/Staff), but `SalaryStructure` has no daily rate column and `PayrollService` ignores it! |
| **CTC Revision Effective Dates** | `SalaryRevision` table is **NEVER queried** by `PayrollService`. Only live `SalaryStructure` is read. Mid-month revisions are not prorated. | [`backend/src/services/payroll.service.ts:213-215`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L213-L215)<br>[`backend/src/services/bulkCtcUpload.service.ts:846-870`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/bulkCtcUpload.service.ts#L846-L870) | **YES** | Undocumented | **YES**: `BulkCtcUploadService` stores revisions with `effectiveFrom`, but immediately overwrites live `SalaryStructure`, polluting current payroll runs! |

---

## 2. In-Depth Rule Analysis

### 2.1. The 30-Day Divisor & Attendance Credit Mechanics
The engine operates on a strict 30-day denominator:
```typescript
// backend/src/services/payroll.service.ts:328-351
const workingDays = 30;
let payableDays = 30;
let unpaidDays = 0;

if (monthAttendances.length > 0 && !isFutureCycle) {
  const dutyCredits = presentDays + lateDays + (halfDays * 0.5) + paidLeaveDays + weeklyOffDays;
  payableDays = Math.max(0, Math.min(30, Math.round(dutyCredits)));
  unpaidDays = Math.max(0, 30 - payableDays);
} else {
  payableDays = 30;
  unpaidDays = 0;
}

const perDayWage = structure.grossSalary / 30;
const lopDeduction = Math.round(perDayWage * unpaidDays);
```
**Anomalies & Bugs identified:**
1. **The 31-Day Buffer Effect:** If month has 31 days (e.g. October), total potential duty credits = 26 worked + 5 Sundays = 31 days. Because `payableDays` is clamped to `Math.min(30, dutyCredits)`, an employee who takes 1 absent day achieves `25 + 5 = 30` duty credits, resulting in `payableDays = 30` and `unpaidDays = 0`. **An employee is absent for a full day but loses ₹0!**
2. **The 28-Day February Penalty:** In February (28 calendar days), an employee with 100% perfect attendance achieves `24 worked + 4 Sundays = 28` duty credits. `payableDays = Math.min(30, 28) = 28`. `unpaidDays = 30 - 28 = 2`! **Every single employee in the organization is penalized 2 days of LOP salary deduction for working the entire month of February!**
3. **Double Counting of Overlapping Leave and Attendance:** If an employee has both an attendance punch (`status = 'present'`) and an approved leave request on the same date, `presentDays++` and `paidLeaveDays++` both increment. That day yields 2.0 duty credits instead of 1.0.

### 2.2. Deduction of Employer PF from Employee Net Salary
In [`payroll.service.ts:423`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L423):
```typescript
const totalDeductions = pf + employerPf + esic + pt + tds + loanEmi + diwaliBonusDeduction + lopDeduction;
const netSalary = Math.max(0, Math.round(totalEarnings - totalDeductions));
```
And explicitly annotated in [`payroll.service.ts:422`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L422):
`// Net Salary (Employer-side PF is cut from gross salary alongside employee PF and other deductions)`
- Gross Salary is defined as `basicSalary + hra + conveyance + specialAllowance`.
- Then `employerPf` (₹3,250 or 13% of basic) is subtracted from Gross Salary alongside employee PF!
- Under Indian labor laws (Employees' Provident Funds and Miscellaneous Provisions Act, 1952, Section 6 and Section 12), employer contribution is an employer statutory obligation forming part of Cost to Company (CTC). It is illegal to deduct the employer's statutory PF contribution from the employee's gross wage to reduce take-home pay.

### 2.3. Loan Repayment Non-Idempotency
In [`payroll.service.ts:472-495`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L472-L495):
```typescript
if (loanEmi > 0 && activeLoan) {
  await tx.loanRepayment.create({
    data: {
      loanId: activeLoan.id,
      payslipId: payslip.id,
      amount: loanEmi,
      deductedMonth: formattedMonth,
    },
  });

  const newBalance = Math.max(0, activeLoan.balanceAmount - loanEmi);
  const newPaidMonths = activeLoan.paidMonths + 1;
  const newStatus = newBalance === 0 ? 'completed' : 'active';

  await tx.loan.update({
    where: { id: activeLoan.id },
    data: {
      balanceAmount: newBalance,
      totalPaid: activeLoan.totalPaid + loanEmi,
      paidMonths: newPaidMonths,
      status: newStatus,
    },
  });
}
```
If payroll generation is executed more than once for the same month (which happens frequently during preview, regularization, or re-run):
1. A new `loanRepayment` record is created for each run.
2. `balanceAmount` is decremented again.
3. `paidMonths` is incremented again.
4. If an admin runs payroll 3 times in a month, 3 months of loan repayments are wiped out from the employee's loan balance in a single monthly cycle.
