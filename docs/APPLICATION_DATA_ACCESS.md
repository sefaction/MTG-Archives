# Checking application storage for a non-root web container

The application image includes the `node` account with UID and GID 1000.
Older installations can have a root-only webhook key, private scan photos or
host-owned directories. Changing the image user before checking these paths
can prevent startup or interrupt workers.

This optional check leaves the runtime user and the
[normal stop, pull and start workflow](UNRAID_UPDATES.md) unchanged. It
checks an existing installation after its first web startup. A fresh
installation has no generated key yet.

## Check the installed project

Save the private installed Compose file, its private environment settings,
current image IDs and a separate recovery copy of the webhook key. Inspect
the resolved Compose project privately. Check the actual host directories
and corresponding container mounts for uploads, imports, exports, backups
and Scryfall. Keep the database, pricing database, Redis, recognition models
and any other applications outside these five mounts.

After installing a web image containing the check, run this command from the
installed project directory when the mounts are quiet. Check that every host
source already exists first, since Docker can create a missing bind source.

```sh
docker compose run --rm --no-deps --pull never --user node --entrypoint node web scripts/check-appdata-access.mjs
```

The check reads directory entries and permissions without opening personal
files or printing names. It verifies access as the actual container user,
requires five distinct directory mounts and rejects nested mounts and symbolic links.
The backup path inside the container is `BACKUP_DIR`. Its host source can
have a different name in `BACKUPS_DATA_PATH`.

The backup check requires `$BACKUP_DIR/.system-secrets` (mode `0700`) and
its existing `notification-webhook.key` (mode `0600`) to be owned by the
container's `node` user. The key must be a nonempty regular file with one
hard link. If it is missing, verify the mount and recover the original key
from protected storage before starting web. Startup can generate a new key
that cannot decrypt saved webhook destinations. The check never reads key
contents, so it cannot confirm key identity or validate decryption.

A blocked count or nonzero exit means the proposed identity is unqualified.
Check the affected role privately and arrange an attended permission review.
Do not recursively change ownership on a parent share or relax private key
permissions. Preserve the original owner, group, mode and ACL information
for rollback. Verify UID 1000 is appropriate for that host before assigning
access. In particular, a host account sharing that UID may gain access to
private material.

## Disposable upgrade rehearsal

The application mount CI job creates five temporary Docker volumes, an upload
and a private test key. It rejects shared files, symbolic links and unexpected
key permissions before changing ownership. It stops after the first change,
resumes with the original volumes, then verifies that the node account can
write in each mount. The key must retain its inode, mode and contents after
the ordinary key initialization step. A repeat run must change nothing.

The fixture also retains a small ownership record in memory. Before restoring
owners, it rejects a replacement at an original path. It then restores the
original root and node ownership, leaves new node-created files alone and
checks key reuse and a second upgrade. This only tests an unchanged set of
original objects on quiet disposable volumes.

This test assumes quiet Linux volumes containing only root and node files.
The test helper is supplied through standard input and is absent from the
runner image. It is not an installed upgrade command. Host identity mapping,
ACL preservation, installed rollback and concurrent service startup still need separate
qualification before changing the default runtime user.

## Verification boundaries

A passing result covers the inspected mounts at the time of the check.
Inspect additional custom backup paths, any worker-specific mounts and
storage quotas separately. For an authorized rollout, verify health,
migration logs, running identities, webhook key reuse, worker writes and a
backup on the intended installation. Retain the original image IDs and
permission records until the ordinary update has been verified. Separate
recognition and visual runtimes retain their own privilege separation.
