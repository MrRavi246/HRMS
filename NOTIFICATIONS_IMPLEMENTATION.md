# CMK HRMS — Production Notification & App Release Update System

This document outlines the complete architectural design, database migration, API specification, creative catalog, local notification engine, and Google Play Store update mechanism implemented across the **CMK HRMS Web Platform** and **TopCrane Mobile Application**.

---

## 1. Summary of Implemented Features & Files

### Backend (`/Users/ravi/Desktop/Clients/Websites/HRMS copy/backend`)
* **Database & Migrations**:
  - `database_migration_notifications.sql`: Adds `notifyHrOnPunch` & `hrPunchNotificationCopy` to `companies`; adds `data` (JSON) and `readAt` (DATETIME) to `notifications`; creates `push_devices`, `notification_preferences`, and `app_release_configs` tables.
* **Services**:
  - `src/services/push.service.ts`: Push dispatch engine using `expo-server-sdk`. Supports token validation (`Expo.isExpoPushToken`), automatic chunking/batching, delayed receipt auditing (15m ticket receipts), and automatic pruning of invalid/expired Device Tokens (`DeviceNotRegistered`).
  - `src/services/notification.service.ts`: End-to-end notification delivery: persists notification record in MySQL, broadcasts live Socket.io event (`notification:new`), and dispatches push notifications via Expo push service to all registered devices of target users. Implements approver determination for leave requests, employee status updates with approver name & rejection reasons, and punch-in/out confirmations with configurable company HR alerts.
* **Controllers & Routing**:
  - `src/controllers/notification.controller.ts`: Endpoints for paginated list, unread count, mark one read, mark all read, delete, register push token, unregister push token, get preferences, and update preferences.
  - `src/routes/notification.routes.ts`: Routes mounted at `/api/v1/notifications`.
  - `src/controllers/appRelease.controller.ts` & `src/routes/appRelease.routes.ts`: Public version check endpoint `/api/v1/app-release/version?platform=android` and admin configuration endpoint.
  - `src/routes/index.ts`: Mounted `/notifications` and `/app-release`.
  - `src/controllers/leave.controller.ts`: Wired `notifyLeaveApplied` in `apply()`, and `notifyLeaveStatusChange` in `updateStatus()`.
  - `src/controllers/attendance.controller.ts`: Wired `notifyPunch` in `punch()`.
* **Catalog**:
  - `src/notifications/catalog.ts`: Typed notification templates, sound mappings, and channel configuration.

---

### Web App (`/Users/ravi/Desktop/Clients/Websites/HRMS copy`)
* **API & Data Types**:
  - `src/services/api.ts`: Added notification endpoints (`getNotifications`, `getUnreadCount`, `markRead`, `markAllRead`, `deleteNotification`, `getPreferences`, `updatePreferences`).
  - `src/types/hrms.ts`: Extended `NotificationItem` with `data?: any` and `readAt?: string | null`.
* **UI Components**:
  - `src/components/layout/Header.tsx`: Real-time notification bell with dynamic unread counter badge, dropdown notification list with filter tabs (All / Unread), mark all read, delete row actions, in-app toast alerts on `notification:new`, desktop HTML5 background tab browser notifications with polite permission prompt banner, and deep-linking to leave and attendance modules.
  - `src/components/dashboards/SuperAdminSettingsView.tsx`: Integrated company-wide toggle `notifyHrOnPunch` (default OFF) and customizable HR punch notification message template.

---

### Mobile App (`/Users/ravi/Desktop/Clients/Apps/hrms-mobile/topcrane`)
* **Core Packages & Configuration**:
  - Installed `expo-notifications` and `expo-application`.
  - `app.json`: Configured `expo-notifications` config plugin with custom sound channels and assets (`water.wav`, `ping.wav`, `success.wav`), brand color (`#1E3A8A`), and EAS project ID (`014cde62-52e4-4f6a-b4d0-db6ffd9f9c88`).
  - `assets/sounds/`: Valid 44.1kHz 16-bit mono PCM WAV audio files generated: `water.wav` (0.5s drop), `ping.wav` (0.45s chime), `success.wav` (0.75s chord).
