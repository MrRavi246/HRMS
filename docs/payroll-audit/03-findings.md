# Comprehensive Payroll Audit Findings Report

**Audit Date:** October 2026  
**Auditor:** Senior Payroll Systems Auditor & Software Engineer  
**Scope:** Complete Codebase Audit across Categories A through G  
**Status:** Read-Only Audit (No modifications to code, schema, or data)

---

## Findings Summary Matrix

| ID | Title | Severity | Category | Location |
| :--- | :--- | :--- | :--- | :--- |
| **PAY-001** | Employer PF Deducted from Employee Net Take-Home Salary | **Critical** | Salary / Compliance | `payroll.service.ts:423`, `export.service.ts:209`, `PayrollView.tsx:358` |
| **PAY-002** | Flawed 30-Day Divisor: 28-Day February Penalty & 31-Day Month Free Absence | **Critical** | Attendance / Salary | `payroll.service.ts:328-351` |
| **PAY-003** | Loan Repayment Deduction Non-Idempotent (Multiplies deductions on re-run) | **Critical** | Run Integrity / Loans | `payroll.service.ts:472-495` |
| **PAY-004** | Public Holidays Excluded from Payroll (Treated as unpaid 0 duty credits) | **Critical** | Attendance / Salary | `payroll.service.ts:310-337` |
| **PAY-005** | IDOR Vulnerability: Any Employee Can View Full Salary & Banking Data of Any Colleague | **Critical** | Security | `payroll.routes.ts:23`, `payroll.controller.ts:110` |
| **PAY-006** | IDOR Vulnerability: Any Employee Can Fetch Any Colleague's Payslips via Query Param | **Critical** | Security | `payroll.controller.ts:10` |
| **PAY-007** | Workers Completely Lack Daily Wage Rate Calculation (All Paid on Monthly CTC) | **High** | Salary / Workforce | `payroll.service.ts:48-50`, `schema.prisma:347` |
| **PAY-008** | CTC Revisions Ignored by Payroll Engine & Future Uploads Overwrite Live Structure | **High** | Salary / Revisions | `payroll.service.ts:213`, `bulkCtcUpload.service.ts:848` |
| **PAY-009** | Overtime Pay Hardcoded to ₹0 in Payroll Generation | **High** | Attendance / Salary | `payroll.service.ts:359` |
| **PAY-010** | Half-Day Leave Counted as Full 1.0 Day Paid Duty Credit in Payroll Engine | **High** | Leave / Attendance | `payroll.service.ts:321-325` |
| **PAY-011** | Double-Counting Duty Credit on Overlapping Attendance and Leave Records | **High** | Leave / Attendance | `payroll.service.ts:337` |
| **PAY-012** | Mid-Month Joiners & Leavers Have No Proration (Missing `joiningDate` & `exitDate`) | **High** | Lifecycle | `payroll.service.ts:195-200`, `schema.prisma:124` |
| **PAY-013** | Regularization Security Bypass: Pending Requests Auto-Counted as Present | **High** | Attendance / Security | `attendance.service.ts:1022`, `payroll.service.ts:310` |
| **PAY-014** | Late Arrivals Receive 100% Full Duty Credit (Zero Late Mark Policy) | **High** | Attendance | `payroll.service.ts:311, 337` |
| **PAY-015** | Non-Compliant Forced Monthly Deduction of 8.33% Basic Salary for "Diwali Bonus" | **High** | Salary / Compliance | `payroll.service.ts:413-423` |
| **PAY-016** | Phantom Loan Recovery: Loans Marked Repaid on Zero / Negative Net Salary | **High** | Salary / Loans | `payroll.service.ts:424, 486-494` |
| **PAY-017** | Non-Statutory PF Wage Ceiling and Fixed ₹3,000 / ₹3,250 Caps | **Medium** | Compliance / PF | `payrollConfig.service.ts:36, 78, 86` |
| **PAY-018** | ESIC Statutory Ceiling Breach on Explicit High Earner Flags | **Medium** | Compliance / ESIC | `payrollConfig.service.ts:104` |
| **PAY-019** | Professional Tax State Schedules Ignored (Flat ₹200 Everywhere) | **Medium** | Compliance / PT | `payrollConfig.service.ts:43-44, 115` |
| **PAY-020** | Hardcoded Heuristic Flat 8% TDS Withholding Instead of Tax Slabs | **Medium** | Compliance / TDS | `payroll.service.ts:79, 391` |
| **PAY-021** | Negative Leave Balance Permitted with Zero LOP Conversion | **Medium** | Leave | `leave.service.ts:184` |
| **PAY-022** | Open Single Punches (Missing Check-Out) Treated as Full Day Present | **Medium** | Attendance | `attendance.service.ts:869`, `payroll.service.ts:310` |
| **PAY-023** | Post-Payroll Attendance & Leave Changes Allowed with No Lock or Recalculation | **Medium** | Run Integrity | `attendance.service.ts:1126`, `leave.service.ts:198` |
| **PAY-024** | Fictitious Hardcoded Attendance Metrics on Payslip API Response | **Medium** | Data Quality | `payroll.service.ts:590-598` |
| **PAY-025** | Salary Structure Updates Lack Audit Logging | **Medium** | Security / Audit | `payroll.controller.ts:122-135` |
| **PAY-026** | Disburse Action Can Overwrite Finalized 'Paid' Payslips | **Medium** | Run Integrity | `payroll.service.ts:286` |
| **PAY-027** | Employee Code Globally Unique Across All Tenants Instead of Company-Scoped | **Low** | Data Architecture | `schema.prisma:128` |
| **PAY-028** | Multi-Step Component vs Net Salary Rounding Off-by-One Mismatches | **Low** | Data Quality | `payroll.service.ts:351, 373, 424` |
| **PAY-029** | Complete Absence of Statutory EPFO ECR, ESIC Return, and PT Challan Exports | **Low** | Exports / Compliance | `export.service.ts:84-365` |

---

## Detailed Findings

---

### PAY-001: Employer PF Deducted from Employee Net Take-Home Salary

