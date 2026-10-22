# PHASE 1 — PRE-IMPLEMENTATION REPORT
## Face Recognition Pipeline Unification & Server SFace Source of Truth

**Date:** 2026-10-07  
**Project:** CMK HRMS Face Recognition System (Web + Mobile Kiosk + Express Backend)  
**Status:** Pre-Implementation Review  

---

### Executive Summary

An architectural audit of the CMK HRMS face attendance system revealed a dual-pipeline divergence between the client and server:
1. **Server-side Pipeline**: OpenCV YuNet (face detector, 640x640 BGR tensor input) + Umeyama 5-point facial landmark alignment + OpenCV SFace (112x112 BGR tensor input, 128-dimensional L2-normalized deep embedding) via ONNX Runtime Node (`onnxruntime-node`).
2. **Client-side Pipeline (React Native / Expo)**: A custom pure-JavaScript gradient histogram (HOG-like) feature extractor generating a 128-dimensional vector from decoded JPEG pixels, compared using dot product against embeddings saved in `AsyncStorage` (`@cmk_face_kiosk_biometrics_v3`).

Because the mathematical spaces and feature representations of SFace deep embeddings and custom JS HOG descriptors are completely incompatible, the mobile app's offline/fallback mode operated as an unverified shadow biometric system. Furthermore, multiple fallback paths allowed the mobile app to report `success: true` with synthetic `att_local_${Date.now()}` records even when the server request or attendance API failed.

This pre-implementation report details the current flows, identifies every location where local recognition and SFace are used, maps out all synthetic success fallbacks, and establishes the exact modification plan for Phase 1.

---

### 1. Current Face Recognition Flow

#### Mobile Kiosk (`KioskAttendanceScreen.tsx`):
1. **Capture**: Expo Camera captures frame (`takePictureAsync({ quality: 0.80, base64: true, skipProcessing: true })`).
2. **Client-side Quality Gate**: Calls `LocalBiometricsService.prepareFaceForEmbedding(photo.base64)` to test:
   - Skin ratio and face detection (`quality.faceDetected`).
   - Multiple face constraint (`quality.faceCount > 1` triggers warning).
   - Minimum face bounding size (`quality.faceSizePct < 8` triggers "Move closer").
3. **Dispatch**: If quality check passes, calls `faceService.matchAndPunch({ faceImageBase64, deviceId, deviceName, location })`.
4. **Service Level (`faceService.ts`)**:
   - **Step 1 (Primary)**: Sends multipart/form-data with JPEG image to `POST /api/v1/face/match-punch`.
   - **Step 2 (Unsafe Fallback)**: If `POST /face/match-punch` throws any network error:
     - Calls `LocalBiometricsService.matchFace(payload.faceImageBase64)` against `AsyncStorage`.
     - If local HOG match score $\ge 0.75$, sets `matchedEmp = localMatch.employee`.
     - Checks local 90-second cooldown from `AsyncStorage`.
     - Queries `GET /attendance/today?employeeId=...` for punch direction.
     - Calls `POST /attendance/punch`.
     - **Step 3 (Unsafe Synthetic Success)**: If `POST /attendance/punch` also throws/fails, catches the error, generates `id: att_local_${Date.now()}`, and returns `success: true` to the UI!

#### Backend (`FaceController.ts` & `FaceRecognitionService.ts`):
1. **Receive Image**: Extracts image Buffer or base64 from `req.file` or `req.body`.
2. **Decode**: `jpeg-js` decodes raw JPEG buffer to raw RGBA pixel array.
3. **YuNet Detection**:
   - Image resized to 640x640 BGR Float32 tensor.
   - Run inference on `face_detection_yunet_2023mar.onnx`.
   - Extract bounding box and 5 facial landmarks (left eye, right eye, nose tip, left mouth, right mouth).
   - NMS (Non-Maximum Suppression) with IoU threshold 0.45.
   - Quality gate: face count must be exactly 1, face box width/height $\ge 45\text{px}$, average luma $30 \le \text{brightness} \le 240$.
