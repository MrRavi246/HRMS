# CMK HRMS (Human Resource Management System)

[![Node.js Version](https://img.shields.io/badge/node.js-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61dafb.svg)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.x-646cff.svg)](https://vitejs.dev/)
[![Express](https://img.shields.io/badge/Express-4.x-lightgrey.svg)](https://expressjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma-5.x-2D3748.svg)](https://www.prisma.io/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-orange.svg)](https://www.mysql.com/)

Enterprise-grade, multi-tenant Human Resource Management System tailored for manufacturing and corporate operations. Features full employee lifecycle tracking, payroll computation with Indian statutory compliance (PF, ESIC, PT, TDS), attendance scheduling with hardware biometric synchronization, leaves, expense claims, assets, and role-based permissions.

---

## 📑 Table of Contents

1. [Architecture & System Overview](#1-architecture--system-overview)
2. [Technology Stack](#2-technology-stack)
3. [Prerequisites](#3-prerequisites)
4. [Local Development Setup (Step-by-Step)](#4-local-development-setup-step-by-step)
   - [Step 1: Clone Repository & Install Dependencies](#step-1-clone-repository--install-dependencies)
   - [Step 2: Environment Configuration](#step-2-environment-configuration)
   - [Step 3: Database Provisioning & Schema Migration](#step-3-database-provisioning--schema-migration)
   - [Step 4: Seed Initial Data](#step-4-seed-initial-data)
   - [Step 5: Start Development Servers](#step-5-start-development-servers)
5. [Default Access Credentials](#5-default-access-credentials)
6. [Core System Modules](#6-core-system-modules)
7. [Biometric Hardware Sync Integration](#7-biometric-hardware-sync-integration)
8. [Automated Background Schedulers & Cron Jobs](#8-automated-background-schedulers--cron-jobs)
9. [Production Deployment (Hostinger Unlimited / Cloud)](#9-production-deployment-hostinger-unlimited--cloud)
   - [Automated One-Command Hostinger Packaging](#automated-one-command-hostinger-packaging)
   - [Manual Hostinger Deployment Steps](#manual-hostinger-deployment-steps)
10. [NPM Scripts Reference](#10-npm-scripts-reference)
11. [Troubleshooting & FAQ](#11-troubleshooting--faq)

---

## 1. Architecture & System Overview

CMK HRMS operates as a decoupled client-server architecture capable of running as separate processes during development, or as a single, unified Node.js ingress server in production.

```
                          Internet / Local Network
                                     │
                     HTTPS (443) / Development (5173 / 5001)
                                     │
                                     ▼
                      ┌───────────────────────────────┐
                      │    Hostinger / Nginx Proxy    │
                      └───────┬───────────────┬───────┘
                              │               │
        Path: /* (SPA)        ▼               ▼         Path: /api/v1/* (REST API)
   ┌──────────────────────────────┐       ┌──────────────────────────────┐
   │     React 18 Frontend        │       │    Express 4 Backend API     │
   │  - Vite + Tailwind CSS       │       │  - TypeScript + Prisma ORM   │
   │  - TanStack React Query      │       │  - Socket.io (Realtime)      │
   │  - Zustand State Management  │       │  - JWT Auth + RBAC Guards    │
   │  - Lucide Icons              │       │  - Helmet + Rate Limiter     │
   └──────────────────────────────┘       └──────────────┬───────────────┘
                                                         │
                                                         ▼
                                          ┌──────────────────────────────┐
                                          │       MySQL 8 Database       │
                                          │   - 107 Employee Records     │
                                          │   - Punch & Attendance Logs  │
                                          │   - Payroll, Leaves, Assets  │
                                          └──────────────────────────────┘
                                                         ▲
                                                         │ Outbound HTTPS Sync
                                          ┌──────────────┴───────────────┐
                                          │  Local Biometric Sync Agent  │
                                          │  (Windows / SQL Express)     │
                                          └──────────────────────────────┘
```

---

## 2. Technology Stack

### Frontend Application (`src/`)
- **Framework:** React 18 with TypeScript 5
- **Bundler:** Vite 5 (ultra-fast HMR and optimized production code-splitting)
- **Styling:** Tailwind CSS 3 with CSS variables supporting Light and Dark modes
- **State Management:** Zustand (Client-side user state) + TanStack React Query 5 (Server cache)
- **Routing:** React Router DOM 7
- **UI Icons & Utilities:** Lucide React, clsx, tailwind-merge, html2canvas, qrcode

### Backend REST API (`backend/src/`)
- **Runtime:** Node.js (>= 18.0.0, recommended Node 20 LTS)
- **Framework:** Express 4 with ES Modules (`"type": "module"`)
- **Language:** TypeScript 5 compiled via `tsc`
- **Database & ORM:** MySQL 8.0 + Prisma ORM 5 (`backend/prisma/schema.prisma`)
- **Realtime:** Socket.io 4 for live notification feeds and attendance punch pings
- **Security:** Helmet, CORS, Express-Rate-Limit, Bcrypt.js, JsonWebToken (JWT)
- **File Uploads:** Multer with secure disk storage (`uploads/`)

---

## 3. Prerequisites

Before installing the application locally, ensure you have:

1. **Node.js:** `v18.0.0` or higher (`node -v`) — [Download Node.js LTS](https://nodejs.org)
2. **NPM:** `v9.0.0` or higher (`npm -v`)
3. **MySQL Server:** `v8.0` or higher running locally (via XAMPP, MySQL Community Server, or Docker)
4. **Git:** Installed on your development environment

---

## 4. Local Development Setup (Step-by-Step)

### Step 1: Clone Repository & Install Dependencies

Clone the codebase and install dependencies for both the frontend and backend:

```bash
# 1. Clone the repository
git clone https://github.com/your-org/cmk-hrms.git
cd cmk-hrms

# 2. Install root dependencies (Frontend + dev tooling)
npm install

# 3. Install backend dependencies
npm --prefix backend install
```

---

### Step 2: Environment Configuration

The application requires two `.env` files: one in the project root and one inside `backend/`.

#### A. Root `.env` (Frontend & Unified Server Config)
Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Ensure `.env` contains:
```ini
# Port for the Node backend server
PORT=5001
NODE_ENV=development

# MySQL Database URL for Prisma ORM
DATABASE_URL="mysql://root:@localhost:3306/cmk_hrms"

# JWT Authentication
JWT_SECRET="cmk_hrms_super_secure_enterprise_jwt_secret_key_2026_!@#$"
JWT_EXPIRES_IN="7d"
ALLOW_DEMO_AUTH="true"

# CORS Whitelist for local development
CORS_ORIGIN="http://localhost:5173"

# Frontend API base URL
VITE_API_BASE_URL="http://localhost:5001/api/v1"
```

#### B. Backend `.env` (`backend/.env`)
Create or verify `backend/.env`:

```ini
PORT=5001
NODE_ENV=development
DATABASE_URL="mysql://root:@localhost:3306/cmk_hrms"
JWT_SECRET="cmk_hrms_super_secure_enterprise_jwt_secret_key_2026_!@#$"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="http://localhost:5173"
ALLOW_DEMO_AUTH="false"
```

> **Note on MySQL Credentials:**  
> Adjust `root:@localhost:3306` to match your local MySQL username and password (e.g. `mysql://root:password@localhost:3306/cmk_hrms`).

---

### Step 3: Database Provisioning & Schema Migration

1. **Create the database in MySQL:**
   Open MySQL CLI, phpMyAdmin, or MySQL Workbench and run:
   ```sql
   CREATE DATABASE IF NOT EXISTS cmk_hrms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. **Generate the Prisma Client:**
   ```bash
   npm run prisma:generate
   ```

3. **Synchronize Schema to MySQL:**
   Push the schema models into your fresh MySQL database:
   ```bash
   npm run db:push
   ```

   *Alternatively, if you prefer importing the full production database dump with existing schema and seed data:*
   ```bash
   mysql -u root -p cmk_hrms < cmk_hrms_production_dump.sql
   ```

---

### Step 4: Seed Initial Data

Run the database seeder to populate the initial company (`CMK Enterprise HQ`), 11 departments, roles, super administrator, and employee records:

```bash
npm run db:seed
```

This populates:
- **Company:** `CMK Enterprise HQ` (`cmk-enterprise`)
- **Departments (11):** Management, Production, Sales & Marketing, Dispatch, Account, QC/QA, HR & Admin, Purchase, Store, NPD, IT.
- **Roles:** `super_admin`, `hr_manager`, `department_manager`, `employee`.
- **Master Admin:** `admin@cmkindia.com`.
- **Employees:** 107 genuine company employee profiles loaded from `backend/src/data/employees_master_ctc.json`.

---

### Step 5: Start Development Servers

Start both the frontend and backend servers concurrently with a single command:

```bash
npm run dev
```

This starts:
- 🌐 **Frontend (Vite):** [http://localhost:5173](http://localhost:5173)
- 🚀 **Backend REST API:** [http://localhost:5001](http://localhost:5001)
- 📋 **Health Check Endpoint:** [http://localhost:5001/api/v1/health](http://localhost:5001/api/v1/health)

To run them separately in individual terminals:
```bash
# Terminal 1: Backend only
npm run dev:backend

# Terminal 2: Frontend only
npm run dev:frontend
```

---

## 5. Default Access Credentials

After running `npm run db:seed`, use the following accounts to test different roles:

| Role | Email Address | Password | Permissions & Scope |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@cmkindia.com` | `SuperAdmin@2026` | Enterprise Director, system administration, payroll approvals, device integrations, master settings |
| **HR Manager** | `hr@cmkindia.com` | `Employee@2026` | Workforce management, candidate recruitment, leave & attendance adjustments |
| **Dept Manager (Account)** | `acc.manager@cmkindia.com` | `Employee@2026` | Departmental approvals, expense claims, attendance audits |
| **Employee (ESS)** | *Any employee email* | `Employee@2026` | Self-Service portal, apply for leave, punch history, payslip downloads |

*(Alternative passwords or historical accounts can be referenced in `password.md`)*.

---

## 6. Core System Modules

1. **Enterprise Dashboard & Admin Suite:**
   - Real-time headcount, daily presence %, active leaves, and pending approvals.
   - Comprehensive organization hierarchy and department analytics.

2. **Employee Master Directory:**
   - 107 employee profiles with complete KYC, bank details, Aadhaar, PAN, and UAN numbers.
   - Lifecycle events (Onboarding, promotions, transfers, salary revisions, exits).

3. **Attendance & Shift Management:**
   - Real-time punch in/out stream via WebSockets.
   - Shift assignments (General, Morning, Night), grace periods, and late penalty calculations.
   - Automated 23:55 IST End-of-Day auto-close attendance cron.

4. **Payroll & Indian Compliance Engine:**
   - Earnings: Basic, HRA, DA, Special Allowance, Overtime.
   - Deductions: Provident Fund (PF), ESIC, Professional Tax (PT), TDS, Loan Repayments.
   - Downloadable payslips (HTML2Canvas / PDF export).
   - Automated **NEFT Banking File Generator** formatted for HDFC / SBI / ICICI direct corporate payouts.

5. **Leave & Expense Management:**
   - Configurable leave policies (Casual, Sick, Earned, Maternity).
   - Multi-tier approval workflows (Department Manager -> HR -> Admin).
   - Expense claim tracking with receipt proof upload attachments.

6. **Asset & Document Management:**
   - Hardware and tool assignments (Laptops, SIM cards, ID badges).
   - Secure encrypted document repository.

---

## 7. Biometric Hardware Sync Integration

CMK HRMS features an enterprise-grade biometric integration layer that synchronizes local office fingerprint/face scanners without requiring public IP addresses or incoming firewall ports.

### How it works:
1. Physical devices (ZKTeco, eSSL, Matrix) write attendance punches to a local Microsoft SQL Server Express database.
2. The companion **CMK HRMS Local Sync Agent** (`hrms-local-sync-agent`) runs as an autonomous Windows Service on the office PC.
3. The Sync Agent sends incremental punch logs outbound over HTTPS (`POST /api/v1/integration/attendance/sync`) authenticated via device secret tokens.
4. The cloud backend performs deterministic SHA-256 deduplication, verifies employee codes against the 107 master employees, and triggers shift calculation rules.

### Registering a Biometric Device in HRMS:
1. Log in to CMK HRMS as **Super Admin**.
2. Navigate to **Admin Suite** -> **Integrations** -> **Attendance Sync**.
3. Click **Register Device**.
4. Set Device ID: `OFFICE-PC-01`, Device Name: `Main Office Biometric Laptop`.
5. Copy the generated `cmk_sync_...` token and paste it into `.env` of `hrms-local-sync-agent`.
6. See the [Local Sync Agent Documentation](../hrms-local-sync-agent/README.md) for full Windows installation instructions.

---

## 8. Automated Background Schedulers & Cron Jobs

### 1. Daily End-of-Day (EOD) Attendance Auto-Close
- **File:** `backend/src/index.ts`
- **Schedule:** Runs every night at **23:55 (11:55 PM IST)**.
- **Action:** Evaluates all employees without an "Out" punch, marks half-day or absent according to company policy, records shift durations, and finalizes attendance for payroll calculation.

### 2. Device Heartbeat Monitor
- Monitors active biometric agents. If an agent fails to send a heartbeat within 5 minutes, status is updated to `OFFLINE` in the Admin Suite.

---

## 9. Production Deployment (Hostinger Unlimited / Cloud)

CMK HRMS is optimized for **Hostinger Unlimited Shared Web Hosting (hPanel)** with Node.js Selector, as well as Hostinger Cloud / VPS.

### Automated One-Command Hostinger Packaging

The project includes an automated builder that compiles the React SPA, builds the Express TypeScript backend, bundles the MySQL migration dump, and produces a single zip file ready for upload:

```bash
npm run package:hostinger
```

This generates `cmk-hrms-hostinger-deploy.zip` in the root folder containing:
- `dist/` (Compiled production frontend static assets)
- `backend/dist/` (Compiled backend JavaScript)
- `backend/prisma/` (Prisma database schema)
- `server.js` (Unified entry point for Hostinger Node.js)
- `cmk_hrms_production_dump.sql` (Complete master database dump)
- `.env.example` (Configured production template)

---

### Manual Hostinger Deployment Steps

#### Step 1: Database Setup in Hostinger hPanel
1. Log into **Hostinger hPanel** -> **Databases** -> **MySQL Databases**.
2. Create a new database:
   - Database Name: `u123456789_cmkhrms`
   - Database User: `u123456789_cmkadmin`
   - Password: `<STRONG_PASSWORD>`
3. Click **Enter phpMyAdmin**.
4. Select the database -> click **Import** tab -> choose `cmk_hrms_production_dump.sql` -> click **Go**.

#### Step 2: Upload Files via Hostinger File Manager
1. Open **File Manager** in hPanel.
2. Upload `cmk-hrms-hostinger-deploy.zip` into `domains/cmkhr.com/` (or `public_html/`).
3. Right-click the zip file and click **Extract**.
4. Duplicate `.env.example` to `.env`.
5. Edit `.env` and set:
   ```ini
   PORT=5001
   NODE_ENV=production
   DATABASE_URL="mysql://u123456789_cmkadmin:YOUR_PASSWORD@localhost:3306/u123456789_cmkhrms"
   JWT_SECRET="YOUR_RANDOM_LONG_SECRET_KEY_2026"
   CORS_ORIGIN="https://cmkhr.com,https://www.cmkhr.com"
   ALLOW_DEMO_AUTH=false
   ```

#### Step 3: Configure Hostinger Node.js Selector
1. In hPanel, go to **Advanced** -> **Node.js**.
2. Click **Create Application**:
   - **Node.js Version:** `20.x` or `18.x` LTS
   - **Application Mode:** `Production`
   - **Application Root:** Path where you extracted files (e.g., `domains/cmkhr.com/public_html`)
   - **Application URL:** `cmkhr.com`
   - **Application Startup File:** `server.js`
3. Click **Create**.
4. Click **Run NPM Install** (or install via SSH: `npm install --omit=dev`).
5. Click **Start Application**.

#### Step 4: Configure LiteSpeed `.htaccess`
If serving frontend statically through LiteSpeed and reverse proxying API requests, ensure `.htaccess` is configured:

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /

  # Force HTTPS
  RewriteCond %{HTTPS} off
  RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

  # Proxy API requests to Node backend
  RewriteRule ^api/v1/(.*)$ http://127.0.0.1:5001/api/v1/$1 [P,L]

  # Route all other requests to SPA index.html
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule ^ index.html [L]
</IfModule>
```

#### Step 5: Verification
Visit `https://cmkhr.com/api/v1/health` to confirm the backend and MySQL database are responding, then open `https://cmkhr.com/` in your browser.

---

## 10. NPM Scripts Reference

### Root Directory Commands:
| Command | Action |
| :--- | :--- |
| `npm run dev` | Runs both Frontend (Vite) and Backend (Express) concurrently |
| `npm run dev:frontend` | Starts only the Vite frontend dev server on port 5173 |
| `npm run dev:backend` | Starts only the Express backend with hot reloading on port 5001 |
| `npm run build` | Compiles Vite frontend, generates Prisma client, and compiles backend |
| `npm run start` | Starts the unified production server via `server.js` |
| `npm run prisma:generate` | Generates the strongly typed Prisma Client |
| `npm run db:push` | Pushes the Prisma schema to the MySQL database without migrations |
| `npm run db:seed` | Populates database with company, roles, admin, and 107 employees |
| `npm run package:hostinger`| Builds and bundles the entire application for Hostinger deployment |

### Backend Directory Commands (`cd backend`):
| Command | Action |
| :--- | :--- |
| `npm run dev` | Runs Express backend using `tsx watch` |
| `npm run build` | Generates Prisma client and compiles TypeScript to `dist/` |
| `npm run start` | Generates Prisma client and starts production compiled server |
| `npm run prisma:db:push` | Synchronizes database schema |
| `npm run prisma:seed` | Runs seed script |

---

## 11. Troubleshooting & FAQ

### 1. `Error: P1001: Can't reach database server at localhost:3306`
- **Cause:** MySQL service is not running or credentials in `DATABASE_URL` are incorrect.
- **Fix:** Start MySQL in XAMPP or Windows Services. Check the username and password in `.env` and `backend/.env`.

### 2. `CORS policy: origin ... not allowed`
- **Cause:** Frontend URL is not in the `CORS_ORIGIN` whitelist.
- **Fix:** Add your client URL to `CORS_ORIGIN` in `.env` (e.g. `CORS_ORIGIN="http://localhost:5173,http://localhost:5174"`).

### 3. `PrismaClientInitializationError: Binary engine not found`
- **Cause:** Prisma client was generated for a different operating system.
- **Fix:** Re-run `npx prisma generate` in the `backend/` folder on the host machine.

### 4. `EADDRINUSE: address already in use :::5001`
- **Cause:** Another process is holding port 5001.
- **Fix:** Stop existing Node processes:
  - Windows: `netstat -ano | findstr :5001` followed by `taskkill /PID <PID> /F`
  - macOS/Linux: `lsof -i :5001` followed by `kill -9 <PID>`

---

## 🔒 Security Best Practices

1. **Environment Secrets:** Never commit `.env` or sensitive credentials to Git. Ensure `.gitignore` includes all `.env*` files.
2. **Production Mode:** In live production, set `ALLOW_DEMO_AUTH=false` and use strong, randomly generated JWT secrets (`openssl rand -base64 48`).
3. **Database Permissions:** On production servers, restrict MySQL user privileges exclusively to the application database.
4. **Regular Backups:** Schedule automated MySQL dumps via Hostinger Cron or server cron jobs.

---

## 📄 License & Maintainer

- **Developer:** CMK HRMS Engineering Team
- **Internal System:** Proprietary enterprise software designed for CMK Enterprise. All rights reserved.
