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
