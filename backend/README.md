# CMK HRMS - Express & Prisma REST API Server

Node.js + Express 4 + TypeScript enterprise backend powering the CMK HRMS platform with Prisma ORM 5 and MySQL 8.

---

## 🛠️ Tech Stack & Key Libraries

- **Language:** TypeScript 5 (ES Modules)
- **Framework:** Express 4
- **ORM:** Prisma ORM 5 with MySQL provider
- **Realtime:** Socket.io 4 for live notification & attendance events
- **Authentication:** JWT (JsonWebTokens) + Role-Based Access Control (RBAC)
- **Security:** Helmet, CORS, Rate Limiting, Bcrypt
- **File Storage:** Multer with local disk uploads (`uploads/`)

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Setup
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Configure `.env`:
```ini
PORT=5001
NODE_ENV=development
DATABASE_URL="mysql://root:@localhost:3306/cmk_hrms"
JWT_SECRET="cmk_hrms_super_secure_enterprise_jwt_secret_key_2026_!@#$"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="http://localhost:5173"
ALLOW_DEMO_AUTH="false"
```

### 3. Generate Prisma Client & Migrate Schema
```bash
npx prisma generate
npx prisma db push
```

### 4. Seed Database
```bash
npm run prisma:seed
```

### 5. Run Server
```bash
# Development with hot reloading
npm run dev

# Production build & start
npm run build
npm run start
```

---

## 📡 API Endpoints Overview

Base URL: `http://localhost:5001/api/v1`

- **Health Check:** `GET /health`
- **Auth:** `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me`
- **Employees:** `GET /employees`, `POST /employees`, `GET /employees/:id`, `PATCH /employees/:id`
- **Attendance:** `GET /attendance`, `POST /attendance/punch`, `POST /attendance/reconcile`
- **Integration (Biometric Sync Agent):**
  - `POST /integration/heartbeat` (Header: `X-Integration-Key`)
  - `POST /integration/attendance/sync` (Header: `X-Integration-Key`)
  - `GET /integration/devices` (Admin auth required)
  - `POST /integration/devices` (Admin auth required)
  - `POST /integration/devices/:id/regenerate-key` (Admin auth required)
  - `GET /integration/sync-logs` (Admin auth required)
- **Payroll:** `GET /payroll`, `POST /payroll/generate`, `GET /payroll/neft-export`
- **Leaves:** `GET /leaves`, `POST /leaves/apply`, `PATCH /leaves/:id/status`
- **Expenses:** `GET /expenses`, `POST /expenses/claim`, `PATCH /expenses/:id/status`
- **Assets:** `GET /assets`, `POST /assets/assign`, `PATCH /assets/:id/return`
- **Departments & Designations:** Master data endpoints for enterprise organization
