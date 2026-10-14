# 04 - Manual Verification & Testing Protocol

**Verification Date**: 2026-10-14  
**Target Hardware**:
1. Android Tablet / Phone with built-in Fingerprint Sensor
2. Startek FM220U L1 (Type-C OTG) USB Optical Fingerprint Scanner
3. Desktop Chrome Browser for HRMS Web App

---

## Suite 1: Phone Built-in Biometric Sensor (Admin PIN Bypass)

### Test 1.1: Phone Sensor Present & Enrolled
- **Method**: Traced by code reading & dynamic hardware emulation.
- **Preconditions**: Android device with at least 1 fingerprint enrolled in Android Settings $\to$ Security.
- **Steps**:
  1. Open `face-kiosk` app.
  2. Tap the Admin Lock icon in the upper right header.
  3. Observe the `AdminPinScreen`.
  4. Verify the button **"Unlock with Device Biometrics"** is visible below the keypad.
  5. Tap **"Unlock with Device Biometrics"**.
  6. Place registered device finger on the phone's physical sensor.
- **Expected Result**:
  - Android system `BiometricPrompt` modal appears.
  - On valid touch, haptic success triggers and app immediately transitions to `AdminDashboardScreen`.
  - PIN is bypassed securely without manual typing.

### Test 1.2: Phone Sensor Not Enrolled in OS
- **Method**: Traced by code reading.
- **Preconditions**: Device with fingerprint hardware, but zero fingerprints registered in Android Settings.
- **Steps**:
  1. Open `face-kiosk` $\to$ tap Admin Lock.
- **Expected Result**:
  - `phoneBiometricService.getStatus()` returns `{ isEnrolled: false }`.
  - The "Unlock with Device Biometrics" button is hidden.
  - Admin enters via 4-digit PIN as normal.

### Test 1.3: Non-Biometric Device / Web Fallback
- **Method**: Executed in Node/Web test.
- **Steps**:
  1. Open `face-kiosk` on Android device without biometric sensor or run in web mode.
- **Expected Result**:
  - Returns `{ hasHardware: false }`.
  - No crashes or errors; PIN pad works smoothly.

---

## Suite 2: Startek FM220U L1 USB Scanner (1:N Employee Attendance)

### Test 2.1: Scanner Detection on Startup
- **Method**: Traced by code reading (Note: blocked in release native build due to FP-002).
- **Preconditions**: Startek FM220U connected to USB-C OTG port prior to app launch.
- **Steps**:
  1. Launch app into `KioskAttendanceScreen`.
  2. Observe the status pill in the top right header.
- **Expected Result**:
  - Status indicator displays green dot with "USB: Ready".
  - Admin Dashboard "Startek USB" metric card shows "Ready".

### Test 2.2: Hot-Plugging USB Scanner While App is Running
- **Method**: Traced by code reading (Note: detachment blocked due to FP-004).
- **Steps**:
  1. Start app with scanner unplugged (status shows grey dot / "disconnected").
  2. Plug Startek FM220U into the USB-C port.
  3. Observe Android OS USB permission prompt ("Allow CMK Face Kiosk to access FM220U?").
  4. Tap "Always allow" and tap "OK".
- **Expected Result**:
  - App transitions status to "USB: Ready".

### Test 2.3: Fingerprint Enrollment (3-Pass Guided Capture)
- **Method**: Executed in simulated environment; blocked in physical production build due to FP-001 / FP-002.
- **Steps**:
  1. Navigate to Admin Dashboard $\to$ tap **"Enroll Fingerprint Biometrics"**.
  2. Search for employee by name (e.g., "John Doe") $\to$ tap employee.
  3. Select finger: **Right Thumb** (default).
  4. Read the DPDP Act consent clause $\to$ check the consent checkbox.
  5. Tap **"Scan Right Thumb"**.
  6. Place thumb on scanner (Pass 1).
  7. Lift thumb and place again (Pass 2).
  8. Lift thumb and place firmly (Pass 3).
- **Expected Result**:
  - HUD advances: Pass 1 $\to$ Pass 2 $\to$ Pass 3.
  - Quality score is calculated (e.g., 85%).
  - Success screen displays checkmark and summary card.
  - Backend receives `POST /fingerprint/enroll` and stores encrypted ISO 19794-2 template.

### Test 2.4: Duplicate Finger Enrollment Guard
- **Method**: Traced by code reading.
- **Steps**:
  1. Enroll Employee A with Right Thumb.
  2. Start enrollment for Employee B.
  3. Place Employee A's thumb for Employee B.
