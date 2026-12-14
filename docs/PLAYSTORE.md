# Play Store release checklist (Part 13, Task 9)

## Account & signing
- Google Play developer account: **$25 one-time** (verify current pricing).
- Enroll in **Play App Signing**; keep the upload key in a password manager + encrypted backup. If the upload key is lost, reset it via Play Console support.
- `key.properties` (keystore passwords) is **never committed** — lives only on the build machine / GitHub Secrets.

## Store listing
- Title (≤30 chars): "BloodBD – রক্তদানের নেটওয়ার্ক" / EN: "BloodBD — Blood Donation BD"
- Short description (≤80 chars) and full description in **Bangla + English**
- Graphics: 512×512 icon, 1024×500 feature graphic, ≥2 phone screenshots (min 320px, 16:9/9:16)
- Category: **Medical**; contains ads: **No**; price: free

## Data Safety form (answers for this app)
| Data | Collected | Shared | Purpose |
|---|---|---|---|
| Phone number | Yes (Firebase OTP) | No | Account creation / login |
| Name | Yes | No | App functionality (donor cards show short name only) |
| Location (district/upazila/union area) | Yes | No | Donor search, request routing — coarse area, never GPS |
| Health info (blood group, last donation date) | Yes | No | Eligibility (90-day gap) — user-entered, not a diagnosis |
| App activity (requests, responses) | Yes | No | App functionality |
| Device / other IDs (FCM token) | Yes | No | Push notifications |

- Data deletion: in-app (Profile → Delete account) **and** the web form at `https://example.com/delete-account` (Play requirement).
- Privacy policy URL: `https://example.com/privacy`.

## Content rating & audience
- IARC questionnaire: no violence/sex/gambling → expect Everyone / 3+.
- Target audience: 18+ by design (registration enforces 18+); do not target children.

## Permissions justification (if Play asks)
- `POST_NOTIFICATIONS` — urgent blood request alerts (Android 13+)
- No `CALL_PHONE`: we use the `tel:` intent (no permission needed)
- Camera/photos — profile picture upload only

## Testing tracks & rollout
1. Internal testing (10 testers) → 2. Closed testing (100–300, Rajshahi pilot) → 3. Open testing → 4. Production **staged rollout 10% → 50% → 100%**.
- **New personal developer accounts:** Google currently requires **14 days of closed testing with ≥20 testers** before production access for new personal accounts — verify the live policy in Play Console (Policy → testing requirements) before launch; an organization account is exempt.
- Versioning: `versionName` semver, `versionCode` increasing; force-update via `GET /public/app-config` `min_version`.
- Rollback: Play does not support downgrades — ship a fixed release ASAP; the server-side kill switch is maintenance mode.
