CMK HRMS - Hostinger Unlimited Deployment Package (cmkhr.com)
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