* **Local Scheduled Engine**:
  - `src/notifications/catalog.ts`: Mobile typed creative catalog mirroring backend.
  - `src/notifications/soundSetup.ts`: Android notification channels configuration (`leave-updates`, `attendance`, `water-reminder`, `engagement`).
  - `src/notifications/schedulerEngine.ts`: Pure scheduling algorithm (working day filter, shift boundaries, hydration intervals, 30-min anti-collision buffers, non-repeating message picker).
  - `src/notifications/scheduler.ts`: Native local notification scheduling using `expo-notifications` date triggers. Auto-cancels water reminders on clock-out/logout; reschedules on clock-in, login, launch, and preferences change.
  - `src/notifications/__tests__/test-scheduler.js`: Unit test suite covering all 4 scheduling algorithms (verified 100% passing).
* **Screens, Hooks & Navigation**:
  - `src/services/api/notificationService.ts`: Centralized notification client with push token registration, unread counts, and version checking.
  - `src/hooks/usePushNotifications.ts`: Manages Android 13+ channel registration, EAS Expo Push token generation, permission denial detection, and tap-to-navigate deep links.
  - `src/features/notifications/components/PushPermissionExplainerModal.tsx`: User-friendly permission explainer dialog with direct link to device system settings.
  - `src/features/version/versionUtils.ts`: Semantic version comparison helper.
  - `src/features/version/VersionUpdateManager.tsx`: Version update checker running on launch and resume (throttled to 6h), showing a blocking screen for `< minSupportedVersion` and a dismissible modal for `< latestVersion`.
  - `src/features/notifications/screens/NotificationCenterScreen.tsx`: In-app notification center with filter tabs, mark read, delete, and deep links.
  - `src/features/notifications/screens/NotificationPreferencesScreen.tsx`: Notification preferences screen with water reminder interval slider (60–120 mins) and toggles.
  - `src/navigation/RootNavigator.tsx`: Integrated notification screens, navigation container ref, push hook, and update manager.
  - `src/components/common/Header.tsx`: Notification bell icon with real-time unread badge.
  - `src/store/authStore.ts`: Wired scheduler triggers to `login`, `switchPersona`, `clockIn`, `clockOut`, and `logout`.

---

## 2. Architecture Diagram

```mermaid
flowchart TD
    subgraph TriggerEvents [Workplace Events]
        E1[Employee Applies Leave]
        E2[Manager Approves/Rejects Leave]
        E3[Employee Clocks In / Out]
    end

    subgraph BackendCore [HRMS Express REST & Socket Server]
        NS[Notification Service]
        DB[(MySQL Database\ncmk_hrms)]
        SIO[Socket.io Server]
        EPS[Expo Push Service\nexpo-server-sdk]
    end

    subgraph ClientDelivery [Delivery Channels]
        WEB[Web Dashboard\nHeader Bell + Toasts + Browser API]
        FCM[Google Firebase / Apple APNs]
        APP[TopCrane Mobile App]
    end

    subgraph LocalEngine [Mobile Local Scheduler]
        L1[Working Hours Shift Clock]
        L2[Water Reminders: 60-120 min]
        L3[Engagement Alerts: 2-4 / day]
    end

    E1 --> NS
    E2 --> NS
    E3 --> NS

    NS -->|1. Insert Notification| DB
    NS -->|2. Emit notification:new| SIO
    NS -->|3. Query push_devices| DB
    NS -->|4. Chunk & Send Push| EPS

    SIO -->|Realtime WebSocket| WEB
    SIO -->|Foreground WebSocket| APP

    EPS -->|Push Notification| FCM
    FCM -->|Native Notification| APP

    L1 --> L2
    L1 --> L3
    L2 -->|Android Channel: water-reminder| APP
    L3 -->|Android Channel: engagement| APP
```

---

## 3. Database Migration & API Endpoints

### Database Migration (`database_migration_notifications.sql`)

