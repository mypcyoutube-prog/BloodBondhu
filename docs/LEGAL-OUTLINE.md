# Legal, privacy and operations outline (Part 13, Task 10)

> Practical notes, **not legal advice**. Have a Bangladeshi lawyer review the
> final policy texts, and check the current status of Bangladesh's data
> protection legislation and any ICT/health-app rules before launch.

## Privacy policy outline (BN + EN page at /privacy)

1. **কী তথ্য নেওয়া হয়:** ফোন নম্বর (OTP), নাম, রক্তের গ্রুপ, জন্ম তারিখ (শুধু বয়স যাচাইয়ে), এলাকা (জেলা/উপজেলা/ইউনিয়ন), শেষ রক্তদানের তারিখ, প্রোফাইল ছবি (ঐচ্ছিক)
2. **কেন:** রক্তদাতা খোঁজা, রিকোয়েস্ট ম্যাচিং, নোটিফিকেশন, এলাকার পরিসংখ্যান
3. **কে দেখে:** পাবলিকভাবে ফোন নম্বর কখনো দেখানো হয় না; লগইন করা ব্যবহারকারী "কল" বাটনে নম্বর পান (দৈনিক সীমা, প্রতিটি রিভিল লগ হয়); মডারেটররা নিজের এলাকার তথ্য দেখেন — প্রতিটি ভিউ অডিট লগে থাকে
4. **সংরক্ষণ:** অ্যাকাউন্ট ডিলিটের অনুরোধে ৩০ দিন গ্রেস, এরপর ব্যক্তিগত তথ্য মুছে যায়; পরিসংখ্যানের জন্য বেনামী ইতিহাস থাকতে পারে
5. **শেয়ার:** কাউকে বিক্রি/শেয়ার করা হয় না; Firebase (OTP/পুশ) ও হোস্টিং প্রোভাইডার ছাড়া তৃতীয় পক্ষ নেই
6. **অধিকার:** তথ্য দেখা, সংশোধন, ডিলিট (/delete-account), সম্মতি প্রত্যাহার
7. **যোগাযোগ:** সাপোর্ট ইমেইল

## Terms outline

18+ বয়স; তথ্যের সঠিকতা; ভুয়া রিকোয়েস্ট নিষিদ্ধ (অ্যাকাউন্ট স্থগিত); সেবা "as is" — জরুরি পরিস্থিতিতে হাসপাতাল/জাতীয় হেল্পলাইন খুঁজতে বলা হয়; মডারেটরদের আচরণবিধি মেনে চলা; কনটেন্ট পলিসি ও hide/removal-এর আপিল পথ।

## Data retention schedule

| Data | Retention |
|---|---|
| Soft-deleted requests/users | purge-eligible after 30 days (PURGE_AFTER_DAYS), purged by super_admin |
| Closed/fulfilled requests | kept for aggregate stats; personal fields scrubbed on purge |
| audit_logs | append-only, keep ≥ 2 years |
| contact_reveals | keep 1 year (abuse investigation) |
| refresh_tokens | expire 30 days; revoked rows purged after 90 days |
| backups | 14 dailies + 8 weeklies, encrypted, off-site |

## Incident response plan (data breach)

1. **Contain:** rotate JWT secrets + DB password, block the vector, maintenance mode if needed
2. **Assess:** what data, how many users — write it into an incident file
3. **Notify:** affected users via FCM if phones/credentials affected; regulator notice if required by current BD law; hosting/Firebase support as needed
4. **Fix & document:** root cause, patch, post-mortem within a week
5. Contact tree: owner → backup super_admin → hosting support → lawyer

## Support channels & simple SLA

- Email (primary), Facebook page (public), in-app report button
- SLA: P0 (data/security) same day; P1 48 h; moderator questions 24 h; content appeals 72 h

## Cost estimate table (ESTIMATES — verify current pricing)

| Item | Pilot | ~50k users |
|---|---|---|
| VPS (2–4 vCPU) | $12–24/mo | $40–60/mo |
| Domain (.com) | ~$10/yr | ~$10/yr |
| SSL | $0 (Let's Encrypt) | $0 |
| Cloudflare | $0 | $0–20/mo |
| Firebase Phone Auth | free tier first, then per-SMS | biggest variable — check pricing |
| FCM | $0 | $0 |
| Backup storage (B2/S3) | ~$1–2/mo | ~$5/mo |
| Uptime/monitoring | $0 (free tiers) | $0–20/mo |
| Sentry | $0 (free tier) | $26+/mo |
| Play Console | $25 one-time | — |

## Sustainability ideas

- Partner hospitals/blood banks sponsor the server bill (recognition on /about)
- NGO / corporate CSR grants for nationwide expansion
- Keep the service **free for patients** — never charge for requests
- Volunteer moderators are the backbone: recognition (badges, certificates) costs nothing
