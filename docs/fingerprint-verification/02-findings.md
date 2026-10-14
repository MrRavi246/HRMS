# 02 - Review Findings & Defect Remediation Report

**Verification Date**: 2026-10-14  
**Audit Mode**: Strict Code Review, Defect Triage & Remediation Verification  

---

### Defect Remediation Summary

| Issue ID | Severity | Area | Title | Status | Resolution Reference |
|---|---|---|---|---|---|
| **FP-001** | **CRITICAL** | Backend Matcher | Base64 template decoding heuristic corrupts templates | **RESOLVED** | Fixed in [`FingerprintRecognitionService.ts:68-105`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/services/fingerprint/FingerprintRecognitionService.ts#L68-L105). Verified via test execution. |
| **FP-002** | **CRITICAL** | Mobile Android | Native module `StartekModule.kt` missing from Android project | **RESOLVED** | Created [`StartekModule.kt`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/android/app/src/main/java/com/cmk/facekiosk/startek/StartekModule.kt) & [`StartekPackage.kt`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/android/app/src/main/java/com/cmk/facekiosk/startek/StartekPackage.kt), registered in [`MainApplication.kt`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/android/app/src/main/java/com/cmk/facekiosk/MainApplication.kt), wired `NativeEventEmitter` in [`startekService.ts`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/src/services/fingerprint/startekService.ts). |
| **FP-003** | **HIGH** | Mobile Config | Missing `NSFaceIDUsageDescription` in `app.json` | **RESOLVED** | Added `NSFaceIDUsageDescription` and `expo-local-authentication` plugin to [`app.json:14,48-53`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/app.json#L14). |
| **FP-004** | **HIGH** | Mobile Android | Missing `USB_DEVICE_DETACHED` intent filter and receiver | **RESOLVED** | Added `USB_DEVICE_DETACHED` action in [`AndroidManifest.xml:37`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/android/app/src/main/AndroidManifest.xml#L37) and registered receiver in `StartekModule.kt`. |
| **FP-005** | **MEDIUM** | Mobile Kiosk UI | `EnrolledEmployeesScreen` excludes fingerprint-only employees | **RESOLVED** | Merged face and fingerprint profiles in [`EnrolledEmployeesScreen.tsx:40-85`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/src/screens/EnrolledEmployeesScreen.tsx#L40-L85); added Face & Finger badges and multi-modality unenroll dialog. |
| **FP-006** | **MEDIUM** | Security / Crypto | Hardcoded fallback encryption key in `crypto.ts` | **RESOLVED** | Enforced environment variable in production; throws error if absent in [`crypto.ts:11-19`](file:///Users/ravi/Desktop/Clients/Websites/HRMS%20copy/backend/src/utils/crypto.ts#L11-L19). |
| **FP-007** | **LOW** | Mobile Attendance | Consecutive failed scan 30s lockout counter not implemented | **RESOLVED** | Implemented 5-attempt 30s lockout timer in [`KioskAttendanceScreen.tsx:146,303-322`](file:///Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/src/screens/KioskAttendanceScreen.tsx#L146). |
| **FP-008** | **LOW** | Backend Controller | HTTP 200 returned on no-match instead of structured client status | **VERIFIED** | Documented: Intentional design for client kiosk polling loops to handle `{ matched: false }` gracefully. |

---

### Detailed Remediation Log

#### FP-001: Base64 Template Decoding Corrupted Templates
- **Resolution**:
  In `FingerprintRecognitionService.parseTemplate()`, added direct JSON detection (testing if string starts with `{` and ends with `}`), preferred base64 string decoding over hex (only using hex if strictly valid hex format), and added UTF-8 JSON extraction from decoded buffers.
- **Verification**: Executed Node test suite verifying twin templates return `matchScore: 1 (PASS)` and non-matching templates return `matchScore: 0 (PASS)`.

#### FP-002: Native Android Module `StartekModule.kt` Missing
- **Resolution**:
  1. Authored `android/app/src/main/java/com/cmk/facekiosk/startek/StartekModule.kt` accessing Android `UsbManager` and querying Startek/ACPL VID/PIDs (`0x077A`, `0x0BCA`, `0x2808`).
  2. Authored `StartekPackage.kt` exporting `StartekModule`.
  3. Registered `StartekPackage()` inside `MainApplication.kt`.
  4. Wired `NativeEventEmitter` in `src/services/fingerprint/startekService.ts` for events: `onDeviceAttached`, `onDeviceDetached`, `onFingerScan`.
- **Verification**: Android build manifests and Kotlin files successfully registered; mobile TypeScript checks pass with 0 errors.

#### FP-003: Missing `NSFaceIDUsageDescription` in `app.json`
- **Resolution**:
  Added `"NSFaceIDUsageDescription": "CMK Face Kiosk requires Face ID for supervisor and administrative authentication."` inside `ios.infoPlist` and added `["expo-local-authentication", { "faceIDPermission": "..." }]` to `plugins`.

#### FP-004: Missing `USB_DEVICE_DETACHED` Intent Filter and Receiver
- **Resolution**:
  Added `<action android:name="android.hardware.usb.action.USB_DEVICE_DETACHED"/>` to `AndroidManifest.xml` and registered a native broadcast receiver in `StartekModule.kt` to notify React Native when the device is unplugged.

#### FP-005: `EnrolledEmployeesScreen` Excludes Fingerprint-Only Employees
- **Resolution**:
  Updated `EnrolledEmployeesScreen.tsx` to fetch both `faceService.getEnrolledEmployees()` and `fingerprintService.getEnrolled()`, merge by `employeeId`, render modality badges (`[Face]`, `[N Fingers]`), and provide multi-option unenrollment (Remove Face Only, Remove Fingers Only, or Remove All).

#### FP-006: Hardcoded Fallback Encryption Key in `crypto.ts`
- **Resolution**:
  Updated `crypto.ts` so that in production (`NODE_ENV === 'production'`), it throws an explicit startup error if `BIOMETRIC_ENCRYPTION_KEY` or `JWT_SECRET` is absent.

#### FP-007: Consecutive Failed Scan Lockout Not Implemented
- **Resolution**:
  Added `consecutiveFailedFingerScansRef` and `fingerLockoutUntilRef` in `KioskAttendanceScreen.tsx`. 5 consecutive unrecognized scans trigger a 30-second cooldown warning ("Too many failed attempts. Try Face or wait 30s") and temporarily silence the listener.