4. **Umeyama Alignment**:
   - Estimates 2D similarity transform mapping the 5 detected landmarks to canonical reference landmarks at 112x112:
     - Left eye: `[38.2946, 51.6963]`
     - Right eye: `[73.5318, 51.5014]`
     - Nose tip: `[56.0252, 71.7366]`
     - Left mouth: `[41.5493, 92.3655]`
     - Right mouth: `[70.7299, 92.2041]`
5. **Warp Affine**: Inverse affine mapping generates 112x112 NCHW BGR tensor.
6. **SFace Inference**: Runs `face_recognition_sface_2021dec.onnx` to produce 128D raw vector from `fc1` layer.
7. **L2 Normalization**: Embedding is normalized to unit length: $\hat{v} = v / \|v\|_2$.
8. **Matching**:
   - Fetches all `FaceEnrollment` records for `companyId` from MySQL via Prisma.
   - Deserializes stored descriptors via `parseStoredDescriptors`.
   - Calculates dot product (cosine similarity) between candidate vector and stored vectors.
   - Best match compared against `SFACE_COSINE_THRESHOLD = 0.363`.
9. **Attendance Processing**:
   - Checks 90-second cooldown from `enrollment.lastPunchAt`.
   - Normalizes IST date boundary (`Asia/Kolkata`).
   - Determines punch direction (`in` vs `out`).
   - Calls `AttendanceService.punch(companyId, employeeId, punchType, location)`.
   - Emits Socket.io event `SocketService.emitPunch`.
   - Updates `FaceEnrollment.totalPunches`, `lastPunchAt`, and `lastMatchedAt`.
   - Returns structured `KioskPunchOutput`.

---

### 2. Current Enrollment Flow

#### Mobile Kiosk (`AdminEnrollScreen.tsx`):
1. Admin captures single or multi-angle photos (front, left, right).
2. Uses `LocalBiometricsService.evaluateBase64Quality` for real-time camera preview feedback (clarity bar, centering, lighting).
3. Calls `faceService.enrollFace` or `faceService.createEmployeeAndEnroll`.
4. In `faceService.ts`:
   - Immediately saves face to `LocalBiometricsService.saveEnrollment(...)` in local `AsyncStorage`.
   - Then sends `POST /face/enroll` or `POST /face/employee/create-and-enroll` with multipart image to the backend.
   - If the backend request fails, it suppresses the error and returns `{ success: true, faceEmbeddingId: local_${payload.employeeId} }`.

#### Backend (`FaceRecognitionService.ts`):
1. Receives image and optional additional images.
2. Runs `extractDescriptor` via YuNet + SFace pipeline for each valid sample.
3. Serializes descriptors into JSON format:
   ```json
   {
     "descriptors": [[...128 floats...]],
     "count": 1,
     "model": "sface_onnx_v1",
     "updatedAt": "2026-10-07T..."
   }
   ```
4. Stores in MySQL `face_enrollments` table via Prisma `upsert`.
5. Emits `SocketService.emitFaceEnrollmentUpdated`.

---

### 3. Current Attendance Flow

#### Backend Attendance Persistence (`AttendanceService.punch`):
1. **IST Date Normalization**:
   - Converts UTC timestamp to IST (`Asia/Kolkata` YYYY-MM-DD).
   - Normalizes date object to `Date.UTC(year, month - 1, day)` matching MySQL unique constraint `@@unique([employeeId, date])`.
2. **Shift Lookup**: Fetches employee shift details.
3. **Session & Break Calculation**:
   - Morning punch in: creates new attendance record with initial status (`present` or `late`).
   - Subsequent punches: tracks breaks (lunch, tea) and working intervals inside `regularizationReason` JSON metadata.
4. **Database Write**: Atomically writes or updates `prisma.attendance`.

