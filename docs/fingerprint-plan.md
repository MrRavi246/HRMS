# Architecture & Implementation Plan: Fingerprint Authentication Integration

**Projects**:
- Web App / REST API: `HRMS copy` (`/Users/ravi/Desktop/Clients/Websites/HRMS copy`)
- Attendance Kiosk: `face-kiosk` (`/Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk`)

**Target Hardware**:
- External USB Sensor: **Startek FM220U L1 (ACPL)** Optical USB-C Fingerprint Scanner
- Internal Sensor: Android Device Built-in Biometric Sensor (`expo-local-authentication`)
- Target Platform: **Android Dedicated Tablets / Phones** (Portrait & Landscape)
- Mode: **1:N Identification** for USB scanner; **Alternative / Fallback** alongside Face Auth

---

## 1. Executive Summary & Hardware Reality

This system integrates biometric fingerprint authentication into the existing CMK HRMS Face-Auth attendance infrastructure.

### The Two Sensor Modalities: Critical Differences

| Capability | Startek FM220U L1 (USB-C) | Phone Built-in Sensor (OS Biometrics) |
|---|---|---|
| **Underlying API** | Android USB Host OTG / Startek Vendor Driver / RD Service | Android `BiometricPrompt` (`expo-local-authentication`) |
| **Output Data** | Standardized Minutiae Template (ISO/IEC 19794-2 / ANSI-378) | Boolean `{ success: true/false }` only |
| **1:N Employee Identification** | **YES (Fully supported)**. Any employee touches scanner, system identifies who they are among all enrolled records. | **NO**. Android OS never exposes templates. It can only verify if the finger belongs to the *device owner* enrolled in Android Settings (max 5 fingers). |
| **Primary Kiosk Role** | **Direct Attendance Punch (1:N)**. Employee walks up and touches sensor to clock in/out. | **1. Supervisor/Admin PIN Bypass**.<br>**2. 1:1 Verified Punch** (Employee inputs code first, then touches sensor). |
| **Expo Go Support** | Requires **Expo Development Build (APK)** with USB Host permissions. | Works in **Expo Go** and Development Build. |

---

## 2. Text Architecture Diagram

```
+-----------------------------------------------------------------------------------+
|                            OFFICE ENTRY KIOSK (TABLET)                            |
|                                                                                   |
|   +------------------------------------+   +----------------------------------+   |
|   |   Camera View (expo-camera)        |   |   USB Host / Startek FM220U L1   |   |
|   |   Continuous Face Scanning Loop    |   |   Continuous Finger Listener     |   |
|   +-----------------+------------------+   +-----------------+----------------+   |
|                     |                                        |                    |
|        Face Captured (Base64 JPEG)                 Finger Captured (ISO Template) |
|                     |                                        |                    |
|                     v                                        v                    |
|   +---------------------------------------------------------------------------+   |
|   |                     Kiosk Attendance State Coordinator                    |   |
|   |    - First modality to match wins (Face OR Finger)                        |   |
|   |    - Live Status: "Looking for face or place finger on Startek scanner"   |   |
|   |    - Offline Queue: stores encrypted punches if network drops             |   |
|   +-------------------------------------+-------------------------------------+   |
+-----------------------------------------|-----------------------------------------+
                                          | HTTPS / TLS 1.3
                                          | Auth: Bearer Kiosk-Device-Token
                                          v
+-----------------------------------------------------------------------------------+
|                               HRMS BACKEND (EXPRESS)                              |
|                                                                                   |
|   +------------------------------------+   +----------------------------------+   |
|   |  POST /api/v1/face/match-punch     |   | POST /api/v1/fingerprint/match-  |   |
|   |  YuNet + SFace 128-dim Cosine      |   | punch                            |   |
|   |  Match                             |   | ISO 19794-2 Minutiae 1:N Matcher |   |
|   +-----------------+------------------+   +-----------------+----------------+   |
|                     |                                        |                    |
|                     +-------------------+--------------------+                    |
|                                         |                                         |
|                                         v                                         |
|                       +-----------------------------------+                       |
|                       |   AttendanceService.recordPunch   |                       |
|                       |   - 5-Min Rapid Punch Guard       |                       |
|                       |   - IST Day Boundary              |                       |
|                       |   - Shift & Late Determination    |                       |
|                       |   - Audit Logging (Method Tagged) |                       |
|                       +-----------------+-----------------+                       |
|                                         |                                         |
|                                         v                                         |
|                       +-----------------------------------+                       |
|                       |        MySQL Database (Prisma)    |                       |
|                       | - attendances                     |                       |
|                       | - attendance_punch_logs           |                       |
|                       | - fingerprint_enrollments         |                       |
|                       | - biometric_audit_logs            |                       |
|                       +-----------------------------------+                       |
+-----------------------------------------------------------------------------------+
                                          ^
                                          | View Enrolled & Manage
+-----------------------------------------|-----------------------------------------+
|                              HRMS WEB APP (REACT)                                 |
|   - View Enrolled Fingerprints list                                               |
|   - Revoke / Delete Biometrics                                                    |
|   - Biometric Audit Logs (DPDP Act Compliance)                                    |
+-----------------------------------------------------------------------------------+
```

