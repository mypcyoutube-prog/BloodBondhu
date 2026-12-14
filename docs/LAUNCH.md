# Pilot launch plan — Rajshahi (Part 13, Task 7–8)

## Testing plan summary

- **Backend:** full suite `npm test` in `backend/`, including the route-audit suite. Coverage target ≥70% of services. CI runs everything on every PR.
- **Load test:** `k6 run ops/loadtest/anonymous-read.js` — targets **p95 < 500 ms at 100 req/s**, error rate < 1%. If p95 fails: MySQL slow query log → verify `idx_donor_search` + request-area indexes → raise pool `connectionLimit` → Nginx cache for `/locations/*`.
- **Flutter:** unit + widget tests per part; manual pass on ≥5 low-end devices (Android 8–14: Xiaomi, Oppo, Vivo, Samsung, Symphony) — offline mode, slow 3G, notification delivery when the app is killed.
- **Web:** Lighthouse mobile (Performance/SEO/A11y ≥ 90), Chrome + Firefox + Android Chrome.
- **UAT (moderators):** follow `docs/UAT-MODERATORS.md`; log bugs in the sheet template.

## Week-by-week pilot plan (Rajshahi district)

| Week | Goal |
|---|---|
| 1 | Seed data verified, staging deploy, super_admin + district_leader appointed, load test pass |
| 2 | Recruit 5–10 upazila_mods + 15–20 union_mods; Bangla training; closed beta build distributed |
| 3 | Closed beta with 100–300 users; daily bug triage; watch metrics |
| 4 | Fix feedback, /learn reviewed by a medical professional, moderator UAT rehearsal |
| 5 | Open launch in Rajshahi: Facebook groups, hospitals, blood banks, campus volunteers |
| 6+ | Stabilize, measure, prepare go/no-go for the next district |

**Moderator training guide (Bangla, 60 minutes):** ১) অ্যাপ ও অ্যাডমিন লগইন ২) নিজের এলাকার রিকোয়েস্ট দেখা ও রেসপন্স ৩) ভুয়া পোস্ট চেনা ও hide ৪) রিপোর্ট রিভিউ ৫) নতুন মডারেটর প্রস্তাব (শুধু নিজের এলাকায়) ৬) ফোন নম্বর গোপনীয়তা — কখনো পাবলিকলি শেয়ার নয়।

**One-page moderator rules (Bangla):** শুধু নিজের এলাকার তথ্য দেখবেন/ব্যবহার করবেন; কারো ফোন নম্বর স্ক্রিনশট বা শেয়ার করা নিষিদ্ধ; ভুয়া বা স্প্যাম পোস্ট hide করুন ও কারণ লিখুন; ডিলিট সিদ্ধান্ত শুধু মালিক নেবেন; সন্দেহ হলে উপরের লেভেলকে জানান; সব কাজ লগ হয় — জবাবদিহিতা সবার জন্য।

**Appeal path:** hide বা removal-এর প্রতিবাদ করতে সাপোর্ট ইমেইলে লিংক + কারণ পাঠান; district_leader ৭২ ঘণ্টায় রিভিউ করবেন; চূড়ান্ত সিদ্ধান্ত super_admin-এর।

## Metrics to watch (weekly)

registrations/day, requests created, **time to first response**, fulfilled rate, reports + fake-post rate, moderator response time, FCM delivery rate, crash-free sessions (≥99.5%), server CPU/RAM/disk.

## Go/no-go for a new district

- Fulfilled rate ≥ 60% and median first-response < 60 min for 4 consecutive weeks
- Fake-post rate < 5%; all reports reviewed < 48 h
- Every upazila in the new district has a named moderator candidate before opening
- Server p95 < 500 ms with ×3 traffic headroom

## Numbered launch checklist

**Pre-launch**
1. CI green; staging smoke test passed
2. Migrations + seeds run; super_admin created; district_leader appointed and approved
3. Firebase prod project: Phone auth on, test numbers removed, FCM channels set
4. First backup taken + restore drill passed + off-site copy verified
5. Uptime monitors green (api/health, site, admin); Sentry + Crashlytics receiving events
6. robots.txt/sitemap with real domain; privacy policy + terms published; delete-account page live
7. Play internal-track AAB installed on real devices; OTP works with real SIMs

**Launch day**
8. Announce (Facebook groups, hospitals); watch Sentry + error rates for 2 h
9. First real request flows end-to-end (create → notify → respond → fulfill)
10. Moderators online in a group chat; escalation cron verified in logs

**First week**
11. Daily: backups ran, disk space, 429/5xx rates, moderation queue empty
12. Moderator questions answered < 24 h; P0/P1 bugs fixed same day
13. Friday: metrics vs. targets; top 5 user complaints listed

## Top 10 risk register

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| 1 | Fake/emergency posts erode trust | High | report auto-hide threshold, moderator review, suspend repeat offenders, verified badge |
| 2 | No moderator coverage in an area | High | escalation skips empty levels to district; recruit before opening an area |
| 3 | Firebase OTP quota/billing exhaustion | High | authLimiter, quota monitoring, test numbers off in prod |
| 4 | VPS failure / data loss | Critical | daily encrypted off-site backups, monthly restore drill, rebuild runbook |
| 5 | Privacy leak (phone numbers) | Critical | sanitized public endpoints, reveal logging, automated no-phone tests |
| 6 | Single developer unavailable (bus factor) | High | these runbooks, a second super_admin at launch, secrets vault copy |
| 7 | Play Store rejection / account issues | Medium | accurate Data Safety answers, account-deletion URL, staged rollout |
| 8 | Traffic spike after media coverage | Medium | Cloudflare, rate limits, cluster mode, load-tested headroom |
| 9 | Health misinformation / legal exposure | Medium | /learn medically reviewed, disclaimers, content policy + appeal path |
| 10 | Costs exceed budget | Medium | free-tier stack, monthly cost review (see docs/LEGAL-OUTLINE.md) |
