# Architecture Map: CMK HRMS Payroll System

**Audit Date:** October 2026  
**Auditor:** Senior Payroll Systems Auditor & Software Engineer  
**Scope:** Complete End-to-End System Audit (Frontend, Backend, DB Schema, Services, Scripts, Reports, Exports)  
**Status:** Read-Only Audit Phase (No code, schema, or data modified)

---

## 1. System Technology Stack

| Layer | Technologies / Libraries |
| :--- | :--- |
| **Frontend** | React 18, Vite, TypeScript 5, Tailwind CSS, TanStack Query, Lucide React, Axios |
| **Backend** | Node.js (>=18), Express 4, TypeScript 5, Prisma ORM 5, Socket.io, Multer, xlsx |
| **Database** | MySQL (with Prisma Client output at `backend/prisma/generated/client`) |
| **Authentication** | JWT Bearer Tokens, Role-Based Access Control (`super_admin`, `hr_manager`, `department_manager`, `employee`) |
| **Architecture** | Multi-tenant (`Company` model scoping all sub-entities) |

---

## 2. Core Functional Map: File Paths & Functions

### 2.1. Employee Master & Workforce Structure

| Component / Subsystem | File Path | Key Functions / Models / Endpoints |
| :--- | :--- | :--- |
| **Employee & Master Schema** | [`backend/prisma/schema.prisma`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma#L124-L192) | Models: `Employee` (L124-192), `EmployeeMaster` (L907-1035), `Department` (L103-122), `Branch` (L753-777), `Shift` (L886-905), `WorkingSite` (L779-796) |
| **Employee Backend Controller** | [`backend/src/controllers/employee.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/employee.controller.ts) | `EmployeeController.getAll`, `getById`, `create`, `update`, `delete`, `updateKycStatus` |
| **Employee Master Controller** | [`backend/src/controllers/employeeMaster.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/employeeMaster.controller.ts) | `EmployeeMasterController.getMasterProfile`, `upsertMasterProfile`, `getDirectory` |
| **Employee Services** | [`backend/src/services/employee.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/employee.service.ts)<br>[`backend/src/services/employeeMaster.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/employeeMaster.service.ts) | `EmployeeService.getEmployees`, `getEmployeeById`<br>`EmployeeMasterService.getMasterByEmployeeId`, `upsertMaster` |
| **Employee Frontend Master** | [`src/context/HRMSContext.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/context/HRMSContext.tsx)<br>[`src/utils/employeeExtendedData.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/utils/employeeExtendedData.ts#L170-L360) | `HRMSProvider`: state `employees`<br>`getExtendedEmployeeDetails()`: extracts bank details, statutory IDs, default compensation |

---

### 2.2. CTC & Salary Structure

| Component / Subsystem | File Path | Key Functions / Models / Endpoints |
| :--- | :--- | :--- |
| **Compensation Schema** | [`backend/prisma/schema.prisma`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma#L347-L466) | Models: `SalaryStructure` (L347-385), `SalaryRevision` (L387-415), `BulkCtcUpload` (L417-442), `CtcChangeHistory` (L444-466) |
| **CTC Backend Routes** | [`backend/src/routes/payroll.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/payroll.routes.ts#L22-L24)<br>[`backend/src/routes/ctc.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/ctc.routes.ts) | `GET /payroll/structure/:employeeId`<br>`PUT /payroll/structure/:employeeId`<br>`POST /ctc/bulk-upload/scan`<br>`POST /ctc/bulk-upload/apply`<br>`GET /ctc/bulk-upload/template` |
| **CTC Controllers** | [`backend/src/controllers/payroll.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/payroll.controller.ts#L110-L135)<br>[`backend/src/controllers/ctc.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/ctc.controller.ts#L5-L89) | `PayrollController.getSalaryStructure`, `updateSalaryStructure`<br>`CtcController.scanBulkCtc`, `applyBulkCtc`, `downloadTemplate` |
| **CTC & Bulk Upload Services** | [`backend/src/services/payroll.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L33-L178)<br>[`backend/src/services/bulkCtcUpload.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/bulkCtcUpload.service.ts#L232-L870) | `PayrollService.getDefaultSalaryForDesignation`<br>`PayrollService.getOrCreateSalaryStructure`<br>`PayrollService.updateSalaryStructure`<br>`BulkCtcUploadService.scanFile`, `applyBulkUpload`, `generateTemplate` |
| **Statutory Configuration Service** | [`backend/src/services/payrollConfig.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payrollConfig.service.ts#L32-L131) | `PayrollConfigService.getActiveConfig`, `calculatePF`, `calculateEmployerPF`, `calculateESIC`, `calculatePT`, `calculateDiwaliBonusDeduction` |
| **Frontend Compensation Modals** | [`src/components/modals/EditCompensationModal.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/modals/EditCompensationModal.tsx)<br>[`src/components/modals/BulkCtcUploadModal.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/modals/BulkCtcUploadModal.tsx) | Modal UI for editing individual Basic/HRA/Allowances/PF/PT/ESIC<br>Excel CTC scan, reconciliation, and batch apply modal |

---

### 2.3. Attendance & Time Tracking

| Component / Subsystem | File Path | Key Functions / Models / Endpoints |
| :--- | :--- | :--- |
| **Attendance Schema** | [`backend/prisma/schema.prisma`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma#L194-L248) | Models: `Attendance` (L194-222), `AttendancePermission` (L224-248), `Holiday` (L1036-1058), `AttendancePunchLog` (L1265-1292) |
| **Attendance Routes** | [`backend/src/routes/attendance.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/attendance.routes.ts) | `GET /attendance/logs`, `GET /attendance/summary`, `POST /attendance/punch`, `POST /attendance/regularize`, `PUT /attendance/regularize/:id`, `POST /attendance/modify` |
| **Attendance Controller** | [`backend/src/controllers/attendance.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/attendance.controller.ts) | `AttendanceController.getLogs`, `getSummary`, `punch`, `regularize`, `updateRegularization`, `modifyAttendance` |
| **Attendance Service** | [`backend/src/services/attendance.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/attendance.service.ts#L29-L1190) | `parseMetadata`, `serializeMetadata`, `getISTDate`, `calculateWorkingDuration`, `determineStatusFromShift`, `getAttendanceLogs`, `getMonthlySummary`, `punch`, `regularize`, `updateRegularizationStatus`, `modifyAttendance` |
| **Shift & Punch Rules** | [`backend/src/utils/facePunchRules.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/facePunchRules.ts#L48-L460) | `parseTimeToMinutesTolerant`, `resolveEmployeeShift`, `resolveAttendanceDate` (night shift handling), `determinePunchType` (cooldown, lunch in/out, check-out) |
| **Holidays** | [`backend/src/services/holiday.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/holiday.service.ts#L148-L425) | `HolidayService.ensureDefaultHolidays`, `getHolidays`, `createHoliday`, `deleteHoliday`, `bulkImportHolidays` |
| **Frontend Attendance UI** | [`src/components/dashboards/AttendanceView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/AttendanceView.tsx)<br>[`src/components/modals/ModifyAttendanceModal.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/modals/ModifyAttendanceModal.tsx) | Attendance monthly muster roll, daily punch inspection, calendar grid modification modal |

---

### 2.4. Leave Management

| Component / Subsystem | File Path | Key Functions / Models / Endpoints |
| :--- | :--- | :--- |
| **Leave Schema** | [`backend/prisma/schema.prisma`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma#L250-L302) | Models: `LeaveBalance` (L250-271), `LeaveRequest` (L273-302) |
| **Leave Routes** | [`backend/src/routes/leave.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/leave.routes.ts) | `GET /leave/balances`, `GET /leave/requests`, `POST /leave/apply`, `PUT /leave/:id/status` |
| **Leave Controller** | [`backend/src/controllers/leave.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/leave.controller.ts) | `LeaveController.getBalances`, `getRequests`, `applyLeave`, `updateStatus` |
| **Leave Service** | [`backend/src/services/leave.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/leave.service.ts#L3-L348) | `LeaveService.getBalances` (1.5 day accrual), `getRequests`, `applyLeave`, `updateStatus` (two-stage workflow: manager -> HR) |
| **Frontend Leave UI** | [`src/components/dashboards/LeaveView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/LeaveView.tsx)<br>[`src/components/modals/ApplyLeaveModal.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/modals/ApplyLeaveModal.tsx) | Leave requests table, approvals, quota balance card, leave application modal |

---

### 2.5. Loans & Salary Advances

| Component / Subsystem | File Path | Key Functions / Models / Endpoints |
| :--- | :--- | :--- |
| **Loan Schema** | [`backend/prisma/schema.prisma`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma#L468-L509) | Models: `Loan` (L468-493), `LoanRepayment` (L495-509) |
| **Loan Routes & Controller** | [`backend/src/routes/loan.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/loan.routes.ts)<br>[`backend/src/controllers/loan.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/loan.controller.ts) | `GET /loans`, `POST /loans`, `PUT /loans/:id/status`, `GET /loans/summary` |
| **Loan Service** | [`backend/src/services/loan.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/loan.service.ts) | `LoanService.applyLoan`, `updateLoanStatus`, `getLoans`, `getLoanSummary` |

---

### 2.6. Payroll Calculation, Generation & Disbursement Engine

| Component / Subsystem | File Path | Key Functions / Models / Endpoints |
| :--- | :--- | :--- |
| **Payslip Schema** | [`backend/prisma/schema.prisma`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma#L304-L345) | Model: `Payslip` (L304-345) |
| **Payroll Routes** | [`backend/src/routes/payroll.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/payroll.routes.ts) | `GET /payroll/payslips`, `GET /payroll/payslips/:id`, `POST /payroll/generate`, `POST /payroll/disburse`, `GET /payroll/summary`, `GET /payroll/diwali-bonus` |
| **Payroll Controller** | [`backend/src/controllers/payroll.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/payroll.controller.ts#L6-L108) | `PayrollController.getPayslips`, `getPayslipById`, `generate`, `disburse`, `getSummary`, `getDiwaliBonusSummary` |
| **Payroll Calculation Engine** | [`backend/src/services/payroll.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L181-L517) | `PayrollService.generateMonthlyPayroll`: Batch queries employees, attendances, approved leaves, active loans; calculates duty credits, LOP, statutory deductions, active loan recovery, generates/updates `Payslip` records inside interactive `prisma.$transaction` |
| **Disbursement & Retrieval** | [`backend/src/services/payroll.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/payroll.service.ts#L520-L760) | `getPayslips`, `getPayslipById`, `disbursePayroll`, `getPayrollSummary`, `getDiwaliBonusSummary` |
| **Frontend Payroll View** | [`src/components/dashboards/PayrollView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/PayrollView.tsx#L59-L550) | Main Payroll Register, Cycle Selector, Generate Payroll button, Disburse NEFT button, Loan Management tab, Diwali Bonus tab |

---

### 2.7. Reports, Exports & Accounting Integration

| Component / Subsystem | File Path | Key Functions / Models / Endpoints |
| :--- | :--- | :--- |
| **Reports Engine** | [`backend/src/services/reports.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/reports.service.ts#L400-L560) | Report Catalog (`monthly-payroll`, `salary-register`, `salary-component`, `deduction-report`, `loan-report`, `salary-advance`, `overtime-salary`, `payroll-adjustment`, `payslip-report`); Report generator `generateReport()` |
| **Exports Service** | [`backend/src/services/export.service.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/export.service.ts#L19-L438) | `exportEmployeesCsv`, `exportPayrollRegisterCsv`, `exportNeftBatch`, `exportAttendanceRegisterCsv` |
| **Accounting Vouchers (Client)** | [`src/services/api.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/services/api.ts#L450-L530)<br>[`src/components/dashboards/PayrollView.tsx`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/src/components/dashboards/PayrollView.tsx#L190-L203) | `downloadTallyXml` (Tally Prime XML voucher generation)<br>`downloadZohoBooksCsv` (Zoho Books Journal Entry CSV) |
| **Audit Logs** | [`backend/prisma/schema.prisma`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/prisma/schema.prisma#L714-L732)<br>[`backend/src/routes/auditLog.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/auditLog.routes.ts) | Model: `AuditLog`<br>Queries: `GET /audit-logs` |

---

## 3. High-Level Payroll Execution Data Flow

```mermaid
flowchart TD
    subgraph Attendance & Leaves
        A1[Biometric & Mobile Punches] --> B1[(attendances)]
        A2[Leave Requests & OD] --> B2[(leave_requests)]
        A3[Public Holidays] --> B3[(holidays)]
    end

    subgraph Compensation & Profile
        C1[(salary_structures)]
        C2[(salary_revisions)]
        C3[(loans)]
        C4[(employees)]
    end

    subgraph Payroll Generation Engine [PayrollService.generateMonthlyPayroll]
        P1[Fetch Active Employees] --> P2[Fetch Attendances & Approved Leaves]
        P2 --> P3[Count Sundays weeklyOffDays]
        P3 --> P4[Calculate dutyCredits & LOP Days]
        P4 --> P5[Compute Earnings & Gross]
        P5 --> P6[Calculate PF, ER-PF, ESIC, PT, TDS]
        P6 --> P7[Recover Loan EMI & Deduct Diwali Fund]
        P7 --> P8[Compute Net Salary]
        P8 --> P9[Save to payslips & loan_repayments]
    end

    C4 --> P1
    B1 --> P2
    B2 --> P2
    C1 --> P5
    C3 --> P7

    subgraph Outputs & Disbursements
        P9 --> O1[Payslips View / UI]
        P9 --> O2[Bank NEFT Batch Export]
        P9 --> O3[Salary Register CSV / Reports]
        P9 --> O4[Accounting Export: Tally / Zoho]
    end
```
