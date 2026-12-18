# Part 1 Change Log — Screens 01–10 + System/Role Base

Branch: `vibe/redesign-part1-f69f68` · Scope: Mobile App + Website + Owner Web Admin + Backend/DB

## 1. Role model rename (DB + data + API + all UIs)

| আগে (old) | এখন (new) | কোথায় বদলালো |
|---|---|---|
| `super_admin` | `owner` | DB ENUM + `role_assignments` data, backend src (26 files), seeds, tests, admin-web labels, mobile permissions |
| `district_leader` | `district_moderator` | same |
| `upazila_mod` | `upazila_moderator` | same |
| `district_assistant` | `volunteer` (legacy mapping, `legacy_role` কলামে পুরোনো নাম সংরক্ষিত) | same; নতুন নমিনেশন বন্ধ — propose API এখন শুধু `owner, district_moderator, upazila_moderator, union_mod` নেয় |
| `union_mod` | অপরিবর্তিত | — |

- মূল Owner approval নিয়ম আগের মতোই: district_moderator উপজেলা মডারেটর nominate করেন → status `pending_owner_approval`-এর সমতুল্য `pending` → Owner (web admin) approve না করলে কোনো পারমিশন কার্যকর হয় না (`roles.service.ts` propose/approve + scope.middleware)।
- `district_moderator` এখন **শুধু** `upazila_moderator` propose করতে পারেন (আগে assistant-ও পারতেন — বন্ধ)।
- env compat: `MAX_UPAZILA_MODERATORS` (fallback `MAX_UPAZILA_MODS`), `MAX_DISTRICT_ASSISTANTS` → legacy volunteer capacity।
- Migration: `backend/database/migrations/026_role_rename_registration_fields.sql` (idempotent; পুরোনো `role_assignments` রেকর্ড হারায় না, audit history অক্ষত)।

## 2. Registration/profile নতুন ফিল্ড (Screen 05–10 sync)

| ফিল্ড | DB | Mobile | public-web | admin-web |
|---|---|---|---|---|
| `village_ward` (গ্রাম/ওয়ার্ড, ঐচ্ছিক) | users নতুন কলাম | ধাপ ৪ টেক্সট ফিল্ড | RegisterPage ইনপুট | প্রোফাইল API-তে প্রবাহিত |
| `health_notes` (রোগ/ওষুধ, ≤500) | users | ধাপ ৫ | RegisterPage | same |
| `exercises_regularly` (হ্যাঁ/না) | users | ধাপ ৫ pills | RegisterPage | same |
| `last_donation_volume_ml` (350/450/N-A) | users | ধাপ ৫ ChoiceChip | RegisterPage select | PATCH `/users/me/last-donation` এ `volume_ml` |
| `consent_policy_version` + `consent_policy_at` | users | ধাপ ৬ সাবমিটে `2026-01` রেকর্ড হয় | RegisterPage-এ ভার্সন নোট | login response ফ্ল্যাগ |

- Policy reconsent: login/me response-এ `requires_policy_reconsent: true` আসে যদি অ্যাকাউন্টের ভার্সন ≠ `2026-01`; নতুন endpoint `POST /auth/accept-policy` সম্মতি রেকর্ড করে। (Re-consent UI ফ্লো Part 4-এ আসবে — মেকানিজম এখনই রেডি।)
- `app_settings`-এ `current_policy_version = 2026-01`।

## 3. Design tokens (তিন সারফেসে একই)

| আগে | এখন | কোথায় |
|---|---|---|
| Primary লাল (সব CTA) | **Emerald Green** = primary CTA / verified / success (`#10B981`) | mobile `AppColors.primary`, web `tailwind.config.ts` `primary` |
| — | **Premium Red** = brand/urgent/blood badge (`#D32F2F`) নতুন `brand` টোকেন | mobile `AppColors.brand`, web `brand` |
| রক্তের ব্যাজ/হেডার লাল `primary` দিয়ে | এখন `brand` দিয়ে (home header gradient, blood badges, blood group selector, web blood selector) | mobile+web |

## 4. Mobile navigation (App Shell)

| আগে | এখন |
|---|---|
| Bottom nav: হোম / ডোনার খুঁজুন / নোটিফিকেশন / প্রোফাইল | হোম / **রক্তদান** (FindDonor + area requests link) / **যোগাযোগ** (নতুন ContactTab: হাসপাতাল, ইভেন্ট, নোটিশ, হেল্পলাইন 10665, সাপোর্ট) / প্রোফাইল |
| নোটিফিকেশন ট্যাব | Header bell-এ সরেছে (হোম হেডার + FindDonor AppBar-এর UnreadBell); `/notifications` এখন standalone route |
| Moderator প্যানেল | আগের মতোই আলাদা role-guarded `/moderator` route — সাধারণ মেনুতে নেই |

## 5. Mobile registration (Screen 05–10)

- নতুন `StepIndicator` widget (৬-ধাপ ✓/number + লেবেল, মকআপ অনুযায়ী) — আগের সাদা linear bar-এর জায়গায়।
- প্রতি ধাপে "পূর্ববর্তী ধাপ" বাটন (আগে ছিল না)।
- ধাপ ৪-এ village/ward, ধাপ ৫-এ volume/health/exercise, ধাপ ৬-এ policy version রেকর্ড।
- আগের ইনলাইন step-error validation (ভুল হলে পরের ধাপে যায় না) অক্ষত।
- Login-এ "অথবা → Google দিয়ে চলিয়ে যান" বাটন (graceful: config না থাকলে ব্যাখ্যামূলক মেসেজ; backend `/auth/verify-token` আগে থেকেই রেডি)।

## 6. যা এখনো বাকি (পরের অংশে)

- Screen 01–04-এর illustration assets (মকআপের ছবি asset হিসেবে লাগবে) + পূর্ণ ভিজ্যুয়াল পলিশ।
- admin-web-এ user form-এ নতুন ফিল্ড এডিটর (API প্রস্তুত)।
- Policy re-consent UI + Terms/Privacy টেক্সট (Part 4)।
- Blood/urgent রঙের বাকি পেজ-লেভেল টিউনিং (পেজ রিডিজাইনের সাথে)।

## ভেরিফিকেশন

- backend: `npx tsc --noEmit` ✓, `vitest run` **153/153** ✓
- admin-web: tsc ✓, **36/36** ✓
- public-web: tsc ✓, **36/36** ✓
- mobile: `dart format --output=none lib test` ✓ (sandbox-এ Flutter নেই — `flutter test` ও `flutter run` ইউজার মেশিনে চালাতে হবে)
