# Enterprise Audit: Employees in CTC Master But Not in System Roster

**Source Document:** `Employee CTC (1).xlsx`  
**Target Enterprise Database:** `cmk_hrms` (MySQL via Prisma)  
**Date of Audit & Reconciliation:** September 20, 2026  
**Audit Purpose:** Cross-referencing active payroll compensation structures from the official corporate CTC Master against the current active employee list in the HRMS database.

---

## 1. Executive Summary

During the implementation and synchronization of the verified compensation structures from **`Employee CTC (1).xlsx`** across the HRMS platform:

- **Total Records in CTC Master:** 109 rows (108 individual employee records + 1 total aggregate row)
- **Successfully Matched & Synchronized in Database:** **105 Employees (106 records including dual Director credentials)**
- **Employees Present in CTC Master But Missing From System Roster:** **4 Employees**
- **Roster Alignment Status:** 96.3% existing employee coverage. The remaining 4 personnel represent senior management/executive directors and newly hired employees whose user and profile records were absent from `All Emp Master (4).xlsx` and the database employee table.

---

## 2. Master Comparison Table

The following **4 employees** have active, verified compensation and CTC allocations in `Employee CTC (1).xlsx`, but do not have an active user account or employee profile in the system database:

| Row # | Emp Code | Full Name | Department | Designation | Branch | Grade | Joining Date | Gross Salary (PM) | Annual CTC (PA) | Monthly CTC (PM) | Status & Reason |
| :---: | :---: | :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **61** | `10028` | **Pritam Sharma** | `SALES_MARKETING` | BDE | Indore | STAFF | 07-Sep-2026 | ₹28,050 | ₹3,60,000 | ₹30,000 | **New Hire (Indore Branch)** |
| **108** | `1001` | **Maru Rahul Nanjibhai** | `MANAGEMENT` | CEO | Head Office | MANAGEMENT | 28-Aug-2019 | ₹88,718 | ₹10,86,216 | ₹90,518 | **Chief Executive Officer** |
| **109** | `112` | **Chetanbhai Kothiya** | `MANAGEMENT` | DIRECTOR | Head Office | MANAGEMENT | 01-Jan-2019 | ₹4,48,050 | ₹53,98,200 | ₹4,49,850 | **Board of Directors** |
| **112** | `10027` | **Sawan Kamdar** | `MANAGEMENT` | EA | Head Office | MANAGEMENT | 07-Sep-2026 | ₹25,200 | ₹3,02,400 | ₹25,200 | **Executive Assistant (Mgmt)** |

---

## 3. Comprehensive Compensation & Profile Breakdowns

### 1. Pritam Sharma (Code: `10028`)
> **Role:** Business Development Executive (BDE) — Indore Branch  
> **Category:** New Hire / Field Sales Personnel

#### Personal & Statutory Profile
- **Company:** CMK Electro Power Private Limited
- **Employee Code:** `10028`
- **Full Legal Name:** Pritam Sharma
- **Date of Birth:** 04-Dec-1994
- **Date of Joining:** 07-Sep-2026
- **Branch / Base Station:** Indore
- **Department:** SALES_MARKETING
- **Designation:** BDE (Business Development Executive)
- **Grade & Division:** STAFF • Staff Bank Salary
- **Employment Status:** Active

#### Monthly Compensation Breakdown
- **Basic Salary:** ₹17,000.00
- **House Rent Allowance (H.R.A):** ₹11,050.00
- **Other Allowances / Incentive:** ₹0.00
- **Total Monthly Gross Salary:** ₹28,050.00
- **Employee PF Deduction:** ₹1,800.00
- **Professional Tax (P.Tax):** ₹200.00
- **ESIC / TDS Deduction:** ₹0.00
- **Total Monthly Deductions:** ₹2,000.00
- **Net Monthly Take Home Pay:** **₹26,050.00**

#### Employer Contributions & Total CTC
- **Employer PF Contribution:** ₹1,950.00
- **Pension Contribution:** ₹0.00
- **Monthly Cost to Company (CTC PM):** **₹30,000.00**
- **Annual Cost to Company (CTC PA):** **₹3,60,000.00**

---

### 2. Maru Rahul Nanjibhai (Code: `1001`)
> **Role:** Chief Executive Officer (CEO)  
> **Category:** Key Management Personnel (KMP)

#### Personal & Statutory Profile
- **Company:** CMK Electro Power Private Limited
- **Employee Code:** `1001`
- **Full Legal Name:** Maru Rahul Nanjibhai
- **Date of Birth:** 08-Jul-1996
- **Date of Joining:** 28-Aug-2019
- **Branch / Base Station:** Head Office
- **Department:** MANAGEMENT
- **Designation:** CEO (Chief Executive Officer)
- **Grade & Division:** MANAGEMENT • Staff Bank Salary
- **Employment Status:** Active

#### Monthly Compensation Breakdown
- **Basic Salary:** ₹52,000.00
- **House Rent Allowance (H.R.A):** ₹22,168.00
- **Other Allowances:** ₹14,550.00
- **Total Monthly Gross Salary:** ₹88,718.00
- **Employee PF Deduction:** ₹1,800.00
- **Professional Tax (P.Tax):** ₹200.00
- **Total Monthly Deductions:** ₹2,000.00
- **Net Monthly Take Home Pay:** **₹86,718.00**
- **Yearly Gross Salary:** ₹10,64,616.00

