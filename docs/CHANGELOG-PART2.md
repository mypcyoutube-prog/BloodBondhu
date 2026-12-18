# Part 2 চেঞ্জ লগ — Screen 11–16 (Home, Donor Search, Notifications, Profile, Edit Profile, Settings)

আগে কী ছিল → এখন কী হলো → কোথায় বসলো। Part 1-এর `026` মাইগ্রেশনের ওপর ভিত্তি করে `027_part2_home_profile.sql` মাইগ্রেশন যুক্ত হয়েছে।

## 1. Database Migration — `backend/database/migrations/027_part2_home_profile.sql` (নতুন)

| বিষয় | আগে | এখন |
|---|---|---|
| users.status | ENUM('active','suspended','removed') | + `'inactive'` (সাময়িক নিষ্ক্রিয়; লগইনে auto-reactivate) |
| users প্রেফারেন্স | ছিল না | `theme` ENUM('system','light','dark') DEFAULT 'system', `push_enabled` TINYINT(1) DEFAULT 1, `push_prefs` JSON (প্রতি ক্যাটাগরি on/off) |
| banners টেবিল | ছিল না | নতুন: বাংলা/ইংরেজি title/subtitle/cta, image_url, link_url, sort_order, is_active (হোম CTA স্লাইডার) |
| featured_donors টেবিল | ছিল না | নতুন: user_id (verified donors only), pinned_by, sort_order, pinned_at, UNIQUE(user_id) |

## 2. Backend API (নতুন/পরিবর্তিত)

নতুন মডিউল `backend/src/modules/home/` (home.schema/home.service/home.routes) — app.ts-এ mount করা:

| Endpoint | আগে | এখন |
|---|---|---|
| `GET /api/v1/public/banners` | ছিল না | সক্রিয় ব্যানার লিস্ট (public) |
| `GET /api/v1/public/featured-donors` | ছিল না | পিন করা যাচাইকৃত ডোনার (public, max 10) |
| `GET/POST /api/v1/admin/banners`, `PATCH/DELETE /api/v1/admin/banners/:id` | ছিল না | Owner-only CRUD (audit-logged delete) |
| `GET /api/v1/admin/featured-donors`, `POST /api/v1/admin/featured-donors`, `DELETE /api/v1/admin/featured-donors/:userId` | ছিল না | Owner-only pin/unpin (non-verified হলে 403 `not_verified`) |
| `GET /api/v1/admin/notifications` | ছিল না | Owner-only send-log (type/days/page/limit ফিল্টার) |
| `GET /api/v1/admin/notifications/stats` | ছিল না | Owner-only delivery stats (by_type sent/unread, push-capable/disabled users) |
| `POST /api/v1/admin/notifications/:id/retry` | ছিল না | Owner-only FCM পুশ রি-সেন্ড (audit: `notification.retry`) |
| `GET /api/v1/notifications` | শুধু page/limit | + `unread=true`, `type` ফিল্টার; রেসপন্স meta-তে `unread_count` |
| `POST /api/v1/users/me/deactivate`, `POST /api/v1/users/me/reactivate` | ছিল না | সাময়িক নিষ্ক্রিয় / পুনরায় সক্রিয় |
| `PATCH /api/v1/users/me` | সীমিত ফিল্ড | + `village_ward`, `health_notes`, `exercises_regularly`, `theme`, `push_enabled`, `push_prefs`; **is_verified=1 হলে `blood_group`/`birth_date` লক (403 `verified_field_locked`)** |
| `GET /api/v1/public/stats` | donors/fulfilled/districts | + `active_donors`, `urgent_requests`, `fulfilled_requests_this_month`, `new_donors_this_month` |
| `POST /api/v1/admin/banners/image` | ছিল না | Owner-only ব্যানার ছবি আপলোড (multer, 5MB, `image_url` fallback অক্ষত) |
| `POST /api/v1/admin/users/:id/availability` | ছিল না | মডারেটর/owner ডোনারের availability override (audit: `user.availability_overridden`) |
| FCM push | সব টোকেনে পাঠত | `push_enabled=0` বা ক্যাটাগরি off (`push_prefs`) হলে স্কিপ (`notify.ts` → `pushWanted()`) |
| Auth login | — | `issueSession` inactive ইউজারকে auto-reactivate করে (সব লগইন পথে) |

## 3. Mobile App (Screen 11–16)

| Screen | আগে | এখন |
|---|---|---|
| 11 — Home | স্ট্যাটস ৩টি টাইল, নোটিশ টিকার | + ব্যানার ক্যারোসেল (`_BannerSlider`, খালি/এরর হলে লুকায়), নির্বাচিত ডোনার সেকশন (verified badge, ট্যাপ → donor detail), ৪র্থ টাইল "জরুরি রিকোয়েস্ট" (`home_content_providers.dart` নতুন) |
| 12 — Donor Search | আগের ফিল্টারই ছিল (blood/district/upazila/union/available, masked phone) | কোনো breaking পরিবর্তন নেই; ব্যাকএন্ডে verified-only ফিল্টার ডেটা এসে থাকলে ব্যবহারযোগ্য |
| 13 — Notifications | সব এক লিস্ট | + All/Unread SegmentedButton, ক্যাটাগরি ChoiceChips (type ফিল্টার), read/unread ভিজ্যুয়াল, mark-all-read |
| 14 — Profile | সামারি কার্ড, toggle | আগেরটাই বজায়; availability toggle একই API |
| 15 — Edit Profile | সীমিত ফিল্ড | + village/ward, health notes, exercises (হ্যাঁ/না), শেষ রক্তদানের তারিখ, পরিমাণ (350/450/অন্যান্য); verified হলে জন্মতারিখ লক (ব্লাড গ্রুপ Part 1 থেকেই লক) |
| 16 — Settings | ভাষা/থিম/পাসওয়ার্ড | + Account Management: "সাময়িক নিষ্ক্রিয় করুন" (confirm dialog → deactivate → logout); + **পুশ ক্যাটাগরি ৬টি টগল** (urgent/response/notice/reminder/event/badge) — লোকাল Prefs + ব্যাকএন্ড `push_prefs` sync |

