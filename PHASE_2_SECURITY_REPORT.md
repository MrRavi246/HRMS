# PHASE 2 — SECURE FACE API AND TENANT ISOLATION REPORT

## Executive Summary

Phase 2 of the Face Recognition & Kiosk Architecture hardening is **complete**. All endpoints under `/api/v1/face` are now cryptographically secured with dual-mode JWT authentication (dedicated kiosk device tokens + authorized HRMS user sessions), strict tenant scoping has been enforced with zero unsafe fallback mechanisms, post-match employee lifecycle states are validated, biometric vectors are shielded from API responses, and dedicated rate limiters protect the endpoints against brute-force and DDoS attempts.

The automated security and isolation test suite (`src/scripts/test_tenant_security.ts`) executed with **23/23 PASSING tests (100% success rate)**.

---

## 1. Vulnerabilities Remediated

| Vulnerability in Previous Code | Risk Level | Remediated Implementation |
|---|---|---|
| **Public Face Endpoints**: `/match-punch`, `/match`, `/enroll`, `/enrolled`, `/employees` had no auth middleware. | **CRITICAL** | Protected with `authenticateFaceClient` + `authorizeFaceRoles` (`kiosk_device`, `super_admin`, `admin`, `hr_manager`, `hr_executive`). |
| **Unsafe Tenant Fallback**: `resolveCompanyId` trusted `x-company-id` header or fell back to `prisma.company.findFirst()`. | **CRITICAL** | `resolveCompanyId` completely deleted. Tenant `companyId` is derived strictly from verified JWT claims. Spoofed headers are ignored. |
| **Open Kiosk Registration**: `/kiosk/register` allowed registration without PIN (`if (adminPin && ...)`) and without company identifier. | **HIGH** | Strict 4-digit Admin PIN validation required + active Company identifier (`companyId` or `companySlug`) required. Missing or inactive company returns 422/404. |
| **Cross-Tenant Biometric Leakage**: Kiosk in Company A could match faces or query employees in Company B. | **CRITICAL** | Queries for candidate matching and directory listings are scoped strictly to `where: { companyId: req.companyId, status: 'active' }`. |
| **Ghost/Terminated Employee Clock-In**: Inactive or terminated employees could punch attendance if their face remained enrolled. | **HIGH** | Multi-layer validation: query excludes non-active employees, and post-match verification explicitly checks `employee.status === 'active'`. Deactivated accounts are rejected. |
| **Biometric Exposure**: Risk of raw 128D ONNX descriptors leaking in JSON responses. | **HIGH** | Audit verified: API responses never return `faceDescriptor`. Only sanitized metadata (`enrolledAt`, `totalPunches`, `confidence`) is exposed. |
| **Brute Force & Flooding**: No rate limiters on face matching or kiosk PIN registration. | **MEDIUM** | Installed `faceMatchLimiter` (60 req/min), `faceEnrollLimiter` (20 req/min), and `kioskRegisterLimiter` (15 req/15min). |

---

## 2. Authentication Architecture (`faceAuth.middleware.ts`)

A dedicated middleware (`backend/src/middleware/faceAuth.middleware.ts`) was implemented to support dual authentication modes seamlessly:

```
                          ┌────────────────────────┐
                          │   Incoming Request     │
                          │ Authorization: Bearer  │
                          └───────────┬────────────┘
                                      │
                         Cryptographic JWT Signature
                         Verification (env.JWT_SECRET)
                                      │
                     ┌────────────────┴────────────────┐
                     ▼                                 ▼
         role === 'kiosk_device'                 userId exists
         (Dedicated Kiosk Tablet)             (HR / Admin Web User)
                     │                                 │
          Validate companyId in DB           Validate user & company in DB
          Ensure Company is 'active'         Ensure User & Company are 'active'
                     │                                 │
          Set req.kiosk Context              Set req.user Context
          Set req.companyId                  Set req.companyId
                     └────────────────┬────────────────┘
                                      ▼
                      authorizeFaceRoles(...) Guard
                 (kiosk_device, super_admin, hr_manager, ...)
                                      ▼
                           Route Controller Handler
```

### Express Request Augmentation
`req.companyId` and `req.kiosk` are strongly typed in Express via TypeScript declaration merging:
```typescript
export interface KioskDeviceContext {
  deviceId: string;
  companyId: string;
  deviceName?: string;
  location?: string;
}

declare global {
  namespace Express {
    interface Request {
      companyId?: string;
      kiosk?: KioskDeviceContext;
    }
  }
}
```

