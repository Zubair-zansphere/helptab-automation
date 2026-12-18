#!/bin/zsh
# Starts the local HelpTab test stack: Postgres(PostGIS) + Redis + Razorpay mock + backend (NODE_ENV=development).
# Requires: HELPTAB_INFRA (default ~/.local/helptab-infra) and HELPTAB_BACKEND_DIR (backend app folder).
set -e
SCRIPT_DIR=${0:A:h}
I=${HELPTAB_INFRA:-$HOME/.local/helptab-infra}; E=$I/env2/bin
B=${HELPTAB_BACKEND_DIR:?set HELPTAB_BACKEND_DIR to fixhub/apps/backend}
$E/pg_ctl -D $I/data/pg status >/dev/null 2>&1 || $E/pg_ctl -D $I/data/pg -l $I/logs/pg.log -o "-p 5432 -k /tmp" start
$E/redis-cli -p 6379 ping >/dev/null 2>&1 || $E/redis-server --port 6379 --daemonize yes --dir $I/data --logfile $I/logs/redis.log
lsof -iTCP:4010 -sTCP:LISTEN >/dev/null 2>&1 || (node "$SCRIPT_DIR/razorpay-mock/server.mjs" > $I/logs/razorpay-mock.log 2>&1 &)
cd "$B"; set -a; source $I/backend.env; set +a
export NODE_OPTIONS="--require \"$SCRIPT_DIR/razorpay-mock/preload.cjs\""
exec ./node_modules/.bin/nest start