```sql
-- 1. Company Alert Settings
ALTER TABLE `companies`
  ADD COLUMN `notifyHrOnPunch` BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN `hrPunchNotificationCopy` VARCHAR(255) NULL;

-- 2. Notification Persistence Upgrades
ALTER TABLE `notifications`
  ADD COLUMN `data` JSON NULL,
  ADD COLUMN `readAt` DATETIME NULL;

-- 3. Push Device Tokens Table
CREATE TABLE IF NOT EXISTS `push_devices` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `userId` VARCHAR(191) NOT NULL,
  `token` VARCHAR(255) NOT NULL,
  `platform` VARCHAR(30) NOT NULL DEFAULT 'android',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY `uniq_user_token` (`userId`, `token`),
  INDEX `idx_user_id` (`userId`),
  INDEX `idx_token` (`token`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Notification Preferences Table
CREATE TABLE IF NOT EXISTS `notification_preferences` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `userId` VARCHAR(191) NOT NULL UNIQUE,
  `waterReminders` BOOLEAN NOT NULL DEFAULT TRUE,
  `engagementMessages` BOOLEAN NOT NULL DEFAULT TRUE,
  `punchConfirmations` BOOLEAN NOT NULL DEFAULT TRUE,
  `leaveUpdates` BOOLEAN NOT NULL DEFAULT TRUE,
  `soundEnabled` BOOLEAN NOT NULL DEFAULT TRUE,
  `waterIntervalMinutes` INT NOT NULL DEFAULT 90,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `idx_user_pref` (`userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. App Release Configs Table
CREATE TABLE IF NOT EXISTS `app_release_configs` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `platform` VARCHAR(30) NOT NULL UNIQUE,
  `latestVersion` VARCHAR(30) NOT NULL DEFAULT '1.0.1',
  `minSupportedVersion` VARCHAR(30) NOT NULL DEFAULT '1.0.0',
  `storeUrl` VARCHAR(500) NOT NULL DEFAULT 'https://play.google.com/store/apps/details?id=com.cmk.hrms',
  `message` VARCHAR(500) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `app_release_configs` (`id`, `platform`, `latestVersion`, `minSupportedVersion`, `storeUrl`, `message`)
VALUES ('rel_android_default', 'android', '1.0.1', '1.0.0', 'https://play.google.com/store/apps/details?id=com.cmk.hrms', 'Bug fixes and performance enhancements')
ON DUPLICATE KEY UPDATE `latestVersion` = VALUES(`latestVersion`);
```

### REST API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/notifications` | Bearer | Paginated list of notifications (`?unread=true&page=1&limit=20`) |
| `GET` | `/api/v1/notifications/unread-count` | Bearer | Returns `{ count: number }` |
| `PATCH` | `/api/v1/notifications/:id/read` | Bearer | Marks single notification as read |
| `POST` | `/api/v1/notifications/mark-all-read` | Bearer | Marks all user notifications as read |
| `DELETE` | `/api/v1/notifications/:id` | Bearer | Deletes notification |
| `POST` | `/api/v1/notifications/register-token` | Bearer | Registers Expo push token `{ token, platform }` |
| `POST` | `/api/v1/notifications/unregister-token` | Bearer | Removes Expo push token on logout `{ token? }` |
| `GET` | `/api/v1/notifications/preferences` | Bearer | Retrieves user notification preferences |
| `PUT` | `/api/v1/notifications/preferences` | Bearer | Updates user notification preferences |
| `GET` | `/api/v1/app-release/version` | Public | Returns version config `{ latestVersion, minSupportedVersion, storeUrl, message }` |
| `POST` | `/api/v1/app-release/version` | Admin | Updates version requirements |

---

## 4. Creative Notification Catalog

### Water Reminder Catalog (16 Messages)
1. **Hydration Check**: "Hey {firstName}, paani peene ka time ho gaya! Take a refreshing sip now. 💧"
2. **Brain Booster**: "{firstName}, your brain is 75% water. Ek glass paani piyo aur energy boost karo! 🧠💦"
3. **Stay Fresh**: "Hydration pause, {firstName}! Grab your water bottle and keep rolling. 🥤"
4. **Energy Refuel**: "Halfway through the hustle! Thoda paani breaks productive work badhata hai, {firstName}. 🌊"
5. **Desk Wellness**: "Eyes off the screen, take a sip of water, and stretch those shoulders, {firstName}! 💧✨"
6. **Sip & Smile**: "A quick hydration break for you, {firstName}! Glow and focus. 🌿"
7. **Beat the Slump**: "Feeling a bit lazy? Paani pee lo {firstName}, hydration is the best productivity hack! 🚀"
8. **Recharge Mode**: "Hey {firstName}, time to hydrate! 200ml fresh water will recharge your cells. 🥛"
9. **Stay Sharp**: "Hydrate to dominate today's targets, {firstName}! Water reminder. 🎯💧"
10. **Cool & Calm**: "Keep cool, {firstName}! Ek chota hydration break banta hai. 🧊"
11. **Focus Booster**: "Drink up, {firstName}! Healthy body, sharper mind. 🌟"
12. **Quick Sip**: "Don't let dehydration slow you down today, {firstName}. Bottle check! 🍼"
13. **Wellness First**: "{firstName}, small healthy habits make big careers. Have some water! 💙"
14. **Fresh Vibe**: "Water break time, {firstName}! Stretch, sip, and crush the next task. 🌈"
15. **Hydration Station**: "Calling {firstName} to the water station! Stay energized and hydrated. 🚰"
16. **Prime Time**: "Your afternoon water break is here, {firstName}. Stay awesome! 💎"