---

## 3. Device Detection & Lifecycle Design

### 3.1 Start & Screen Focus Detection
On application launch and whenever `KioskAttendanceScreen` gains focus (`useFocusEffect`):
1. **Phone Sensor Detection**:
   - Query `LocalAuthentication.hasHardwareAsync()` -> `hasPhoneSensor: boolean`.
   - Query `LocalAuthentication.isEnrolledAsync()` -> `isPhoneBiometricsEnrolled: boolean`.
   - Query `LocalAuthentication.supportedAuthenticationTypesAsync()`.
2. **Startek USB Scanner Detection**:
   - Query native Android USB Manager for attached USB accessories.
   - Filter by Startek / ACPL Vendor IDs:
     - `Vendor ID (VID)`: `0x077A` (Startek) or `0x0BCA` / `0x2808` (ACPL FM220U).
   - Check if USB permission is granted (`UsbManager.hasPermission(device)`).
   - Query Startek Driver / RD Service readiness.

### 3.2 Dynamic Runtime States & Edge Cases
| Event / Error | UI State | System Reaction |
|---|---|---|
| **USB Plugged in while app is open** | Shows brief toast: `"Startek Scanner Connected"` | Native `ACTION_USB_DEVICE_ATTACHED` receiver requests permission and warms up driver. |
| **USB Unplugged while app is open** | Scanner icon dims with label `"Scanner disconnected"` | Detach receiver cleans up active listeners; app smoothly stays in Face-only mode. |
| **Permission Denied by user** | Discreet warning badge: `"USB Permission Needed"` | Shows clean modal with "Grant USB Permission" button (48dp+ tap target). |
| **Scanner Busy** | Status: `"Scanner busy, please wait"` | Queues scan attempt; aborts previous hanging request after 3s. |
| **Scan Timeout** | Status: `"Scan timed out. Place finger again"` | Automatically resets scanner to ready state after 10 seconds of inactivity. |
| **Poor-Quality / Smudged Scan** | Status: `"Low quality scan. Clean sensor and press firmly"` | Rejects scan before server request if NFIQ quality score is `< 60%`. |
| **Finger Not Matching** | Animated warning card: `"Fingerprint Not Recognized"` | Resets scanner after 2.5s. Haptic warning feedback. |
| **Rate Limit / Lockout** | `"Too many failed attempts. Try Face or wait 30s"` | 5 consecutive unrecognized scans trigger a 30s cooldown on fingerprint scanning. |

### 3.3 Multi-Modal Selection Logic
- **Dual Listener**: The camera stream and USB fingerprint listener operate side-by-side.
- **Race Condition Handling**: Whichever sensor confirms an employee identity first locks the punch coordinator, displays the success result card, and ignores any secondary input for 4 seconds.
- **Manual Mode Toggle**: If the administrator prefers to isolate one modality, a toggle in Admin Settings allows:
  - `Hybrid (Face + Fingerprint)` (Default)
  - `Face Only`
  - `Fingerprint Only`

