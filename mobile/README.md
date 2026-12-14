# BloodBD Mobile App (Flutter)

User-facing Android app (iOS-ready) for the BloodBD platform.
Bangla-first UI, Firebase Phone OTP login, FCM push.

## One-time setup

Flutter **SDK is required** (the CI/editor sandbox does not include it):

```bash
flutter --version          # 3.22+ / Dart >= 3.4.0 recommended
cd mobile
flutter create . --org com.bloodbd --project-name bloodbd   # generates android/, ios/, test/ platform files (keeps lib/)
flutter pub get
flutter gen-l10n           # generates lib/core/l10n/app_localizations.dart
```

`flutter create .` will not overwrite existing Dart files under `lib/`.

## Firebase (required for OTP + push)

Follow **[docs/FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md)**:
project, Android app, SHA-1/SHA-256 fingerprints, Phone provider,
`google-services.json` placement.

## Run

```bash
# dev entry point (API base URL default: http://10.0.2.2:4000/api/v1)
flutter run -t lib/main_dev.dart

# override the API base URL for any entry point
flutter run -t lib/main_dev.dart --dart-define=API_BASE_URL=http://192.168.0.10:4000/api/v1

# production
flutter run -t lib/main_prod.dart --dart-define=API_BASE_URL=https://api.example.com/api/v1
```

## Build a debug APK

```bash
flutter build apk --debug -t lib/main_dev.dart
# release (after signing config; see docs/FIREBASE_SETUP.md + Part 10/13):
flutter build apk --release -t lib/main_prod.dart --dart-define=API_BASE_URL=https://api.example.com/api/v1
```

## Tests

```bash
flutter test
```

## Manual configuration checklist

- [ ] `flutter create .` to generate `android/` (and later `ios/`)
- [ ] Add `com.google.gms.google-services` Gradle plugin OR run `flutterfire configure`
- [ ] `google-services.json` per flavor (`android/app/src/dev/`, `src/prod/`)
- [ ] SHA-1/SHA-256 fingerprints added to the Firebase console
- [ ] Phone provider enabled + test phone numbers added
- [ ] API base URL per environment (`--dart-define=API_BASE_URL=...`)
- [ ] Backend running and migrations applied (see `backend/README.md`)
- [ ] Android manifest permissions (added by `flutter create` + Part 9):
      `INTERNET`, `POST_NOTIFICATIONS`, and `CALL_PHONE`-free dialing via
      `url_launcher` intent
- [ ] App icon / splash (flutter_launcher_icons, flutter_native_splash — Part 10)

## Structure

```
lib/
  bootstrap.dart          flavor bootstrap (Riverpod overrides, Hive, Firebase)
  main.dart / main_dev.dart / main_prod.dart
  app.dart                MaterialApp.router (theme, locale)
  core/                   config, network (dio + refresh), storage, theme,
                          router (go_router + auth redirect), l10n (bn/en),
                          widgets, utils
  features/
    auth/                 data (repository, models) + presentation
                          (login, otp, 5-step register, controllers)
    onboarding/           language select + intro slides
    location/             models, repository (Hive 24h cache), picker sheet
    session/              SessionController (Riverpod)
    home/                 placeholder (Part 9)
```

## Part 9 — Android manifest notes

Add these to `android/app/src/main/AndroidManifest.xml` before running:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

<queries>
  <intent>
    <action android:name="android.intent.action.DIAL" />
    <data android:scheme="tel" />
  </intent>
  <intent>
    <action android:name="android.intent.action.SEND" />
    <data android:mimeType="*/*" />
  </intent>
</queries>
```

- `INTERNET` — API traffic (Dio) and FCM.
- `POST_NOTIFICATIONS` — Android 13+ runtime notification permission (requested
  by the auth controller after login / registration).
- `queries` — visible intent resolution for `url_launcher` (`tel:`) and
  `share_plus` (system share sheet).

First run from a fresh clone:

```
flutter create .          # generates android/ios platform folders
flutter pub get
flutter gen-l10n          # regenerates lib/core/l10n from the ARB files
flutter test
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
```

## Part 10 additions

- **My Area (moderator tools)** — visible on the Profile tab only when the
  account holds an active moderator role (`GET /roles/my`). Screens:
  dashboard, request moderation (hide/restore/request-delete with
  hide+undo), users (verify/suspend/request-removal, phone views are
  server-side logged), appointments (propose/remove), broadcast, events,
  hospitals (call / map / correction), activity log, reports inbox.
  super_admin-only decisions (approve delete, approve assignment, purge)
  are intentionally NOT in the app — the UI shows "approve on the web
  admin".
- **Maintenance / force update gate** — the app calls
  `GET /public/app-config` at startup; set `MAINTENANCE_MODE=true`,
  `MAINTENANCE_MESSAGE=...` or `APP_MIN_VERSION=1.1.0` in the backend env
  to block older builds. Bump `_currentVersion` in
  `lib/core/config/app_config_service.dart` on each release.
