# BloodBD — Hosting Setup গাইড (পাইলট)

একটি VPS-এ তিনটি জিনিস চলবে: **backend API** (PM2), **public web** (static), **admin panel** (static)।
এই গাইডটি `docs/DEPLOYMENT.md`-এর হাতে-কলমে সংস্করণ — রিপোর আসল ফাইলগুলো ব্যবহার করে।

> **আনুমানিক খরচ (নিজে যাচাই করুন):** VPS (2 vCPU / 4 GB RAM / 60 GB SSD) ~$10–24/মাস,
> ডোমেইন ~$10–15/বছর, SSL ফ্রি (Let's Encrypt), Cloudflare ফ্রি প্ল্যান।

---

## ধাপ ০ — যা যা লাগবে (কিনে/তৈরি করুন)

1. **ডোমেইন** (যেমন `bloodbd.example`) — Namecheap/Porkbun/Cloudflare থেকে।
2. **VPS**: Ubuntu 22.04 LTS, 2 vCPU, 4 GB RAM, 60 GB disk।
   - লোকেশন: **Singapore** (বাংলাদেশে ~30–60 ms) — সস্তায় সবচেয়ে ভালো লেটেন্সি।
     Mumbai-ও ভালো; US/EU (~250–350 ms) এড়িয়ে চলুন।
3. **Cloudflare** ফ্রি অ্যাকাউন্ট — DNS + DDoS protection।
4. আপনার লোকাল মেশিনে SSH key: `ssh-keygen -t ed25519 -C "bloodbd-deploy"`
   - সার্ভারে ঢোকানোর জন্য **public key** (`~/.ssh/id_ed25519.pub`)
   - GitHub Secrets-এ দেওয়ার জন্য **আলাদা deploy key-pair** (নিচে ধাপ ৮)।

## ধাপ ১ — DNS (Cloudflare)

ডোমেইনের nameserver Cloudflare-এ দিন, তারপর ৩টি A record যোগ করুন (সবগুলোতে VPS-এর IP):

| Type | Name | Content | Proxy |
|------|------|---------|-------|
| A | `@` | VPS_IP | **শুরুতে DNS only (ধূসর মেঘ)** |
| A | `admin` | VPS_IP | DNS only |
| A | `api` | VPS_IP | DNS only |

**কেন শুরুতে proxy বন্ধ:** Let's Encrypt HTTP-01 verification এবং certbot সহজ হয়।
সবকিছু চালু হয়ে গেলে মেঘ কমলা (Proxied) করে দিন — তখন Cloudflare DDoS/cache পাবেন।

## ধাপ ২ — সার্ভার তৈরি ও provision

VPS প্রভাইডারের কনসোল থেকে:
- Ubuntu 22.04, SSH key যোগ করুন, root password login বন্ধ।
- প্রথম লগইন: `ssh root@VPS_IP`

তারপর রিপোর provision script চালান (একবারই):

```bash
# লোকাল মেশিন থেকে:
scp -r ops root@VPS_IP:/root/ops
ssh root@VPS_IP
cd /root/ops/server
bash provision.sh deploy      # 'deploy' = নতুন sudo ইউজারের নাম
```

স্ক্রিপ্টটি করবে: base packages, Asia/Dhaka timezone, `deploy` sudo ইউজার (SSH key সহ),
password login বন্ধ, UFW (শুধু 22/80/443), fail2ban, unattended-upgrades,
Node 20 LTS, MySQL 8 (localhost-only), Nginx, Certbot।

এরপর root লগইন আর লাগবে না: `ssh deploy@VPS_IP`।

## ধাপ ৩ — MySQL সিকিউর করা

```bash
sudo mysql_secure_installation          # root password, remove test db
sudo mysql
```

```sql
CREATE DATABASE bloodbd CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'bloodbd'@'localhost' IDENTIFIED BY 'STRONG_PASSWORD_HERE';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES
  ON bloodbd.* TO 'bloodbd'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

MySQL সার্ভার শুধু localhost-এ বাঁধা আছে কিনা নিশ্চিত করুন:
`sudo grep bind-address /etc/mysql/mysql.conf.d/mysqld.cnf` → `127.0.0.1`।
**UFW-তে 3306 কখনো খুলবেন না।**

## ধাপ ৪ — কোড আপলোড ও backend ডিপ্লয়

```bash
# লোকাল মেশিন থেকে (rsync — node_modules/rips বাদ):
rsync -av --exclude node_modules --exclude .env --exclude dist \
  backend/ deploy@VPS_IP:/var/www/bloodbd/backend/
rsync -av ops/ deploy@VPS_IP:/var/www/bloodbd/ops/

# সার্ভারে:
ssh deploy@VPS_IP
cd /var/www/bloodbd/backend
npm ci && npm run build
```

### Production `.env`

`sudo nano /var/www/bloodbd/backend/.env` (কপি হিসেবে `backend/.env.example`):

```env
NODE_ENV=production
PORT=4000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=bloodbd
DB_PASSWORD=STRONG_PASSWORD_HERE
DB_NAME=bloodbd

JWT_ACCESS_SECRET=<node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))" আউটপুট>
JWT_REFRESH_SECRET=<আলাদা র‍্যান্ডম স্ট্রিং>

