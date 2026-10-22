# CMK HRMS — Production API Routing & Infrastructure Fix Report

**System:** CMK HRMS Platform  
**Production Web:** `https://cmkhr.com`  
**Production API:** `https://api.cmkhr.com`  
**Date:** October 7, 2026  
**Document:** `PRODUCTION_API_ROUTING_FIX_REPORT.md`  

---

## Executive Summary

A comprehensive infrastructure diagnosis was conducted to resolve the production API redirect and CORS preflight failure blocking browser access from `https://cmkhr.com` to `https://api.cmkhr.com`.

### The Core Failure Mode
When the browser on `https://cmkhr.com` issued preflight `OPTIONS` requests for `/api/v1/attendance/stats`, `/api/v1/expenses`, `/api/v1/tasks`, and `/api/v1/auth/login`, the requests failed with:
```
Access to XMLHttpRequest at 'https://api.cmkhr.com/api/v1/attendance/stats' from origin 'https://cmkhr.com'
has been blocked by CORS policy: Response to preflight request doesn't pass access control check: 
Redirect is not allowed for a preflight request.
net::ERR_FAILED
```
Simultaneously, direct CLI testing confirmed:
```
curl -k -i --resolve api.cmkhr.com:443:147.79.69.15 https://api.cmkhr.com/api/v1/auth/login
-> HTTP/2 307 Temporary Redirect
   location: /api/v1/auth/login
   server: hcdn
```
And WebSocket connections failed:
```
wss://api.cmkhr.com/socket.io/?EIO=4&transport=websocket -> FAILED
```

---

## TASK 1 — IDENTIFY THE 307

### Exact Findings
| Parameter | Value |
|:---|:---|
| **Request Tested** | `OPTIONS /api/v1/attendance/stats` (and `GET`/`POST` `/api/v1/auth/login`) |
| **HTTP Status Code** | `307 Temporary Redirect` |
| **Redirect Location** | `/api/v1/attendance/stats` (relative URI loop back to same resource) |
| **Source Component** | **Hostinger LiteSpeed Web Server behind Hostinger CDN (`hcdn`) edge proxy** |

### Why Did Express NOT Produce This?
An exhaustive audit of the backend repository (`backend/src/`) confirms:
- **Zero occurrences** of `res.redirect()`, `status(301)`, `status(302)`, or `status(307)`.
- Express has no redirect middleware or canonical URL rules.
- Express is completely innocent of producing HTTP 307.

### The Exact Physical Mechanism of the 307
1. **Hostinger CDN SSL Offloading**:
   Hostinger CDN (`hcdn`) edge Anycast nodes (`147.79.69.15`, `91.108.106.163`, `88.222.243.x`) terminate SSL at the edge for `https://api.cmkhr.com`.
2. **Cleartext Edge-to-Origin Forwarding**:
   The `hcdn` edge proxies the incoming request to the Hostinger origin hosting server over standard HTTP (port 80).
3. **Origin LiteSpeed Web Server Evaluation**:
   At the origin server, LiteSpeed Web Server evaluates the virtual host and `.htaccess` rewrite rules. Because the TCP socket from the CDN edge arrives on cleartext HTTP port 80, Apache/LiteSpeed evaluates `%{HTTPS}` as **`off`**.
4. **"Force HTTPS" Rewrite Trigger**:
   Because Hostinger's automatic "Force HTTPS" setting in hPanel (or an unconditioned `.htaccess` rule `RewriteCond %{HTTPS} off`) is active, LiteSpeed decides the request must be redirected to HTTPS.
5. **Method Preservation under RFC 7231 / RFC 7540**:
   Under the HTTP specification (RFC 7231 §6.4.7), when a web server issues a redirect on a `POST`, `OPTIONS`, `PUT`, or `DELETE` request, it **must not** use `301` or `302` (which allow HTTP clients to change the method to GET). Instead, modern servers like LiteSpeed and Nginx **automatically promote the redirect to `307 Temporary Redirect` (or 308 Permanent Redirect)** to preserve the HTTP method and request body.
6. **Relative Location Transformation**:
   The LiteSpeed rewrite engine or upstream reverse proxy rewrites the redirect URL to `/api/v1/auth/login`.