---

## 4. Enrollment Flow (Startek USB Scanner)

### 4.1 Multi-Sample Guided Enrollment
To guarantee 99.8%+ matching accuracy, each employee enrolls **1 to 3 fingers** (recommended: Right Thumb, Right Index, Left Index).
1. **Consent Step**: Employee reviews and accepts explicit biometric consent pursuant to India's DPDP Act 2023.
2. **Finger Selection**: Admin selects which finger is being enrolled (e.g. `RIGHT_THUMB`).
3. **3-Pass Capture**:
   - Sample 1: Center placement -> Quality check (Min 65% quality).
   - Sample 2: Slightly rolled / tilted -> Quality check.
   - Sample 3: Firm verification press -> Quality check.
4. **Duplicate Finger Check**:
   - Backend performs 1:N match against all existing enrolled finger templates across the company.
   - If match score > 0.85 against *another* employee, enrollment is blocked: `"This fingerprint is already enrolled for employee [EMP-XYZ]"`.
5. **Template Synthesis**: The 3 minutiae captures are merged into an ISO/IEC 19794-2 master template, encrypted via AES-256-GCM, and stored.
6. **Re-Enrollment & Deletion**:
   - Re-enrolling overwrites the existing finger template.
   - HR Admin can revoke any finger or delete all biometric records from either the Kiosk Admin screen or the HRMS Web Dashboard.

---

## 5. Security, Privacy & DPDP Act Compliance

Biometric templates are treated as **Sensitive Personal Data**.

### Mandatory Safeguards
1. **Never Store Raw Images**:
   - The Startek scanner captures raw bitmap data in volatile memory only.
   - Raw images are immediately discarded; only mathematical minutiae templates (ISO/IEC 19794-2) are processed.
2. **Encryption At Rest & In Transit**:
   - All fingerprint templates in MySQL are encrypted using **AES-256-GCM** with an initialization vector (IV) and authentication tag.
   - Key is stored in server environment variable `BIOMETRIC_ENCRYPTION_KEY` (never hardcoded in repo).
   - All API transport is strictly HTTPS / TLS 1.3.
3. **No Third-Party Transmission**:
   - Fingerprint templates are never transmitted to external cloud providers, analytics, or third parties.
4. **No Templates in Logs**:
   - Logger sanitizers explicitly redact `templateData`, `isoTemplate`, or base64 biometric payloads from logs.
5. **Digital Personal Data Protection Act, 2023 (DPDP Act - India)**:
   - **Notice & Consent**: Mandatory bilingual (English + Regional) consent modal logged with timestamp and employee ID.
   - **Purpose Limitation**: Biometrics used solely for attendance verification.
   - **Right to Erasure**: Hard-deletion endpoint (`DELETE /api/v1/fingerprint/enroll/:employeeId`) wipes templates and logs the deletion event in `biometric_audit_logs`.
   - **Audit Trail**: Every enrollment, verification attempt, failure, and deletion is recorded with timestamp, kiosk device ID, and operator ID.

---

## 6. Attendance Engine Integration

Fingerprint attendance punches use the exact same backend engine as face punches:
1. **Attendance Engine**: Calls `AttendanceService.recordPunch()` in a transactional Prisma scope.
2. **Rapid Duplicate Protection**: Enforces the 5-minute debounce window.
3. **Punch Type Progression**: Automatically manages `CHECK_IN` -> `LUNCH_OUT` -> `LUNCH_IN` -> `CHECK_OUT`.
4. **Audit Source Tagging**:
   - `attendance_punch_logs.source` is tagged as `'fingerprint_usb'` or `'fingerprint_phone'`.
   - `rawPayload` stores NFIQ quality score, match score, and device serial number.