FIREBASE_SERVICE_ACCOUNT_PATH=./secrets/firebase-service-account.json

CORS_ORIGINS=https://bloodbd.example,https://admin.bloodbd.example

DEV_AUTH_BYPASS=false

APP_MIN_VERSION=1.0.0
MAINTENANCE_MODE=false
```

```bash
chmod 600 /var/www/bloodbd/backend/.env
```

> ⚠️ **সবচেয়ে গুরুত্বপূর্ণ সতর্কতা:** production-এ `DEV_AUTH_BYPASS=true` কখনো রাখবেন না —
> তাহলে যে কেউ শুধু ফোন নম্বর দিয়েই লগইন করে ফেলবে। সার্ভারটি `NODE_ENV=production`-এ
> এটি চালু থাকলে বুট করতেই অস্বীকার করে, তবুও দুবার চেক করুন।

Firebase service account JSON: Firebase Console → Project Settings → Service accounts →
Generate new private key → `/var/www/bloodbd/backend/secrets/firebase-service-account.json`
(`chmod 600`)।

## ধাপ ৫ — Migration + Seed + প্রথম super_admin

```bash
cd /var/www/bloodbd/backend
node database/scripts/migrate.js
node database/scripts/seed.js
# super_admin seed (আসল ফোন নম্বর দিন, প্রকাশ্যে কখনো নয়):
SUPER_ADMIN_PHONE=+8801XXXXXXXXX SUPER_ADMIN_NAME="আপনার নাম" \
  node database/scripts/seed.js --only superAdmin
```

স্মোক টেস্ট:

```bash
curl -s http://127.0.0.1:4000/api/v1/health      # {"success":true,...}
```

## ধাপ ৬ — PM2

```bash
sudo npm i -g pm2
mkdir -p /var/log/bloodbd
pm2 startOrReload /var/www/bloodbd/ops/ecosystem.config.js --env production
pm2 save
pm2 startup systemd    # এটি একটি sudo কমান্ড দেখাবে — সেটা চালান
pm2 logs bloodbd-api --lines 20
```

## ধাপ ৭ — Nginx (৩টি সাইট)

রিপোর কনফিগগুলো কপি করে আসল ডোমেইন বসান:

```bash
# API (ops/nginx/api.example.com.conf থেকে, rate-limit zone সহ)
sudo cp /var/www/bloodbd/ops/nginx/api.example.com.conf /etc/nginx/sites-available/api
# Public site (public-web/deploy/nginx.conf থেকে)
sudo cp /var/www/bloodbd/public-web/deploy/nginx.conf /etc/nginx/sites-available/site
# Admin panel — site কনফিগেরই কপি, শুধু পাল্টান:
sudo sed -e 's/example.com/admin.example.com/' \
         -e 's#/var/www/bloodbd/public-web/dist#/var/www/bloodbd/admin-web/dist#' \
    /var/www/bloodbd/public-web/deploy/nginx.conf | \
  sudo tee /etc/nginx/sites-available/admin >/dev/null

