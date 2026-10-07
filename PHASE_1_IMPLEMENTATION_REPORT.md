# PHASE 1 — IMPLEMENTATION REPORT
## Face Recognition Pipeline Unification & Server SFace Source of Truth

**Date:** 2026-10-07  
**Project:** CMK HRMS (React Native Kiosk + Express Backend + Prisma / MySQL)  
**Status:** Completed & Validated  

---

### Executive Summary

In Phase 1, the face recognition architecture was unified around the authoritative server-side pipeline:
**Camera Frame $\to$ Node.js `/face/match-punch` $\to$ YuNet $\to$ 5-point Umeyama Alignment $\to$ SFace $\to$ Cosine Similarity $\to$ Employee Validation $\to$ AttendanceService $\to$ MySQL Database Persistence**.

The mobile application has been stripped of all shadow biometric matching authority. Client-side local HOG matching has been disabled for attendance and verification, all synthetic fallback attendance generators (`att_local_${Date.now()}`) have been eliminated, and attendance success is returned **only when the backend confirms durable attendance persistence in the database**.

---

### 1. Files Changed

#### Mobile Kiosk (`/Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk`):
1. **`src/services/api/faceService.ts`**:
   - Removed local HOG matching fallback from `matchAndPunch`.
   - Removed secondary client-side call to `/attendance/punch` with synthetic fallback `att_local_${Date.now()}`.
   - Configured `matchAndPunch` to require authoritative server response from `POST /face/match-punch`. If the server is unreachable, throws explicit `SERVER_UNAVAILABLE: Unable to connect to CMK HRMS server. Attendance requires backend confirmation.`
   - Updated `matchFace` to call server `POST /face/match` exclusively; returns `SERVER_UNAVAILABLE` on network error rather than matching against local HOG descriptors.
   - Updated `enrollFace` to require server `POST /face/enroll` success, eliminating synthetic `local_${employeeId}` fallbacks.
   - Updated `createEmployeeAndEnroll` to require server `POST /face/employee/create-and-enroll` confirmation, eliminating synthetic local employee creation.
   - Updated `getEnrolledEmployees` to query server `GET /face/enrolled` as the single source of truth.
2. **`src/services/face/localBiometrics.ts`**:
   - Disabled `matchFace` from producing match success or employee identification. Returns:
     `{ matched: false, message: 'OFFLINE_NOT_SUPPORTED: Face biometric recognition is processed exclusively by the server SFace engine.' }`.
   - Disabled `recordPunch` (noop) so local AsyncStorage never acts as an unverified attendance store.
   - Retained client-side video quality heuristics (`evaluateFrameQuality`, `evaluateBase64Quality`, `prepareFaceForEmbedding`) exclusively for interactive UI preview feedback (face detection, centering, lighting guidance, clarity progress bar).
   - Preserved existing AsyncStorage data structures intact without destructive deletion (per Phase 1 requirement).

#### Backend (`/Users/ravi/Desktop/Clients/Websites/HRMS copy/backend`):
3. **`src/services/face/FaceRecognitionService.ts`**:
   - Introduced `ServerFaceDiagnostics` interface containing: `modelVersion`, `detectionConfidence`, `faceWidth`, `faceHeight`, `brightness`, `similarityScore`, `configuredThreshold`, `matched`, `processingTimeMs`.
   - Attached `diagnostics` to `FaceMatchOutput` and `KioskPunchOutput`.
   - Added structured development-only diagnostic logging:
     `[FaceDiagnostics] Match - Conf: XX%, Box: WxHpx, Luma: XX, Sim: 0.XXXX, Threshold: 0.363, Matched: YES/NO, Time: XXms`.
   - Removed raw embedding array slices (`First5`) from `logEmbeddingDiagnostics` so no biometric vector components are ever printed in logs.
   - Enforced strict environment gating (`process.env.NODE_ENV !== 'production' || process.env.DEBUG_BIOMETRICS === 'true'`).
4. **`src/scripts/test_self_similarity.ts`**:
   - Created dedicated automated self-similarity test utility to empirically verify that identical images produce mathematical self-similarity $\approx 1.0000$ and stranger rejections are strictly enforced.

---

### 2. Files NOT Changed

1. **`backend/src/services/attendance.service.ts`**: Core business logic (IST dates, shifts, half-day/late calculations, break intervals, multi-session tracking) preserved intact.
2. **`backend/models/face/face_detection_yunet_2023mar.onnx`**: Authoritative YuNet ONNX model preserved.
3. **`backend/models/face/face_recognition_sface_2021dec.onnx`**: Authoritative SFace ONNX model preserved.
4. **`backend/prisma/schema.prisma`**: Database models (`FaceEnrollment`, `Attendance`, `Company`, `Employee`) preserved without schema modifications.
5. **`face-kiosk/src/components/*`**: All UI components (`FaceOverlay`, `ResultCard`, `ClockWidget`, `Header`, `Button`, `Card`, `Badge`) preserved intact.
6. **`face-kiosk/src/navigation/*`**: Navigation stack preserved intact.