নতুন l10n কী: `homeFeatured`, `statUrgent`, `notificationsAll/Unread`, `notificationsCat*`, `optionalField`, `accountManage`, `deactivateTitle/Body` (bn+en)। **রান করার আগে `flutter gen-l10n` দিন।**

## 4. Website (`public-web`)

| জায়গা | আগে | এখন |
|---|---|---|
| HomePage | স্ট্যাটস ৩টি | + ব্যানার কার্ড সেকশন, ৪-স্ট্যাট গ্রিড (মাসিক ডেল্টা ক্যাপশনসহ), Featured Verified Donors গ্রিড |
| AccountPage | tabs: requests/donations/notifications | + **settings ট্যাব** (`?tab=settings` URL sync): push enabled + ৪ ক্যাটাগরি টগল (`push_prefs` PATCH), সাময়িক নিষ্ক্রিয় বাটন; notifications ট্যাবে "সব পড়া হয়েছে" বাটন; EditProfileForm-এ village/ward, health notes, exercises, শেষ রক্তদান + পরিমাণ; verified হলে ব্লাড গ্রুপ/জন্মতারিখ লক |
| authApi | — | `myNotifications` (unread/type/unread count), `markAllNotificationsRead`, `deactivateAccount` (POST `/users/me/deactivate`), Me type-এ নতুন ফিল্ড |
| publicApi | — | `banners`, `featuredDonors` কোয়েরি |
| ui.tsx Button | variant: primary/outline/ghost, size: default/lg | + `destructive` variant, `sm` size |
| i18n bn/en | — | `home.urgentRequestsStat/thisMonth/featuredDonors`, `account.*` ২২টি নতুন কী |

## 5. Owner Web Admin (`admin-web`)

| জায়গা | আগে | এখন |
|---|---|---|
| Home Content পেজ (`/home-content`) | ছিল না | নতুন owner-only: Banners ট্যাব (CRUD ডায়ালগ, active টগল, sort) + Featured Donors ট্যাব (verified ডোনার সার্চ → pin/unpin) — `homeContentApi.ts`, `features/homeContent/` |
| Notification Delivery পেজ (`/notification-logs`) | ছিল না | নতুন owner-only: স্ট্যাট কার্ড (sent/unread/push-capable/push-disabled), by-type টেবিল, send-log DataTable + retry বাটন — `notificationsAdminApi.ts`, `features/notificationsAdmin/` |
| Users পেজ | verify/suspend/delete/password | + availability override টগল (`POST /admin/users/:id/availability`), টেবিলে `is_available` |
| permissions.ts | ১২ পেজ | + `homeContent`, `notificationLogs` (শুধু owner), action `manageHomeContent`, `viewNotificationLogs` (owner), `overrideAvailability` (owner + সব মডারেটর — ব্যাকএন্ডের সাথে মিল রেখে) |
| i18n | — | `homeContent.*`, `notificationsAdmin.*`, `users.makeAvailable/Unavailable` (bn+en) |

## 6. ইউজার সিদ্ধান্ত অনুযায়ী বাস্তবায়ন

- **সাময়িক নিষ্ক্রিয়** = `status='inactive'`; যেকোনো লগইনে auto-reactivate।
- **Notification failure retry** = send-log + FCM রি-সেন্ড (`POST /admin/notifications/:id/retry`)।
- **রক্তদানের পরিমাণ** = 350 ml / 450 ml / অন্যান্য (না দিলে খালি) — mobile + web উভয় ফর্মে।
- **Policy version** = Part 1-এ `2026-01` মেকানিজম; এই ধাপে অপরিবর্তিত।

## 7. যাচাই

- backend: `npx tsc --noEmit` ✓, `npm test` → **153/153** ✓
- public-web: `npx tsc --noEmit` ✓, `npm test` → **36/36** ✓
- admin-web: `npx tsc --noEmit` ✓, `npm test` → **36/36** ✓
- mobile: sandbox-এ Flutter SDK নেই — লোকালে `flutter gen-l10n && flutter test` চালান।

## 8. চলমান প্রশ্ন (Part 3-এর আগে সিদ্ধান্ত দিলে ভালো)

(উভয় প্রশ্নের অনুমোদন বাস্তবায়িত: ব্যানার ছবি আপলোড এন্ডপয়েন্ট + image_url fallback; event/badge ক্যাটাগরি সব সারফেসে।)
