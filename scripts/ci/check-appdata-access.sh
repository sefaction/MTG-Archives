#!/usr/bin/env bash
# GitHub-hosted disposable fixture. No host bind paths or live credentials.
set -euo pipefail
image=${1:?review web image required}
prefix="mtg-access-${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}"
volumes=()
cleanup() {
  for volume in "${volumes[@]}"; do docker volume rm "$volume" >/dev/null; done
}
trap cleanup EXIT
options=(--rm --network none -e BACKUPS_DATA_PATH=/host-only/external)
for item in UPLOADS_DATA_PATH:uploads IMPORTS_DATA_PATH:imports EXPORTS_DATA_PATH:exports BACKUP_DIR:backups SCRYFALL_CONTAINER_DATA_PATH:scryfall; do
  role=${item%:*}
  name=${item#*:}
  target="/fixture/$name"
  volume="$prefix-$name"
  if docker volume inspect "$volume" >/dev/null 2>&1; then exit 1; fi
  docker volume create "$volume"
  volumes+=("$volume")
  options+=(-v "$volume:$target" -e "$role=$target")
done

# Simulate an installation with a root-only webhook key and an old upload.
docker run "${options[@]}" --user root "$image" sh -ec '
  umask 077
  echo "existing" > "$UPLOADS_DATA_PATH/fixture"
  npm run webhook:key:ensure
'
check=(docker run "${options[@]}" --user node "$image" node scripts/check-appdata-access.mjs)
if "${check[@]}"; then
  echo "Root-only storage must not pass the preflight" >&2
  exit 1
fi
docker run "${options[@]}" --user root "$image" sh -ec 'chown -R node:node /fixture/*'
"${check[@]}"
docker run "${options[@]}" --user node "$image" sh -ec '
  test "$(id -u)" = 1000
  test ! -w /app
  test "$(cat "$UPLOADS_DATA_PATH/fixture")" = existing
  test ! -e "$BACKUPS_DATA_PATH"
  npm run webhook:key:ensure
  test "$(stat -c %a "$BACKUP_DIR/.system-secrets/notification-webhook.key")" = 600
  for dir in /fixture/*; do touch "$dir/probe"; done
'