#### Mobile Attendance Flow:
- Mobile currently has two paths:
  1. High-level `POST /face/match-punch` (delegates directly to `AttendanceService.punch` on backend).
  2. Fallback path in `faceService.ts` calling `LocalBiometricsService.matchFace` -> `POST /attendance/punch` -> fallback synthetic record if `POST /attendance/punch` fails.

---

### 4. Every Location Where Local Recognition is Used

| File | Line(s) | Function / Usage | Issue / Finding |
|---|---|---|---|
| `face-kiosk/src/services/face/localBiometrics.ts` | 63–877 | `LocalBiometricsService` class | Implements custom HOG 128D descriptor extraction and AsyncStorage matching. |
| `face-kiosk/src/services/face/localBiometrics.ts` | 703–832 | `matchFace(base64, threshold)` | Compares HOG candidate against AsyncStorage embeddings. |
| `face-kiosk/src/services/face/localBiometrics.ts` | 837–846 | `recordPunch(employeeId)` | Updates local punch count in AsyncStorage. |
| `face-kiosk/src/services/api/faceService.ts` | 48 | `LocalBiometricsService.recordPunch` | Updates local stats after server punch. |
| `face-kiosk/src/services/api/faceService.ts` | 57 | `LocalBiometricsService.matchFace` | **CRITICAL BUG**: Offline fallback matching face locally using HOG. |
| `face-kiosk/src/services/api/faceService.ts` | 70 | `LocalBiometricsService.getEnrollments` | Reads local enrollments for local cooldown. |
| `face-kiosk/src/services/api/faceService.ts` | 110 | `LocalBiometricsService.recordPunch` | Local punch increment before calling `/attendance/punch`. |
| `face-kiosk/src/services/api/faceService.ts` | 209 | `LocalBiometricsService.matchFace` | Offline fallback in `matchFace` (no-punch admin check). |
| `face-kiosk/src/services/api/faceService.ts` | 248 | `LocalBiometricsService.saveEnrollment` | Saves HOG enrollment to AsyncStorage on enrollment. |
| `face-kiosk/src/services/api/faceService.ts` | 325, 360 | `LocalBiometricsService.saveEnrollment` | Saves HOG enrollment to AsyncStorage on employee creation. |
| `face-kiosk/src/services/api/faceService.ts` | 377 | `LocalBiometricsService.unenroll` | Deletes enrollment from AsyncStorage. |
| `face-kiosk/src/services/api/faceService.ts` | 413 | `LocalBiometricsService.getEnrollments` | Merges local enrollment status in employee list. |
| `face-kiosk/src/services/api/faceService.ts` | 464 | `LocalBiometricsService.getEnrolledEmployees` | Reads local enrolled employee list. |
| `face-kiosk/src/screens/KioskAttendanceScreen.tsx` | 170 | `prepareFaceForEmbedding` | Local quality check (face count, presence, size). **Acceptable as client-side UI guide**. |
| `face-kiosk/src/screens/AdminEnrollScreen.tsx` | 246 | `prepareFaceForEmbedding` | Quality check before taking photo. **Acceptable as client-side UI guide**. |
| `face-kiosk/src/screens/AdminEnrollScreen.tsx` | 387 | `evaluateBase64Quality` | Real-time preview quality bar. **Acceptable as client-side UI guide**. |

---

### 5. Every Location Where SFace is Used