#### Employer Contributions & Total CTC
- **Employer PF Contribution (Monthly):** ₹6,606.00
- **Pension Fund Contribution:** ₹14,994.00
- **Outside Payroll Executive Benefits:** ₹21,600.00
- **Monthly Cost to Company (CTC PM):** **₹90,518.00**
- **Annual Cost to Company (CTC PA):** **₹10,86,216.00**

---

### 3. Chetanbhai Kothiya (Code: `112`)
> **Role:** Board Director  
> **Category:** Executive Director / Corporate Governance

#### Personal & Statutory Profile
- **Company:** CMK Electro Power Private Limited
- **Employee Code:** `112`
- **Full Legal Name:** Chetanbhai Kothiya
- **Date of Birth:** 14-Sep-1985
- **Date of Joining:** 01-Jan-2019
- **Branch / Base Station:** Head Office
- **Department:** MANAGEMENT
- **Designation:** DIRECTOR
- **Grade & Division:** MANAGEMENT • Worker Bank Salary
- **Employment Status:** Active

#### Monthly Compensation Breakdown
- **Basic Salary:** ₹2,25,000.00
- **House Rent Allowance (H.R.A):** ₹1,50,000.00
- **Other Allowances:** ₹73,050.00
- **Total Monthly Gross Salary:** ₹4,48,050.00
- **Employee PF Deduction:** ₹1,800.00
- **Professional Tax (P.Tax):** ₹200.00
- **Monthly TDS (Income Tax):** ₹45,000.00
- **Total Monthly Deductions:** ₹47,000.00
- **Net Monthly Take Home Pay:** **₹4,01,050.00**
- **Yearly Gross Salary:** ₹53,76,600.00

#### Employer Contributions & Total CTC
- **Employer PF Contribution:** ₹6,606.00
- **Pension Fund Contribution:** ₹14,994.00
- **Outside Payroll Executive Benefits:** ₹21,600.00
- **Monthly Cost to Company (CTC PM):** **₹4,49,850.00**
- **Annual Cost to Company (CTC PA):** **₹53,98,200.00**

---

### 4. Sawan Kamdar (Code: `10027`)
> **Role:** Executive Assistant (EA) to Management  
> **Category:** Executive Administration / Office of the Directorate

#### Personal & Statutory Profile
- **Company:** CMK Electro Power Private Limited
- **Employee Code:** `10027`
- **Full Legal Name:** Sawan Kamdar
- **Date of Birth:** 27-Mar-1979
- **Date of Joining:** 07-Sep-2026
- **Branch / Base Station:** Head Office
- **Department:** MANAGEMENT
- **Designation:** EA (Executive Assistant)
- **Grade & Division:** MANAGEMENT • Staff Bank Salary
- **Employment Status:** Active

#### Monthly Compensation Breakdown
- **Basic Salary:** ₹16,000.00
- **House Rent Allowance (H.R.A):** ₹9,200.00
- **Other Allowances:** ₹0.00
- **Total Monthly Gross Salary:** ₹25,200.00
- **Employee PF Deduction:** ₹0.00 (Exempt)
- **Professional Tax (P.Tax):** ₹200.00
- **Total Monthly Deductions:** ₹200.00
- **Net Monthly Take Home Pay:** **₹25,000.00**
- **Yearly Gross Salary:** ₹3,02,400.00

#### Employer Contributions & Total CTC
- **Employer PF / Pension / Outside Benefits:** ₹0.00
- **Monthly Cost to Company (CTC PM):** **₹25,200.00**
- **Annual Cost to Company (CTC PA):** **₹3,02,400.00**

---

## 4. Special Reconciliation Notes

1. **Ghanshyambhai Chovatiya (Code: `111` & `DIR-111`)**:
   - **Listed in Excel Row 110:** `Code: 111`, `Basic: ₹2,25,000`, `HRA: ₹1,50,000`, `Gross: ₹4,48,050`, `Annual CTC: ₹53,98,200`.
   - **Database Status:** Matched successfully with existing user and employee records. Both `111` and the administrative `DIR-111` credentials have been synchronized with the Director CTC structure.

2. **Raviraj Mandaliya (Code: `10019`)**:
   - Present in the database employee roster as Account Manager (`ravirajpsoni@gmail.com`), but omitted from `Employee CTC (1).xlsx`.
   - Retained on existing management salary structure (Annual CTC: ₹12,00,000).

3. **Ravi Sardhara (Code: `EMP-3510`)**:
   - Platform developer and super administrator account. Preserved on engineering admin structure.

---

## 5. Recommended Administrative Action

To bring the database roster into 100% parity with the payroll CTC master:
1. **Create User Accounts & Employee Records:**
   - Execute an administrative onboarding script for `10028` (Pritam Sharma), `1001` (Maru Rahul Nanjibhai), `112` (Chetanbhai Kothiya), and `10027` (Sawan Kamdar).
   - Generate official enterprise email addresses (e.g. `10028@cmkindia.com`, `rahul.maru@cmkindia.com`, `chetan.kothiya@cmkindia.com`, `sawan.kamdar@cmkindia.com`).
2. **Assign Role Permissions:**
   - Map Chetanbhai Kothiya (`112`) and Maru Rahul Nanjibhai (`1001`) to Role ID `1` (`super_admin` / Management Governance).
   - Map Pritam Sharma (`10028`) to Role ID `4` (`employee`).
   - Map Sawan Kamdar (`10027`) to Role ID `4` (`employee`) with Management Executive privileges.
3. **Attach Salary Structures:**
   - Link the verified CTC data specified in Section 3 directly to their newly created `employeeId` records.
