# CMK HRMS - Enterprise User Credentials & Access Directory

This document contains the official differentiated login credentials for all roles in the **CMK HRMS (Human Resource Management System)**.

> **Security Note:** Sample login buttons and quick account switching menus have been permanently removed from the application. Users must sign in with their individual work email and password. Sessions are protected via JWT tokens and encrypted password hashes (bcrypt).

---

## 1. Primary Differentiated Role Credentials

| Role | Name & Title | Login ID (Work Email) | Password | Employee Code | Department | Access Scope |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Super Admin** | Ghanshyambhai Chovatiya *(Director)* | `admin@cmkindia.com` | `SuperAdmin@2026` | `DIR-111` | Management | Full Enterprise Control, RBAC Suite, System Settings, Audit Logs, Working Sites |
| **HR Manager** | Riddhi Yogesh Puranik *(HR & Admin)* | `career@cmkindia.com` | `HRManager@2026` | `1045` | HR & Admin | Employee Directory & Dossiers, Salary & PF/Diwali Bonus Config, Stage 2 Leave Approvals, Recruitment & ATS |
| **Dept Manager** | Deshani Nikunj Ashokbhai *(Manager)* | `nikunjdesani24@gmail.com` | `DeptManager@2026` | `8` | Purchase | Squad Roster, Stage 1 Leave Approvals (Forward to HR), Attendance Oversight, Team Task Delegation |
| **Employee (ESS)** | Ronak Rajeshbhai Chavda *(Sr Executive)* | `chavadaronak51446@gmail.com` | `Employee@2026` | `12` | Account | Personal Portal (ESS), Leave Applications (1.5/mo, max 3 days), Geofenced Punch-in, Payslip Downloads |

---

## 2. Department Managers Directory (Operations & Approvals)

All department managers can approve **Stage 1 Leave Requests** for their respective teams and forward them to HR for final sign-off.

| Department | Manager Name | Login ID (Work Email) | Password | Employee Code |
| :--- | :--- | :--- | :--- | :--- |
| **Purchase** | Deshani Nikunj Ashokbhai | `nikunjdesani24@gmail.com` | `DeptManager@2026` | `8` |
| **Dispatch** | Rathod Aavesh Sazidbhai | `aveshrathod575@gmail.com` | `Admin@123456` | `71` |
| **QC / QA** | Jayeshkumar Premajibhai Chaudhari | `jpchaudhari2014@gmail.com` | `Admin@123456` | `16` |
| **Production** | Pipalava Achyut Jivrajbhai | `ajpiplava@gmail.com` | `Admin@123456` | `4` |
| **Store** | Babariya Vipul Babubhai | `vipool.babariya@gmail.com` | `Admin@123456` | `14` |
| **NPD** | Haresh Viradiya | `hareshviradiya4@gmail.com` | `Admin@123456` | `86` |
| **Sales & Marketing** | Dheeraj Kashyap | `dhreerajcmkindia@gmail.com` | `Admin@123456` | `10003` |

---

## 3. Sample Employee Accounts (ESS - Self Service)

Employees can view their personal attendance logs, download statutory salary slips, track their 1.5 days/month leave quota, and apply for up to 3 days of leave per application.

| Employee Name | Designation | Login ID (Email) | Password | Employee Code | Department |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Ronak Rajeshbhai Chavda** | Sr Executive | `chavadaronak51446@gmail.com` | `Employee@2026` | `12` | Account |
| **Mahesh Dhirubhai Shiyal** | Dispatch Lead | `shiyalmahesh1992@gmail.com` | `Admin@123456` | `9` | Dispatch |
| **Dipendra Singh Jadon** | Sales Executive | `dipen.sinjadon@gmail.com` | `Admin@123456` | `2009` | Sales & Marketing |
| **Bhargav Khuman** | Store Assistant | `bhargavkhuman97@gmail.com` | `Admin@123456` | `15` | Store |
| **Santosh Surani** | Operator | `emp70@cmkindia.com` | `Admin@123456` | `70` | Production |

*(Note: All other 100+ employees in the company database can sign in using their registered work email with default password `Admin@123456`)*.

---

## 4. Key Security Policies Enforced

1. **Authentication:** Authenticates against live MySQL database (`cmk_hrms`) with bcrypt password hashing and JWT authorization tokens.
2. **No Role Switching Shortcuts:** The quick role switcher menu in the Header and Sidebar has been eliminated. Role permissions are strictly tied to the authenticated user account.
3. **Clean Enterprise Login Screen:** Sample login pills and one-click demo shortcuts have been removed from the login screen.
4. **Leave Policy Guard:** Single leave rule (1.5 days/month accrued with rollover); maximum 3 days permitted per leave application.
