# SQL Scripts: Clear Generated Payslips & Reset NEFT Disbursement

This document provides production-ready, transactional SQL scripts for **CMK HRMS** to:
1. **Option 1**: **Clear / Cancel NEFT Disbursement** (Un-disburse payslips from `paid` back to `processed`, clearing the payment date so they can be reviewed or re-disbursed).
2. **Option 2**: **Completely Delete Generated Payslips** (Wipe all generated payslips for a given month so payroll can be recomputed from attendance and CTC from scratch, including restoring any deducted loan balances).

---

## Pre-Flight Check: Inspect Existing Month Values

Run this query first to confirm how the target month is stored in your `payslips` table:

```sql
SELECT 
  month, 
  year, 
  status, 
  COUNT(*) AS employee_count, 
  SUM(netSalary) AS total_net_payout
FROM payslips
GROUP BY month, year, status
ORDER BY year DESC, month;
```

---

## Option 1: Clear NEFT Disbursement (Un-Disburse Only)

Use this if payroll was marked as **paid / disbursed via NEFT**, but you need to revert it back to **`processed`** (e.g., NEFT file was not actually uploaded to bank, bank rejected batch, or amounts need review).

```sql
-- ==============================================================================
-- OPTION 1: CANCEL / CLEAR NEFT DISBURSEMENT (UN-DISBURSE)
-- ==============================================================================

START TRANSACTION;

-- 1. Configure target month and year
SET @month_name := 'October' COLLATE utf8mb4_unicode_ci;     -- e.g. 'October' or 'September'
SET @year := 2026;
SET @target_month_full := CONCAT(@month_name, ' ', @year) COLLATE utf8mb4_unicode_ci;

-- Optional: Filter by specific companyId, or leave NULL for all companies
SET @company_id := NULL;

-- 2. Inspect payslips currently marked as 'paid' before reverting
SELECT id, employeeId, month, year, status, paidOn, netSalary
FROM payslips
WHERE (month = @month_name OR month = @target_month_full)
  AND year = @year
  AND status = 'paid'
  AND (@company_id IS NULL OR companyId = @company_id);

-- 3. Reset status from 'paid' back to 'processed' and clear disbursement date
UPDATE payslips
SET 
  status = 'processed',
  paidOn = NULL,
  updatedAt = NOW()
WHERE (month = @month_name OR month = @target_month_full)
  AND year = @year
  AND status = 'paid'
  AND (@company_id IS NULL OR companyId = @company_id);

-- 4. Verify results
SELECT 
  month, 
  year, 
  status, 
  paidOn, 
  COUNT(*) AS total_payslips 
FROM payslips
WHERE (month = @month_name OR month = @target_month_full)
  AND year = @year
  AND (@company_id IS NULL OR companyId = @company_id)
GROUP BY month, year, status, paidOn;

-- If satisfied, commit:
COMMIT;

-- In case of any mistake:
-- ROLLBACK;
```

---

## Option 2: Completely Clear / Delete Generated Payslips (Full Reset)

Use this if you want to **completely delete generated payslips** for a month so you can re-run **"Generate Monthly Payroll"** fresh from attendance logs and CTC structure.

> [!NOTE]
> This script also safely restores active loan balances if any loan EMIs were deducted when generating that month's payroll.

```sql
-- ==============================================================================
-- OPTION 2: COMPLETELY CLEAR / DELETE GENERATED PAYSLIPS FOR A MONTH
-- ==============================================================================

START TRANSACTION;

-- 1. Configure target month and year
SET @month_name := 'October' COLLATE utf8mb4_unicode_ci;     -- e.g. 'October' or 'September'
SET @year := 2026;
SET @target_month_full := CONCAT(@month_name, ' ', @year) COLLATE utf8mb4_unicode_ci;

-- Optional: Filter by specific companyId, or leave NULL for all companies
SET @company_id := NULL;

-- 2. Restore loan balances if loan repayments were recorded for this month
UPDATE loans l
JOIN loan_repayments lr ON l.id = lr.loanId
SET l.balanceAmount = l.balanceAmount + lr.amount
WHERE (lr.deductedMonth = @month_name OR lr.deductedMonth = @target_month_full)
  AND (@company_id IS NULL OR l.companyId = @company_id);

-- 3. Delete loan repayment records for this month
DELETE lr FROM loan_repayments lr
JOIN loans l ON lr.loanId = l.id
WHERE (lr.deductedMonth = @month_name OR lr.deductedMonth = @target_month_full)
  AND (@company_id IS NULL OR l.companyId = @company_id);

-- 4. Delete the generated payslips
DELETE FROM payslips
WHERE (month = @month_name OR month = @target_month_full)
  AND year = @year
  AND (@company_id IS NULL OR companyId = @company_id);

-- 5. Verify 0 payslips remain for this month
SELECT COUNT(*) AS remaining_payslips_for_month
FROM payslips
WHERE (month = @month_name OR month = @target_month_full)
  AND year = @year
  AND (@company_id IS NULL OR companyId = @company_id);

-- If count is 0 and everything is clean, commit:
COMMIT;

-- In case of any mistake:
-- ROLLBACK;
```

---

## Safety Checklist

1. **Database Backup**: Always take a dump of `payslips` and `loan_repayments` before deletion:
   ```bash
   mysqldump -u <user> -p <db_name> payslips loan_repayments > pre_clear_payslips_backup.sql
   ```
2. **Collation Safe**: Using `COLLATE utf8mb4_unicode_ci` on user variables prevents MySQL error 1267 collation conflicts.
3. **Month Format Matching**: In CMK HRMS, `month` is stored either as `"October 2026"` or `"October"`. The conditions `(month = @month_name OR month = @target_month_full)` match both conventions automatically.