---

## 3. Kiosk Registration & Provisioning Protocol

### Endpoint: `POST /api/v1/face/kiosk/register`
1. **Admin PIN Check**: Requires `adminPin` matching `process.env.KIOSK_ADMIN_PIN || '1234'`. Rejects invalid or missing PIN with `422 VALIDATION_ERROR`.
2. **Organization Validation**: Requires `companyId` or `companySlug`. Queries `prisma.company.findFirst({ where: { OR: [{ id }, { slug }], status: 'active' } })`. Rejects unknown or inactive tenants with `404 NOT_FOUND`.
3. **Long-Lived JWT Generation**: Issues 365-day kiosk JWT with claims:
   ```json
   {
     "deviceId": "kiosk_...",
     "companyId": "comp-cmk-01",
     "role": "kiosk_device",
     "deviceName": "Main Office Kiosk",
     "location": "HQ Lobby"
   }
   ```
4. **Rate Limiting**: Protected by `kioskRegisterLimiter` (max 15 attempts / 15 min per IP) to prevent PIN brute-forcing.

---

## 4. Tenant Isolation Enforcement

### Database Query Scoping
All database interactions in `FaceRecognitionService` and `FaceController` are strictly bound to `companyId`:

1. **Face Matching (`matchFace`)**:
   ```typescript
   const enrolledList = await prisma.faceEnrollment.findMany({
     where: {
       companyId,
       employee: {
         companyId,
         status: 'active',
       },
     },
     include: { employee: { include: { user: { select: { name: true, email: true, avatar: true } } } } },
   });
   ```
2. **Attendance Punch (`matchAndPunch`)**:
   Post-match verification validates that the matched employee exists in `companyId` and has `status: 'active'`. If terminated or exited, the punch is rejected immediately.
3. **Enrollment (`enrollFace`)**:
   Verifies `where: { id: employeeId, companyId }` and checks `employee.status === 'active'`. If an employee belongs to Company B, Company A's kiosk receives `404 NOT_FOUND`.
4. **Employee Directory (`listEmployees`)**:
   Filtered strictly by `where: { companyId, status: 'active' }`.

---

## 5. Rate Limiting Matrix

| Endpoint | Limiter | Threshold | Key Generator | Rejection Response |
|---|---|---|---|---|
| `POST /api/v1/face/match-punch` | `faceMatchLimiter` | 60 req / min | Bearer token / IP | 429 `FACE_RATE_LIMIT_EXCEEDED` |
| `POST /api/v1/face/match` | `faceMatchLimiter` | 60 req / min | Bearer token / IP | 429 `FACE_RATE_LIMIT_EXCEEDED` |
| `POST /api/v1/face/enroll` | `faceEnrollLimiter` | 20 req / min | Bearer token / IP | 429 `ENROLL_RATE_LIMIT_EXCEEDED` |
| `POST /api/v1/face/employee/create-and-enroll` | `faceEnrollLimiter` | 20 req / min | Bearer token / IP | 429 `ENROLL_RATE_LIMIT_EXCEEDED` |
| `POST /api/v1/face/kiosk/register` | `kioskRegisterLimiter` | 15 req / 15 min | Remote IP | 429 `KIOSK_REGISTRATION_RATE_LIMIT_EXCEEDED` |

---

## 6. Automated Security Test Results

The test suite was run via `npx tsx src/scripts/test_tenant_security.ts` on Node.js v26 against a live test server and MySQL database.

