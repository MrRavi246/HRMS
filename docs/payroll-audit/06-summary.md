# Executive Summary: Payroll System Audit

**Audit Date:** October 2026  
**Auditor:** Senior Payroll Systems Auditor & Software Engineer  
**System Audited:** CMK HRMS (React / Node.js / Express / Prisma / MySQL)  
**Status:** Read-Only Audit Phase Complete. Zero modifications executed. Pending Management Approval.

---

## 1. Audit Scorecard & Issue Distribution

| Severity | Count | Summary of Nature |
| :--- | :---: | :--- |
| **Critical** | **6** | Wrong employee pay, statutory non-compliance, loan data corruption, and high-severity IDOR security vulnerabilities. |
| **High** | **10** | Absence of worker daily rates, ignored CTC revisions, uncredited overtime, leave overcounting, joiner/leaver anomalies, and regularization bypass. |
| **Medium** | **10** | Non-standard statutory slabs, state PT omissions, negative leave balances, lock bypass, and fictitious payslip response data. |
| **Low** | **3** | Multi-tenant code constraints, rounding discrepancies, and missing statutory challan formats. |
| **Total Issues Identified** | **29** | **Full inventory detailed in [`03-findings.md`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/docs/payroll-audit/03-findings.md)** |

---

## 2. Top 5 Systemic Risks

1. **Unlawful Wage Deduction of Employer PF (`PAY-001`):**  
   The payroll engine deducts the employer's statutory PF contribution (`employerPf`, ₹3,250 or 13% of basic) from the employee's gross earnings to compute net salary. Under Section 6 and Section 12 of the EPF Act, 1952, employer PF is a company cost (CTC) and cannot be deducted from employee salary. Every PF-enrolled employee is currently underpaid by ₹1,500 to ₹3,250 every month.
2. **Flawed 30-Day Divisor & Clamping (`PAY-002`):**  
   Because monthly working days are hardcoded to 30: in February (28 days), every single employee with 100% perfect attendance suffers **2 days of automatic LOP salary deduction**! Conversely, in 31-day months (October, December, etc.), an employee can take an unauthorized absence and receive **₹0 deduction** because duty credits clamp at 30.
3. **Loan Repayment Non-Idempotency on Re-Run (`PAY-003`):**  
   Re-running payroll for draft reviews, attendance regularizations, or corrections inserts duplicate `LoanRepayment` records and repeatedly decrements `loan.balanceAmount`. Re-running payroll 3 times in a month wipes out 3 months of loan balance from the employee's debt, creating direct financial loss for the company.
4. **Public Holidays Counted as Unpaid Absences (`PAY-004`):**  
   The payroll engine completely omits the `Holiday` table. Public holidays (Republic Day, Independence Day, Gandhi Jayanti, Diwali) receive 0 duty credits in payroll calculations and are penalized as unpaid LOP absences in 30-day months.
5. **Horizontal Privilege Escalation on Salary & Banking Records (`PAY-005`, `PAY-006`):**  
   `GET /api/payroll/structure/:employeeId` lacks role authorization, allowing any low-level employee to view any colleague's or executive's full CTC, basic salary, bank account number, and IFSC code. Furthermore, `GET /api/payroll/payslips?employeeId=...` allows arbitrary user IDs to inspect other employees' payslip history.

---

## 3. Estimated Financial Impact

| Impact Dimension | Estimated Rupee Impact | Impacted Population |
| :--- | :--- | :--- |
| **Monthly Employer PF Withholding Error** | **₹250,000 to ₹340,000 per month** | ~80–100 PF-enrolled active employees |
| **February 28-Day Erroneous LOP Deduction** | **₹180,000 to ₹250,000 every February** | 100% of workforce active in February |
| **Duplicate Loan Balance Decrement on Re-Runs** | **₹15,000 to ₹50,000 per multi-run event** | All employees with active company loans |
| **Worker Wage Miscalculations** | **₹1,500 to ₹4,000 per worker/month** | All plant operators and daily-wage helpers |
| **Statutory Non-Compliance Penalty Exposure** | **Up to 100% damages + 12% interest** under EPF Act & Payment of Wages Act | Entire enterprise |

---

## 4. What Could NOT Be Verified & Why (Audit Limitations)

1. **Physical Biometric Hardware Ingestion:**  
   The audit traced adapter classes (`RealtimeBiometricsAdapter.ts`, `BiometricIngestionService.ts`), but physical biometric hardware devices (e-SSL, ZKTeco devices on plant premises) could not be live-tested because no hardware socket connection was active in the development environment.
2. **Bank NEFT Gateway Clearance:**  
   The generated NEFT CSV file was verified against Indian banking format specifications (beneficiary name, IFSC, account number, narration), but actual transmission through corporate banking portals (e.g. HDFC ENet / ICICI Corporate) could not be executed without real funds and banking credentials.
3. **Historical Production Database Integrity:**  
   The audit was strictly constrained to local repository schemas and seed databases. Disbursed historical payroll records on production servers (e.g. Hostinger / AWS production instances) could not be directly queried without live production credentials.
4. **Company-Specific Statutory Policy Intent:**  
   Whether the company intended to operate PF under the statutory ₹15,000 wage ceiling (₹1,800 cap) or on actual basic salary, and whether the Diwali bonus deduction is backed by signed employee consent agreements, could not be verified from code alone and is marked under **Open Questions** in `05-implementation-plan.md`.

---

## 5. Next Steps

1. Review deliverables in `docs/payroll-audit/`:
   - [`01-architecture-map.md`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/docs/payroll-audit/01-architecture-map.md)
   - [`02-business-rules-as-implemented.md`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/docs/payroll-audit/02-business-rules-as-implemented.md)
   - [`03-findings.md`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/docs/payroll-audit/03-findings.md)
   - [`04-test-scenarios.md`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/docs/payroll-audit/04-test-scenarios.md)
   - [`05-implementation-plan.md`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/docs/payroll-audit/05-implementation-plan.md)
   - [`06-summary.md`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/docs/payroll-audit/06-summary.md)
2. Decide on the **5 Open Questions** in Section 3 of `05-implementation-plan.md` (Calendar Days Divisor, Sandwich Policy, Late Mark Policy, Diwali Bonus Classification, PF Ceiling).
3. Provide formal approval to initiate **Phase 1 Remediation**.
