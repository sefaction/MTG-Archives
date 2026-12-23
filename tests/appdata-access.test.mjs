import test from "node:test";
import assert from "node:assert/strict";
import { link, lstat, mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { appdataRoots, checkTree } from "../scripts/check-appdata-access.mjs";

test("the non-root preflight checks exact independent container mounts", { skip: process.platform === "win32" }, () => {
  const env = { UPLOADS_DATA_PATH: "/mnt/u", IMPORTS_DATA_PATH: "/mnt/i", EXPORTS_DATA_PATH: "/mnt/e",
    BACKUP_DIR: "/app/backups", BACKUPS_DATA_PATH: "/mnt/host/backups", SCRYFALL_CONTAINER_DATA_PATH: "/app/data/scryfall" };
  const info = Object.values(env).map(root => "1 1 1:1 / " + root + " rw - ext4 mount rw").join("\n");
  const roots = appdataRoots(env, info);
  assert.equal(roots.length, 5);
  assert.equal(roots.some(({ root }) => root === env.BACKUPS_DATA_PATH), false);
  for (const bad of ["/", "/app", "/mnt/i", "/mnt/missing", "/mnt/../mnt/i"])
    assert.throws(() => appdataRoots({ ...env, EXPORTS_DATA_PATH: bad }, info));
  const padded = info.replace("/app/backups ", "/app/backups\\040 ");
  assert.throws(() => appdataRoots({ ...env, BACKUP_DIR: "/app/backups " }, padded), /whitespace/);
  assert.throws(() => appdataRoots(env, info + "\n1 1 1:1 / /mnt/i/nested rw - ext4 mount rw"));
});

test("the preflight reports counts without changing files or following links", async t => {
  const root = await mkdtemp(join(tmpdir(), "mtg-access-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const folder = join(root, "sample");
  await mkdir(folder);
  const file = resolve(folder, "private");
  await writeFile(file, "unchanged");
  assert.deepEqual(await checkTree(root), { checked: 3, blocked: 0 });
  assert.deepEqual(await checkTree(file), { checked: 1, blocked: 1 });
  if (process.platform !== "win32") {
    await symlink(root, join(folder, "loop"));
    assert.deepEqual(await checkTree(root), { checked: 4, blocked: 1 });
  }
  assert.equal(await readFile(file, "utf8"), "unchanged");
});

test("only the installed backup mount requires the existing private webhook key", { skip: process.platform === "win32" }, async t => {
  const root = await mkdtemp(join(tmpdir(), "mtg-key-access-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const secrets = join(root, ".system-secrets");
  const key = join(secrets, "notification-webhook.key");
  const check = () => checkTree(root, "BACKUP_DIR");
  assert.deepEqual(await checkTree(root, "UPLOADS_DATA_PATH"), { checked: 1, blocked: 0 });
  assert.deepEqual(await check(), { checked: 1, blocked: 1 });
  await mkdir(secrets, { mode: 0o700 });
  assert.deepEqual(await check(), { checked: 2, blocked: 1 });
  await writeFile(key, "", { mode: 0o600 });
  assert.deepEqual(await check(), { checked: 3, blocked: 1 });

  const original = Buffer.alloc(32, 7).toString("base64") + "\n";
  await writeFile(key, original);
  const before = await lstat(key);
  assert.deepEqual(await check(), { checked: 3, blocked: 0 });
  assert.deepEqual(await check(), { checked: 3, blocked: 0 });
  assert.equal(await readFile(key, "utf8"), original);
  const after = await lstat(key);
  for (const field of ["ino", "uid", "gid", "mode", "ctimeMs"]) assert.equal(after[field], before[field]);

  // Simulate checking as a different UID without changing fixture ownership.
  t.mock.method(process, "getuid", () => before.uid + 1);
  assert.deepEqual(await check(), { checked: 2, blocked: 1 });
});

test("the backup check rejects substituted or shared key paths without following them", { skip: process.platform === "win32" }, async t => {
  const fixture = await mkdtemp(join(tmpdir(), "mtg-key-path-"));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  const root = join(fixture, "backup");
  const secrets = join(root, ".system-secrets");
  const key = join(secrets, "notification-webhook.key");
  const outside = join(fixture, "outside");
  const check = () => checkTree(root, "BACKUP_DIR");
  await mkdir(root);
  await writeFile(outside, "fixture", { mode: 0o600 });
  await writeFile(secrets, "wrong type", { mode: 0o600 });
  assert.deepEqual(await check(), { checked: 2, blocked: 1 });
  await rm(secrets);
  await mkdir(secrets, { mode: 0o700 });
  await mkdir(key, { mode: 0o700 });
  assert.deepEqual(await check(), { checked: 3, blocked: 1 });
  await rm(key, { recursive: true });
  await writeFile(key, "fixture", { mode: 0o400 });
  assert.deepEqual(await check(), { checked: 3, blocked: 1 });
  await rm(key);
  await symlink(outside, key);
  assert.deepEqual(await check(), { checked: 3, blocked: 1 });
  await rm(key);
  await link(outside, key);
  assert.deepEqual(await check(), { checked: 3, blocked: 1 });
  assert.equal(await readFile(outside, "utf8"), "fixture");
});
