# Advanced HRMS (Human Resource Management System)
## Complete Functional Specification, Module Architecture & Field Documentation

---

## Executive Summary & System Overview

This document provides an exhaustive specification of the **Advanced HRMS Suite**. The system is architected to provide an end-to-end human resource ecosystem spanning **Recruitment & Applicant Tracking (AI-Powered ATS)**, **Core HR & Organization Hierarchy**, **Time & Attendance Management (Web & Geofenced Mobile)**, **Leave & Holiday Management**, **Comprehensive Payroll Engine & Statutory Compliance**, **Expense & Reimbursement Workflow**, **Enterprise Asset Management**, **Employee Lifecycle & Document Automation**, **Task Management**, and **Role-Based Access Control (RBAC)**.

---

## Table of Contents

1. [System Deliverables & Platform Architecture](#1-system-deliverables--platform-architecture)
2. [Executive & Operational Dashboards](#2-executive--operational-dashboards)
3. [Organization Structure & Hierarchy Management](#3-organization-structure--hierarchy-management)
4. [Recruitment Management & AI-Powered ATS](#4-recruitment-management--ai-powered-ats)
5. [Employee Master & Lifecycle Management](#5-employee-master--lifecycle-management)
6. [Employee Exit & Separation Management](#6-employee-exit--separation-management)
7. [Enterprise Asset Management](#7-enterprise-asset-management)
8. [Document Library & Template Automation](#8-document-library--template-automation)
9. [Time, Attendance & Regularization Management](#9-time-attendance--regularization-management)
10. [Leave Management & Balance Tracking](#10-leave-management--balance-tracking)
11. [Payroll Processing, Salary Structures & Deductions](#11-payroll-processing-salary-structures--deductions)
12. [Employee Loans & Salary Advances](#12-employee-loans--salary-advances)
13. [Overtime & Payroll Adjustments](#13-overtime--payroll-adjustments)
14. [Expenses & Reimbursement Management](#14-expenses--reimbursement-management)
15. [Employee Task Management](#15-employee-task-management)
16. [Employee Self-Service (ESS) Mobile Application](#16-employee-self-service-ess-mobile-application)
17. [Reports & Analytics Suite](#17-reports--analytics-suite)
18. [User Management, Roles & Permissions (RBAC)](#18-user-management-roles--permissions-rbac)
19. [System Settings & Enterprise Configuration](#19-system-settings--enterprise-configuration)

---

## 1. System Deliverables & Platform Architecture

### 1.1 Core Deliverables
* **HRMS Web Admin & Management Portal:** Responsive web dashboard for Super Admins, HR Managers, Department Heads, and Team Leads.
* **Employee Self-Service (ESS) Mobile Application:** Native/Hybrid mobile application for Android & iOS covering GPS attendance, leave, expenses, payslips, and profile.
* **Central Database & RESTful Backend:** Unified database model connecting all HR modules with audit logs, data encryption, and role enforcement.
* **Automated Document Generation Engine:** PDF rendering pipeline using pre-configured dynamic templates and digital authorization workflows.
* **Reports & Analytical BI Engine:** Tabular, graphical, and downloadable reports across HR, Attendance, Payroll, Leaves, Assets, and Hiring.

---

## 2. Executive & Operational Dashboards

The Dashboard serves as the command center for HR administrators, management, and employees.

| Metric / Widget | Field Description | Purpose & Business Logic |
| :--- | :--- | :--- |
| **HR Dashboard** | Top-level summary cards & KPI charts | Displays real-time organizational metrics: headcount, retention, active requisitions, upcoming reviews. |
| **Employee Dashboard** | Personal self-service overview | Dedicated personal portal allowing employees to view all their personal HR records, attendance, leaves, payslips, assets, and tasks. |
| **Attendance Dashboard** | Daily check-in/out visualizer | Live counter of present, absent, latecomers, half-day, and on-leave employees across the company. |
| **Payroll Dashboard** | Monthly salary expense overview | Total payout amount, deductions (PF/PT/TDS), pending bonus/incentive approvals, and disbursed payslips. |
| **Leave Dashboard** | Company leave analytics | Leave distribution by department, pending leave approvals, leave frequency, and upcoming public holidays. |
| **Expense Dashboard** | Financial reimbursement tracking | Total claimed amount, pending manager reviews, approved reimbursements, and paid expenses. |
| **Asset Dashboard** | Hardware & asset distribution | Total registered assets, in-use count, in-stock inventory, and upcoming warranty expirations. |
| **Branch-wise Dashboard** | Multi-location performance overview | Filters attendance, payroll, and headcounts grouped by distinct branches or operational units. |
| **Department-wise Dashboard** | Departmental breakdown | Visualizes manpower distribution, overtime cost, and performance metrics per department. |
| **Today's Attendance Summary** | Instant daily headcount metrics | Real-time counts of: Total On-duty, Not Checked In, Checked Out, and Remote Working. |
| **Present / Absent / Leave Summary** | Comparative status counter | Pie and bar breakdown of workforce distribution for the current operational shift. |
| **New Joining Summary** | Onboarding tracking counter | Count and list of employees onboarded in the last 7, 30, or 90 days. |
| **Employee Exit Summary** | Attrition & separation counter | Resignations submitted, notice period count, and pending exit clearances. |
| **Pending Leave Applications** | Actionable approval list | Quick-access list of employee leave requests awaiting HR/Manager action. |
| **Pending Regularizations** | Actionable attendance review list | Missed punch / biometric error requests awaiting verification. |
| **Pending Expense Approvals** | Financial review queue | Expense claim vouchers with attached receipts awaiting approval. |
| **Payroll Summary Widget** | Current cycle payout snapshot | Ready-to-process salary bill, net payable, and variance against previous month. |
| **Quick Analytics** | Multi-attribute HR graphs | Retention rate, hiring turnaround time (TAT), overtime hours trend, and department cost ratio. |

### 2.1 Employee Personal Dashboard (Employee Self-Service View)

When logged in with employee credentials (via Web Portal or ESS Mobile App), the dashboard automatically transforms into a personalized self-service cockpit displaying the employee's individual data:

```
┌──────────────────────────────────────────────────────────────────────────┐
│                   EMPLOYEE PERSONAL DASHBOARD (MY VIEW)                  │
├──────────────────────────┬───────────────────────────┬───────────────────┤
│ 👤 Profile & Shift       │ ⏱️ Attendance & Leaves    │ 💰 Finance & Pay  │
├──────────────────────────┼───────────────────────────┼───────────────────┤
│ • Employee Code & Title  │ • Today's Check-in / Out  │ • Latest Payslip  │
│ • Department & Manager   │ • Month Working Hours     │ • Net Pay Preview │
│ • Branch / Shift Timing  │ • Leave Balances (CL/SL)  │ • Loan / Advance  │
│ • KYC / Docs Status      │ • Regularization Requests │ • Pending Claims  │
├──────────────────────────┼───────────────────────────┼───────────────────┤
│ 💻 Assets & Tasks        │ 📅 Company Info           │ ⚡ Quick Actions   │
├──────────────────────────┼───────────────────────────┼───────────────────┤
│ • Assigned Hardware      │ • Upcoming Holidays       │ • Punch In / Out  │
│ • Active Task Board      │ • Announcements & Notice  │ • Apply Leave     │
│ • Due Dates & Subtasks   │ • Team Birthdays / Events │ • Submit Expense  │
└──────────────────────────┴───────────────────────────┴───────────────────┘
```

#### Detailed Employee Dashboard Data Elements:
1. **Personal Profile & Work Details:**
   - **Identity Card Widget:** Displays employee ID, official designation, department, reporting manager, work email, and profile avatar.
   - **Shift & Location Status:** Assigned shift timings (start/end time, grace period) and assigned office branch location.
2. **Real-Time Attendance & Time Logs:**
   - **Today's Punch Status:** Live status showing *Not Checked In*, *Clocked In (Timestamp)*, or *Clocked Out (Timestamp)* with total active hours for the day.
   - **Monthly Attendance Summary:** Interactive monthly calendar view highlighting Present days (Green), Leaves (Blue), Absences/LOP (Red), Late Marks (Yellow), and Holidays (Purple).
   - **Attendance Regularization Tracker:** History and real-time status (*Pending*, *Approved*, *Rejected*) of submitted missed punch correction requests.
3. **Leave Quotas & Balances:**
   - **Live Balance Cards:** Categorized balance counter for Casual Leave (CL), Sick Leave (SL), Privilege/Earned Leave (PL/EL), and Comp-Offs.
   - **Upcoming & Past Leaves:** List of applied leave requests with supervisor approval status.
4. **Payroll & Compensation Records:**
   - **Payslip Archive & Downloads:** Instant view and 1-click PDF download of current and past months' payslips.
   - **Salary Breakdown Snapshot:** Visible earnings, statutory deductions (PF, PT, TDS), and net take-home salary.
   - **Loans & Salary Advances:** Outstanding loan balance, ongoing EMI deduction schedule, and emergency advance settlement status.
5. **Assigned Company Assets:**
   - **Asset Custody List:** List of company assets assigned to the employee (e.g., Laptop model, Serial Number, SIM Card, Accessories) with assignment dates.
6. **Task Board & Productivity:**
   - **My Tasks Widget:** Assigned tasks with priorities (*Urgent*, *High*, *Medium*), checklists, and remaining days until due dates.
7. **Expense Claims & Reimbursements:**
   - **Recent Claims Status:** Tracking submitted vouchers, verified amounts, manager remarks, and payment clearance status.
8. **Company Notice Board & Holiday Calendar:**
   - **Official Announcements:** HR circulars, holiday list for the current year, and upcoming team celebrations (birthdays, work anniversaries).
9. **Instant Quick Actions:**
   - One-click buttons to: `Punch In/Out`, `Apply for Leave`, `Submit Expense Claim`, `Regularize Attendance`, and `Raise Ticket / HR Query`.

---

## 3. Organization Structure & Hierarchy Management

Configures organizational structure from corporate entity down to individual team roles.

### 3.1 Hierarchy Flow
```
Company (Corporate Entity)
 └── Branch (Physical Location / Office)
      └── Department (Functional Unit)
           └── Designation (Role / Job Title)
                └── Reporting Manager (Hierarchy Link)
                     └── Employee (Individual Contributor)
```

### 3.2 Organization Modules & Fields

#### A. Company & Branch Structure
* **Company Master:** Legal entity name, CIN/Registration number, Registered address, Tax IDs (PAN, GSTIN, TAN), Official contact info.
* **Branch Master:** Branch code, Branch name, Address, Timezone, Geofence coordinates (Latitude, Longitude, Radius in meters), Branch head.

#### B. Department Management
| Field Name | Type | Description & Purpose |
| :--- | :--- | :--- |
| **Department Master ID** | Auto-generated UID | Unique identifier for the department. |
| **Department Name & Code** | Text (e.g., "Engineering - ENG") | Official title and short alphanumeric code. |
| **Department Head (HOD)** | Dropdown (Employee Select) | Assigns the managing authority for approval hierarchies. |
| **Employee Mapping** | Multi-select / Association | Links active staff members to the department. |
| **Department-wise Attendance** | Computed Metric | Aggregated live attendance figures for this department. |
| **Department Reports** | Analytical Link | Generates filtered payroll, attendance, and performance logs. |
| **Status (Active / Inactive)** | Toggle / Flag | Enables or archives the department in dropdowns across the system. |

#### C. Designation Management
| Field Name | Type | Description & Purpose |
| :--- | :--- | :--- |
| **Designation Master ID** | Auto-generated UID | Unique identifier for the role. |
| **Designation Name** | Text (e.g., "Senior Software Engineer") | Official job title. |
| **Department Mapping** | Foreign Key | Connects the title to a specific department. |
| **Employee Mapping** | Association Table | Tracks all employees holding this designation. |
| **Designation Reports** | Analytical Link | Generates salary banding and headcount reports by job title. |

---

## 4. Recruitment Management & AI-Powered ATS

An end-to-end recruitment management system with automated sourcing, screening, scheduling, and onboarding.

### 4.1 Manpower & Recruitment Requisition
| Field / Component | Description & Business Purpose |
| :--- | :--- |
| **Department-wise Manpower Requirement** | Requisition raised by HOD indicating workforce deficiency or team scaling. |
| **Designation-wise Vacancy** | Specific job title requiring recruitment. |
| **Position Type** | Flag: *New Position* (team expansion) or *Replacement* (backfilling resigned employee). |
| **Required Qualification & Experience** | Minimum educational criteria and years of relevant industrial exposure. |
| **Skills & Competencies** | List of primary, secondary, and soft skills required for the role. |
| **Budgeted Salary Range** | Minimum to maximum annual CTC or monthly stipend allowed. |
| **Number of Positions** | Count of open seats to be filled. |
| **Recruitment Priority** | Urgency indicator: *Low*, *Medium*, *High*, *Urgent / Critical*. |
| **Approval Workflow** | Multi-level sign-off: Department Head $\rightarrow$ HR Lead $\rightarrow$ Finance/Management. |

### 4.2 Job Opening & Candidate Management
* **Job Description (JD):** Rich-text role overview, key responsibilities, deliverables, and perks.
* **Location & Shift Details:** Office branch, remote/hybrid status, and work shifts.
* **Job Opening Status:** *Draft*, *Published / Open*, *On Hold*, *Closed*, *Archived*.
* **Candidate Pipeline Stages:** Visual Kanban tracking progress from Sourcing to Hiring.
* **Candidate Search & Advanced Filters:** Search by skills, CTC, notice period, location, and rating.
* **Candidate-wise Complete History:** Log of emails sent, interview feedback, rating changes, and status shifts.

### 4.3 Centralized CV/Resume Management & Sourcing Sources
* **Integrated Sourcing Channels:**
  * Naukri.com Integration / WorkIndia Sourcing
  * Direct Applications / Company Career Page
  * Email Ingestion / Resume Inbox
  * Employee Referral Portal
  * Manual HR CV Upload (Single & Bulk Zip)
* **CV Management System:**
  * **Resume Storage:** Secure cloud storage (PDF/DOCX) with preview renderer.
  * **Duplicate CV Detection:** Phone number, email, and PAN matching to prevent redundant agency claims.
  * **Candidate Profile Creation:** Auto-parsed structured profile.
  * **Multi-Parameter Search:** Search candidate database by Skill, Total Experience, Qualification, and Previous Designation.

### 4.4 AI-Based Resume Screening & Intelligent Shortlisting
* **Automated Data Extraction:** Candidate Name, Contact, Education, Experience, Previous Companies, Job Roles, Core & Technical Skills, Industry Experience, and Certifications.
* **AI Match & Scoring Engine:**
  * **Job Match Score (0 - 100%):** Weighted algorithmic match against job description.
  * **Skills Match & Missing Skills Analysis:** Identifies present vs. lacking competencies.
  * **Experience & Qualification Match:** Evaluates tenure and academic prerequisites.
  * **Candidate Strengths & AI Recommendation:** Executive summary explaining candidate fit.
* **Classification Flags:** *Recommended*, *Shortlisted*, *Maybe / Review*, *Not Suitable*. (Final authority remains with HR).

### 4.5 Interview Rounds, Questionnaire & Candidate Lifecycle
* **HR Interview Questionnaire:** Dynamic questionnaire created per designation to evaluate domain knowledge, communication, and culture fit.
* **Recruitment Stage Progression:**
  $$\text{Shortlisted} \rightarrow \text{Questionnaire Sent} \rightarrow \text{HR Interview} \rightarrow \text{Second / Technical Round} \rightarrow \text{Final Interview} \rightarrow \text{Selected} \rightarrow \text{Offer Issued} \rightarrow \text{Joined} \ / \ \text{Rejected / On-Hold}$$
* **Candidate 360° Profile:** Single screen aggregating resume, AI screening results, interview feedback, WhatsApp communication history, offer details, and expected joining date.

---

## 5. Employee Master & Lifecycle Management

Central repository storing all personal, professional, financial, and statutory information of every employee.

```
┌────────────────────────────────────────────────────────┐
│                   EMPLOYEE MASTER 360°                  │
├───────────────────┬───────────────────┬────────────────┤
│ Personal Data     │ Employment Info   │ Financial/KYC  │
├───────────────────┼───────────────────┼────────────────┤
│ • Full Name       │ • Employee ID     │ • Bank Name    │
│ • Profile Photo   │ • Branch/Dept/Role│ • Account No.  │
│ • Mobile & Email  │ • Date of Joining │ • IFSC / SWIFT │
│ • DOB & Gender    │ • Shift / Manager │ • PAN Number   │
│ • Address details │ • Employment Type │ • Aadhaar / ID │
│ • Emergency Cont. │ • Current Status  │ • PF / UAN No. │
└───────────────────┴───────────────────┴────────────────┘
```

| Field Name | Type | Description |
| :--- | :--- | :--- |
| **Employee ID** | String (Unique) | Corporate identifier (e.g., `EMP-10024`). |
| **Employee Name** | String | Official full name matching identity documents. |
| **Profile Photo** | Image Upload | Employee profile picture for system and ID card generation. |
| **Mobile Number & Email** | Contact String | Primary phone number and corporate/personal email. |
| **Date of Birth & Gender** | Date / Enum | Age verification and gender classification for statutory compliance. |
| **Address (Current & Permanent)** | Text Block | Detailed residential records for background verification. |
| **Emergency Contact Details** | String / Relation | Name, phone number, and relationship of emergency contact. |
| **Joining Date** | Date | Official start date used for probation and gratuity calculation. |
| **Department, Designation & Branch** | Dropdowns | Direct structural hierarchy mappings. |
| **Shift Allocation** | Dropdown | Assigned working hours schedule (e.g., General, Night, Rotational). |
| **Reporting Manager** | Dropdown (Emp ID) | Designates direct supervisor for approval workflows. |
| **Bank Account Information** | String / Numbers | Bank Name, Account Number, IFSC Code, Branch Name for payroll transfer. |
| **Government / KYC Details** | Documents & Text | PAN Number, Aadhaar Number, Passport, UAN, ESIC Number. |
| **Employment Status** | Status Enum | *Probation*, *Confirmed / Permanent*, *Notice Period*, *Terminated*, *Resigned*, *Contract*. |

---

## 6. Employee Exit & Separation Management

Standardizes the resignation, offboarding, notice calculation, and clearance process.

| Module Feature | Purpose & Operational Flow |
| :--- | :--- |
| **Resignation Entry** | Submission of formal resignation request through ESS Mobile/Web with reason. |
| **Resignation Date & LWD** | Records initiation date and calculates Last Working Day (LWD) based on policy notice period. |
| **Exit Reason & Notice Period** | Categorization of departure reasons (Career Growth, Relocation, Compensation, Higher Studies). |
| **Exit Approval Workflow** | Multi-stage approvals: Reporting Manager $\rightarrow$ HR Business Partner $\rightarrow$ Department Head. |
| **Asset Return Tracking** | Checklist ensuring all assigned laptops, ID cards, SIMs, and peripherals are returned in working order. |
| **Final Settlement (F&F)** | Computes unbilled salary days, encashable leave balance, pending loan deductions, and gratuity. |
| **Exit Document Generation** | Automated one-click generation of Relieving Letter and Experience Certificate. |
| **Employee Exit History** | Searchable archive of separated personnel records for re-hiring validation. |

---

## 7. Enterprise Asset Management

Controls and tracks company-owned hardware, equipment, and resources assigned to employees.

### 7.1 Asset Categories
* **Hardware:** Laptops, Desktops, Monitors, Tablets, Printers.
* **Telecommunications:** Smartphones, SIM Cards, Dongles / Mi-Fi devices.
* **Fleet & Logistics:** Company Vehicles, Fuel Cards.
* **Office Infrastructure:** Ergonomic Chairs, Standing Desks, Cabin Keys, Access Badges.

### 7.2 Asset Inventory Fields & Lifecycle
| Field Name | Type | Description |
| :--- | :--- | :--- |
| **Asset ID / Serial Code** | Alphanumeric (Unique) | Company tag (e.g., `AST-LPT-0089`) and manufacturer serial code. |
| **Asset Name & Category** | Text / Dropdown | Device model (e.g., "MacBook Pro M3 16GB") and assigned category. |
| **Purchase Date & Value** | Date / Currency | Procurement date and initial purchase price for asset depreciation. |
| **Warranty Details** | Expiry Date / Document | Warranty period, vendor contact, and service SLA document. |
| **Asset Assignment** | Dropdown (Emp ID) | Current employee custodian assigned to the hardware. |
| **Asset Status** | Status Enum | *Available / In-Stock*, *Assigned / In-Use*, *Under Repair*, *Damaged*, *Written-Off*. |
| **Transfer & Return History** | Audit Log | Detailed log of who held the asset, handover dates, and condition reports. |

---

## 8. Document Library & Template Automation

Centralized digital document locker and automated template engine.

### 8.1 Document Repository (Document Library)
* **Document Categories:** Educational Certificates, Identity/KYC Proofs, Previous Experience Letters, Form 16/Tax Docs, Company Policies.
* **Document Expiry Tracking:** Alerts for expiring Visas, Passports, Driving Licenses, and Compliance Certifications.
* **Role-Based Document Access:** Secure download/view permissions with encrypted cloud storage.

### 8.2 Dynamic HR Document Generation
Templates contain dynamic variables (e.g., `{{employee_name}}`, `{{designation}}`, `{{ctc_amount}}`, `{{joining_date}}`):
1. **Offer Letter:** Pre-joining contract outlining designation, compensation components, and joining stipulations.
2. **Joining / Welcome Letter:** Formal confirmation on the first day of employment with team details.
3. **Appointment Letter:** Legally binding employment contract with detailed terms, non-compete clauses, and working policies.
4. **Relieving & Experience Letter:** Post-exit document certifying tenure, final role, and successful clearance.

---

## 9. Time, Attendance & Regularization Management

Tracks employee working hours via Biometrics, Web Clock-in, and GPS-enabled Mobile Attendance.

```
[ Mobile App / Web / Biometric ]
              │
              ▼
   [ Geofence & Shift Check ]
              │
              ▼
┌───────────────────────────────┐
│     Attendance Calculation    │
│  • Present / Absent / Half-Day│
│  • Late Mark / Grace Period   │
│  • Overtime Accumulation      │
└──────────────┬────────────────┘
               │
               ▼
   [ Attendance Regularization ] ◄── Employee requests if missed punch
               │
               ▼
   [ Direct Feed into Payroll ]
```

### 9.1 Attendance Tracking Features & Fields
* **Daily Attendance Register:** Real-time log of daily workforce attendance.
* **Shift Management:** Configurable shift timings, grace periods, lunch breaks, and rotational night shifts.
* **Status Tags:** *Present*, *Absent*, *Late Mark*, *Half Day*, *Weekly Off*, *Holiday*, *On Leave*.
* **Mobile Attendance (Punch In / Punch Out):**
  * Live timestamp capture.
  * **Geofencing / Location Validation:** Ensures punch-in occurs within authorized branch coordinates.
  * Total daily working hours and break hour computation.
* **Attendance Regularization:**
  * Allows employees to request correction for missed punches or technical glitches.
  * Captures Date, Reason (e.g., *Client Meeting*, *Biometric Failure*, *Power Outage*), and Manager Approval.
* **Holiday Calendar & Weekly Off:** Configures branch-specific public holidays, regional festivals, and custom 5-day / 6-day work weeks.

---

## 10. Leave Management & Balance Tracking

Comprehensive leave policies, quota allocations, and multi-tier approval workflows.

### 10.1 Configurable Leave Types
* **Casual Leave (CL):** Short-term unplanned personal time-off.
* **Sick Leave (SL):** Medical emergency / health leaves (with medical certificate attachment support).
* **Paid / Earned Leave (PL/EL):** Accrued privilege leave for planned vacations.
* **Unpaid Leave / Loss of Pay (LOP):** Absences exceeding balance that deduct from payroll.
* **Maternity / Paternity / Emergency Leave:** Specialized statutory leaves.

### 10.2 Leave Application & Balance Lifecycle
| Field / Component | Description |
| :--- | :--- |
| **Leave Type Master** | Global configuration defining accrual rates, encashment rules, and rollover limits. |
| **Leave Application (Mobile/Web)** | Employee selects Leave Type, Start Date, End Date, Number of Days, Reason, and Attachment. |
| **Approval Hierarchy** | Routes to Reporting Manager with Push/Email alerts for Approve/Reject with remarks. |
| **Opening Leave Balance** | Initial leave days credited at the beginning of the financial/calendar leave year. |
| **Earned vs. Used vs. Remaining** | Real-time calculation: $\text{Balance} = \text{Opening} + \text{Earned} - \text{Used} - \text{Pending Approval}$. |

---

## 11. Payroll Processing, Salary Structures & Deductions

An enterprise-grade payroll calculation engine integrated directly with Attendance, Leaves, Overtime, Loans, and Deductions.

```
┌────────────────────────────────────────────────────────┐
│                   MONTHLY PAYROLL ENGINE               │
├──────────────────────────┬─────────────────────────────┤
│ Gross Earnings (+)       │ Deductions (-)              │
├──────────────────────────┼─────────────────────────────┤
│ • Basic Salary           │ • Provident Fund (PF)       │
│ • House Rent Allow (HRA) │ • Professional Tax (PT)     │
│ • Conveyance Allowance   │ • Tax Deducted Source (TDS) │
│ • Special Allowance      │ • Loan EMI Deduction        │
│ • Overtime Amount        │ • Salary Advance Recovery   │
│ • Approved Bonus/Incent. │ • Loss of Pay (LOP Deduct)  │
├──────────────────────────┴─────────────────────────────┤
│   NET PAYABLE SALARY = Total Earnings - Total Deductions│
└────────────────────────────────────────────────────────┘
```

### 11.1 Salary Structures & Components
* **Earnings Components:** Basic Salary, House Rent Allowance (HRA), Conveyance, Special Allowance, Medical Allowance, Custom Allowances.
* **Statutory & Variable Deductions:** Employee Provident Fund (PF), Professional Tax (PT), Tax Deducted at Source (TDS / Income Tax), ESI.
* **Structure Builder:** Define components as fixed monthly values or calculated percentages (e.g., $HRA = 50\% \text{ of Basic}$).

### 11.2 Monthly Payroll Execution Flow
1. **Attendance & Leave Sync:** Fetches payable days after accounting for LOPs and unauthorized absences.
2. **Overtime & Adjustment Calculation:** Adds verified overtime hours, performance bonuses, and incentives.
3. **EMI & Advance Recovery:** Automatically deducts monthly loan installments and salary advances.
4. **Net Salary Computation:** Computes final payout and generates automated PDF Payslips with direct email/mobile distribution.

---

## 12. Employee Loans & Salary Advances

Automated financial assistance workflows with automatic monthly payroll deduction.

### 12.1 Employee Loans
* **Loan Entry Details:** Total loan principal amount, loan approval date, interest rate (if applicable).
* **EMI Configuration:** Monthly repayment installment amount, number of installments.
* **Automatic Payroll Integration:** Deducts EMI every month until principal balance reaches zero.
* **Outstanding Loan Balance:** Real-time visibility into paid installments and remaining liability.

### 12.2 Salary Advances
* **Advance Request Workflow:** Employee requests emergency mid-month advance via mobile application.
* **Approval & Settlement:** Manager/HR approval, one-time or split deduction in the following salary cycle.

---

## 13. Overtime & Payroll Adjustments

### 13.1 Overtime Management
* **Overtime Tracking:** Auto-calculated from biometric/mobile checkout logs exceeding scheduled shift hours.
* **Overtime Rate & Multiplier:** Configurable multipliers (e.g., $1.5\times$ or $2.0\times$ hourly rate for weekends/holidays).
* **Approval & Payroll Integration:** Overtime requires manager sign-off prior to inclusion in the monthly salary register.

### 13.2 Miscellaneous Payroll Adjustments
* **Positive Adjustments (Additions):** Spot bonuses, festive bonuses, project milestone incentives, referral rewards.
* **Negative Adjustments (Deductions):** Disciplinary penalties, asset damage charges, notice shortage recoveries.

---

## 14. Expenses & Reimbursement Management

Simplifies employee business expense claims with receipt uploads and manager approvals.

### 14.1 Expense Categories
* **Travel & Lodging:** Flight/Train tickets, Hotel accommodations, Daily allowances.
* **Local Conveyance & Fuel:** Cab fares, mileage reimbursement, fuel receipts.
* **Meals & Entertainment:** Client dinners, team lunches.
* **Communication & Utilities:** Internet bills, mobile postpaid connections.
* **Office & Operational Supplies:** Stationery, client event materials.

### 14.2 Expense Lifecycle & Fields
* **Mobile Submission:** Date, Category, Amount, Description, and Camera Capture / Photo Upload of Bill/Receipt.
* **Manager & Finance Review:** Multi-level approval with audit remarks.
* **Reimbursement Status Tracking:** *Submitted*, *Under Review*, *Approved*, *Rejected*, *Settled / Paid*.

---

## 15. Employee Task Management

An integrated lightweight task management system to assign, monitor, and evaluate team productivity within the HRMS.

* **Task Creation Fields:** Task Title, Detailed Description, Assignee (Individual Employee, Team, or Department), Priority (*Low*, *Medium*, *High*, *Urgent*), Start Date, Due Date, File Attachments.
* **Checklists & Subtasks:** Step-by-step progress tracking within a task.
* **Task Statuses:** *New*, *Assigned*, *In Progress*, *Under Review*, *Completed*, *Overdue*.

---

## 16. Employee Self-Service (ESS) Mobile Application

Dedicated mobile interface for employees to perform HR actions without desktop dependency.

```
┌───────────────────────────────────────────────────┐
│               ESS MOBILE APP MODULES              │
├─────────────────────────┬─────────────────────────┤
│ Attendance & Time       │ Finance & Payroll       │
│ • Geofenced Punch In/Out│ • View & Download Slip  │
│ • View Punch History    │ • Request Salary Advance│
│ • Apply Regularization  │ • Loan Repayment Status │
├─────────────────────────┼─────────────────────────┤
│ Leaves & Calendar       │ Expense & Profile       │
│ • Leave Balance Counter │ • Upload Expense Bills  │
│ • Apply for Leave       │ • Track Reimbursement   │
│ • Company Holiday List  │ • Update KYC/Doc Locker │
└─────────────────────────┴─────────────────────────┘
```

---

## 17. Reports & Analytics Suite

Centralized reporting hub generating real-time tabular and exportable reports (Excel/CSV/PDF).

```
REPORTS & ANALYTICS
 ├── Employee Master Reports (Active, Exited, New Joinings, Branch/Dept-wise)
 ├── Attendance Reports (Daily Logs, Monthly Summary, Latecomers, Absenteeism, OT)
 ├── Leave Reports (Balance Statements, Usage Trends, Department Summaries)
 ├── Payroll Reports (Salary Registers, Bank Transfer Sheets, PF/PT/TDS Summaries)
 ├── Expense Reports (Employee-wise, Category-wise, Settlement Audits)
 ├── Asset Reports (Asset Master Register, Current Custodians, Warranty Logs)
 └── Recruitment Analytics (Sourcing Conversion, Time-to-Hire, Recruiter Metrics)
```

---

## 18. User Management, Roles & Permissions (RBAC)

Enterprise-grade Role-Based Access Control (RBAC) ensuring strict data segregation and operational security.

### 18.1 User Profile Administration
* User creation, credential management, profile activation/deactivation, and employee ID binding.

### 18.2 Granular Permissions Matrix
For each module (e.g., *Employees*, *Payroll*, *Attendance*, *Recruitment*, *Expenses*), access is granted across specific operations:
* **View Permission:** Read-only access to records.
* **Add Permission:** Authority to create new records.
* **Edit Permission:** Authority to update existing records.
* **Delete Permission:** Authority to purge or soft-delete records.
* **Approval Permission:** Authority to approve/reject operational requests.
* **Report Permission:** Access to view and export analytics.
* **Mobile App Access:** Configures whether the user has access to mobile self-service or admin functions.

---

## 19. System Settings & Enterprise Configuration

Centralized system parameters managing organizational identity and platform policies.

* **Company Profile & Branding:** Organization name, logo, custom color branding, portal title, official correspondence header/footer.
* **Financial Year Configuration:** Active fiscal cycle for payroll calculations and tax filing.
* **Payroll Configuration:** Standard working days per month (Calendar Days vs. Fixed 26/30 Days), rounding rules.
* **Attendance Settings:** Grace period for late arrivals, half-day cut-off hours, geofence radius threshold.
* **Leave Settings:** Annual leave rollover limit, maximum consecutive leave rules.
* **Notification Engine:** SMTP / SMS gateway setup, automated email alerts for approvals, birthdays, work anniversaries, and payslip dispatch.
* **Document Templates:** Header/footer layout, authorized digital signatures, seal images.

---
*Documentation compiled from system specifications and requirement blueprints.*
