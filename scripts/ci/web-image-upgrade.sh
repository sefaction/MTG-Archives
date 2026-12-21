#!/usr/bin/env bash
# Exercise the actual candidate CMD and the Unraid login healthcheck. All data
# and network resources belong to this disposable runner, with no exposed ports.
set -euo pipefail
candidate=${1:?candidate image required}
previous=ghcr.io/sefaction/mtg-archives-web:main
prefix="mtg-upgrade-${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}"
db="$prefix-db"
web="$prefix-web"
docker pull postgres:16
docker pull "$previous"
baseline=$(docker image inspect "$previous" --format '{{.Id}}')
docker network create --internal "$prefix"
cleanup() {
  docker rm -fv "$web" "$db" >/dev/null 2>&1 || true
  docker network rm "$prefix" >/dev/null
}
trap cleanup EXIT
docker run -d --name "$db" --network "$prefix" --network-alias postgres \
  -e POSTGRES_USER=fixture -e POSTGRES_PASSWORD=fixture -e POSTGRES_DB=upgrade postgres:16
for attempt in {1..60}; do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U fixture -d upgrade; then break; fi
  sleep 1
done
export DATABASE_URL=postgresql://fixture:fixture@postgres:5432/upgrade
docker run --rm --network "$prefix" -e DATABASE_URL "$baseline" sh scripts/deploy-database.sh
sql() { docker exec "$db" psql -X -v ON_ERROR_STOP=1 -U fixture -d upgrade -Atc "$1"; }
test "$(sql 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL')" -gt 0
sql "INSERT INTO \"Player\" (id,name,\"displayName\") VALUES ('upgrade-fixture','upgrade-fixture','Upgrade fixture')"

docker run -d --name "$web" --network "$prefix" -e DATABASE_URL \
  -e SEED_ADMIN_PASSWORD="$(openssl rand -hex 24)" \
  -e BACKUP_DIR=/tmp/backups -e UPLOADS_DATA_PATH=/tmp/uploads \
  -e IMPORTS_DATA_PATH=/tmp/imports -e EXPORTS_DATA_PATH=/tmp/exports \
  --health-cmd 'wget --spider --quiet http://127.0.0.1:3000/login || exit 1' \
  --health-interval=5s --health-timeout=3s --health-retries=24 --health-start-period=10s "$candidate"
for attempt in {1..70}; do
  case "$(docker inspect "$web" --format '{{.State.Running}}:{{.State.Health.Status}}')" in
    true:healthy)
      docker exec "$web" ./node_modules/.bin/prisma migrate status
      test "$(sql "SELECT count(*) FROM \"Player\" WHERE id='upgrade-fixture'")" = 1
      echo "Web upgrade passed from $baseline to $candidate"
      exit 0 ;;
    true:starting) sleep 3 ;;
    *) break ;;
  esac
done
docker logs --tail 100 "$web" >&2
exit 1
