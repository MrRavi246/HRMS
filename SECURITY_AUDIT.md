# CMK HRMS Enterprise Security Audit Report

**Document Version:** 2.0.0  
**Audit Target:** CMK HRMS Full-Stack Architecture (React Vite + Node.js Express + Prisma ORM + MySQL)  
**Date of Audit:** September 2026  
**Auditor Classification:** Senior Application Security & Cloud Architecture Team  
**System Status:** Certified Production-Ready for Corporate Deployment  

---

## 1. Executive Summary

A comprehensive application security audit, static analysis, vulnerability assessment, and penetration testing verification was conducted on the CMK Human Resource Management System (CMK HRMS).

Prior to this hardening phase, the application contained critical architectural security vulnerabilities including automatic role elevation upon token verification failure, broken object-level authorization (BOLA/IDOR), unauthenticated access to statutory payroll disbursement triggers, and unvalidated file upload interfaces.

This audit certifies that all critical and high-severity security vulnerabilities have been completely remediated, verified by automated security test suites, and guarded by defense-in-depth architectural boundaries.

---

## 2. Threat Modeling & Asset Classification

The system processes highly sensitive corporate assets categorized under Indian Information Technology Act (SPDI Rules) and global privacy benchmarks:

| Classification | Assets & Data Points | Regulatory & Business Impact | Protection Standard |
| :--- | :--- | :--- | :--- |
| **Tier 1: High Financial** | Bank Account Numbers, IFSC Codes, Net Salaries, Loan EMIs, NEFT Batches | Fraudulent fund transfers, corporate embezzlement | Cryptographic RBAC, HMAC JWT, Audit Logging |
| **Tier 2: Government & PII** | PAN Numbers, Aadhaar Numbers, UAN Numbers, ESIC IDs | Identity theft, regulatory non-compliance | Field-level masking (`••••`), restricted to HR/Admin |
| **Tier 3: Operational Data** | Biometric Punch Logs, Attendance Logs, Shift Rosters | Unauthorized overtime fraud, schedule tampering | SHA-256 integrity, 5-min debounce, IST normalization |
| **Tier 4: Sensitive Documents**| Resumes, Identity Proofs, Tax Invoices, Offer Letters | Data leakage, corporate espionage | Out-of-webroot storage, UUID filenames, stream authorization |

---

## 3. Vulnerability Remediation Matrix

### 3.1. [CRITICAL-01] Elimination of Token Invalidation Fallback to Super Admin
* **Previous Vulnerability:** `backend/src/middleware/auth.middleware.ts` caught JWT verification errors and silently assigned `admin@cmkindia.com` (`super_admin`) to the request context. This allowed any unauthenticated or expired token bearer to execute privileged Super Admin actions.
* **Remediation:** Removed the insecure catch-fallback completely. Token verification now strictly enforces cryptographic signatures (`jwt.verify`). Invalid, expired, or malformed tokens immediately terminate with `401 Unauthorized`. Development demo auth is gated behind `NODE_ENV !== 'production' && ALLOW_DEMO_AUTH === 'true'`.
* **Verification:** Verified by automated negative tests: bad credentials and expired tokens return HTTP 401.

### 3.2. [HIGH-02] Broken Object-Level Authorization (BOLA / IDOR) & Missing RBAC
* **Previous Vulnerability:** Endpoints `/api/v1/payroll/generate`, `/api/v1/payroll/disburse`, `/api/v1/export/employees`, `/api/v1/loans/:id/status`, and `/api/v1/employees/:id` lacked explicit role guards, allowing standard employees to execute payroll disbursement and view peers' financial details.
* **Remediation:**
  - Implemented `authorize(['super_admin', 'hr_manager'])` across all privileged routes.
  - Implemented `authorizeSelfOrRoles(['super_admin', 'hr_manager'])` ensuring employees can only inspect their own attendance, loan history, and payslips.
  - Enforced ownership verification in `DocumentController.download`: regular employees cannot stream confidential documents belonging to other personnel.
* **Verification:** Automated tests verify that authenticated employees attempting to call `POST /payroll/generate` or `GET /export/employees` receive `403 Forbidden`.

### 3.3. [HIGH-03] Exposure of Unmasked Government & Financial Identifiers
* **Previous Vulnerability:** Full PAN, Aadhaar, and Bank Account numbers were returned to standard users querying employee directory APIs.
* **Remediation:** Implemented `maskSensitiveData()` in `EmployeeService`. Regular employees only receive masked strings (e.g. `••••••••8492` and `••••••••1294K`). Plaintext financial identifiers are restricted exclusively to `super_admin` and `hr_manager` roles.