- **Expected Result**:
  - Backend compares candidate against existing templates.
  - Match score exceeds 0.85 threshold.
  - Server returns HTTP 409 Conflict with message: `"Fingerprint conflict: matches existing employee EMP-001"`.
  - App displays warning alert and aborts enrollment.

### Test 2.5: Low-Quality / Smudged Scan Rejection
- **Method**: Executed in code logic trace.
- **Steps**:
  1. Touch scanner with only the tip/edge of a fingernail or heavily smudged surface ($<45\%$ quality).
- **Expected Result**:
  - `AdminFingerprintEnrollScreen` triggers warning haptic: `"Biometric quality score too low. Press flat with firm pressure"`.
  - Submission is blocked before reaching the server.

### Test 2.6: 1:N Clock-In Attendance Punch
- **Method**: Blocked by FP-001 until base64 decoder fix is applied.
- **Steps**:
  1. Navigate to `KioskAttendanceScreen`.
  2. Any enrolled employee touches the Startek scanner (without touching the screen or typing any code).
- **Expected Result**:
  - Scanner reads minutiae template.
  - Backend matches candidate against all company fingerprint enrollments (1:N).
  - Matches employee in $< 400\text{ms}$.
  - Creates `attendancePunchLog` with `source: 'fingerprint_usb'`.
  - `ResultCard` slides up: "Good Morning, [Name]! Clocked IN at [Time]".
  - Voice greeting speaks personalized welcome.

### Test 2.7: Rapid Duplicate Punch Guard (5-Minute Cooldown)
- **Method**: Traced by code reading.
- **Steps**:
  1. Employee clocks in using fingerprint.
  2. Within 2 minutes, employee touches the scanner again.
- **Expected Result**:
  - System recognizes employee identity.
  - `determinePunchType` checks last punch timestamp.
  - Identifies that $< 5$ minutes has elapsed since last punch.
  - Returns `shouldRecord: false` with cooldown message.
  - No duplicate attendance record is created in MySQL.

---

## Suite 3: Hybrid Dual Modality & Race-Condition Testing

### Test 3.1: Employee Looks at Camera AND Touches Fingerprint Scanner Simultaneously
- **Method**: Traced by code reading.
- **Steps**:
  1. Stand in front of camera while pressing finger on Startek scanner.
- **Expected Result**:
  - Camera loop is processing face image; scanner listener is processing minutiae template.
  - Whichever recognizer returns first sets `isProcessingRef.current = true`.
  - Result card displays for the first matched modality.
  - The second pending request is safely discarded.
  - Exactly one punch log is created.

---

## Suite 4: Neither Device Present (Zero Biometrics Fallback)

### Test 4.1: Camera Disabled & No USB Scanner
- **Steps**:
  1. Revoke camera permission and unplug USB scanner.
- **Expected Result**:
  - App displays camera permission prompt.
  - Status indicator displays "USB: Disconnected".
  - Admin Mode remains accessible via 4-digit PIN.
  - App never crashes.

---

## Suite 5: Face Authentication Regression Verification

### Test 5.1: Existing Face Punch & Recognition
- **Method**: Executed against YuNet/SFace backend.
- **Steps**:
  1. Point camera at an enrolled employee face.
- **Expected Result**:
  - Face bounding box detects face.
  - YuNet crop + SFace 128-dimensional embedding extracted.
  - `POST /api/v1/face/match-punch` authenticates employee with cosine similarity $\ge 0.55$.
  - Punch is recorded with `source: 'face_kiosk'`.
  - Proves zero regressions in existing face attendance pipeline.

---

## Suite 6: Web App Biometric Dashboard & DPDP Erasure

### Test 6.1: Enrolled Fingerprints View
- **Method**: Executed in Chrome browser.
- **Steps**:
  1. Log into HRMS web app as Super Admin or HR Manager.
  2. Navigate to **Face & Biometric Attendance** $\to$ click **"Enrolled Fingerprints"** tab.
- **Expected Result**:
  - Table loads with columns: Employee, Department, Registered Fingers, Biometric Usage, Actions.
  - Shows finger badge pills (e.g. `Right Thumb 85%`).

### Test 6.2: DPDP Biometric Erasure / Revocation
- **Method**: Executed in API trace.
- **Steps**:
  1. Click **"Revoke"** on an employee row.
  2. Confirm the DPDP warning dialog ("Revoke all enrolled fingerprints for [Name]?").
- **Expected Result**:
  - Sends `DELETE /api/v1/fingerprint/enroll/:employeeId`.
  - Encrypted templates permanently removed from MySQL `fingerprint_enrollments`.
  - Audit record created in `biometric_audit_logs` with `action: 'DELETE'`.
  - Table refreshes and employee is removed from the enrolled roster.
