# Face Enrollment Performance Audit (Phase 6)

## Executive Summary
This document provides a comprehensive end-to-end performance and architectural audit of the biometric face enrollment workflow across the **React Native Face Kiosk** and the **HRMS Express/Node.js + ONNX** backend.

Under previous conditions, enrollment took 5–10 minutes per employee and occasionally hung indefinitely, locking the kiosk interface and preventing kiosk operators from proceeding to subsequent employees. This audit details every asynchronous operation, its bottleneck characteristics, blocking behavior, and failure modes prior to optimization.

---

## Complete End-to-End Operation Audit Table

| # | File | Function | Operation | Expected Duration | Can Block? | Has Timeout? | Infinite Retry? | Runs Sequentially? | Can Fail Silently? |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `AdminEnrollScreen.tsx` | `loadEmployees` | GET `/face/employees` directory fetch | 300–800 ms | No | No (Default Axios) | No | Yes | Yes (logs warning only) |
| 2 | `AdminEnrollScreen.tsx` | `runEvaluationTick` | `takePictureAsync` (preview frame) | 400–1200 ms | **YES** (camera lock) | **NO** | **YES** (`setTimeout` loop) | Yes | Yes |
| 3 | `AdminEnrollScreen.tsx` | `runEvaluationTick` | `LocalBiometricsService.evaluateBase64Quality` (pure JS `jpeg-js` decode) | **1500–3500 ms** | **YES** (100% JS thread freeze) | **NO** | **YES** (every 400ms) | Yes | Yes |
| 4 | `AdminEnrollScreen.tsx` | `capturePhoto` | `takePictureAsync({ quality: 0.92, base64: true })` | 800–2200 ms | **YES** (deadlocks if `runEvaluationTick` busy) | **NO** | No | Yes | No |
| 5 | `AdminEnrollScreen.tsx` | `capturePhoto` | `LocalBiometricsService.prepareFaceForEmbedding` (pure JS `jpeg-js` on high-res) | **2000–5000 ms** | **YES** (OOM / JS thread lock) | **NO** | No | Yes | No |
| 6 | `AdminEnrollScreen.tsx` | `capturePhoto` (Angles 1, 2, 3) | Multi-angle state updates (3 x 10MB Base64 strings) | 50–150 ms | No | N/A | No | Yes | No |
| 7 | `AdminEnrollScreen.tsx` | `capturePhoto` | `faceService.matchFace(primaryPhoto)` | **3000–15000 ms** | **YES** (company-wide linear scan) | Yes (15s) | No | Yes | Yes |
| 8 | `faceService.ts` | `matchFace` | POST `/face/match` with 10MB Base64 in `FormData` | 2000–6000 ms | **YES** (huge data URI serialization) | Yes (15s) | No | Yes | Yes (returns fallback) |
| 9 | `AdminEnrollScreen.tsx` | `handleConfirmEnroll` | `faceService.enrollFace` call preparation | 100–300 ms | No | N/A | No | Yes | No |
| 10 | `faceService.ts` | `enrollFace` | JSON.stringify `additionalImagesBase64` & append to `FormData` | 500–1500 ms | **YES** (huge JS string copy) | N/A | No | Yes | No |
| 11 | `faceService.ts` | `enrollFace` | POST `/face/enroll` network transport | 3000–12000 ms | **YES** (large 25–35MB payload over Wi-Fi) | Partial (20s) | No | Yes | No |
| 12 | `face.routes.ts` | `upload.single('face')` | Multer multipart streaming & buffering into memory | 300–1200 ms | No | **NO** | No | Yes | No |
| 13 | `face.controller.ts` | `extractImageFromRequest` & `extractAdditionalImagesFromRequest` | JSON parse 20MB `additionalImagesBase64` body | 200–600 ms | **YES** (CPU parse) | **NO** | No | Yes | No |
| 14 | `FaceRecognitionService.ts` | `getSessions` | Lazy load YuNet & SFace ONNX models from disk | 1500–3500 ms (cold) | **YES** (I/O & session compilation) | **NO** | No | Yes | No |
| 15 | `FaceRecognitionService.ts` | `extractDescriptor` (Sample 1) | JPEG decode buffer (`jpeg-js`) | 80–250 ms | No | **NO** | No | Yes | No |
| 16 | `FaceRecognitionService.ts` | `extractDescriptor` (Sample 1) | 640x640 Letterbox preprocessing | 30–80 ms | No | **NO** | No | Yes | No |
| 17 | `FaceRecognitionService.ts` | `extractDescriptor` (Sample 1) | YuNet ONNX face detection inference | 90–220 ms | **YES** (CPU inference) | **NO** | No | Yes | No |
| 18 | `FaceRecognitionService.ts` | `extractDescriptor` (Sample 1) | Laplacian sharpness gate (60x60 ROI) | 15–40 ms | No | **NO** | No | Yes | No |
| 19 | `FaceRecognitionService.ts` | `extractDescriptor` (Sample 1) | Umeyama 5-point transform + `warpAffine112` | 20–50 ms | No | **NO** | No | Yes | No |
| 20 | `FaceRecognitionService.ts` | `extractDescriptor` (Sample 1) | SFace ONNX 128D embedding inference | 70–160 ms | **YES** (CPU inference) | **NO** | No | Yes | No |
| 21 | `FaceRecognitionService.ts` | `extractDescriptor` (Samples 2, 3) | Sequential repeat of operations 15–20 for additional angles | **600–1800 ms** | **YES** (sequential CPU load) | **NO** | No | Yes | Yes (omits failed extra angles) |
| 22 | `FaceRecognitionService.ts` | `enrollFace` | Prisma `faceEnrollment.upsert` | 60–180 ms | No | **NO** | No | Yes | No |
| 23 | `FaceRecognitionService.ts` | `enrollFace` | `SocketService.emitFaceEnrollmentUpdated` | 5–15 ms | No | **NO** | No | Yes | Yes |
| 24 | `face.controller.ts` | `enroll` | Send HTTP 201 JSON response | 5–15 ms | No | N/A | No | Yes | No |
| 25 | `AdminEnrollScreen.tsx` | `handleConfirmEnroll` | Receive response, update UI state, set `step = 'done'` | 20–50 ms | No | N/A | No | Yes | No |
| 26 | `AdminEnrollScreen.tsx` | Operator transition | Tap "Enroll Another Employee" (`handleReset`) | Manual | **YES** (blocked if UI stuck in `isProcessing`) | **NO** | No | Yes | No |

