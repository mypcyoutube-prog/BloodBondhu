# Firebase Setup (Phone OTP + FCM)

The app uses **Firebase Phone Auth** for OTP login and **Firebase Cloud
Messaging** for push notifications. The Flutter app never sends SMS itself;
the backend verifies the Firebase ID token (see `backend/docs`).

## 1. Create the Firebase project

1. Go to https://console.firebase.google.com and create a project, e.g.
   `bloodbd-dev` (development) and later `bloodbd-prod` (production).
   One project per environment — never share a database/config between them.
2. Enable **Google Analytics** if you want Crashlytics later (optional).

## 2. Add an Android app

1. Project settings -> **Add app -> Android**.
2. Package names per flavor:

   | Flavor | Package (applicationId) |
   |--------|-------------------------|
   | dev    | `com.bloodbd.app.dev`   |
   | prod   | `com.bloodbd.app`       |

   Add **both** apps to the same dev project while developing.
3. Download `google-services.json` for each app.
   - `android/app/src/dev/google-services.json` (package `com.bloodbd.app.dev`)
   - `android/app/src/prod/google-services.json` (package `com.bloodbd.app`)

   The Gradle `google-services` plugin picks the file from the matching
   `src/<flavor>` folder. If you do not use Gradle flavors yet, put the dev
   file at `android/app/google-services.json` and keep the prod file safe.
4. Run `flutter create .` first (it generates the `android/` folder), then
   add the `com.google.gms.google-services` plugin to
   `android/build.gradle` and `android/app/build.gradle` (see the
   flutterfire docs), or simply run `flutterfire configure`.

## 3. SHA-1 / SHA-256 (REQUIRED for phone auth)

Phone Auth fails with `ApiException: 10` without SHA keys.

```bash
cd android
./gradlew signingReport
```

Copy the **SHA-1** and **SHA-256** of the `debug` variant and paste them in
Firebase console -> Project settings -> Your Android app -> **Add fingerprint**.
Do the same for your release/upload key before shipping to Play Store.

## 4. Enable Phone provider

1. Firebase console -> **Authentication -> Sign-in method -> Phone -> Enable**.
2. **Test phone numbers**: add e.g. `+8801700000000` with code `123456` for
   emulator/CI testing (no real SMS, no quota usage).
3. Phone Auth has a free quota but requires a **billing account** enabled on
   the project beyond the free tier in some regions. Check
   Authentication -> Usage.

## 5. FCM (push notifications)

- No console setup needed beyond the project itself; `firebase_messaging`
  works with the same `google-services.json`.
- Android 13+ needs the `POST_NOTIFICATIONS` runtime permission — the app
  requests it after login/registration (`_registerFcmToken`).
- Create notification channels (Part 9 wires the UI side):
  `urgent_requests` (high), `general` (default), `moderation` (default).

## 6. Flavors

Minimal setup used by this repo: **two entry points**, one per flavor.

```bash
# development (API http://10.0.2.2:4000/api/v1 on the Android emulator)
flutter run --flavor dev -t lib/main_dev.dart     # after configuring Gradle flavors
# or without Gradle flavors:
flutter run -t lib/main_dev.dart

# production API base URL is injected at build time:
flutter run -t lib/main_prod.dart --dart-define=API_BASE_URL=https://api.example.com/api/v1
```

If you later want true Android build flavors (different app ids, icons,
names), either configure them manually in `android/app/build.gradle`
(`productFlavors dev { applicationIdSuffix ".dev" }`) or use
[`flutter_flavorizr`](https://pub.dev/packages/flutter_flavorizr).

## 7. Common OTP problems

| Problem | Cause | Fix |
|---------|-------|-----|
| `ApiException: 10` (DEVELOPER_ERROR) | SHA-1/SHA-256 missing or wrong package name | Add fingerprints, make sure `google-services.json` matches the running applicationId |
| `ApiException: 17010` / silent failure | Quota exhausted or billing not enabled | Check Authentication usage; enable billing; use test numbers in dev |
| reCAPTCHA web page opens | Play Services missing/unverified device | Expected fallback on emulators without Play Services; on real devices it usually means SafetyNet/Play Integrity failure — update Google Play services |
| SMS never arrives (real device) | Carrier filtering, quota | Test with a different number/carrier; check Firebase quotas |
| `invalid-verification-code` | Wrong/typo'd OTP | Resend; check the 60s timer state |
| Works on emulator, not device | Different signing key | Add the device build's SHA to Firebase |

## 8. Checklist before Play release

- [ ] Release SHA-1/SHA-256 added (Play App Signing SHA-1 after first upload)
- [ ] Prod Firebase project + prod `google-services.json`
- [ ] Test numbers removed from the prod project
- [ ] Firebase Authentication quotas + billing alerts configured