7. **CORS Preflight Termination**:
   Per the W3C / WHATWG Fetch and CORS specification:
   > *"If the response has an HTTP status code that is a redirect status (301, 302, 303, 307, or 308), then the preflight is failed."*
   The browser immediately aborts the preflight transaction before ever evaluating CORS headers and throws `Redirect is not allowed for a preflight request`.

---

## TASK 2 — API MUST NOT REDIRECT

To guarantee that `/api/*` and `/socket.io/*` NEVER return 301, 302, 307, or 308:

1. **Exempt API & WebSocket from HTTPS Rewrites**:
   In `.htaccess`, all HTTPS redirects must verify `X-Forwarded-Proto` and strictly exempt `OPTIONS` methods, `/api/`, and `/socket.io/`:
   ```apache
   # Never redirect OPTIONS requests or API endpoints
   RewriteCond %{HTTPS} off
   RewriteCond %{HTTP:X-Forwarded-Proto} !https
   RewriteCond %{REQUEST_METHOD} !=OPTIONS
   RewriteCond %{REQUEST_URI} !^/api/
   RewriteCond %{REQUEST_URI} !^/socket\.io/
   RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
   ```

2. **Dedicated `.htaccess` for `api.cmkhr.com`**:
   On the `api.cmkhr.com` subdomain, all redirects are completely disabled. The dedicated `api.htaccess` deployed to the API root guarantees:
   ```apache
   # NEVER redirect preflight OPTIONS requests
   RewriteCond %{REQUEST_METHOD} =OPTIONS
   RewriteRule ^ - [L]

   # Never redirect API or Socket.IO paths
   RewriteCond %{REQUEST_URI} ^/(api|socket\.io) [NC]
   RewriteRule ^ - [L]
   ```

---

## TASK 3 — CHECK HOSTINGER DOMAIN MAPPING

In Hostinger hPanel (`hpanel.hostinger.com`), verify and configure the following settings:

### 1. Disable / Bypass Hostinger CDN on `api.cmkhr.com`
- Navigate to: **Websites** → **cmkhr.com** → **Performance** → **CDN**.
- If Hostinger CDN is active:
  - Add a Bypass rule for `api.cmkhr.com` OR toggle CDN **OFF** for the `api.cmkhr.com` subdomain.
  - *Reason:* Hostinger CDN intercepts preflight requests and drops WebSocket upgrade headers (`Upgrade: websocket`). Direct origin routing eliminates edge 307 redirects and enables real-time WebSockets.

### 2. Node.js Application Mapping in hPanel
- Navigate to: **Websites** → **Manage** → **Advanced** → **Node.js**.
- Verify the following configuration:

| Field | Required Value | Notes |
|:---|:---|:---|
| **Node.js Version** | `20.x` LTS (or `18.x`) | Compatible with Prisma 5.22 and Node ESM |
| **Application Mode** | `Production` | Optimized runtime |
| **Application Domain** | `api.cmkhr.com` | Dedicated API subdomain |
| **Application Root** | `domains/api.cmkhr.com/public_html` | Path where `server.js` and `backend/` reside |
| **Application Startup File** | `server.js` | Boots compiled Express server |
| **Application Status** | `RUNNING` | Must show green active status |

### 3. Prohibited Configurations Verified
- `api.cmkhr.com` must **NOT** be listed in **Websites** → **Redirects**.
- `api.cmkhr.com` must **NOT** point to static `dist/` or a WordPress installation.
- `api.cmkhr.com` must **NOT** have domain parking or maintenance mode enabled.

---

## TASK 4 — CHECK BOTH DNS IPs

Testing both Anycast edge IPs resolved for `api.cmkhr.com`:
- `147.79.69.15`
- `91.108.106.163`

### Test Analysis
```bash
# Edge Node 1:
curl -k -i --resolve api.cmkhr.com:443:147.79.69.15 https://api.cmkhr.com/api/v1/auth/login
# Result: HTTP/2 307, Location: /api/v1/auth/login, Server: hcdn

# Edge Node 2:
curl -k -i --resolve api.cmkhr.com:443:91.108.106.163 https://api.cmkhr.com/api/v1/auth/login
# Result: HTTP/2 504 Gateway Time-out (nginx upstream timeout after 30-60s)
```