| File | Line(s) | Function / Usage |
|---|---|---|
| `backend/models/face/face_detection_yunet_2023mar.onnx` | Binary | YuNet face detector model file (640x640 input, landmark output). |
| `backend/models/face/face_recognition_sface_2021dec.onnx` | Binary | SFace face recognition model file (112x112 input, 128D output). |
| `backend/src/services/face/FaceRecognitionService.ts` | 11 | `SFACE_COSINE_THRESHOLD = 0.363` (Official OpenCV Zoo threshold). |
| `backend/src/services/face/FaceRecognitionService.ts` | 13–19 | Reference 112x112 facial landmark coordinates. |
| `backend/src/services/face/FaceRecognitionService.ts` | 82–130 | `getSessions()` ONNX session initialization. |
| `backend/src/services/face/FaceRecognitionService.ts` | 136–170 | `estimateSimilarityTransform` (5-point Umeyama alignment). |
| `backend/src/services/face/FaceRecognitionService.ts` | 175–216 | `warpAffine112` (NCHW BGR affine warp to 112x112). |
| `backend/src/services/face/FaceRecognitionService.ts` | 261–512 | `extractFace`: YuNet detection + Umeyama alignment + SFace inference + L2 norm. |
| `backend/src/services/face/FaceRecognitionService.ts` | 517–523 | `extractDescriptor`: Extracts normalized 128D SFace vector. |
| `backend/src/services/face/FaceRecognitionService.ts` | 530–537 | `computeSimilarity`: Vector dot product (cosine similarity). |
| `backend/src/services/face/FaceRecognitionService.ts` | 543–629 | `enrollFace`: Stores SFace descriptors in MySQL `face_enrollments`. |
| `backend/src/services/face/FaceRecognitionService.ts` | 634–725 | `matchFace`: Compares against stored MySQL SFace descriptors. |
| `backend/src/services/face/FaceRecognitionService.ts` | 730–842 | `matchAndPunch`: SFace match + AttendanceService punch. |
| `backend/src/services/face/FaceRecognitionService.ts` | 847–966 | `createEmployeeAndEnroll`: Atomic employee creation with SFace vector. |
| `backend/src/controllers/face.controller.ts` | All | Routes requests to `FaceRecognitionService`. |
| `backend/src/scripts/test_service_e2e.ts` | 1–76 | Empirical SFace benchmark and self-similarity test. |

---

### 6. Every Fallback That Can Produce Attendance Success

1. **`faceService.ts` lines 56–63 (`LocalBiometricsService.matchFace`)**:
   When backend is unreachable, the client matches the face against local HOG descriptors stored in `AsyncStorage`. If match $\ge 0.75$, it pretends the face was verified.
2. **`faceService.ts` lines 154–185 (`catch (punchErr)`)**:
   When `apiClient.post('/attendance/punch')` fails, the error is swallowed and a synthetic attendance object is returned:
   ```ts
   record: {
     id: `att_local_${Date.now()}`,
     employeeId: matchedEmp.id,
     date: new Date().toISOString().split('T')[0],
     punchIn: targetPunchType === 'in' ? punchTimeNow : undefined,
     punchOut: targetPunchType === 'out' ? punchTimeNow : undefined,
     source: 'kiosk',
   }
   success: true
   ```
3. **`faceService.ts` lines 70–93 (Local Cooldown Intercept)**:
   Returns `success: true` with `message: Already verified recently at ...` solely based on local `AsyncStorage.lastPunchAt`, even if the original punch was never persisted on the server.
4. **`faceService.ts` lines 283–290 (Enrollment Fallback)**:
   In `enrollFace`, if `/face/enroll` returns a 500 error or network failure, it returns `{ success: true, faceEmbeddingId: local_${payload.employeeId} }`.
5. **`faceService.ts` lines 367–370 (Create & Enroll Fallback)**:
   In `createEmployeeAndEnroll`, if the server endpoint fails, it returns synthetic employee with `enrollmentId: local_${newEmp.id}`.

---

### 7. Files That Will Be Changed in Phase 1

1. **`/Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/src/services/api/faceService.ts`**:
   - Completely remove the local HOG fallback matching in `matchAndPunch`.
   - Remove the synthetic `att_local_${Date.now()}` response in `matchAndPunch`.
   - Require that attendance success is returned ONLY when the backend confirms durable attendance persistence.
   - If the server is offline or fails, return an explicit error state (`SERVER_UNAVAILABLE` or backend message).
   - Update `matchFace` to only query the server `/face/match` endpoint without local HOG matching.
   - Remove synthetic enrollment success in `enrollFace` and `createEmployeeAndEnroll` when the server fails.