- **Severity:** **CRITICAL** (Incorrect Pay & Statutory Compliance Violation)
- **Category:** Salary Calculation / Statutory Compliance
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:422-424`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L422-L424) (`PayrollService.generateMonthlyPayroll`)
  - [`backend/src/services/export.service.ts:209-210, 344-345`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/export.service.ts#L209-L210) (`ExportService.exportPayrollRegisterCsv`, `exportNeftBatch`)
  - [`src/components/dashboards/PayrollView.tsx:355-372`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/PayrollView.tsx#L355-L372)
  - [`src/utils/employeeExtendedData.ts:296-298`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/utils/employeeExtendedData.ts#L296-L298)
  - Database Column: `payslips.employerPf`, `payslips.totalDeductions`, `payslips.netSalary`
- **What is Wrong:**
  The system computes Gross Salary as `basicSalary + hra + conveyance + specialAllowance`. Then, it includes `employerPf` (Employer Provident Fund contribution) in `totalDeductions` and deducts it from the employee's gross earnings to calculate net salary.
  Under the Employees' Provident Funds and Miscellaneous Provisions Act, 1952 (Section 6 and Section 12), the employer's PF contribution (3.67% EPF + 8.33% EPS) is a direct company cost forming part of CTC. It is **illegal to deduct employer PF from the employee's gross wage to reduce take-home pay**.
- **Worked Numeric Example:**
  - **Employee:** Basic = ₹30,000, HRA = ₹15,000, Special Allowance = ₹5,000. **Gross = ₹50,000**.
  - **Employee PF (12% capped):** ₹3,000.
  - **Employer PF:** ₹3,250.
  - **PT:** ₹200.
  - **Expected Net Salary:** Gross (₹50,000) - Employee PF (₹3,000) - PT (₹200) = **₹46,800**.
  - **Actual Net Salary Produced by Code:** Gross (₹50,000) - Employee PF (₹3,000) - **Employer PF (₹3,250)** - PT (₹200) = **₹43,550**.
  - **Difference:** The employee is underpaid by **₹3,250 every single month**.
- **Estimated Impact:** Every active employee enrolled in PF. Across 107 staff, this amounts to **₹250,000 to ₹340,000 per month** in unlawful wage deductions.
- **Root Cause:** A mistaken assumption that because employer PF is listed in a CTC breakdown, it should be subtracted from Gross Salary alongside employee statutory deductions.
- **Proposed Fix:** Remove `employerPf` from `totalDeductions` in `payroll.service.ts:423`. If CTC budgeting is desired, Gross Salary should be calculated from CTC by backing out Employer PF, but once Gross is established, only employee-side deductions must be subtracted.
- **How to Verify Fix:** Create test case with Gross ₹50,000, Basic ₹30,000; verify that `netSalary == 50000 - 3000 - 200 = 46800` and `employerPf == 3250` is recorded for reporting only, not deducted from net pay.

---

### PAY-002: Flawed 30-Day Divisor: 28-Day February Penalty & 31-Day Month Free Absence

- **Severity:** **CRITICAL** (Wrong Pay Calculation)
- **Category:** Attendance -> Payroll Linkage / Salary Formula
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:328-351`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L328-L351) (`PayrollService.generateMonthlyPayroll`)
- **What is Wrong:**
  The payroll engine uses a static `30` as both the monthly working days basis and the cap for duty credits:
  ```typescript
  const dutyCredits = presentDays + lateDays + (halfDays * 0.5) + paidLeaveDays + weeklyOffDays;
  payableDays = Math.max(0, Math.min(30, Math.round(dutyCredits)));
  unpaidDays = Math.max(0, 30 - payableDays);
  const perDayWage = structure.grossSalary / 30;
  const lopDeduction = Math.round(perDayWage * unpaidDays);
  ```
  1. **February Penalty:** In February (28 calendar days), an employee with 100% perfect attendance achieves 24 days present + 4 Sundays = 28 duty credits. `payableDays = Math.min(30, 28) = 28`. `unpaidDays = 30 - 28 = 2` days LOP. Every employee who worked every single day in February suffers 2 days of salary cut!
  2. **31-Day Free Absence:** In October (31 calendar days), an employee has 26 work days + 5 Sundays. If an employee takes 1 unapproved absence, their duty credits = 25 present + 5 Sundays = 30 days. `payableDays = Math.min(30, 30) = 30`. `unpaidDays = 0`. The employee loses ₹0 for an unauthorized absence!
- **Worked Numeric Example:**
  - **Employee:** Monthly Gross = ₹60,000 (`perDayWage = 60000 / 30 = ₹2,000`).
  - **Case 1 (February, 28 days, worked all 28 days):**
    - Expected LOP: ₹0. Expected Net: ₹60,000.
    - Code Actual LOP: `unpaidDays = 30 - 28 = 2 days` -> `lopDeduction = ₹4,000`.
    - **Employee loses ₹4,000 for perfect attendance.**
  - **Case 2 (October, 31 days, 1 day absent):**
    - Expected LOP: 1 day = ₹2,000.
    - Code Actual LOP: `dutyCredits = 25 + 5 = 30` -> `unpaidDays = 30 - 30 = 0` -> `lopDeduction = ₹0`.
    - **Employee receives ₹2,000 unearned salary.**
- **Estimated Impact:** 100% of workforce in February (2 days pay deducted from all staff) and 100% of staff in 31-day months (January, March, May, July, August, October, December).
- **Root Cause:** Hardcoding calendar cap and divisor to 30 instead of using actual days in the payroll month (`totalDaysInMonth`) or statutory working days divisor.
- **Proposed Fix:** Use dynamic `totalDaysInMonth` for the month being processed:
  `payableDays = Math.min(totalDaysInMonth, dutyCredits);`
  `unpaidDays = Math.max(0, totalDaysInMonth - payableDays);`
  `perDayWage = structure.grossSalary / totalDaysInMonth;` (or agreed company divisor 26/30 with explicit policy alignment).
- **How to Verify Fix:** Run payroll simulation for February 2026 (28 days, full attendance); verify `unpaidDays == 0` and `lopDeduction == 0`. Run simulation for October 2026 with 1 day absent; verify `unpaidDays == 1`.

---

### PAY-003: Loan Repayment Deduction Non-Idempotent (Multiplies Deductions on Re-Run)

- **Severity:** **CRITICAL** (Data Corruption & Financial Inaccuracy)
- **Category:** Payroll Run Integrity / Loans
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:472-495`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L472-L495) (`PayrollService.generateMonthlyPayroll`)
  - Tables: `loans`, `loan_repayments`
- **What is Wrong:**
  When `generateMonthlyPayroll` runs for an employee with an active loan:
  1. It creates a new `LoanRepayment` record:
     `await tx.loanRepayment.create({ loanId, payslipId, amount: loanEmi, deductedMonth })`
  2. It immediately updates the `Loan` record:
     `await tx.loan.update({ where: { id: activeLoan.id }, data: { balanceAmount: activeLoan.balanceAmount - loanEmi, paidMonths: activeLoan.paidMonths + 1 } })`
  When payroll is re-run (e.g. after attendance regularization, or during draft preview before final disbursement):
  The existing payslip is updated, **BUT the loan deduction block runs again unconditionally**. It inserts a second repayment record and reduces the loan balance a second time.
- **Worked Numeric Example:**
  - Loan Principal: ₹60,000. Monthly EMI: ₹10,000. Balance: ₹60,000.
  - Admin runs "Generate Payroll" on Oct 28th to review figures.
    - Loan balance becomes: ₹50,000. Paid months: 1.
  - Admin modifies an attendance record on Oct 29th and clicks "Generate Payroll" again.
    - Code inserts a second `LoanRepayment` for October!
    - Loan balance becomes: **₹40,000**. Paid months: 2.
  - Admin clicks "Disburse Now" on Oct 31st with `disburseNow: true`.
    - Code runs a third time!
    - Loan balance becomes: **₹30,000**. Paid months: 3.
  - **Employee had ₹10,000 deducted on their payslip, but their loan balance dropped by ₹30,000 in a single month! Company loses ₹20,000 in unrecovered loan principal.**
- **Estimated Impact:** Any employee with an active loan in any month where payroll was generated or regenerated more than once.
- **Root Cause:** Absence of idempotency check on `loanRepayment` for the same `(loanId, deductedMonth)`. The loan table is mutated directly during payroll calculation instead of reconciling existing monthly repayments.
- **Proposed Fix:**
  Before deducting loan EMI:
  Check if a repayment record already exists for `loanId` and `formattedMonth`.
  If it exists, do not decrement the loan balance again; reuse or adjust the existing repayment amount.
- **How to Verify Fix:** Create loan with balance ₹50,000, EMI ₹5,000. Run `generateMonthlyPayroll` 3 consecutive times for the same month. Verify that `loan.balanceAmount == 45000`, `loan.paidMonths == 1`, and exactly 1 `LoanRepayment` record exists for that month.

---

### PAY-004: Public Holidays Completely Excluded from Payroll (Treated as 0 Duty Credit)

- **Severity:** **CRITICAL** (Incorrect Pay / Labor Law Compliance)
- **Category:** Attendance -> Payroll Linkage
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:219-237, 310-337`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L219-L237) (`PayrollService.generateMonthlyPayroll`)
- **What is Wrong:**
  In `payroll.service.ts`, `prisma.holiday` is **never queried**.
  In the duty credits calculation:
  ```typescript
  for (const a of empAtts) {
    if (a.status === 'present') presentDays++;
    else if (a.status === 'late') lateDays++;
    else if (a.status === 'half_day') halfDays++;
  }
  const dutyCredits = presentDays + lateDays + (halfDays * 0.5) + paidLeaveDays + weeklyOffDays;
  ```
  If an employee has an attendance record with `status: 'holiday'`, or if no record is created because the office is closed on a national holiday (e.g. Republic Day, Independence Day, Gandhi Jayanti, Diwali):
  The holiday receives **0 duty credits**!
  In a 30-day month with 1 national holiday (e.g. November with Diwali, April with Ambedkar Jayanti):
  - Worked days: 21, Sundays: 4, Holiday: 1 (total days = 26).
  - `dutyCredits` = 21 + 4 = 25.
  - `payableDays` = 25. `unpaidDays = 30 - 25 = 5`!
  - But actual absence was 0! The holiday is treated as an unpaid absence, deducting 1 full day's wage from every employee in the company.