5. **Offline Queueing**:
   - If the kiosk loses internet connectivity, verified local punches are stored in encrypted `AsyncStorage` / SQLite.
   - When connectivity resumes, the queue syncs with idempotency keys (`sourceRecordId = fp-{deviceId}-{employeeId}-{timestamp}`) to prevent double punches.

---

## 7. Backend, API & Database Changes

### 7.1 Prisma Schema Migration
Add the following models in `backend/prisma/schema.prisma`:

```prisma
model FingerprintEnrollment {
  id               String    @id @default(uuid())
  companyId        String
  employeeId       String
  fingerIndex      Int       // 1 = Right Thumb, 2 = Right Index, ..., 10 = Left Little
  fingerName       String    @db.VarChar(50) // 'RIGHT_THUMB', 'RIGHT_INDEX', etc.
  encryptedTemplate String   @db.LongText   // AES-256-GCM encrypted ISO-19794-2 minutiae
  templateFormat   String    @default("ISO_19794_2") @db.VarChar(30)
  qualityScore     Float
  totalPunches     Int       @default(0)
  lastPunchAt      DateTime?
  enrolledAt       DateTime  @default(now())
  updatedAt        DateTime  @updatedAt
  enrolledBy       String?   @db.VarChar(100)

  company          Company   @relation(fields: [companyId], references: [id], onDelete: Cascade)
  employee         Employee  @relation(fields: [employeeId], references: [id], onDelete: Cascade)

  @@unique([companyId, employeeId, fingerIndex])
  @@index([companyId, employeeId])
  @@map("fingerprint_enrollments")
}

model BiometricAuditLog {
  id               String    @id @default(uuid())
  companyId        String
  employeeId       String?
  action           String    @db.VarChar(50) // ENROLL, MATCH_SUCCESS, MATCH_FAIL, DELETE, CONSENT_GRANTED
  modality         String    @db.VarChar(30) // FACE, FINGERPRINT_USB, FINGERPRINT_PHONE
  deviceId         String?   @db.VarChar(100)
  performedBy      String?   @db.VarChar(100)
  status           String    @db.VarChar(30) // SUCCESS, FAILED
  details          String?   @db.Text
  createdAt        DateTime  @default(now())

  company          Company   @relation(fields: [companyId], references: [id], onDelete: Cascade)

  @@index([companyId, employeeId])
  @@index([createdAt])
  @@map("biometric_audit_logs")
}
```

### 7.2 REST API Endpoints (`/api/v1/fingerprint/*`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/fingerprint/match-punch` | Kiosk Token | Receives ISO template, matches 1:N, records punch. |
| `POST` | `/fingerprint/match` | Kiosk / Admin | Match check without punching (used for duplicate checks). |
| `POST` | `/fingerprint/enroll` | Kiosk Admin / HR | Enrolls new encrypted finger template with consent record. |
| `DELETE`| `/fingerprint/enroll/:employeeId` | Kiosk Admin / HR | Deletes all or specific finger enrollments for an employee. |
| `GET` | `/fingerprint/enrolled` | Kiosk / HR | Lists enrolled employees with finger count & last punch. |
| `GET` | `/fingerprint/summary` | HR / Admin | Aggregated stats for the web dashboard. |

---

## 8. File-by-File Change Plan

### A. Kiosk Mobile App (`face-kiosk`)
1. **Native USB Integration**:
   - `android/app/src/main/res/xml/device_filter.xml`: Register Startek/ACPL Vendor IDs (`0x077A`, `0x0BCA`, `0x2808`).
   - `android/app/src/main/AndroidManifest.xml`: Add `android.hardware.usb.host` feature, USB attachment intent filter.
   - `android/app/src/main/java/com/cmk/facekiosk/startek/StartekModule.kt`: Native React module exposing Startek FM220U events (attached, detached, scanning, template captured, quality).
2. **Kiosk Services & Store**:
   - `src/services/fingerprint/startekService.ts`: JS wrapper with plug/unplug listeners, timeout management, and quality gating.
   - `src/services/fingerprint/phoneBiometricService.ts`: Wrapper for `expo-local-authentication` (Admin bypass / 1:1 punch).
   - `src/services/api/fingerprintService.ts`: Axios client for fingerprint API endpoints.
   - `src/store/kioskStore.ts`: Add `isUsbScannerConnected`, `scannerStatus`, `fingerprintMode` states.