sudo mkdir -p /var/www/bloodbd/public-web/dist /var/www/bloodbd/admin-web/dist /var/www/certbot
sudo sed -i 's/example.com/bloodbd.example/g' /etc/nginx/sites-available/api /etc/nginx/sites-available/site
sudo ln -sf /etc/nginx/sites-available/{api,site,admin} /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

## ধাপ ৮ — HTTPS (Let's Encrypt)

```bash
sudo certbot --nginx -d bloodbd.example -d www.bloodbd.example
sudo certbot --nginx -d admin.bloodbd.example
sudo certbot --nginx -d api.bloodbd.example
sudo certbot renew --dry-run        # auto-renew টেস্ট
```

## ধাপ ৯ — Web বিল্ড আপলোড

```bash
# লোকাল মেশিনে:
cd public-web  && VITE_API_BASE_URL=https://api.bloodbd.example \
                 VITE_SITE_URL=https://bloodbd.example npm run build
cd admin-web   && VITE_API_BASE_URL=https://api.bloodbd.example npm run build

rsync -av --delete public-web/dist/  deploy@VPS_IP:/var/www/bloodbd/public-web/dist/
rsync -av --delete admin-web/dist/   deploy@VPS_IP:/var/www/bloodbd/admin-web/dist/
```

## ধাপ ১০ — যাচাই চেকলিস্ট

- [ ] `https://bloodbd.example` খোলে, কাউন্টার দেখায় (`/public/stats` → 200)
- [ ] `https://admin.bloodbd.example` খোলে; মডারেটর OTP লগইন কাজ করে
- [ ] `https://api.bloodbd.example/api/v1/health` → `{"success":true}`
- [ ] অথরাইজেশন ছাড়া `/admin/*` endpoint → **401**
- [ ] backend log-এ `DEV_AUTH_BYPASS` নেই, `NODE_ENV=production`
- [ ] `sudo cat /var/www/bloodbd/backend/.env | grep DEV_AUTH_BYPASS` → `false`
- [ ] ব্যাকআপ ক্রন চালু: `ops/backup/backup.sh` → cron (দেখুন `ops/README.md`)
- [ ] সবকিছু OK হলে Cloudflare-এ মেঘ কমলা (Proxied) করুন

## ধাপ ১১ — GitHub Actions auto-deploy (ঐচ্ছিক, তবে সাজেস্টেড)

1. সার্ভারে deploy user-এর জন্য আলাদা key:
   `ssh-keygen -t ed25519 -f bloodbd_deploy_key -C "github-deploy"`
   → public key `deploy` ইউজারের `~/.ssh/authorized_keys`-এ যোগ করুন।
2. GitHub repo → Settings → Secrets and variables → Actions:

| Secret | মান |
|--------|-----|
| `DEPLOY_HOST` | VPS IP |
| `DEPLOY_SSH_KEY` | `bloodbd_deploy_key` (private) ফাইলের পুরো কনটেন্ট |

3. GitHub-এ push করলে `.github/workflows/deploy.yml` (manual dispatch, staging/production)
   নিজেই: build → rsync → `migrate.js` → `pm2 startOrReload` → health check করবে,
   এবং শেষ ৫টি release রেখে রোলব্যাকের সুযোগ দেবে।

## সমস্যা হলে

- **502 Bad Gateway** → `pm2 status`, `pm2 logs bloodbd-api`; backend পোর্ট 4000-এ চলছে কিনা দেখুন।
- **CORS error browser-এ** → `.env`-এর `CORS_ORIGINS`-এ দুটি web origin (https সহ) আছে কিনা দেখুন, তারপর `pm2 reload bloodbd-api`।
- **Migration fail** → DB ইউজারের privilege ও `DB_*` ভ্যারিয়েবল চেক করুন।
- **OTP কাজ করছে না** → Firebase Console-এ ডোমেইন authorized কিনা, service account path ঠিক কিনা।

সম্পূর্ণ সিকিউরিটি হার্ডেনিং, ব্যাকআপ/রিকভারি ও লঞ্চ প্ল্যান: `docs/SECURITY.md`, `docs/LAUNCH.md`, `ops/README.md`।