- **Worked Numeric Example:**
  - Month: April (30 days). National Holiday: Good Friday (Apr 3) and Ambedkar Jayanti (Apr 14).
  - Employee works every scheduled working day (22 days), 4 Sundays, 2 public holidays.
  - Expected Payable Days: 30 days. LOP: 0.
  - Code Actual Duty Credits: 22 present + 4 Sundays = 26 days.
  - `unpaidDays = 30 - 26 = 4 days LOP`!
  - **Employee loses 2 days of salary for national holidays.**
- **Estimated Impact:** All employees in months containing gazetted/national holidays falling on weekdays.
- **Root Cause:** Complete omission of `Holiday` entity and attendance records with `status === 'holiday'` from `PayrollService.generateMonthlyPayroll`.
- **Proposed Fix:**
  Query active holidays for the company and branch within the month:
  Include `holidayCount` in `dutyCredits`, or ensure attendance records marked `status: 'holiday'` are counted as `1.0` paid duty credit.
- **How to Verify Fix:** Seed a public holiday on April 14th; run payroll for April; verify that employees with zero absences receive 30 payable days and 0 LOP.

---

### PAY-005: IDOR Vulnerability: Any Employee Can View Full Salary & Banking Data of Any Colleague

- **Severity:** **CRITICAL** (Security & Confidentiality Breach)
- **Category:** Security / Authorization
- **Exact Location:**
  - [`backend/src/routes/payroll.routes.ts:23`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/payroll.routes.ts#L23)
  - [`backend/src/controllers/payroll.controller.ts:110-120`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/payroll.controller.ts#L110-L120) (`PayrollController.getSalaryStructure`)
- **What is Wrong:**
  Route definition:
  `router.get('/structure/:employeeId', PayrollController.getSalaryStructure);`
  Notice that line 23 does NOT have `authorize(['super_admin', 'hr_manager'])`! It only has `authenticate`.
  In `PayrollController.getSalaryStructure`:
  ```typescript
  static async getSalaryStructure(req: Request, res: Response) {
    const companyId = req.user!.companyId;
    const employeeId = req.params.employeeId;
    const structure = await PayrollService.getOrCreateSalaryStructure(companyId, employeeId);
    return sendSuccess(res, structure, 'Salary structure retrieved successfully');
  }
  ```
  There is **zero check** on whether `req.user.role === 'employee'` and whether the employee is querying their own structure!
  Any low-level employee or contractor can issue `GET /api/payroll/structure/<any_employee_id>` and retrieve the target's complete CTC, basic salary, HRA, PF values, bank account number, and IFSC code.
- **Worked Example:**
  - Regular staff member (User ID `user-emp-99`, role `'employee'`) logs into web portal.
  - Calls `GET /api/payroll/structure/emp-director-01`.
  - Endpoint returns HTTP 200 with JSON payload containing:
    `{ ctc: 3600000, grossSalary: 300000, basicSalary: 180000, bankName: "HDFC Bank", accountNumber: "4892841920", ifscCode: "HDFC0001294" }`.
- **Estimated Impact:** Entire company compensation privacy compromised. Violates data protection standards (DPDP Act, 2023).
- **Root Cause:** Missing RBAC authorization middleware and missing employee self-ownership check in controller.
- **Proposed Fix:**
  Add ownership validation:
  If `req.user.role === 'employee'`, enforce `req.params.employeeId === req.user.employee?.id`. Otherwise, allow only `super_admin` and `hr_manager`.
- **How to Verify Fix:** Issue `GET /api/payroll/structure/<other_emp_id>` using an employee token. Verify response is `403 Forbidden`.

---

### PAY-006: IDOR Vulnerability: Any Employee Can Fetch Any Colleague's Payslips via Query Param

- **Severity:** **CRITICAL** (Security & Confidentiality Breach)
- **Category:** Security / Authorization
- **Exact Location:**
  - [`backend/src/controllers/payroll.controller.ts:9-11`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/payroll.controller.ts#L9-L11) (`PayrollController.getPayslips`)
- **What is Wrong:**
  In `PayrollController.getPayslips`:
  ```typescript
  const target = (req.query.employeeId as string) || (req.user!.role === 'employee' ? req.user!.employee?.id || req.user!.id : undefined);
  ```
  Because `(req.query.employeeId as string)` is evaluated **first** with `||`:
  If an employee supplies `?employeeId=<target_employee_id>`, the query parameter overrides the role check!
  The controller passes `target` to `PayrollService.getPayslips`, returning the target employee's payslips and full compensation history.
- **Worked Example:**
  - Employee logs in and navigates to Payslips.
  - Modifies network request to: `GET /api/payroll/payslips?employeeId=emp-ceo-01`.
  - Server returns CEO's entire payslip history.
- **Estimated Impact:** Complete horizontal privilege escalation on all workforce payslips.
- **Root Cause:** Flawed fallback order: prioritizing untrusted user input `req.query.employeeId` over the authenticated token role check.
- **Proposed Fix:**
  If `req.user.role === 'employee'`, strictly enforce `employeeId = req.user.employee?.id`, completely ignoring any `req.query.employeeId` supplied in the request.
- **How to Verify Fix:** As an employee, call `GET /api/payroll/payslips?employeeId=<another_id>`. Verify that the server either returns only the caller's payslips or responds with `403 Forbidden`.

---

### PAY-007: Workers Completely Lack Daily Wage Rate Calculation (All Paid on Monthly CTC)

- **Severity:** **HIGH** (Wrong Pay Structure)
- **Category:** Salary Calculation / Workforce Typology
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:48-50, 350`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L48-L50) (`PayrollService.getDefaultSalaryForDesignation`, `generateMonthlyPayroll`)
  - [`backend/prisma/schema.prisma:347-385`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma#L347-L385) (`SalaryStructure` model)
- **What is Wrong:**
  In manufacturing plants, factory workers are compensated on a per-day rate (e.g. ₹500 - ₹900 per day worked).
  In `schema.prisma`, `SalaryStructure` has **no daily rate column**.
  In `payroll.service.ts:48-50`:
  `else if (des.includes('OPERATOR') || des.includes('WORKER') || des.includes('HELPER')) gross = 26000;`
  It treats workers identically to salaried monthly staff!
  Even though `BulkCtcUploadService` parses `perDay` from the upload spreadsheet (`bulkCtcUpload.service.ts:26, 222-229`), this value is discarded and never stored in `SalaryStructure`.
  In `PayrollService.generateMonthlyPayroll:350`:
  `const perDayWage = structure.grossSalary / 30;`
  `totalEarnings = grossSalary;`
  `lopDeduction = perDayWage * unpaidDays;`
  Workers are paid a full monthly gross minus LOP, rather than `perDayRate * presentDays`.
- **Worked Numeric Example:**
  - A factory worker is contracted at ₹700 per day.
  - In a 30-day month, worker works 15 days.
  - Correct Wage: 15 days * ₹700 = **₹10,500**.
  - Code Actual: Assigned monthly gross ₹26,000. `perDayWage = 26000 / 30 = ₹866.67`. Unpaid = 15. LOP = ₹13,000. Gross earnings = ₹26,000 - ₹13,000 = **₹13,000**.
  - Worker is overpaid by ₹2,500 due to mismatched divisor and wrong base.
- **Estimated Impact:** All factory/plant worker categories (Operators, Helpers, Welders, Technicians).
- **Root Cause:** Architectural gap: `SalaryStructure` only supports monthly salaried structures; missing `wageType: 'monthly' | 'daily'` and `perDayRate`.
- **Proposed Fix:** Add `wageType` (`monthly` vs `daily`) and `dailyRate` to `SalaryStructure`. In `PayrollService.generateMonthlyPayroll`, branch calculation: for daily wage workers, `grossSalary = dailyRate * payableDays`.
- **How to Verify Fix:** Test a worker employee with `dailyRate = 700` and 15 payable days. Verify gross earnings equal ₹10,500.

---

### PAY-008: CTC Revisions Ignored by Payroll Engine & Future Uploads Overwrite Live Structure

- **Severity:** **HIGH** (Wrong Pay & Data Corruption)
- **Category:** Salary Calculation / Salary Revisions
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:213-215, 272`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L213-L215) (`PayrollService.generateMonthlyPayroll`)
  - [`backend/src/services/bulkCtcUpload.service.ts:846-870`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/bulkCtcUpload.service.ts#L846-L870) (`BulkCtcUploadService.applyBulkUpload`)
- **What is Wrong:**
  1. `PayrollService.generateMonthlyPayroll` queries `prisma.salaryStructure` directly:
     `prisma.salaryStructure.findMany({ where: { companyId, employeeId: { in: empIds } } })`
     It **never queries `SalaryRevision`**!
     If an employee had a salary revision effective mid-month (e.g. October 15th), or if a revision was scheduled for a future month, `PayrollService` ignores revision dates and simply uses whatever static values are in `SalaryStructure`.
  2. When an HR manager uploads a bulk CTC revision for **`next_month`** (e.g. November increment uploaded on October 25th):
     In `bulkCtcUpload.service.ts:848-870`, the service correctly creates a `SalaryRevision` with `effectiveFrom = Nov 1`.
     **BUT then it immediately executes:**
     `await tx.salaryStructure.upsert({ where: { employeeId }, update: { ... new values ... } })`
     It immediately overwrites the live `SalaryStructure` in October!
     When October payroll is generated on October 31st, it uses the November revised CTC!
- **Worked Numeric Example:**
  - Current October CTC: ₹50,000. Increment from November 1: ₹70,000.
  - HR uploads increment file on Oct 25 selecting mode "Next Month".
  - Code immediately updates `SalaryStructure.grossSalary` to ₹70,000.
  - HR runs October payroll on Oct 31.
  - **Employee receives ₹70,000 in October instead of ₹50,000 (premature payout by 1 month).**
- **Estimated Impact:** Any employee whose salary is revised in advance or mid-month.
- **Root Cause:** Decoupling of `SalaryRevision` and `SalaryStructure`: `SalaryRevision` is treated as a log, while `SalaryStructure` is treated as the single source of truth and is overwritten prematurely.
- **Proposed Fix:**
  `PayrollService.generateMonthlyPayroll` must resolve the effective salary revision active for the payroll cycle `(effectiveFrom <= endOfMonth AND (effectiveTo IS NULL OR effectiveTo >= startOfMonth))`. Prorate if revision date falls mid-month. Do not overwrite `SalaryStructure` with future revisions until the effective date arrives.
- **How to Verify Fix:** Upload CTC increment for employee with effective date Nov 1. Generate October payroll. Verify October payslip uses previous salary. Generate November payroll; verify November payslip uses revised salary.

---

### PAY-009: Overtime Pay Hardcoded to ₹0 in Payroll Generation

- **Severity:** **HIGH** (Underpayment / Statutory Non-Compliance)
- **Category:** Attendance -> Payroll Linkage / Overtime
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:359`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L359) (`PayrollService.generateMonthlyPayroll`)
  - [`backend/src/services/attendance.service.ts:137, 352-353`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L137) (`AttendanceService.calculateWorkingDuration`)
- **What is Wrong:**
  In `attendance.service.ts:137`, the system tracks working hours and computes overtime:
  `const overtimeMinutes = Math.max(0, diffMinutes - standardWorkMinutes);`
  However, in `payroll.service.ts:359`:
  ```typescript
  const overtimePay = 0;
  const totalEarnings = grossSalary + overtimePay + diwaliBonusPayout;
  ```
  Overtime pay is hardcoded to `0`!
  Under Section 59 of the Factories Act, 1948, overtime work in excess of 9 hours/day or 48 hours/week must be compensated at **double the ordinary rate of wages** (2x per-hour wage).
  The HRMS attendance system accurately logs overtime, but the payroll engine silently drops it to ₹0.
- **Worked Numeric Example:**
  - A plant operator works 30 hours of overtime in a month.
  - Monthly Basic = ₹15,000, Gross = ₹26,000. Normal hourly wage = ₹26,000 / (26 * 8) = ₹125/hr. Overtime rate (2x) = ₹250/hr.
  - Statutory Overtime Due: 30 hrs * ₹250 = **₹7,500**.
  - Code Actual Payout: **₹0**.
  - **Employee is shortchanged by ₹7,500.**
- **Estimated Impact:** Plant workers and overtime-eligible staff.
- **Root Cause:** Incomplete integration between attendance overtime accumulator and payroll generation engine.
- **Proposed Fix:**
  Sum monthly overtime minutes per employee from approved attendance logs.
  Calculate OT wage rate: `(grossSalary / (workingDays * shiftHours)) * 2.0 * (otMinutes / 60)` for workers, or company OT rate. Populate `payslip.overtimePay`.
- **How to Verify Fix:** Seed 10 hours of verified overtime in attendance for an employee; run payroll; verify `payslip.overtimePay > 0` matching the statutory formula.

---

### PAY-010: Half-Day Leave Counted as Full 1.0 Day Paid Duty Credit in Payroll Engine

- **Severity:** **HIGH** (Overpayment / Leave Leakage)
- **Category:** Leave -> Payroll Linkage
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:317-326`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L317-L326) (`PayrollService.generateMonthlyPayroll`)
- **What is Wrong:**
  When `payroll.service.ts` counts paid leave days:
  ```typescript
  let paidLeaveDays = 0;
  for (const l of empLeaves) {
    const cur = new Date(Math.max(new Date(l.startDate).getTime(), startOfMonth.getTime()));
    const end = new Date(Math.min(new Date(l.endDate).getTime(), endOfMonth.getTime()));
    while (cur <= end) {
      if (cur.getUTCDay() !== 0) {
        paidLeaveDays++;
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }
  ```
  Notice that it increments `paidLeaveDays++` by **1 full day** for every calendar day in the leave date range!
  If an employee takes a **half-day leave** (`days: 0.5`, `startDate = 2026-10-15`, `endDate = 2026-10-15`), the loop runs once and adds `1.0` to `paidLeaveDays`!
  If the employee also worked half-day in the office (`status = 'half_day'`), then:
  - `halfDays * 0.5` = 0.5.
  - `paidLeaveDays` = 1.0.
  - Total duty credits for that single day = **1.5 days!**
  The employee gets 1.5 days of salary credit for 1 calendar day!
- **Worked Numeric Example:**
  - Employee has 1 half-day leave and works half-day.
  - Duty credit added: 0.5 (attendance) + 1.0 (leave) = 1.5 days.
  - The company pays 150% salary for that day.
- **Estimated Impact:** Any employee taking half-day leaves.
- **Root Cause:** Hardcoded `paidLeaveDays++` integer increment instead of adding fractional `l.days`.
- **Proposed Fix:**
  If `l.days < 1.0`, add `l.days` directly (e.g. `paidLeaveDays += l.days`) rather than stepping calendar days by 1.
- **How to Verify Fix:** Submit half-day leave (0.5 days); run payroll; verify that `paidLeaveDays` increments by 0.5, not 1.0.

---

### PAY-011: Double-Counting Duty Credit on Overlapping Attendance and Leave Records

- **Severity:** **HIGH** (Overpayment)
- **Category:** Attendance & Leave -> Payroll Linkage
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:337`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L337) (`PayrollService.generateMonthlyPayroll`)
- **What is Wrong:**
  In `payroll.service.ts`:
  `presentDays` is computed by iterating `monthAttendances`.
  `paidLeaveDays` is computed by iterating `monthLeaves`.
  Then:
  `const dutyCredits = presentDays + lateDays + (halfDays * 0.5) + paidLeaveDays + weeklyOffDays;`
  If an employee applied for leave, had it approved, but then came to office and punched in (or was regularized as present):
  Both `presentDays` and `paidLeaveDays` increment for that same date!
  There is **no date-level deduplication** between attendance records and leave records.
- **Worked Numeric Example:**
  - Employee takes approved leave on Monday Oct 12, but also punches in.
  - `presentDays` increments by 1.
  - `paidLeaveDays` increments by 1.
  - Duty credits = 2.0 for Monday Oct 12.
- **Estimated Impact:** Any occurrence where an employee cancels leave informally or punches on an approved leave day.
- **Root Cause:** Aggregating duty credits as independent sums rather than constructing a unified daily status map (`date -> status`).
- **Proposed Fix:** Build a date-indexed calendar map for each employee (`Map<dateStr, DayCredit>`). For each date, resolve exactly one primary status according to priority: `Present > Half-Day > Paid Leave > Holiday > Weekly Off > Absent`.
- **How to Verify Fix:** Create attendance record with `status: present` and an approved leave request on the same date. Run payroll. Verify that total duty credit for that day is exactly 1.0.

---

### PAY-012: Mid-Month Joiners & Leavers Have No Proration (Missing `joiningDate` & `exitDate`)

- **Severity:** **HIGH** (Incorrect Pay / Financial Risk)
- **Category:** Employee Lifecycle
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:195-200`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L195-L200) (`PayrollService.generateMonthlyPayroll`)
  - [`backend/prisma/schema.prisma:124-157`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma#L124-L157) (`Employee` model)
- **What is Wrong:**
  1. `joiningDate` is completely ignored in `payroll.service.ts`.
  2. `Employee` schema has no `exitDate` / `resignationDate` column.
  3. When an employee joins on October 25th:
     - If payroll is run in prospective mode (no punches yet), the code awards `payableDays = 30` (L346), paying a full month's salary for 6 days of employment!
     - If payroll is run after attendance exists, the 24 days prior to joining are marked as 24 days of LOP! The employee's payslip remarks say: *"24 day(s) LOP deduction applied"*—treating pre-employment days as disciplinary unpaid absences.
  4. When an employee resigns or is terminated mid-month (e.g. Oct 10th):
     - If their status is changed to `terminated`, `where: { status: 'active' }` (L196) excludes them completely! They get ₹0 pay for the 10 days they worked.
     - There is no Full & Final (F&F) settlement mechanism in the system.
- **Worked Numeric Example:**
  - New Hire joins on October 25th with Monthly Gross ₹60,000.
  - Expected Pay: 7 days worked / 31 * ₹60,000 = **₹13,548**.
  - Actual Pay if no punches: **₹60,000** (overpayment of ₹46,452).
  - Actual Pay with punches: 7 days credited, 23 days marked as LOP. Gross ₹60,000 - ₹46,000 LOP = ₹14,000, with 23 days LOP branded on payslip.
- **Estimated Impact:** 100% of new joiners and separated employees.
- **Root Cause:** Absence of lifecycle proration logic and lack of `exitDate` field on `Employee`.
- **Proposed Fix:**
  Add `exitDate` to `Employee`. In `payroll.service.ts`, calculate `activeEmploymentDaysInMonth`:
  If `joiningDate > startOfMonth`, effective start is `joiningDate`.
  If `exitDate < endOfMonth`, effective end is `exitDate`.
  Calculate proration factor: `workingDaysInEmployment / totalDaysInMonth`.
- **How to Verify Fix:** Test new joiner with joining date October 17th. Verify payable days do not exceed 15 days and pre-joining days are not reported as LOP absences.

---

### PAY-013: Regularization Security Bypass: Pending Requests Auto-Counted as Present

- **Severity:** **HIGH** (Fraud / Attendance Tampering Risk)
- **Category:** Attendance -> Payroll Linkage / Security
- **Exact Location:**
  - [`backend/src/services/attendance.service.ts:1015-1026`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L1015-L1026) (`AttendanceService.regularize`)
  - [`backend/src/services/payroll.service.ts:310`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L310) (`PayrollService.generateMonthlyPayroll`)
- **What is Wrong:**
  When an employee requests attendance regularization for a missing date where no record existed previously:
  ```typescript
  create: {
    status: 'present', // <-- Immediately marked present!
    regularizationStatus: 'pending',
    regularizationReason: payload.reason,
  }
  ```
  The record is created with `status: 'present'` and `regularizationStatus: 'pending'`.
  In `payroll.service.ts:310`:
  `if (a.status === 'present') presentDays++;`
  The payroll engine does **not** check whether `regularizationStatus === 'approved'`.
  An employee can regularize 10 absent days on the 29th of the month. Even if their manager has not reviewed or approved the requests, payroll counts all 10 days as fully present!
- **Worked Example:**
  - Employee is absent 5 days without notice.
  - On month-end, employee submits regularization for all 5 days with reason "Forgot to punch".
  - Requests remain in `pending` state awaiting HR review.
  - HR runs monthly payroll.
  - **Employee receives 100% full pay with 0 LOP deductions without any manager or HR approval.**
- **Estimated Impact:** Any employee regularizing absences prior to payroll generation.
- **Root Cause:** Eagerly setting `status = 'present'` on unapproved regularization records, combined with payroll not validating `regularizationStatus`.
- **Proposed Fix:**
  When regularization is submitted, set `status: 'absent'` (or keep previous status) and `regularizationStatus: 'pending'`. Only transition `status` to `'present'` when `updateRegularizationStatus` is called with `'approved'`.
  In `payroll.service.ts`, ignore unapproved regularization punch overrides.
- **How to Verify Fix:** Submit regularization for an absent date; leave status as `pending`; run payroll; verify that the date is NOT credited as present.

---

### PAY-014: Late Arrivals Receive 100% Full Duty Credit (Zero Late Mark Policy)

- **Severity:** **HIGH** (Policy Non-Enforcement / Productivity Leakage)
- **Category:** Attendance
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:311, 337`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L311) (`PayrollService.generateMonthlyPayroll`)
- **What is Wrong:**
  In `payroll.service.ts:337`:
  `const dutyCredits = presentDays + lateDays + (halfDays * 0.5) + paidLeaveDays + weeklyOffDays;`
  `lateDays` is added with a `1.0` multiplier—identical to `presentDays`!
  There is zero financial deduction, no late-coming threshold (e.g. 3 late marks = 0.5 day LOP deduction, which is standard in Indian corporate and manufacturing policy), and no integration with `AttendancePermission` (late coming passes).
  An employee arriving 45 minutes late every single day of the month receives 100% full pay with zero deductions.
- **Estimated Impact:** Workplace discipline and punctuality enforcement across all facilities.
- **Root Cause:** Absence of a configurable late-mark penalty rule in `PayrollConfigService` and `PayrollService`.
- **Proposed Fix:** Implement configurable late-mark policy:
  e.g., Every 3 late marks without approved `AttendancePermission` converts to 0.5 days of LOP deduction.
- **How to Verify Fix:** Test employee with 6 late marks in a month under a "3 late marks = 0.5 day LOP" rule. Verify that 1.0 day LOP deduction is applied.

---

### PAY-015: Non-Compliant Forced Monthly Deduction of 8.33% Basic Salary for "Diwali Bonus"

- **Severity:** **HIGH** (Compliance / Illegal Deduction Risk)
- **Category:** Salary Calculation / Statutory Compliance
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:413-423`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L413-L423) (`PayrollService.generateMonthlyPayroll`)
  - [`backend/src/services/payrollConfig.service.ts:124-130`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L124-L130)
- **What is Wrong:**
  The system deducts 8.33% of Basic Salary every month from the employee:
  `diwaliBonusDeduction = Math.round(basicSalary * 0.0833);`
  `totalDeductions += diwaliBonusDeduction;`
  Under the Payment of Bonus Act, 1965:
  Annual bonus (minimum 8.33% of basic/wages) is an **employer liability paid to the employee**. It is **not** a salary deduction cut from the employee's monthly pay!
  Under Section 7 of the Payment of Wages Act, 1936, employers are strictly prohibited from making unauthorized deductions from wages. Forcibly deducting an employee's own salary to fund their festival bonus is legally precarious unless supported by signed, written voluntary employee consents.
- **Worked Numeric Example:**
  - Basic Salary: ₹30,000.
  - Monthly deduction: 8.33% of ₹30,000 = **₹2,499/month**.
  - Annual salary withheld: **₹29,988/year**.
- **Estimated Impact:** All active employees with `diwaliBonusApplicable: true`.
- **Root Cause:** Conflating an employer statutory bonus obligation with an employee savings fund mechanism.
- **Proposed Fix:**
  Reclassify this deduction in the UI, employment contract, and payslip as "Voluntary Festive Savings Scheme" (with explicit opt-in flag in `SalaryStructure`), OR make Diwali Bonus an employer-funded accrual that does not reduce monthly net take-home salary.
- **How to Verify Fix:** Toggle `diwaliBonusApplicable: false` on employee; verify that zero bonus deduction is cut from monthly pay.

---

### PAY-016: Phantom Loan Recovery: Loans Marked Repaid on Zero / Negative Net Salary

- **Severity:** **HIGH** (Financial Inaccuracy / Company Loss)
- **Category:** Salary Calculation / Loans
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:406-409, 424, 486-494`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L406-L409) (`PayrollService.generateMonthlyPayroll`)
- **What is Wrong:**
  If an employee has low attendance (heavy LOP) or high deductions:
  `netSalary = Math.max(0, Math.round(totalEarnings - totalDeductions));`
  If `totalEarnings` is ₹5,000 and loan EMI is ₹10,000:
  `netSalary` clamps to ₹0.
  However, in lines 486-494:
  `activeLoan.balanceAmount = Math.max(0, activeLoan.balanceAmount - loanEmi);`
  The loan balance is decremented by the **full ₹10,000**, even though the employee had only ₹5,000 (or ₹0 after statutory PF/PT cuts) available!
  The company never actually recovered the EMI, but the loan management system records the loan as repaid and active balance as reduced!
- **Worked Numeric Example:**
  - Employee has ₹20,000 loan balance, ₹5,000 EMI.
  - Employee has 25 days LOP in October; net earnings available = ₹1,000.
  - Net Pay = ₹0.
  - System updates loan balance to ₹15,000 and marks October EMI paid.
  - **Company permanently loses ₹4,000 in unrecovered loan principal.**
- **Estimated Impact:** Any employee on leave without pay who holds an active loan.
- **Root Cause:** Updating loan repayment before determining whether disposable net earnings are sufficient to satisfy the EMI.
- **Proposed Fix:**
  Determine available net earnings after statutory deductions (PF, ESIC, PT, TDS).
  Cap `loanEmi` to `Math.min(activeLoan.monthlyEmi, availableEarnings)`.
  If available earnings are insufficient, defer or record partial recovery, carrying over the shortfall as a loan arrear.
- **How to Verify Fix:** Test employee with ₹1,000 gross earnings and ₹5,000 loan EMI; verify that loan balance is only decremented by recovered amount (₹1,000), not the full ₹5,000.

---

### PAY-017: Non-Statutory PF Wage Ceiling and Fixed ₹3,000 / ₹3,250 Caps

- **Severity:** **MEDIUM** (Statutory Inconsistency)
- **Category:** Statutory Compliance / PF
- **Exact Location:**
  - [`backend/src/services/payrollConfig.service.ts:36, 78, 86`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L36) (`PayrollConfigService`)
  - [`backend/src/services/payroll.service.ts:53, 68-72, 368, 382`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L53)
- **What is Wrong:**
  Under the Employees' Provident Fund Organisation (EPFO) statutory scheme:
  - Statutory wage ceiling is **₹15,000 per month** (Basic + DA).
  - Statutory monthly PF employee deduction cap is **₹1,800** (12% of ₹15,000).
  - Statutory monthly employer PF contribution cap is **₹1,800** (plus admin/EDLI charges ~₹75-150).
  The code implements a non-statutory rule:
  - If `basicSalary >= 25,000`: PF Employee = fixed **₹3,000**; Employer PF = fixed **₹3,250**.
  - If `basicSalary < 25,000`: PF Employee = 12% of Basic; Employer PF = 13% of Basic.
  If an employer chooses voluntary PF on higher wages, it is 12% of actual basic (not fixed ₹3,000). If standard statutory cap is intended, it is ₹1,800 on ₹15,000. The ₹25,000 / ₹3,000 rule matches neither EPFO statutory scheme nor standard voluntary PF practice.
- **Estimated Impact:** All PF-enrolled staff earning above ₹15,000 basic.
- **Root Cause:** Hardcoded custom rule in `PayrollConfigService` and `payroll.service.ts`.
- **Proposed Fix:** Provide configurable PF calculation modes in `PayrollConfigService`:
  1. `STATUTORY_CAP`: 12% capped at ₹1,800 (Basic ₹15,000).
  2. `ACTUAL_BASIC`: 12% on full basic salary without cap.
  3. `CUSTOM_AMOUNT`: Use exact employee-configured amount.
- **How to Verify Fix:** Verify against company HR policy whether CMK deducts on statutory cap (₹1,800) or actual basic.

---

### PAY-018: ESIC Statutory Ceiling Breach on Explicit High Earner Flags

- **Severity:** **MEDIUM** (Statutory Compliance / ESIC)
- **Category:** Statutory Compliance / ESIC
- **Exact Location:**
  - [`backend/src/services/payrollConfig.service.ts:104`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L104) (`PayrollConfigService.calculateESIC`)
- **What is Wrong:**
  Under the ESI Act, 1948, ESIC coverage applies only to employees whose gross wages do not exceed **₹21,000 per month**.
  In `payrollConfig.service.ts:104`:
  `const eligible = isApplicable || grossSalary <= this.config.esicGrossWageCeiling;`
  If an admin checks `esicApplicable: true` on an employee with Gross Salary = ₹80,000:
  The function computes `80,000 * 0.0075 = ₹600`.
  The employee is charged ₹600/month for an insurance scheme they are legally ineligible to participate in or claim benefits from under ESIC rules.
- **Proposed Fix:** Guard ESIC calculation with strict ceiling: if `grossSalary > esicGrossWageCeiling`, return 0 unless marked under specific disability coverage (ceiling ₹25,000).
- **How to Verify Fix:** Test employee with Gross ₹30,000 and `esicApplicable = true`. Verify that ESIC deduction is 0.

---

### PAY-019: Professional Tax State Schedules Ignored (Flat ₹200 Everywhere)

- **Severity:** **MEDIUM** (Statutory Compliance / PT)
- **Category:** Statutory Compliance / PT
- **Exact Location:**
  - [`backend/src/services/payrollConfig.service.ts:43-44, 114-119`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L43-L44) (`PayrollConfigService.calculatePT`)
  - [`backend/src/services/payroll.service.ts:390`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L390)
- **What is Wrong:**
  Professional Tax in India is governed by individual state legislation:
  - **Gujarat:** ₹0 below ₹12,000; ₹200 for ₹12,000 and above.
  - **Maharashtra:** ₹0 below ₹7,500 (men) / ₹25,000 (women); ₹175 between ₹7,500 and ₹10,000; ₹200 above ₹10,000; **₹300 in February**.
  - **Karnataka:** ₹0 below ₹25,000 (revised 2023); ₹200 for ₹25,000 and above.
  The code applies a flat ₹200 across all branches (Gujarat, Pune/Maharashtra, Bengaluru/Karnataka) without inspecting branch state, gender exemptions, or February bump.
- **Estimated Impact:** Female staff in Maharashtra and staff in Karnataka earning under ₹25,000 are incorrectly charged PT.
- **Proposed Fix:** Add state-based PT calculator table in `PayrollConfigService` matching branch location state.
- **How to Verify Fix:** Test female employee in Pune branch with Gross ₹20,000; verify PT is ₹0. Test employee in Maharashtra in February; verify PT is ₹300.

---

### PAY-020: Hardcoded Heuristic Flat 8% TDS Withholding Instead of Tax Slabs

- **Severity:** **MEDIUM** (Income Tax Compliance)
- **Category:** Statutory Compliance / TDS
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:79, 391`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L79) (`PayrollService`)
- **What is Wrong:**
  In `payroll.service.ts:79`:
  `tdsMonthly: gross > 75000 ? Math.round(gross * 0.08) : 0`
  Under the Income Tax Act, 1961 (Section 192), TDS on salaries must be computed based on estimated annual taxable income under Old vs New Tax Regime (Section 115BAC), considering standard deduction (₹75,000 for FY 2024-25 / 2025-26), Section 87A rebate (zero tax up to ₹7,00,000 / ₹7,75,000 net income), declarations under 80C/80D, and applicable surcharge/cess (4%).
  Deducting a flat 8% on gross exceeding ₹75,000 is an arbitrary heuristic that causes substantial over- or under-withholding.
