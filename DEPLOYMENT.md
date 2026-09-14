# CMK HRMS Hostinger Unlimited Production Deployment Guide

**Target Hosting Platform:** Hostinger Unlimited Shared / Cloud Hosting (hPanel) or Hostinger KVM VPS  
**Technology Stack:** Node.js 18+ / 20+ LTS + MySQL 8.0 + React 18 (Vite Production Bundle)  
**System Architecture:** Decoupled Client-Server with LiteSpeed Reverse Proxy OR Unified Node.js Ingress  

---

## 1. Production Architecture Overview

```
                         Internet (Clients / Biometric Devices)
                                           │
                                    HTTPS (Port 443)
                                           │
                              Hostinger LiteSpeed / Apache
                        ┌──────────────────┴──────────────────┐
                        │                                     │
           Path: /* (SPA Frontend)              Path: /api/v1/* (REST API)
                        │                                     │
                 public_html/                         Proxy: localhost:5001
            (React Vite dist/ static)                         │
                                                    Node.js Application
                                                   (Express + Prisma ORM)
                                                              │
                                                        Hostinger MySQL
                                                    (Database: cmk_hrms)
```

---

## 2. Pre-Deployment Requirements

1. **Hostinger hPanel Access:** Credentials to manage Domain, Databases, and File Manager / SSH.
2. **Node.js Selector:** Enabled in Hostinger hPanel (select **Node.js 20 LTS** or **Node.js 18 LTS**).
3. **MySQL Database:** Provisioned in hPanel (`Databases` -> `MySQL Databases`):
   - Database Name: `u123456789_cmk_hrms`
   - Database Username: `u123456789_cmk_admin`
   - Database Password: `<STRONG_RANDOMLY_GENERATED_PASSWORD>`
   - Database Host: `localhost` (or `127.0.0.1:3306`)
4. **SSH Access:** Recommended for automated CLI builds (`Advanced` -> `SSH Access` in hPanel).

---

## 3. Step-by-Step Deployment Procedure

### Step 1: Clone or Upload Codebase
Connect via SSH to your Hostinger server or use Git Deployment in hPanel:
```bash
# Navigate to home directory
cd ~

# Clone repository or extract zipped project
git clone https://github.com/your-org/cmk-hrms.git hrms
cd hrms
```

---

### Step 2: Configure Environment Variables

#### Backend Configuration
Create `backend/.env` on the production server:
```ini
# Production Server Port (must match Hostinger Node.js Application Port)
PORT=5001
NODE_ENV=production

# Database Connection (replace with actual Hostinger credentials)
DATABASE_URL="mysql://u123456789_cmk_admin:YOUR_DB_PASSWORD@localhost:3306/u123456789_cmk_hrms"

# Cryptographic Authentication Secrets (Generate with: openssl rand -base64 48)
JWT_SECRET="e9f0c2a71d88b45a0b73c21e6490d1f3918a002498db12ca7e05f033a"
JWT_EXPIRES_IN="7d"

# Strict CORS Whitelist (Your production domain without trailing slash)
CORS_ORIGIN="https://yourdomain.com"

# Disable Demo Fallback in Production
ALLOW_DEMO_AUTH=false

# Optional Biometric Hardware Bridge
BIOMETRIC_DEVICE_IP="192.168.1.201"
BIOMETRIC_DEVICE_PORT="4370"
```
Secure file permissions:
```bash
chmod 600 backend/.env
```

#### Frontend Configuration
Create `.env.production` in project root:
```ini
VITE_API_BASE_URL="https://yourdomain.com/api/v1"
```

---

### Step 3: Install Dependencies & Run Migrations

```bash
# 1. Install root dependencies
npm install --production=false

# 2. Install backend dependencies
cd backend
npm install --production=false

# 3. Synchronize database schema and generate Prisma client
npx prisma generate
npx prisma db push

# 4. (Optional) Run initial seed if deploying to a fresh database
# npx tsx prisma/seed.ts

cd ..
```

