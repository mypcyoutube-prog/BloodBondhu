#!/usr/bin/env bash
# Ubuntu 22.04 LTS provisioning for the BloodBD pilot VPS.
# Run as root ONCE: bash provision.sh <your-sudo-username>
# Review every line before running. Idempotency is best-effort.
set -euo pipefail

USER_NAME="${1:?usage: provision.sh <sudo-username>}"

echo "== 1. Base packages, timezone =="
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y curl git ufw fail2ban unattended-upgrades \
  nginx mysql-server certbot python3-certbot-nginx gnupg rclone logrotate
timedatectl set-timezone Asia/Dhaka

echo "== 2. Non-root sudo user with SSH keys =="
if ! id "$USER_NAME" &>/dev/null; then
  adduser --disabled-password --gecos "" "$USER_NAME"
  usermod -aG sudo "$USER_NAME"
fi
mkdir -p /home/"$USER_NAME"/.ssh
cat /root/.ssh/authorized_keys > /home/"$USER_NAME"/.ssh/authorized_keys 2>/dev/null || true
chown -R "$USER_NAME":"$USER_NAME" /home/"$USER_NAME"/.ssh
chmod 700 /home/"$USER_NAME"/.ssh && chmod 600 /home/"$USER_NAME"/.ssh/authorized_keys

echo "== 3. SSH hardening (keys only; port stays 22) =="
sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
systemctl reload ssh

echo "== 4. Firewall (22/80/443 only; MySQL NOT exposed) =="
ufw default deny incoming && ufw default allow outgoing
ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp
ufw --force enable

echo "== 5. fail2ban + unattended upgrades =="
systemctl enable --now fail2ban
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "== 6. Node LTS 20 =="
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
npm install -g pm2@latest

echo "== 7. MySQL 8 secure setup =="
systemctl enable --now mysql
mysql -e "ALTER USER 'root'@'localhost' IDENTIFIED WITH auth_socket;"
mysql <<'SQL'
CREATE DATABASE IF NOT EXISTS bloodbd CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'bloodbd_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES ON bloodbd.* TO 'bloodbd_app'@'localhost';
FLUSH PRIVILEGES;
SQL
grep -q "^bind-address.*127.0.0.1" /etc/mysql/mysql.conf.d/mysqld.cnf || \
  sed -i 's/^bind-address.*/bind-address = 127.0.0.1/' /etc/mysql/mysql.conf.d/mysqld.cnf
systemctl restart mysql

echo "== 8. Directories and permissions =="
mkdir -p /var/www/bloodbd /var/log/bloodbd /var/backups/bloodbd
chown -R "$USER_NAME":"$USER_NAME" /var/www/bloodbd /var/log/bloodbd
chmod 750 /var/backups/bloodbd

echo "== 9. Next steps (manual) =="
echo " - certbot --nginx -d example.com -d api.example.com -d admin.example.com"
echo " - deploy backend, run migrations and seeds (see docs/DEPLOYMENT.md)"
echo " - pm2 start ops/ecosystem.config.js --env production && pm2 save && pm2 startup"
echo " - gpg --import owner.pub   (for backup encryption)"