---

### Engagement & Wellness Catalog (28 Messages)

#### Monday Starters & Week Kickoff
- `eng_mon_1`: **Monday Kickoff! 🚀** — "Shubh shuruat, {firstName}! Naye targets, nayi energy. Let's make this week count!"
- `eng_mon_2`: **Goal Setter 🎯** — "Hey {firstName}, pick your top 3 wins for the week and conquer them one by one."
- `eng_mon_3`: **Fresh Start ✨** — "New week, blank slate! Full focus mode on, {firstName}."
- `eng_mon_4`: **Mindset Check 💡** — "Success begins with a positive attitude. Let's smash Monday, {firstName}!"

#### Friday Vibes & Weekend Wind-Down
- `eng_fri_1`: **Friday Feeling! 🎉** — "Woohoo, Friday is here, {firstName}! Wrap up pending items and get ready for a well-deserved weekend."
- `eng_fri_2`: **Finish Strong 🏁** — "Final sprint of the week, {firstName}! Let's close all open loops with style."
- `eng_fri_3`: **Weekend Countdown ⏳** — "You've worked hard all week, {firstName}. Just a few more hours to weekend vibes!"
- `eng_fri_4`: **Week Reflection 🌟** — "Take pride in what you achieved this week, {firstName}. Great job!"

#### Micro-Breaks & Physical Stretching
- `eng_str_1`: **Shoulder Roll 🧘** — "Roll your shoulders back 5 times, {firstName}. Release desk tension!"
- `eng_str_2`: **Neck Stretch 🙆** — "Gently tilt your head side to side. Feels relaxing, right {firstName}?"
- `eng_str_3`: **Stand & Stretch 🧍** — "You've been sitting for a while, {firstName}. Stand up for 60 seconds."
- `eng_str_4`: **Deep Breathing 🌬️** — "Inhale for 4 seconds, hold for 4, exhale for 4. Refresh your mind, {firstName}."

#### Eye Rest (20-20-20 Rule)
- `eng_eye_1`: **20-20-20 Rule 👁️** — "{firstName}, look at something 20 feet away for 20 seconds. Relax your eyes!"
- `eng_eye_2`: **Screen Break 🌿** — "Blink slowly and glance out the window. Give your vision a quick reset, {firstName}."
- `eng_eye_3`: **Eye Comfort 👀** — "Screen fatigue? Rub your palms together and place them gently over your eyes, {firstName}."

#### Daily Motivation & Inspiration
- `eng_mot_1`: **You Got This! 💪** — "Small steps every day lead to massive results. Keep pushing, {firstName}!"
- `eng_mot_2`: **Make an Impact 🌟** — "{firstName}, your contribution makes our team stronger every single day."
- `eng_mot_3`: **Focus Mode ⚡** — "Block the distractions and build your masterpiece today, {firstName}."
- `eng_mot_4`: **Consistency Wins 🏆** — "Consistency is what transforms average into excellence. Great work, {firstName}!"

#### Small Wins & Gratitude
- `eng_win_1`: **Celebrate Small Wins 🥳** — "Crossed off a task? Celebrate it, {firstName}! Every step counts."
- `eng_win_2`: **Team High-Five 🙌** — "Shoutout to your teamwork today, {firstName}. Together we achieve more!"
- `eng_win_3`: **Gratitude Minute 🙏** — "Think of one good thing that happened at work today. Keep the smile, {firstName}."

#### Workplace Fun Facts & Curiosity
- `eng_fun_1`: **Quick Fact 🧠** — "Did you know, {firstName}? Walking for just 5 minutes boosts creative thinking by 60%!"
- `eng_fun_2`: **Fun Tidbit 💡** — "A 20-second laughter break increases blood flow as much as 3 minutes on a rowing machine!"
- `eng_fun_3`: **Did You Know? ☕** — "Staying hydrated can boost attention span and problem solving by 14%, {firstName}!"