---

### Step 4: Build Frontend & Backend Bundles

Execute the unified production build script:
```bash
npm run build
```
This performs:
1. `tsc` verification on frontend components.
2. `vite build` creates optimized production assets in `dist/` with vendor code splitting.
3. Backend `tsc` compiles TypeScript into production JavaScript in `backend/dist/`.

---

### Step 5: Configure Hostinger Node.js Application (Backend)

In Hostinger hPanel, navigate to **Advanced** -> **Node.js**:
1. **Node.js version:** Select `20.x` or `18.x`.
2. **Application root:** `hrms/backend`
3. **Application URL:** `api.yourdomain.com` OR your primary domain.
4. **Application startup file:** `dist/index.js`
5. Click **Create** and then **Run NPM Install** / **Start**.

Alternatively, on Hostinger VPS / SSH with PM2:
```bash
npm install -g pm2
cd ~/hrms/backend
pm2 start dist/index.js --name "cmk-hrms-api"
pm2 save
pm2 startup
```

---

### Step 6: Deploy Frontend & Configure LiteSpeed `.htaccess`

Copy the compiled frontend files to `public_html`:
```bash
cp -r ~/hrms/dist/* ~/public_html/
```

Create or update `~/public_html/.htaccess` to enable Single Page Application (SPA) routing and reverse proxy `/api/` to the Node.js backend:

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /

  # 1. Force HTTPS
  RewriteCond %{HTTPS} off
  RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

  # 2. Reverse proxy API requests to Node.js backend on Port 5001
  RewriteRule ^api/v1/(.*)$ http://127.0.0.1:5001/api/v1/$1 [P,L]

  # 3. Static Assets Caching
  <FilesMatch "\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$">
    Header set Cache-Control "max-age=31536000, public, immutable"
  </FilesMatch>

  # 4. SPA Fallback: Route all non-file requests to index.html
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule ^ index.html [L]
</IfModule>

# Security Headers
<IfModule mod_headers.c>
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set X-Content-Type-Options "nosniff"
  Header always set X-XSS-Protection "1; mode=block"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>
```

---

### Step 7: Configure Upload Directory Permissions

Ensure the backend uploads directory exists and has write permissions:
```bash
mkdir -p ~/hrms/backend/uploads
chmod 755 ~/hrms/backend/uploads
```

---

## 4. Post-Deployment Verification Checklist

Execute these checks immediately after deployment:

1. **API Live Ping:**
   ```bash
   curl -i https://yourdomain.com/api/v1/health
   ```
   Must return:
   ```json
   {
     "status": "healthy",
     "database": "connected",
     "dbLatencyMs": 5,
     "service": "CMK HRMS Enterprise REST API (Node.js + Express + Prisma)"
   }
   ```
2. **Frontend Access:** Visit `https://yourdomain.com/` in an incognito window. Verify that the login page loads instantly without 404 or MIME type errors.
3. **Super Admin Login:** Log in using `admin@cmkindia.com`. Verify that dashboard stats and 107 employee records load.
4. **NEFT Banking Download:** Navigate to Payroll -> Click "NEFT Batch". Verify that the generated file downloads with zero errors.
5. **File Upload Verification:** Submit a receipt in "Claim Expense" and verify that the file is stored in `backend/uploads/`.
6. **SSL Verification:** Ensure SSL padlock shows valid Let's Encrypt certificate with A+ rating on Qualys SSL Labs.

---

## 5. Maintenance & Disaster Recovery

### Automated Database Backups (Hostinger Cron)
Configure a daily cron job in hPanel:
```bash
mysqldump -u u123456789_cmk_admin -p'YOUR_PASSWORD' u123456789_cmk_hrms | gzip > ~/backups/db_backup_$(date +\%Y\%m\%d).sql.gz
```
Retain backups for 30 days.

### Log Monitoring
Check application logs via PM2 or hPanel error log:
```bash
pm2 logs cmk-hrms-api --lines 100
```
