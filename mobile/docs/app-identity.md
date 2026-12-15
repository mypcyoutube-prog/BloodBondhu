# App identity — decide BEFORE `flutter create`

Do not run `flutter create` until the final brand name and application id
are chosen: the application id becomes permanent on the Play Store
(changing it later = new listing, losing all installs and reviews).

## 1. What to decide

- **Brand name** (Bangla + English display name), e.g. `BloodBD` / `রক্তবন্ধু`
- **Application id** (Android package): reverse-domain, e.g.
  `bd.bloodbondhu.app` or `com.bloodbd.app`
- **Org/domain** for `--org` (must match the id you want)

## 2. The exact commands (run once, after deciding)

```bash
cd mobile
flutter create --platforms=android --org <DOMAIN> --project-name bloodbd .
#   --org bd.bloodbondhu          -> applicationId bd.bloodbondhu.bloodbd
#   to control the full id, create with the org that yields it, or edit
#   android/app/build.gradle(.kts): applicationId + namespace
flutter pub get
flutter analyze
```

iOS later: `flutter create --platforms=ios .` (bundle id set in Xcode).

## 3. Every place the name appears today

| Location | What | Rename? |
|---|---|---|
| `mobile/pubspec.yaml:1` | `name: bloodbd` (Dart package name) | **No** — renaming forces touching every `package:bloodbd/...` import; keep it, only the Android applicationId matters |
| `mobile/pubspec.yaml:2` | description "BloodBD - nationwide..." | Yes if brand changes |
| `mobile/lib/app.dart` | `title: 'BloodBD'` (task switcher) | Yes |
| `mobile/lib/features/auth/presentation/login_screen.dart` | visible "BloodBD" brand text | Yes |
| `mobile/lib/features/public/presentation/about_screen.dart` | "BloodBD — Facebook", `support@bloodbd.example` (placeholder email!) | Yes + real email |
| `mobile/lib/core/router/app_router.dart` | SplashScreen heading text | Yes |
| l10n (`app_en.arb` / `app_bn.arb`) | 14 occurrences of "BloodBD" in user-facing strings | Yes (find & replace) |
| `mobile/lib/core/widgets/blood_drop_logo.dart` | logo widget (no text) | No |
| `mobile/README.md` | docs | Optional |
| `mobile/docs/android-setup.md` | `--org` examples | Yes |
| Android (after create) | `android/app/src/main/AndroidManifest.xml` `android:label`, launcher strings | Set at create |
| Backend/templates | push notification titles do NOT contain the brand | No |

Rename procedure after `flutter create` (or before):

```bash
cd mobile
grep -rl "BloodBD" lib pubspec.yaml | xargs sed -i 's/BloodBD/<BRAND>/g'
grep -rl "bloodbd.example" lib | xargs sed -i 's/support@bloodbd.example/<REAL EMAIL>/g'
flutter analyze
```

Bangla display name lives in the ARB files — review each of the 14 hits
so the Bangla brand name stays grammatical in its sentences.