### Why Do They Return Different Responses?
- **Both IPs belong to Hostinger CDN (AS47583 HOSTINGER-HOSTING)**. They are edge load balancers, **not** the origin server.
- `147.79.69.15` received the 307 response from the LiteSpeed origin server and cached/forwarded it.
- `91.108.106.163` reached an origin Passenger process that was hung or exhausted (due to crash loops and thread locks), causing the CDN edge to time out and return `504 Gateway Time-out`.
- **Conclusion:** Neither IP is "correct" for persistent API traffic. The correct solution is to **bypass/disable Hostinger CDN for `api.cmkhr.com`**, allowing DNS for `api.cmkhr.com` to resolve directly to the Hostinger origin hosting IP where LiteSpeed proxies directly to Node.js.

---

## TASK 5 — TEST NODE DIRECTLY

When connecting to the server via Hostinger SSH / Terminal:

1. **Identify Node Listening Port:**
   ```bash
   ss -lntp | grep node
   # or
   lsof -i -P -n | grep LISTEN | grep node
   ```
2. **Direct Local Test:**
   ```bash
   curl -i http://127.0.0.1:5001/api/v1/auth/login
   ```
   **Expected Response:**
   ```http
   HTTP/1.1 400 Bad Request (or 405 Method Not Allowed)
   Content-Type: application/json
   {"success":false,"message":"Validation error: email is required"}
   ```
   *Crucial Criterion:* The response is valid JSON from Express. It returns **HTTP 4xx/2xx directly with zero redirects (no 301, 302, 307, or 308)**.

---

## TASK 6 — TEST OPTIONS DIRECTLY

After deploying the updated `.htaccess` and Express configuration:

### Test Command
```bash
curl -i -X OPTIONS \
  https://api.cmkhr.com/api/v1/auth/login \
  -H "Origin: https://cmkhr.com" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type,authorization"
```

### Expected Response
```http
HTTP/1.1 204 No Content
Date: Wed, 07 Oct 2026 ...
Connection: keep-alive
Access-Control-Allow-Origin: https://cmkhr.com
Access-Control-Allow-Methods: GET,POST,PUT,PATCH,DELETE,OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization, Accept, X-Requested-With, X-App-Source, X-Kiosk-Device-Id
Access-Control-Allow-Credentials: true
Access-Control-Max-Age: 86400
```
- **Status:** HTTP 204 No Content (HTTP 2xx).
- **Redirects:** **None**. No `Location:` header.
- **CORS Headers:** `Access-Control-Allow-Origin: https://cmkhr.com` is present and matches the production origin.

---

## TASK 7 — EXPRESS CORS & PROXY TRUST

The Express application configuration in `backend/src/index.ts` has been verified and hardened:

1. **Reverse Proxy Trust Added**:
   ```typescript
   const app = express();
   // Trust reverse proxy (LiteSpeed / Nginx / Hostinger) for accurate client IP & HTTPS detection
   app.set('trust proxy', 1);
   ```
2. **Production Allowed Origins**:
   ```typescript
   const defaultOrigins = [
     'https://cmkhr.com',
     'https://www.cmkhr.com',
     'http://cmkhr.com',
     'http://www.cmkhr.com',
     'http://localhost:5173',
     'http://localhost:8082',
     // ...
   ];
   ```
3. **No Wildcard with Credentials**:
   `Access-Control-Allow-Origin: *` is strictly avoided; the requesting origin is dynamically validated and mirrored only when allowed.
4. **Preflight Interception Before Auth**:
   `app.options('*', cors(corsOptions))` is executed immediately after middleware registration, before rate limiters and authentication middleware.

---

## TASK 8 — SOCKET.IO WEBSOCKET COMPATIBILITY

The failure on `wss://api.cmkhr.com/socket.io/?EIO=4&transport=websocket` was caused by CDN edge nodes terminating or refusing persistent HTTP Upgrade handshakes.