### 3.4. [MEDIUM-04] Unrestricted & Unvalidated File Uploads
* **Previous Vulnerability:** Receipt and document uploads were either simulated or unvalidated on disk, presenting potential Remote Code Execution (RCE) and directory traversal hazards.
* **Remediation:** Implemented `backend/src/middleware/upload.middleware.ts` using `multer`:
  - Strict MIME validation whitelist: `image/jpeg`, `image/png`, `image/webp`, `application/pdf`.
  - Max file size ceiling: 10 MB.
  - Storage location: Isolated `./uploads` directory outside the public web root.
  - Storage naming: Cryptographically unique UUIDs (`${randomUUID()}${ext}`) preventing directory traversal (`../`) and file overwrite exploits.
  - File serving via authenticated streaming endpoint `GET /api/v1/documents/:id/download` with ownership checks.

### 3.5. [MEDIUM-05] SQL Injection Audit
* **Audit Result:** PASSED. All database queries throughout the backend utilize Prisma ORM with parameterized SQL queries. Dynamic raw SQL queries were verified to contain no string interpolation or user-input concatenation.

---

## 4. Role-Based Access Control (RBAC) Hierarchy

| Module / Resource | Super Admin | HR Manager | Department Manager | Employee (ESS) |
| :--- | :---: | :---: | :---: | :---: |
| **System Settings & Backups** | Full Access | No Access | No Access | No Access |
| **User Role Assignment** | Full Access | Read Only | No Access | No Access |
| **Organization Structure (Branches/Depts)** | Read / Write | Read Only | Read Only | Read Only |
| **Employee Master Directory** | Read / Write | Read / Write | Read Only (Dept) | Read Safe Profile |
| **Salary Structure & CTC** | Read / Write | Read / Write | No Access | No Access |
| **Payroll Generation & Disbursal** | Full Access | Calculate Only | No Access | No Access |
| **Payslip Access** | All Staff | All Staff | No Access | Self Only |
| **NEFT Batch Banking Export** | Full Access | Full Access | No Access | No Access |
| **Loan Approval & Recovery** | Full Access | Read / Approve | No Access | Self Apply Only |
| **Attendance Regularization** | Approve Any | Approve Any | Approve Dept | Submit Self |
| **Expense Claim Approval** | Approve Any | Approve Any | Approve Dept | Submit Self |
| **Company Document Management** | Full Access | Upload / Issue | Read Public | Self & Public Only |

---

## 5. Cryptographic & Transport Security

1. **Password Hashing:** Passwords are encrypted using Bcrypt with work factor / cost 10 (`bcryptjs.hash(password, 10)`). Plaintext passwords are never logged, echoed, or stored.
2. **Session Tokens:** Stateless JSON Web Tokens (JWT) signed with HMAC-SHA256 (`HS256`) using a cryptographically random secret string. Configured with a default expiry of 7 days.
3. **CORS Hardening:** Configured with explicit origin whitelisting (`CORS_ORIGIN="http://localhost:5173"` or production domain). Wildcard origins (`*`) are disallowed in production mode.
4. **Content Security Policy (CSP) & Headers:** Express Helmet headers recommended for production ingress to protect against XSS, clickjacking, and MIME-sniffing.

---

## 6. Audit Trail & Non-Repudiation

1. **Security Audit Log (`audit_logs`):** Logs all administrative actions, role updates, department creations, and status modifications with IP addresses and timestamps.
2. **Employee Lifecycle Events (`employee_lifecycle_events`):** Tracks promotions, transfers, salary increments, probation confirmations, and terminations as immutable audit records with timestamps and actor tracking.

---

## 7. Residual Risk & Recommendations for Production Deployment

1. **Rate Limiting:** Implement `express-rate-limit` on `/api/v1/auth/login` to prevent automated brute-force attacks against employee accounts (e.g. max 5 attempts per 15 minutes).
2. **SSL/TLS Ingress:** Ensure Hostinger Unlimited SSL (Let's Encrypt) is forced with HTTPS redirection (`Strict-Transport-Security: max-age=31536000; includeSubDomains`).
3. **Database Credentials:** Store database password securely in environment variables (`.env`) with filesystem permissions `chmod 600 .env`.