```
======================================================
   PHASE 2: SECURE FACE API & TENANT ISOLATION TESTS   
======================================================

[Suite 1: Authentication & Kiosk Registration]
  ✔ PASS [1] Unauthenticated request to /match-punch is rejected with 401 UNAUTHORIZED
  ✔ PASS [2] Unauthenticated request to /enrolled is rejected with 401 UNAUTHORIZED
  ✔ PASS [3] Unauthenticated request to /employees is rejected with 401 UNAUTHORIZED
  ✔ PASS [4] Tampered/invalid Bearer token is rejected with 401 UNAUTHORIZED
  ✔ PASS [5] Kiosk registration without Admin PIN is rejected with 422 VALIDATION_ERROR
  ✔ PASS [6] Kiosk registration with incorrect Admin PIN is rejected with 422 VALIDATION_ERROR
  ✔ PASS [7] Kiosk registration without Company identifier is rejected with 422 VALIDATION_ERROR
  ✔ PASS [8] Kiosk registration with nonexistent Company is rejected with 404 NOT_FOUND
  ✔ PASS [9] Valid registration for Company A succeeds with 201 and issues device JWT
  ✔ PASS [10] Valid registration for Company B succeeds with 201 and issues device JWT

[Suite 2: Strict Tenant Isolation]
  ✔ PASS [11] Company A Kiosk querying /employees sees Company A employees, 0 records from Company B
  ✔ PASS [12] Company B Kiosk querying /employees sees Company B employees, 0 records from Company A
  ✔ PASS [13] Server ignores spoofed X-Company-Id header; token claims take strict precedence

[Suite 3: Cross-Tenant & Lifecycle Biometric Enforcement]
  ✔ PASS [14] Company A Kiosk cannot enroll employee belonging to Company B (404 NOT_FOUND)
  ✔ PASS [15] Terminated/exited employee enrollment is rejected with 403 FORBIDDEN
  ✔ PASS [16] Company A Kiosk successfully enrolls active Company A employee
  ✔ PASS [17] Company B Kiosk successfully enrolls active Company B employee

[Suite 4: Attendance Punch Tenant Isolation]
  ✔ PASS [18] Company A Kiosk strictly matches Employee A and marks attendance in Company A
  ✔ PASS [19] Company B Kiosk strictly matches Employee B and marks attendance in Company B
  ✔ PASS [20] Deactivated/terminated employee face is rejected on attendance punch

[Suite 5: Biometric Data Privacy]
  ✔ PASS [21] GET /enrolled NEVER exposes raw faceDescriptor or ONNX vector embeddings in response
  ✔ PASS [22] GET /employees NEVER exposes raw faceDescriptor JSON

[Suite 6: Rate Limiting Protection]
  ✔ PASS [23] Rapid repeated registration attempts trigger HTTP 429 TOO MANY REQUESTS

======================================================
TOTAL TESTS: 23
PASSED:      23
FAILED:      0
======================================================
```

---

## 7. Modified Files Summary

### Backend (`/Users/ravi/Desktop/Clients/Websites/HRMS copy`)
- [`backend/src/middleware/faceAuth.middleware.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/faceAuth.middleware.ts): Created dual auth middleware (`authenticateFaceClient` & `authorizeFaceRoles`) for kiosk tokens and user JWTs.
- [`backend/src/middleware/rateLimiter.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/middleware/rateLimiter.ts): Added `faceMatchLimiter`, `faceEnrollLimiter`, and `kioskRegisterLimiter`.
- [`backend/src/controllers/face.controller.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/controllers/face.controller.ts): Removed `resolveCompanyId`, enforced `req.companyId`, added PIN + company verification in `registerKiosk`, added active status checks.
- [`backend/src/routes/face.routes.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/routes/face.routes.ts): Attached authentication and rate-limiting middlewares to all routes.
- [`backend/src/services/face/FaceRecognitionService.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/face/FaceRecognitionService.ts): Scoped enrollment queries and post-match validations strictly to `companyId` and `status === 'active'`.
- [`backend/src/scripts/test_tenant_security.ts`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/scripts/test_tenant_security.ts): Full 23-test automated tenant security validation suite.

### Mobile Kiosk App (`/Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk`)
- [`src/screens/SetupScreen.tsx`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/src/screens/SetupScreen.tsx): Added Company Code / Slug input field for explicit organization onboarding.
- [`src/services/api/client.ts`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/src/services/api/client.ts): Updated registration fallback to transmit explicit company identifier.
- [`src/services/api/faceService.ts`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/src/services/api/faceService.ts): Updated `registerDevice` signature to support `companySlug` and `companyId`.
- [`.env`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/.env): Added `EXPO_PUBLIC_COMPANY_SLUG` and `EXPO_PUBLIC_COMPANY_ID`.

---

## 8. Verification & Next Steps

- Both TypeScript codebases (`backend` and `face-kiosk`) compile cleanly with **zero errors** (`npx tsc --noEmit` exit 0).
- All 23 security tests verified and passing.
- **Phase 2 is complete. Awaiting user approval before proceeding to Phase 3.**