- **Estimated Impact:** All staff earning above ₹75,000 monthly gross.
- **Proposed Fix:** Document that current TDS values in `SalaryStructure.tdsMonthly` are manual overrides. Implement an annual tax estimator or allow HR to upload monthly TDS schedules computed per Form 16 rules.

---

### PAY-021: Negative Leave Balance Permitted with Zero LOP Conversion

- **Severity:** **MEDIUM** (Leave Leakage)
- **Category:** Leave -> Payroll Linkage
- **Exact Location:**
  - [`backend/src/services/leave.service.ts:184`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/leave.service.ts#L184) (`LeaveService.updateStatus`)
- **What is Wrong:**
  When HR approves a leave request:
  `remaining: { decrement: existing.days }`
  The system decrements `remaining` balance even if `remaining < existing.days`, causing `LeaveBalance.remaining` to become negative (e.g. `-2.5` days).
  It does not convert the excess unaccrued leave days to unpaid leave (LOP).
  Because the leave request is approved, `PayrollService` treats all days as `paidLeaveDays`, granting full salary for leaves taken far beyond the employee's accrued quota.
- **Proposed Fix:**
  When approving leave:
  If `existing.days > balance.remaining`:
  Deduct remaining balance to 0, split excess days into `unpaid_leave` (LOP), and ensure those excess days are not credited as paid leave in payroll.

---

### PAY-022: Open Single Punches (Missing Check-Out) Treated as Full Day Present

- **Severity:** **MEDIUM** (Attendance Integrity)
- **Category:** Attendance
- **Exact Location:**
  - [`backend/src/services/attendance.service.ts:869-871`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L869-L871) (`AttendanceService.punch`)
  - [`backend/src/services/payroll.service.ts:310`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L310) (`PayrollService.generateMonthlyPayroll`)
- **What is Wrong:**
  When an employee punches in at 09:30 AM, `status` is set to `'present'` (or `'late'`) and `punchOut` is `null`.
  If the employee leaves at 10:00 AM without punching out:
  The record permanently retains `punchIn: "09:30 AM"`, `punchOut: null`, `status: "present"`.
  When payroll runs, `if (a.status === 'present') presentDays++` credits the entire 1.0 day of pay with zero penalty or flag for the missing out-punch.
- **Proposed Fix:**
  Add end-of-day auto-reconciliation job: any unclosed punch where shift has ended and no punchOut was logged within 6 hours should transition status to `'half_day'` or `'missing_punch'` pending regularization.

---

### PAY-023: Post-Payroll Attendance & Leave Changes Allowed with No Lock or Recalculation

- **Severity:** **MEDIUM** (Data Integrity & Discrepancies)
- **Category:** Run Integrity / Security
- **Exact Location:**
  - [`backend/src/services/attendance.service.ts:1126-1161`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L1126-L1161) (`AttendanceService.modifyAttendance`)
  - [`backend/src/services/leave.service.ts:198-255`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/leave.service.ts#L198-L255) (`LeaveService.updateStatus`)
- **What is Wrong:**
  `modifyAttendance` and `LeaveService.updateStatus` permit modifying attendance or approving leave for past dates without checking whether payroll for that month has already been locked or disbursed (`status: 'paid'`).
  If HR approves backdated leave or changes an attendance record for August 2026:
  The attendance table updates, but the August 2026 `Payslip` and NEFT records remain frozen with the old numbers.
  No warning or reconciliation alert is displayed to HR, creating permanent divergence between attendance registers and disbursed payroll.
- **Proposed Fix:** Check if a `Payslip` exists with `status: 'paid'` for the date being modified. If locked, block modification unless explicit "Unlock Payroll" or "Arrears Adjustment" is requested.

---

### PAY-024: Fictitious Hardcoded Attendance Metrics on Payslip API Response

- **Severity:** **MEDIUM** (Audit / Payslip Reliability)
- **Category:** Data Quality
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:589-598`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L589-L598) (`PayrollService.getPayslips`)
- **What is Wrong:**
  In `getPayslips`, the API response populates attendance and statutory fields with hardcoded mock constants:
  ```typescript
  uanNumber: p.employee.uanNumber || '102089703960',
  panNumber: p.employee.panNumber ? ('XXXXXX' + p.employee.panNumber.slice(-4)) : 'XXXXXX070G',
  paidDays: p.workingDays || 31,
  presentDays: (p.workingDays || 31) - (p.unpaidDays || 0) - 6 > 0 ? (p.workingDays || 31) - (p.unpaidDays || 0) - 6 : ((p.workingDays || 31) - (p.unpaidDays || 0)),
  weeklyOffDays: 5,
  paidOffDays: 1,
  lwpDays: p.unpaidDays || 0,
  plDays: 0,
  balPlDays: 5,
  ```
  `weeklyOffDays: 5`, `paidOffDays: 1`, `plDays: 0`, `balPlDays: 5` are completely synthetic!
  `presentDays` subtracts an arbitrary `6` days!
  When employees view their digital payslip or export it to PDF, the attendance days displayed on the payslip contradict their actual biometric logs.
- **Proposed Fix:** Read actual `presentDays`, `weeklyOffDays`, `holidayDays`, and leave balances directly from the stored `Payslip` remarks or monthly attendance summary register.

---

### PAY-025: Salary Structure Updates Lack Audit Logging

- **Severity:** **MEDIUM** (Security / Audit Trail)
- **Category:** Security / Audit Trail
- **Exact Location:**
  - [`backend/src/controllers/payroll.controller.ts:122-135`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/payroll.controller.ts#L122-L135) (`PayrollController.updateSalaryStructure`)
  - [`backend/src/services/payroll.service.ts:119-178`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L119-L178) (`PayrollService.updateSalaryStructure`)
- **What is Wrong:**
  While `AttendanceService.modifyAttendance` creates an `AuditLog` entry, `PayrollController.updateSalaryStructure` executes without recording any `AuditLog` entry.
  If an admin alters an employee's basic salary, bank account number, or IFSC code:
  There is **zero record** of who performed the modification, when it occurred, or what the previous values were.
- **Proposed Fix:** Insert `prisma.auditLog.create({ data: { companyId, userId, event: 'SALARY_STRUCTURE_MODIFIED', payload: { old, new } } })` inside `PayrollService.updateSalaryStructure`.

---

### PAY-026: Disburse Action Can Overwrite Finalized 'Paid' Payslips

- **Severity:** **MEDIUM** (Run Integrity / Immutability)
- **Category:** Payroll Run Integrity
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:286`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L286) (`PayrollService.generateMonthlyPayroll`)
- **What is Wrong:**
  ```typescript
  const existingSlip = payslipMap.get(emp.id);
  if (existingSlip && existingSlip.status === 'paid' && !disburseNow) {
    generatedPayslips.push(existingSlip);
    continue; // Respect immutability of finalized salary runs
  }
  ```
  If `disburseNow` is `true` (which frontend `PayrollView.tsx:137` passes by default on "Generate Payroll"):
  The condition evaluates to `false`, and the engine **overwrites previously finalized 'paid' payslips**, altering historical financial statements.
- **Proposed Fix:** Enforce absolute immutability: once `status === 'paid'`, payslips cannot be overwritten by `generateMonthlyPayroll` regardless of `disburseNow` flag, unless an explicit Super Admin "Unlock Payroll" workflow is executed.

---

### PAY-027: Employee Code Globally Unique Across All Tenants Instead of Company-Scoped

- **Severity:** **LOW** (Multi-Tenant Architecture)
- **Category:** Data Architecture
- **Exact Location:**
  - [`backend/prisma/schema.prisma:128`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma#L128) (`Employee` model)
- **What is Wrong:**
  `employeeCode String @unique @db.VarChar(50)`
  `employeeCode` has a global `@unique` constraint. In a multi-company or multi-tenant setup, two different companies cannot use standard code sequences like `EMP001` or `101`.
- **Proposed Fix:** Change `@unique` to compound index `@@unique([companyId, employeeCode])`.

---

### PAY-028: Multi-Step Component vs Net Salary Rounding Off-by-One Mismatches

- **Severity:** **LOW** (Accounting Precision)
- **Category:** Data Quality / Accounting
- **Exact Location:**
  - [`backend/src/services/payroll.service.ts:351, 373, 386, 389, 424`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L351)
- **What is Wrong:**
  `lopDeduction`, `pf`, `employerPf`, `esic`, `diwaliBonusDeduction`, and `netSalary` are rounded independently using `Math.round()`.
  Because multiple components undergo independent half-up rounding, `totalEarnings - totalDeductions` occasionally differs from `netSalary` by ±₹1 or ±₹2.
- **Proposed Fix:** Apply banker's rounding or derive `netSalary` strictly as `Math.round(totalEarnings) - Math.round(totalDeductions)`.

---

### PAY-029: Complete Absence of Statutory EPFO ECR, ESIC Return, and PT Challan Exports

- **Severity:** **LOW** (Reporting & Compliance Convenience)
- **Category:** Exports / Statutory Compliance
- **Exact Location:**
  - [`backend/src/services/export.service.ts:84-365`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/export.service.ts#L84-L365)
- **What is Wrong:**
  `ExportService` provides generic CSV exports and bank NEFT batch files.
  However, it lacks standard statutory filing exports required for monthly compliance:
  1. EPFO Electronic Challan cum Return (ECR text file format with `#~#` delimiter).
  2. ESIC Monthly Contribution Excel / CSV format.
  3. Professional Tax Monthly Challan (Form 5 / PT-5).
- **Proposed Fix:** Add export generators for EPFO ECR (`#~#` delimited string generator) and ESIC monthly contribution return formats.