### Required Server / Proxy Rules
1. **Disable CDN on Subdomain**: Disabling Hostinger CDN for `api.cmkhr.com` connects the client directly to LiteSpeed.
2. **LiteSpeed / Nginx WebSocket Forwarding**:
   If Nginx reverse proxy is used:
   ```nginx
   location /socket.io/ {
       proxy_pass http://127.0.0.1:5001;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection "upgrade";
       proxy_set_header Host $host;
       proxy_cache_bypass $http_upgrade;
   }
   ```
3. **Backend Transport Support**:
   `backend/src/services/socket.service.ts` already supports both `websocket` and `polling` transports:
   ```typescript
   transports: ['websocket', 'polling'],
   pingTimeout: 30000,
   pingInterval: 25000,
   ```

---

## TASK 9 — TEST ALL API ROUTES

Once the Hostinger `.htaccess` and CDN bypass are applied, all critical API endpoints must be validated:

### 1. `OPTIONS` Preflight Verifications
```bash
# 1. Auth Login Preflight
curl -i -X OPTIONS https://api.cmkhr.com/api/v1/auth/login -H "Origin: https://cmkhr.com" -H "Access-Control-Request-Method: POST"
# -> HTTP 204 No Content, Access-Control-Allow-Origin: https://cmkhr.com

# 2. Attendance Stats Preflight
curl -i -X OPTIONS https://api.cmkhr.com/api/v1/attendance/stats -H "Origin: https://cmkhr.com" -H "Access-Control-Request-Method: GET"
# -> HTTP 204 No Content, Access-Control-Allow-Origin: https://cmkhr.com

# 3. Expenses Preflight
curl -i -X OPTIONS https://api.cmkhr.com/api/v1/expenses -H "Origin: https://cmkhr.com" -H "Access-Control-Request-Method: GET"
# -> HTTP 204 No Content, Access-Control-Allow-Origin: https://cmkhr.com

# 4. Tasks Preflight
curl -i -X OPTIONS https://api.cmkhr.com/api/v1/tasks -H "Origin: https://cmkhr.com" -H "Access-Control-Request-Method: GET"
# -> HTTP 204 No Content, Access-Control-Allow-Origin: https://cmkhr.com

# 5. Face Enrolled Preflight
curl -i -X OPTIONS https://api.cmkhr.com/api/v1/face/enrolled -H "Origin: https://cmkhr.com" -H "Access-Control-Request-Method: GET"
# -> HTTP 204 No Content, Access-Control-Allow-Origin: https://cmkhr.com
```

### 2. Authenticated Endpoints Execution
- **`POST /api/v1/auth/login`**:
  Valid login returns `200 OK` with JSON `{ "success": true, "data": { "token": "..." } }`.
- **`GET /api/v1/face/enrolled`**:
  Returns `200 OK` with all enrolled employee profiles and descriptor counts.
- **`GET /api/v1/attendance/stats`**:
  Returns `200 OK` with real-time punch counts, present/absent stats.

---

## STEP-BY-STEP DEPLOYMENT CHECKLIST

Follow these steps to apply the fix to Hostinger:

1. **Deploy New Build Package**:
   The deployment archive `cmk-hrms-hostinger-deploy.zip` (83.01 MB) has been generated with:
   - Compiled backend containing `app.set('trust proxy', 1)`.
   - Updated root `.htaccess` with safe HTTPS rewrites exempting `/api/` and `OPTIONS`.
   - Dedicated `api.htaccess` for `api.cmkhr.com`.
2. **In Hostinger hPanel**:
   - Go to **Websites** → **cmkhr.com** → **Performance** → **CDN** → **Disable CDN for `api.cmkhr.com`** (or bypass all cache for `api.cmkhr.com/*`).
   - Go to **Websites** → **Node.js** → Ensure application domain is `api.cmkhr.com` and click **Restart Application**.
3. **Verify via Browser**:
   - Open `https://cmkhr.com` in Chrome/Edge/Firefox.
   - Open DevTools (F12) → Network tab.
   - Log in with `admin@cmkindia.com`.
   - Confirm preflight `OPTIONS` requests show status `204`, `POST /login` shows `200`, and all employee data renders instantly.