2. **`/Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/src/services/face/localBiometrics.ts`**:
   - Disable `matchFace` from producing match success for attendance.
   - Retain client-side quality heuristic methods (`evaluateFrameQuality`, `evaluateBase64Quality`, `prepareFaceForEmbedding`) solely for camera preview guidance (centering, lighting, face detected) without biometric matching authority.
   - Isolate/deprecate local descriptor matching and AsyncStorage attendance recording.
3. **`/Users/ravi/Desktop/Clients/Websites/HRMS copy/backend/src/services/face/FaceRecognitionService.ts`**:
   - Add structured development diagnostics (detection confidence, box dimensions, brightness, similarity score, threshold, match/no-match, elapsed time).
   - Ensure diagnostics are strictly gated (`process.env.NODE_ENV !== 'production' || process.env.DEBUG_BIOMETRICS === 'true'`) and NEVER log biometric vectors, base64 strings, or tokens.
4. **`/Users/ravi/Desktop/Clients/Websites/HRMS copy/backend/src/controllers/face.controller.ts`**:
   - Pass diagnostic metadata in responses during development mode.
5. **`/Users/ravi/Desktop/Clients/Websites/HRMS copy/backend/src/scripts/test_service_e2e.ts`**:
   - Ensure automated self-similarity test is present and executable for verification.

---

### 8. Files That Must NOT Be Changed in Phase 1

1. **`/Users/ravi/Desktop/Clients/Websites/HRMS copy/backend/src/services/attendance.service.ts`**:
   - Contains core attendance business logic (IST dates, shifts, half-day/late calculations, break intervals). Must remain intact.
2. **`/Users/ravi/Desktop/Clients/Websites/HRMS copy/backend/models/face/face_detection_yunet_2023mar.onnx`**:
   - The authoritative YuNet face detection model file. Must NOT be replaced or modified.
3. **`/Users/ravi/Desktop/Clients/Websites/HRMS copy/backend/models/face/face_recognition_sface_2021dec.onnx`**:
   - The authoritative SFace face recognition model file. Must NOT be replaced or modified.
4. **`/Users/ravi/Desktop/Clients/Websites/HRMS copy/backend/prisma/schema.prisma`**:
   - Schema structure for `FaceEnrollment` and `Attendance` is fully functional. No migration needed in Phase 1.
5. **`/Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/src/components/*`**:
   - All UI components (`FaceOverlay`, `ResultCard`, `ClockWidget`, `Header`, `Button`, `Card`, `Badge`) must remain intact.
6. **`/Users/ravi/Desktop/Clients/Apps/hrms-mobile/face-kiosk/src/navigation/*`**:
   - Routing structure remains intact.

---

### 9. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| **Network Outage at Kiosk** | Tablet at office entry cannot punch attendance if Wi-Fi drops. | The app will display clear, actionable feedback ("Server unavailable. Please check office Wi-Fi") instead of falsely claiming attendance was recorded. |
| **Existing Local-Only Enrollments** | Faces previously enrolled in local AsyncStorage only (when backend failed) will not match on the server. | Local enrollment data will NOT be deleted yet (per Phase 1 requirement). The admin can view enrolled employees and re-sync or re-enroll profiles seamlessly via the live directory. |
| **Biometric Data Leakage in Logs** | Logging raw descriptors or base64 images violates privacy regulations. | Diagnostics will log only statistical scalar values (dimensions, norm, brightness, score). Raw embeddings and images are strictly excluded. |
| **Breaking Client-side Camera Guidance** | Disabling all of `localBiometrics.ts` would break the real-time clarity bar and centering cues. | Retain `evaluateBase64Quality` and `evaluateFrameQuality` strictly for visual preview feedback, removing only matching authority. |

---

### Conclusion & Readiness to Proceed

With the complete system audited, the authoritative server SFace pipeline verified, and all fallback paths documented, we are ready to proceed with Phase 1 implementation.