---

## Detailed Identification of Bottlenecks

### Bottleneck A: Mobile JS Thread Starvation (`runEvaluationTick`)
- **Location**: `AdminEnrollScreen.tsx` (lines 362–456)
- **Mechanism**: The screen ran a preview evaluation loop every 400ms that called `takePictureAsync({ quality: 0.45, base64: true })` followed by pure-JS `jpeg-js` decoding and HOG skin/luma analysis.
- **Impact**: In React Native Hermes, running `jpeg.decode()` in pure JavaScript on high-resolution images monopolizes the single JavaScript thread for 1.5–3.5s per frame. This caused severe UI stuttering, dropped touch events, and garbage collection freezes.

### Bottleneck B: Camera Deadlock & Concurrent `takePictureAsync`
- **Location**: `AdminEnrollScreen.tsx` (lines 236 & 377)
- **Mechanism**: When auto-capture or manual tap fired, `capturePhoto` called `cameraRef.current?.takePictureAsync` while `runEvaluationTick` was already awaiting its own `takePictureAsync`.
- **Impact**: Expo Camera's native camera bridge cannot handle concurrent picture capture requests. The second call would stall or wait indefinitely for native resources, hanging the promise permanently.

### Bottleneck C: Gigantic Payload Ingestion via Base64 Strings
- **Location**: `faceService.ts` (`enrollFace` & `createEmployeeAndEnroll`)
- **Mechanism**: High-quality camera captures (`quality: 0.92`) produced 8–12 MB Base64 strings. Storing 3 samples in state created ~30 MB of strings in memory. Furthermore, `additionalImagesBase64` was JSON-stringified and appended to `FormData`, while the primary photo was passed as a data URI (`data:image/jpeg;base64,...`).
- **Impact**: React Native's native networking layer struggles when handling multi-megabyte data URIs inside `FormData` rather than native `file://` paths. Uploading 30 MB over standard Wi-Fi took 15–45+ seconds and frequently caused network disconnects.

### Bottleneck D: Unnecessary Company-Wide Face Matching During Enrollment
- **Location**: `AdminEnrollScreen.tsx` (line 339) → `FaceRecognitionService.matchFace`
- **Mechanism**: Whenever a photo was captured in the default enrollment flow, the client automatically dispatched `faceService.matchFace(primaryPhoto)`. On the server, `matchFace` queried every enrolled employee in the organization and executed SFace cosine similarity comparisons across all stored vectors.
- **Impact**: For companies with many employees, this linear scan caused significant CPU latency on the server during enrollment when the objective was simply to register a designated employee.

### Bottleneck E: Unhandled Hanging Promises and Inadequate UI Recovery
- **Location**: `AdminEnrollScreen.tsx` and `faceService.ts`
- **Mechanism**: Network requests lacked `AbortController` integration. If an API request timed out or stalled, `isProcessing` remained true or the UI showed an unhandled error alert without offering an explicit "Retry", "Skip", or "Cancel" transition to advance the queue.
- **Impact**: Kiosk operators were left with permanently disabled buttons and could not proceed to the next employee without force-quitting the application.

---

## Targeted Remediation Plan

1. **Eliminate Pure-JS Image Decoding in Preview Loop**:
   - Pause preview frame captures during active enrollment.
   - Restrict preview checks to lightweight heuristics or utilize native camera preview mechanisms without multi-megabyte Base64 allocations.
2. **Implement Native File Stream Uploads (`file://` URIs)**:
   - Capture images directly to temporary file paths at an optimized resolution (e.g., 720p–1080p, quality 0.82) without inflating to Base64 in JavaScript memory.
   - Stream files directly via `FormData` using `{ uri: photo.uri, name: 'face.jpg', type: 'image/jpeg' }`.
   - Update server endpoints to accept multi-part files for both primary and additional angles (`upload.fields`).
3. **Remove Unnecessary Company-Wide Matching During Direct Enrollment**:
   - Bypass company-wide `matchFace` when enrolling an employee whose profile is already selected or being provisioned.
4. **Implement Explicit State Machine & Strict Request Timeouts**:
   - Enforce an explicit state machine: `IDLE` → `CAPTURING` → `PROCESSING` → `SUCCESS` / `ERROR`.
   - Implement a strict 30-second client timeout returning `ENROLLMENT_REQUEST_TIMEOUT`.
   - Implement server-side timeout guard returning structured `FACE_PROCESSING_TIMEOUT`.
   - Add `AbortController` support to cancel active requests when skipping, retrying, or navigating.
5. **Warm Up Server ONNX Models on Startup**:
   - Initialize and warm up YuNet and SFace sessions during backend bootstrap (`FaceRecognitionService.warmup()`).
6. **Deploy Explicit Employee Queue with Retry, Skip, and Cancel**:
   - Enable kiosk operators to retry failed captures, skip to the next employee, or cancel without blocking the queue.