#### End-of-Day Wrap Up
- `eng_eod_1`: **Day Done! 🌅** — "Great work today, {firstName}! Remember to punch out and enjoy your evening."
- `eng_eod_2`: **Power Down 🌙** — "Pack up your desk, plan tomorrow's priority, and relax, {firstName}. See you tomorrow!"
- `eng_eod_3`: **Well Done! ⭐** — "Another productive day in the books. Rest well and recharge, {firstName}!"

---

### Leave & Attendance Notification Templates

| Event | Target | Title Template | Body Template |
|---|---|---|---|
| **Leave Applied** | Approver (Dept Manager / HR) | `New Leave Request 📝` | `"{employeeName} has applied for {leaveType} leave ({days} day(s): {startDate} to {endDate}). Tap to review."` |
| **Leave Approved** | Employee | `Leave Approved ✅` | `"Good news {firstName}! Your {leaveType} leave request has been approved by {approverName}."` |
| **Leave Rejected** | Employee | `Leave Request Update ❌` | `"Hi {firstName}, your {leaveType} leave request was rejected by {approverName}. Reason: {rejectionReason}."` |
| **Punch In** | Employee | `Punch In Confirmed ⏰` | `"Good day, {firstName}! Clock-in recorded at {time} ({shift}). Have a productive day ahead!"` |
| **Punch Out** | Employee | `Punch Out Recorded 👋` | `"Shift concluded, {firstName}! Clock-out recorded at {time}. Enjoy your evening rest!"` |
| **Punch In (HR Alert)** | HR / Admin (if enabled) | `Employee Clock In 📍` | `"{employeeName} clocked in at {time} ({branch})."` |
| **Punch Out (HR Alert)** | HR / Admin (if enabled) | `Employee Clock Out 🏁` | `"{employeeName} clocked out at {time} (Duration: {duration})."` |

---

## 5. Notification Timer & Trigger Table

| Notification Type | Trigger | Default Interval / Time Window | Recipient | Android Channel | Custom Sound | Override / Config Location |
|---|---|---|---|---|---|---|
| **Leave Applied** | `POST /api/v1/leaves` | Immediate on submission | Dept Manager & HR Manager | `leave-updates` | `ping.wav` | Role assignments in HRMS DB |
| **Leave Status** | `PATCH /api/v1/leaves/:id/status` | Immediate on approval/rejection | Applying Employee | `leave-updates` | `success.wav` / `ping.wav` | Mobile: Settings toggle `leaveUpdates` |
| **Punch In/Out** | `POST /api/v1/attendance/punch` | Immediate on punch | Punched Employee | `attendance` | `success.wav` | Mobile: Settings toggle `punchConfirmations` |
| **HR Punch Copy** | `POST /api/v1/attendance/punch` | Immediate (Default: OFF) | HR Admin | `attendance` | `ping.wav` | Web: Super Admin Settings -> Alerts -> `notifyHrOnPunch` |
| **Water Reminder** | Local Clock | Every 90 min (60–120m) inside 09:30–18:30 | Punched-in Employee | `water-reminder` | `water.wav` | Mobile: Notification Settings -> Frequency slider |
| **Engagement Nudge** | Local Clock | 2–4 times/day, min 30m gap | Punched-in Employee | `engagement` | `ping.wav` | Mobile: Notification Settings -> `engagementMessages` toggle |
| **Version Update** | Launch & Resume | Throttled once every 6 hours | All App Users | In-app Modal | N/A | Backend: `/api/v1/app-release/version` |

---

## 6. Android EAS & Firebase Setup Steps

Push notifications on Android require a standalone Dev Client or Release APK (Expo Go on Android cannot receive remote push notifications from FCMv1).

