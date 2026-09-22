# CMK HRMS - Hostinger Unlimited Deployment Guide
**Target Domain:** [cmkhr.com](https://cmkhr.com)  
**Hosting Environment:** Hostinger Unlimited / Business / Cloud Web Hosting (hPanel) or Hostinger VPS  
**Stack:** React 18 (Vite SPA) + Node.js 20 LTS (Express API) + MySQL 8.0 (Prisma ORM)  
**Package File:** `cmk-hrms-hostinger-deploy.zip` (0.69 MB)

---

## 📌 Executive Summary

Your application has been compiled, hardened, and packaged for **zero-friction deployment** on Hostinger with your domain **`cmkhr.com`**.

- ✅ **Relative API Routing (`/api/v1`):** No local machine URLs (`localhost:5001`) exist in the production bundle.
- ✅ **Unified Node.js Architecture:** The Express server serves both the React frontend and the REST API from a single entry point (`server.js`), eliminating CORS issues.
- ✅ **Multi-Platform Prisma Engines:** Linux OpenSSL binaries are pre-configured.
- ✅ **Instant Database Import:** A clean MySQL database dump (`cmk_hrms_production_dump.sql`) with all 107 employees, departments, and roles is ready for 1-click import in Hostinger phpMyAdmin.
- ✅ **Automatic HTTPS & SPA Routing:** Production `.htaccess` with caching headers and SPA fallback is included.

---

## 🚀 Quick Step-by-Step Deployment Walkthrough

Follow these 5 steps in your Hostinger hPanel to go live on **`cmkhr.com`**:

---

### Step 1: Create MySQL Database & Import Data (5 mins)

1. Log in to your **Hostinger hPanel** (`hpanel.hostinger.com`).
2. Go to **Databases** → **MySQL Databases**.
3. Under **Create a New MySQL Database and Database User**:
   - **MySQL Database name:** enter `cmkhrms` (Hostinger will prefix it, e.g. `u123456789_cmkhrms`).
   - **MySQL Username:** enter `cmkadmin` (Hostinger will prefix it, e.g. `u123456789_cmkadmin`).
   - **Password:** generate or type a strong password (copy this password!).
   - Click **Create**.
4. Scroll down to **List of Current MySQL Databases And Users**, locate your new database, and click **Enter phpMyAdmin**.
5. Inside phpMyAdmin:
   - Click on your database name on the left sidebar.
   - Click the **Import** tab on top.
   - Under *File to import*, click **Choose File** and select `cmk_hrms_production_dump.sql` (from your workspace or extracted zip).
   - Click **Go** at the bottom.
   - ✅ *Result:* All 18 relational tables and all 107 genuine employee records are imported instantly!

---

### Step 2: Upload Files via Hostinger File Manager (3 mins)

1. In hPanel, go to **Websites** → Click **Manage** next to `cmkhr.com` → Open **File Manager** (or **Files** → **File Manager**).
2. Navigate to your website root directory:
   - Standard path: `public_html` (or `domains/cmkhr.com/public_html`).
   - *(Optional: If there is an existing default `default.php` or placeholder `index.html` from Hostinger, delete it).*
3. Click the **Upload** icon (arrow pointing up) on the top right.
4. Select `cmk-hrms-hostinger-deploy.zip` from your computer.
5. Once uploaded, right-click `cmk-hrms-hostinger-deploy.zip` and select **Extract**:
   - Extraction target: enter `.` (current folder) or extract directly into `public_html`.
   - Ensure the extracted files (`server.js`, `package.json`, `dist/`, `backend/`, `.env.example`) are in `public_html`.
6. You can now delete the `.zip` file from the server to save space.

---

### Step 3: Configure Environment Variables (`.env`) (2 mins)

1. In Hostinger File Manager inside `public_html`:
   - Find `.env.example` → Right-click and choose **Rename** → Change name to `.env`.
   - Also do the same in `backend/.env.example` → Rename to `backend/.env`.
2. Double-click `.env` to edit:
   ```ini
   PORT=5001
   NODE_ENV=production

   # Replace with your actual Hostinger MySQL credentials from Step 1:
   DATABASE_URL="mysql://u123456789_cmkadmin:YOUR_ACTUAL_DB_PASSWORD@localhost:3306/u123456789_cmkhrms"

   # Secret Key for JWT Tokens
   JWT_SECRET="cmk_hrms_enterprise_jwt_super_secret_2026_hostinger_cmkhr"
   JWT_EXPIRES_IN="7d"

   # Allowed Domain Origins
   CORS_ORIGIN="https://cmkhr.com,https://www.cmkhr.com"

   # Disable Demo Auth in Live Production
   ALLOW_DEMO_AUTH=false

   # Storage Path
   STORAGE_PATH="./uploads"
   ```
3. Click **Save & Close**.

---

### Step 4: Configure & Start Node.js Application in hPanel (3 mins)

1. In hPanel, use the search bar at the top and search for **Node.js** (or go to **Websites** → **Manage** → **Advanced** → **Node.js**).
2. Click **Create Application** (or **Configure**):
   - **Node.js version:** Select `20.x` (or `18.x`).
   - **Application mode:** `Production`
   - **Application root:** `domains/cmkhr.com/public_html` (or `public_html`)
   - **Application URL:** `cmkhr.com`
   - **Application startup file:** `server.js`
3. Click **Create**.
4. Under the application details:
   - Click **Run NPM Install** (Hostinger will install production dependencies).
   - Once completed, click **Start Application** (or **Restart Application**).

> [!TIP]
> **If using Hostinger SSH / Terminal:**
> You can also SSH into your server and run:
> ```bash
> cd ~/domains/cmkhr.com/public_html
> npm install --production
> npx prisma generate --schema=backend/prisma/schema.prisma
> ```

---

### Step 5: Verify SSL & Test Live Site (2 mins)

1. In hPanel, go to **Security** → **SSL**.
   - Verify that **Let's Encrypt SSL** is active for `cmkhr.com` and `www.cmkhr.com`.
   - Enable **Force HTTPS**.
2. Open your web browser and test the API health check:
   - Visit: `https://cmkhr.com/api/v1/health`
   - You should see:
     ```json
     {
       "status": "healthy",
       "database": "connected",
       "dbLatencyMs": 4,
       "timestamp": "...",
       "service": "CMK HRMS Enterprise REST API (Node.js + Express + Prisma)",
       "environment": "production"
     }
     ```
3. Visit `https://cmkhr.com` in your browser:
   - The modern CMK HRMS login interface will load with glassmorphism styling and liquid light effects.

---

## 🔐 Super Admin Login Credentials

Log in using the primary administrative credentials:

| Role | Email | Default Password | Notes |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@cmkindia.com` | `password123` | Full enterprise access across all departments |
| **Director / Management** | `director@cmkindia.com` | `password123` | Management oversight |
| **HR Manager** | `hr@cmkindia.com` | `password123` | People operations & payroll |
| **Sample Employee** | `emp.santosh@cmkindia.com` | `password123` | Employee ESS self-service |

*(For full list of all 107 employee login emails and credentials, refer to [password.md](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/password.md)).*

---

## 🛠️ Maintenance & Useful Commands

### Re-packaging after local modifications:
If you make changes to frontend or backend in the future, simply run:
```bash
npm run package:hostinger
```
This will automatically recompile everything and generate a fresh `cmk-hrms-hostinger-deploy.zip`.

### Viewing Server Logs in Hostinger:
- In hPanel → **Node.js** → Click **Application Logs** or **Error Log**.
- Or via SSH with PM2: `pm2 logs`.

### Daily Automated Database Backups:
In Hostinger hPanel → **Advanced** → **Cron Jobs**, you can set a daily backup cron:
```bash
mysqldump -u u123456789_cmkadmin -p'YOUR_PASSWORD' u123456789_cmkhrms | gzip > ~/backups/db_backup_$(date +\%Y\%m\%d).sql.gz
```

---

## ❓ Frequently Asked Questions (Troubleshooting)

#### Q: I get a 503 Service Unavailable when visiting cmkhr.com.
- **Cause:** The Node.js application is stopped or crashed on startup.
- **Fix:** In hPanel → **Node.js**, check the **Error Log**. Ensure your `.env` has valid MySQL credentials and that `npm install` was run. Then click **Restart Application**.

#### Q: "Database connection failed" in /api/v1/health.
- **Cause:** Incorrect `DATABASE_URL` credentials in `.env`.
- **Fix:** On Hostinger, database host is almost always `localhost` or `127.0.0.1:3306`. Verify username and database name prefixes (e.g. `u123456789_cmkhrms`).

#### Q: Can I run frontend and backend separately on subdomains?
- **Yes:** If you want `api.cmkhr.com` for the backend and `cmkhr.com` for the frontend:
  1. Set `VITE_API_BASE_URL="https://api.cmkhr.com/api/v1"` in `.env.production`.
  2. Run `npm run package:hostinger`.
  3. Upload `dist/*` to `cmkhr.com/public_html` and `backend/*` to `api.cmkhr.com`.
  4. Both setups are fully supported.
