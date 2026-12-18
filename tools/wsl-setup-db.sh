#!/usr/bin/env bash
# One-time setup of the HelpTab test database stack inside WSL2 Ubuntu (24.04):
# PostgreSQL 16 + PostGIS 3 and Redis, matching fixhub-backend/docker-compose.yml.
# LOCAL TEST USE ONLY: role fixhub has no password and trust auth on loopback, like DATABASE_URL in backend.env.local.
# Run inside Ubuntu:  sudo bash /mnt/c/Users/<you>/helptab/automation/tools/wsl-setup-db.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "run with sudo" >&2; exit 1; }

apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y postgresql-16 postgresql-16-postgis-3 redis-server

PGCONF=/etc/postgresql/16/main
# listen on loopback (Windows reaches it through WSL localhost forwarding)
sed -i "s/^#\?listen_addresses.*/listen_addresses = 'localhost'/" $PGCONF/postgresql.conf
# trust on loopback only, for the passwordless local test role
grep -q '# helptab-local' $PGCONF/pg_hba.conf || sed -i '1i # helptab-local\nhost all all 127.0.0.1/32 trust\nhost all all ::1/128 trust' $PGCONF/pg_hba.conf
service postgresql restart

sudo -u postgres psql -v ON_ERROR_STOP=1 <<'SQL'
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'fixhub') THEN CREATE ROLE fixhub LOGIN SUPERUSER; END IF;
END $$;
SQL
sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='fixhub_dev'" | grep -q 1 \
  || sudo -u postgres createdb -O fixhub fixhub_dev

# Redis: keyspace expiry events as in docker-compose.yml; loopback only
sed -i 's/^#\? *notify-keyspace-events.*/notify-keyspace-events Ex/' /etc/redis/redis.conf
grep -q '^notify-keyspace-events' /etc/redis/redis.conf || echo 'notify-keyspace-events Ex' >> /etc/redis/redis.conf
sed -i 's/^bind .*/bind 127.0.0.1 ::1/' /etc/redis/redis.conf
service redis-server restart

psql -h localhost -U fixhub -d fixhub_dev -tAc 'select version()' && redis-cli ping
echo "[wsl-setup-db] done. Start later with: sudo service postgresql start && sudo service redis-server start"