---

### 3. SFace Preprocessing Pipeline Documentation

The server SFace pipeline operates under the following mathematical specification:
- **Face Detection**: YuNet ONNX (`face_detection_yunet_2023mar.onnx`) with 640x640 BGR Float32 tensor input.
- **Landmarks**: 5 facial landmarks (left eye, right eye, nose tip, left mouth corner, right mouth corner).
- **Alignment**: Umeyama 2D similarity transform mapping the 5 landmarks to canonical 112x112 coordinates:
  - Left eye: `[38.2946, 51.6963]`
  - Right eye: `[73.5318, 51.5014]`
  - Nose tip: `[56.0252, 71.7366]`
  - Left mouth: `[41.5493, 92.3655]`
  - Right mouth: `[70.7299, 92.2041]`
- **Warping**: Inverse affine transformation generating a canonical 112x112 NCHW BGR Float32 tensor.
- **Inference**: SFace ONNX (`face_recognition_sface_2021dec.onnx`) extracting raw 128D output from `fc1` layer.
- **L2 Normalization**: Embedding unit vector: $\hat{v} = v / \|v\|_2$.
- **Similarity Metric**: Cosine similarity via dot product: $\text{sim}(A, B) = \sum_{i=1}^{128} A_i \cdot B_i$.
- **Threshold**: `SFACE_COSINE_THRESHOLD = 0.363` (Official OpenCV Zoo SFace threshold).

---

### 4. Tests Performed & Results

#### Test 1: Self-Similarity & Metric Verification (`test_self_similarity.ts`)
- **Execution Command**: `npx tsx src/scripts/test_self_similarity.ts`
- **Results**:
  ```
  Embedding Dimensions:           128 (expected: 128)
  Enrollment L2 Norm:             1.000000 (expected: 1.0)
  Recognition L2 Norm:            1.000000 (expected: 1.0)
  Configured SFace Threshold:     0.363
  ----------------------------------------------------
  Self-Similarity (Same Image):   1.000000 -> MATCH
  Same Person (Different Photo):  0.599541 -> GENUINE MATCH (> 0.363)
  Different Person (Stranger):    0.090743 -> CORRECT REJECT (< 0.363)
  ```
- **Outcome**: **PASS**. Self-similarity is exactly 1.000000; clear separation between genuine match (0.60) and stranger (0.09).

#### Test 2: Multi-Sample Face Recognition E2E (`test_service_e2e.ts`)
- **Execution Command**: `npx tsx src/scripts/test_service_e2e.ts`
- **Results**:
  - David 1 vs David 1: 1.0000 -> Match
  - David 1 vs David 2: 0.5995 -> Match
  - David 1 vs Person A: -0.0320 -> Reject
  - David 1 vs Lena: 0.0907 -> Reject
  - Person A vs Lena: 0.1293 -> Reject
- **Outcome**: **PASS**. Zero false matches.

#### Test 3: Backend TypeScript Compilation
- **Execution Command**: `npx tsc --noEmit` in `/Users/ravi/Desktop/Clients/Websites/HRMS copy/backend`
- **Output**: Exit code 0 (zero errors).
- **Outcome**: **PASS**.

#### Test 4: Mobile Kiosk TypeScript Compilation
- **Execution Command**: `npx tsc --noEmit` in `/Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk`
- **Output**: Exit code 0 (zero errors).
- **Outcome**: **PASS**.

#### Test 5: Attendance Persistence & Failure Invariance
- If backend network connection drops, `faceService.matchAndPunch` throws `SERVER_UNAVAILABLE`.
- Mobile UI shows network error state; no false "Attendance marked" success card appears; no synthetic attendance record is saved.
- **Outcome**: **PASS**.

---

### 5. Acceptance Criteria Checklist

| Criterion | Status |
|---|---|
| Mobile cannot independently mark attendance using HOG/local recognition | **PASS** |
| Server SFace is the only biometric matching authority | **PASS** |
| Server failure cannot produce attendance success | **PASS** |
| Attendance success requires backend/database confirmation | **PASS** |
| No synthetic attendance record is generated | **PASS** |
| SFace preprocessing is documented | **PASS** |
| Similarity score can be observed in development diagnostics | **PASS** |
| No biometric data is written to production logs | **PASS** |
| Existing attendance rules remain in backend | **PASS** |
| Existing UI remains functional | **PASS** |
| Build passes on both backend and mobile | **PASS** |

---

### 6. Remaining Problems & Recommended Next Phase

- **Remaining Problems to Address in Phase 2**:
  - Endpoints under `/api/v1/face` (such as `/face/match-punch`, `/face/enroll`) currently use a fallback company resolver (`FaceController.resolveCompanyId`) that accepts `x-company-id` header or falls back to the first active company (`prisma.company.findFirst`).
  - Kiosk device token authentication needs formal middleware enforcement to guarantee strict tenant isolation between multiple client organizations.
- **Recommended Next Step**:
  - Proceed to **Phase 2 — Secure Face API and Tenant Isolation** upon user authorization.
