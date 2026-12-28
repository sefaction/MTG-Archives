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
  touch "$IMPORTS_DATA_PATH/already-node"
  chown 1000:1000 "$IMPORTS_DATA_PATH/already-node"
  npm run webhook:key:ensure
'
check=(docker run "${options[@]}" --user node "$image" node scripts/check-appdata-access.mjs)
if "${check[@]}"; then
  echo "Root-only storage must not pass the preflight" >&2
  exit 1
fi
# This helper lives outside the runner image. Pass it only to the isolated
# test container with the five newly created named volumes.
upgrade() {
  docker run -i "${options[@]}" --user root -e MTG_DISPOSABLE_APPDATA=1 \
    -e "STOP_AFTER_FIRST=${1:-0}" -e "FIXTURE_OPERATION=${2:-upgrade}" \
    -e "FIXTURE_ORIGINALS=${3:-}" "$image" node --input-type=module < tests/fixtures/appdata-upgrade.mjs
}
fixture_root() { docker run "${options[@]}" --user root "$image" sh -ec "$1"; }
key_identity() {
  fixture_root 'key="$BACKUP_DIR/.system-secrets/notification-webhook.key"
    stat -c "%i %a" "$key"
    sha256sum "$key"'
}
before=$(key_identity)
originals=$(upgrade 0 snapshot)
restore_owners() { upgrade 0 restore "$originals"; }
# A problem on a later mount must prevent even the first upload being touched.
fixture_root 'ln "$UPLOADS_DATA_PATH/fixture" "$UPLOADS_DATA_PATH/shared"'
if upgrade; then echo "Shared file accepted" >&2; exit 1; fi
fixture_root 'unlink "$UPLOADS_DATA_PATH/shared"
  ln -s /etc/passwd "$SCRYFALL_CONTAINER_DATA_PATH/link"'
if upgrade; then echo "Symbolic link accepted" >&2; exit 1; fi
fixture_root 'unlink "$SCRYFALL_CONTAINER_DATA_PATH/link"
  chmod 400 "$BACKUP_DIR/.system-secrets/notification-webhook.key"'
if upgrade; then echo "Unexpected key mode accepted" >&2; exit 1; fi
fixture_root 'chmod 600 "$BACKUP_DIR/.system-secrets/notification-webhook.key"
  test "$(stat -c %u "$UPLOADS_DATA_PATH/fixture")" = 0'
status=0
upgrade 1 || status=$?
test "$status" = 75
fixture_root 'test "$(stat -c %u "$UPLOADS_DATA_PATH/fixture")" = 1000
  test "$(stat -c %u "$BACKUP_DIR/.system-secrets/notification-webhook.key")" = 0'
changed=$(upgrade)
test "$changed" -gt 0
test "$(upgrade)" = 0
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
# Compare only in memory. Never print the generated fixture key or its digest.
test "$before" = "$(key_identity)"
test "$(upgrade)" = 0
# A replacement at the old path must block the entire rollback. Keep the
# original inode nearby so the test can recover without guessing its identity.
fixture_root 'mv "$UPLOADS_DATA_PATH/fixture" "$UPLOADS_DATA_PATH/saved"
  cp -p "$UPLOADS_DATA_PATH/saved" "$UPLOADS_DATA_PATH/fixture"'
if restore_owners; then echo "Replacement accepted" >&2; exit 1; fi
fixture_root 'test "$(stat -c %u "$BACKUP_DIR/.system-secrets/notification-webhook.key")" = 1000
  mv -f "$UPLOADS_DATA_PATH/saved" "$UPLOADS_DATA_PATH/fixture"'
test "$(restore_owners)" -eq "$((changed + 1))"
test "$(restore_owners)" = 0
fixture_root 'test "$(stat -c %u "$UPLOADS_DATA_PATH/fixture")" = 0
  test "$(stat -c %u "$BACKUP_DIR/.system-secrets/notification-webhook.key")" = 0
  test "$(stat -c %u "$IMPORTS_DATA_PATH/already-node")" = 1000
  for dir in /fixture/*; do test "$(stat -c %u "$dir/probe")" = 1000; done
  npm run webhook:key:ensure'
test "$before" = "$(key_identity)"
test "$(upgrade)" -eq "$((changed + 1))"
"${check[@]}"
test "$before" = "$(key_identity)"
echo "PASS: interrupted conversion resumed, rollback preserved mixed owners, new files and key, repeat upgrade verified"