3. **UI & Screens**:
   - `src/components/BiometricStatusIndicator.tsx`: Minimal status dot (Green = USB Connected, Gray = Disconnected).
   - `src/screens/KioskAttendanceScreen.tsx`: Add side-by-side fingerprint event listener, single consolidated punch handler, minimal status feedback.
   - `src/screens/AdminEnrollScreen.tsx`: Add tab/mode to enroll Fingerprint alongside Face with 3-pass capture.
   - `src/screens/AdminDashboardScreen.tsx`: Add Fingerprint hardware diagnostic status & toggle.

### B. HRMS Backend (`hrms copy/backend`)
1. `prisma/schema.prisma`: Add `FingerprintEnrollment` and `BiometricAuditLog` models.
2. `src/utils/crypto.ts`: Add AES-256-GCM encryption/decryption helpers for biometric templates.
3. `src/services/fingerprint/FingerprintRecognitionService.ts`: 1:N ISO-19794-2 template matching engine.
4. `src/controllers/fingerprint.controller.ts`: Controller for match-punch, enroll, delete, summary.
5. `src/routes/fingerprint.routes.ts`: Route declarations with rate limiting and role authorization.
6. `src/routes/index.ts`: Register `/fingerprint` router.

### C. HRMS Web App (`hrms copy`)
1. `src/services/api.ts`: Add fingerprint API client methods (`getEnrolledFingerprints`, `deleteFingerprintEnrollment`, `getFingerprintSummary`).
2. `src/components/dashboards/FaceAuthView.tsx`: Add a tab or filter to view employees with **Enrolled Fingerprints**, badge counts (e.g. "2 fingers enrolled"), and delete/revoke biometric action.

---

## 9. Test Plan & QA Checklist

### 9.1 Unit & Integration Tests
- **Crypto Unit Test**: Verify that templates encrypted with AES-256-GCM decrypt identically and invalid keys fail gracefully.
- **Debounce Test**: Verify that 2 consecutive fingerprint punches within 5 minutes trigger the rapid punch guard.
- **Duplicate Check Test**: Verify that enrolling a finger already matching an existing template returns HTTP 409 Conflict.

### 9.2 Device Test Matrix
| Device Setup | Expected Behavior |
|---|---|
| **Android Tablet with Startek FM220U plugged in** | USB indicator shows connected; placing finger marks punch in <1s. Camera also scans faces. |
| **Android Tablet without USB scanner** | USB indicator shows disconnected; Face scanning works normally; no crashes or error popups. |
| **USB Scanner unplugged while app running** | App logs detach; status updates to "Scanner disconnected"; UI stays stable. |
| **USB Scanner re-plugged while app running** | App re-initializes scanner within 2 seconds; ready for finger scan. |
| **Low-quality finger scan (smudged/partial)** | Rejection message: "Low quality scan, please press firmly"; no false punch. |
| **Unenrolled finger** | Rejection message: "Fingerprint not recognized". |

---

## 10. Risks, Effort & Rollback Strategy

- **Risk 1: Android USB OTG Power Delivery**:
  - *Mitigation*: Ensure kiosk tablets are connected via powered USB-C OTG splitters (charging + data simultaneously).
- **Risk 2: Startek L0 vs L1 Driver Compatibility**:
  - *Mitigation*: The implementation supports both direct USB Host communication and standard Android RD Service AIDL intents.
- **Effort Estimate**: 4 phased implementation steps (Backend engine -> Native module -> Kiosk screen -> Web UI).
- **Rollback Strategy**:
  - Feature is wrapped behind a database setting `company.fingerprintAuthEnabled`. If disabled, kiosk and backend ignore fingerprint events and operate 100% identically to existing face auth.

---

*Plan formulated and ready for approval. Implementation will begin upon your review and go-ahead.*
