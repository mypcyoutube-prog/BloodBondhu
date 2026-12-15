# Android platform setup (run on a machine with Flutter installed)

The sandbox cannot run `flutter create` (no Flutter toolchain), so the
`android/` folder must be generated locally once:

```bash
cd mobile
flutter create --platforms=android --org bd.bloodbondhu .
flutter pub get
flutter analyze
```

`--org` controls the application id (`bd.bloodbondhu.bloodbd` — adjust to
the final Play Store id before first release; changing it later means a
new store listing).

## 1. Manifest entries — `android/app/src/main/AndroidManifest.xml`

Inside `<manifest>` (permissions):

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
```

Inside `<manifest>` (outside `<application>`) — url_launcher queries for
Call / Map / Calendar links (Android 11+ package visibility):

```xml
<queries>
  <intent>
    <action android:name="android.intent.action.DIAL" />
    <data android:scheme="tel" />
  </intent>
  <intent>
    <action android:name="android.intent.action.VIEW" />
    <data android:scheme="geo" />
  </intent>
  <intent>
    <action android:name="android.intent.action.VIEW" />
    <data android:scheme="https" />
  </intent>
</queries>
```

Inside `<application>` — Firebase Messaging system-tray plumbing:

```xml
<meta-data
    android:name="com.google.firebase.messaging.default_notification_channel_id"
    android:value="general" />
```

(`firebase_messaging` 15+ merges its own manifest entries for the
FirebaseMessagingService; nothing else is required for FCM receive.)

Notification channels themselves are created at runtime by
`FcmService.init()` — `urgent_requests`, `general`, `moderation` — no
manifest entry is needed for channels.

## 2. Firebase Console steps (manual)

1. Create/select the Firebase project, add an **Android app** with the
   application id from step 1.
2. Download `google-services.json` → save at
   `mobile/android/app/google-services.json`.
3. Because `flutter create` does not apply the Gradle plugin automatically
   for this setup, wire the Google Services plugin:
   - `android/settings.gradle` (or `settings.gradle.kts`): add
     `id "com.google.gms.google-services" version "4.4.2" apply false`
     inside plugins block.
   - `android/app/build.gradle` (or `.kts`): add
     `id "com.google.gms.google-services"` in plugins block.
4. Enable **Authentication → Phone** only if OTP login will be used; the
   password mode works without it.
5. For push: the backend uses **firebase-admin with a service-account
   JSON** (FCM HTTP v1 — no legacy server key). In the Firebase console go
   to **Project settings → Service accounts → Generate new private key**,
   save the JSON **outside the repo** (default expectation:
   `backend/secrets/firebase-service-account.json`) and point
   `FIREBASE_SERVICE_ACCOUNT_PATH` in `backend/.env` to it. `secrets/` and
   any `*service-account*.json` are gitignored — never commit this file.
6. SHA-1 (only needed for phone auth / dynamic links):
   `cd android && ./gradlew signingReport`.

## 3. Android 13+ notification permission

The app explains BEFORE the OS dialog (`showPushRationale()` in
`lib/core/notifications/push_rationale.dart`), then
`firebase_messaging`'s `requestPermission()` raises the system
`POST_NOTIFICATIONS` prompt. The manifest entry from step 1 is required
for the prompt to appear.

## 4. Verify

```bash
flutter run -d android        # first device
flutter build apk --debug     # build sanity
```

Then test: login → allow notifications → send a test push from the admin
panel → tap it (foreground/background/terminated).