### Step 1: Firebase Console Setup
1. Go to [Firebase Console](https://console.firebase.google.com/) and select or create the project.
2. Go to **Project Settings** > **General** > **Your apps** > Add Android app with package name `com.cmk.hrms`.
3. Download `google-services.json` and place it in the mobile app root: `topcrane/google-services.json`.
4. Go to **Project Settings** > **Service accounts** > **Generate new private key** to download the FCM JSON service account key.

### Step 2: Upload FCM Credentials to EAS
1. In `topcrane`, ensure `eas-cli` is installed:
   ```bash
   npm install -g eas-cli
   eas login
   ```
2. Upload the private key using EAS:
   ```bash
   eas credentials -p android
   ```
   Select **Push Notifications: Manage your FCM Credentials** and upload the Firebase Service Account JSON file.

### Step 3: EAS Project Configuration (`app.json`)
The EAS project ID is configured in `topcrane/app.json`:
```json
{
  "expo": {
    "extra": {
      "eas": {
        "projectId": "014cde62-52e4-4f6a-b4d0-db6ffd9f9c88"
      }
    },
    "plugins": [
      [
        "expo-notifications",
        {
          "icon": "./assets/notification-icon.png",
          "color": "#1E3A8A",
          "sounds": [
            "./assets/sounds/water.wav",
            "./assets/sounds/ping.wav",
            "./assets/sounds/success.wav"
          ]
        }
      ]
    ]
  }
}
```

### Step 4: Build Android Development Client
Run:
```bash
eas build --profile development --platform android
```
Install the generated `.apk` on your test Android device.

---

## 7. How to Test Each Feature

### Test 1: Unit Testing Scheduler Algorithms
From `topcrane`, run:
```bash
npm test
```
**Expected Output**:
```
🧪 Running Scheduler Unit Tests...

✅ Test 1 Passed: Working day, weekend, holiday, and leave filtering.
✅ Test 2 Passed: Water reminder times strictly bounded and interval-scaled.
✅ Test 3 Passed: 30-minute anti-collision buffer between all notifications.
✅ Test 4 Passed: Non-repeating consecutive message selection verified.

🎉 ALL 4 UNIT TEST SUITES PASSED CLEANLY!
```

### Test 2: Triggering a Test Push from Backend
You can trigger a direct test push to any registered user using the backend push service:
```javascript
const { pushService } = require('./src/services/push.service');

// Send test push
await pushService.sendToUser('user-id-here', {
  title: 'Test Notification 🔔',
  body: 'Hello from CMK HRMS notification system!',
  sound: 'success.wav',
  channelId: 'leave-updates',
  data: { type: 'leave', entityId: 'test-123' }
});
```

### Test 3: Web Browser Background Tab Notifications
1. Open the Web App in Chrome: `http://localhost:5173`.
2. Notice the top banner politely asking: *"Enable desktop notifications to get instant alerts even when HRMS is in the background."*
3. Click **Enable Notifications** and approve the browser prompt.
4. Switch to another browser tab.
5. In another session, apply for a leave or clock-in.
6. A native desktop notification will pop up outside the browser tab.

### Test 4: Mobile Version Update Check
To test the version update prompt:
1. In MySQL, set `latestVersion` higher than installed version (e.g., `2.0.0`):
   ```sql
   UPDATE app_release_configs SET latestVersion = '2.0.0', message = 'New features available!' WHERE platform = 'android';
   ```
2. Open TopCrane mobile app.
3. The **"Update Available ✨"** dismissible modal will appear.
4. Now test mandatory blocking update:
   ```sql
   UPDATE app_release_configs SET minSupportedVersion = '2.0.0' WHERE platform = 'android';
   ```
5. Resume or re-open the app.
6. The blocking **"Update Required"** screen will appear with a direct link to the Google Play Store listing.

---

## 8. Known Limitations & Manual Checklist

1. **Expo Go Limitations**:
   - Push notifications cannot be received inside the generic Expo Go client on Android SDK 53+. Testing remote push notifications requires a development build (`eas build --profile development --platform android`).
2. **Audio File Customization**:
   - The workspace includes generated 44.1kHz mono PCM WAV files in `topcrane/assets/sounds/` (`water.wav`, `ping.wav`, `success.wav`). You may replace them with branded audio clips as long as they are kept under 5 seconds in duration.
3. **Google Play In-App Updates**:
   - Standard Google Play In-App Updates (`sp-react-native-in-app-updates`) require native Google Play Core libraries bundled via native code. The current implementation uses the store link modal (`Linking.openURL`), which works reliably across all build profiles without native crashing risks.
4. **Offline Local Scheduling**:
   - Local water and engagement reminders are scheduled on-device up to the end of the current working shift. If the user does not open the app for several days, reminders will not trigger on non-scheduled days until the next app launch or clock-in.
