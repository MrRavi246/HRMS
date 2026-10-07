import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const deployDir = path.join(rootDir, 'hostinger-deploy');

console.log('🚀 Starting Hostinger Production Packaging for cmkhr.com...');

// 1. Clean previous build artifacts
if (fs.existsSync(deployDir)) {
  fs.rmSync(deployDir, { recursive: true, force: true });
}
fs.mkdirSync(deployDir, { recursive: true });

// 2. Build full project
console.log('📦 Compiling frontend and backend bundles...');
execSync('npm run build:all', { cwd: rootDir, stdio: 'inherit' });

// 3. Copy frontend dist
console.log('📋 Copying frontend static bundle...');
fs.cpSync(path.join(rootDir, 'dist'), path.join(deployDir, 'dist'), { recursive: true });

// 4. Copy backend dist, package.json, prisma, and ensure uploads directory
console.log('📋 Copying backend build & prisma schema...');
const backendDeployDir = path.join(deployDir, 'backend');
fs.mkdirSync(backendDeployDir, { recursive: true });
fs.cpSync(path.join(rootDir, 'backend', 'dist'), path.join(backendDeployDir, 'dist'), { recursive: true });
fs.cpSync(path.join(rootDir, 'backend', 'package.json'), path.join(backendDeployDir, 'package.json'));
fs.cpSync(path.join(rootDir, 'backend', 'prisma'), path.join(backendDeployDir, 'prisma'), { recursive: true });
fs.mkdirSync(path.join(backendDeployDir, 'uploads'), { recursive: true });

// 5. Copy root entry server.js and root package.json, plus hardened .htaccess
console.log('📋 Copying server startup wrapper and .htaccess files...');
fs.cpSync(path.join(rootDir, 'server.js'), path.join(deployDir, 'server.js'));
if (fs.existsSync(path.join(rootDir, '.htaccess'))) {
  fs.cpSync(path.join(rootDir, '.htaccess'), path.join(deployDir, '.htaccess'));
}
if (fs.existsSync(path.join(rootDir, 'backend', 'api.htaccess'))) {
  fs.cpSync(path.join(rootDir, 'backend', 'api.htaccess'), path.join(deployDir, 'api.htaccess'));
}

// Create a clean production package.json for root
const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const backendPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'backend', 'package.json'), 'utf8'));

const prodPkg = {
  name: 'cmk-hrms-production',
  version: rootPkg.version,
  type: 'module',
  scripts: {
    start: 'node server.js',
    'start:backend': 'node backend/dist/index.js',
    postinstall: 'npx prisma generate --schema=backend/prisma/schema.prisma',
  },
  dependencies: {
    ...rootPkg.dependencies,
    ...backendPkg.dependencies,
  },
};
fs.writeFileSync(path.join(deployDir, 'package.json'), JSON.stringify(prodPkg, null, 2));

// 6. Copy MySQL dump
if (fs.existsSync(path.join(rootDir, 'cmk_hrms_production_dump.sql'))) {
  console.log('💾 Copying MySQL database dump...');
  fs.cpSync(
    path.join(rootDir, 'cmk_hrms_production_dump.sql'),
    path.join(deployDir, 'cmk_hrms_production_dump.sql')
  );
}

// 7. Create production .env template tailored for cmkhr.com
const envTemplate = `# ==============================================================================
# CMK HRMS - Hostinger Production Configuration (cmkhr.com)
# ==============================================================================

# Server Port (Hostinger Passenger handles routing; keep 5001 or as specified by hPanel)
PORT=5001
NODE_ENV=production

# Hostinger MySQL Database Credentials
# Update these 3 values with your Hostinger MySQL Database details:
# 1. Database Username (e.g. u123456789_cmkadmin)
# 2. Database Password (your chosen database password)
# 3. Database Name (e.g. u123456789_cmkhrms)
DATABASE_URL="mysql://u123456789_cmkadmin:YOUR_DATABASE_PASSWORD@localhost:3306/u123456789_cmkhrms"

# Cryptographic JWT Secret (Change to a long random secret)
JWT_SECRET="cmk_hrms_enterprise_jwt_super_secret_2026_hostinger_cmkhr"
JWT_EXPIRES_IN="7d"

# Allowed Domain Origins
CORS_ORIGIN="https://cmkhr.com,https://www.cmkhr.com"

# Disable Demo Auth in Live Production
ALLOW_DEMO_AUTH=false

# Document Uploads Storage Path
STORAGE_PATH="./uploads"
`;

fs.writeFileSync(path.join(deployDir, '.env.example'), envTemplate);
fs.writeFileSync(path.join(backendDeployDir, '.env.example'), envTemplate);

// 8. Create quick instructions readme
const readme = `CMK HRMS - Hostinger Unlimited Deployment Package (cmkhr.com)
=============================================================

This package is 100% production ready for Hostinger hPanel.

QUICK DEPLOYMENT STEPS:
----------------------
1. DATABASE (Hostinger hPanel -> Databases -> MySQL Databases):
   - Create a new MySQL database & user.
   - Click 'Enter phpMyAdmin'.
   - Click 'Import' tab -> select 'cmk_hrms_production_dump.sql' -> Click 'Go'.
   - All 107 employees and tables are now loaded!

2. UPLOAD FILES (Hostinger hPanel -> File Manager):
   - Upload this folder contents into your domain directory (e.g. domains/cmkhr.com/public_html or domains/cmkhr.com/).
   - Copy '.env.example' to '.env' inside both root and 'backend/' folders.
   - Edit '.env' and put your real Hostinger MySQL database name, user, and password in DATABASE_URL.

3. START NODE.JS (Hostinger hPanel -> Advanced -> Node.js):
   - Node.js Version: 20 LTS (or 18 LTS)
   - Application Mode: Production
   - Application Root: path to your uploaded folder
   - Application URL: cmkhr.com
   - Application Startup File: server.js
   - Click 'Run NPM Install' (or run 'npm install --production' via SSH).
   - Click 'Start Application'.

4. VERIFY:
   - Open https://cmkhr.com in your browser!
   - Default Super Admin Login:
     Email: admin@cmkindia.com
     Password: password123 (or check password.md)
`;

fs.writeFileSync(path.join(deployDir, 'README_DEPLOY.txt'), readme);

// 9. Create Zip Archive
console.log('🗜️  Archiving deployment package into cmk-hrms-hostinger-deploy.zip...');
const zipFile = path.join(rootDir, 'cmk-hrms-hostinger-deploy.zip');
if (fs.existsSync(zipFile)) {
  fs.unlinkSync(zipFile);
}

try {
  execSync(`zip -r "${zipFile}" .`, { cwd: deployDir, stdio: 'ignore' });
  const stats = fs.statSync(zipFile);
  console.log(`✅ Deployment zip created successfully!`);
  console.log(`📁 File: cmk-hrms-hostinger-deploy.zip (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`🎉 Ready for direct upload to Hostinger File Manager!`);
} catch (err) {
  try {
    console.log('Zip command not found, using PowerShell Compress-Archive...');
    execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${deployDir}/*' -DestinationPath '${zipFile}' -Force"`, { cwd: rootDir, stdio: 'inherit' });
    const stats = fs.statSync(zipFile);
    console.log(`✅ Deployment zip created successfully via PowerShell!`);
    console.log(`📁 File: cmk-hrms-hostinger-deploy.zip (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
  } catch (psErr) {
    console.error('Failed to create zip file:', psErr.message);
  }
}
