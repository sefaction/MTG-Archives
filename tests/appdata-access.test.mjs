import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { appdataRoots, checkTree } from "../scripts/check-appdata-access.mjs";

test("the non-root preflight checks exact independent container mounts", { skip: process.platform !== "linux" }, () => {
  const env = { UPLOADS_DATA_PATH: "/mnt/u", IMPORTS_DATA_PATH: "/mnt/i", EXPORTS_DATA_PATH: "/mnt/e",
    BACKUP_DIR: "/app/backups", BACKUPS_DATA_PATH: "/mnt/host/backups", SCRYFALL_CONTAINER_DATA_PATH: "/app/data/scryfall" };
  const info = Object.values(env).map(root => "1 1 1:1 / " + root + " rw - ext4 mount rw").join("\n");
  const roots = appdataRoots(env, info);
  assert.equal(roots.length, 5);
  assert.equal(roots.some(({ root }) => root === env.BACKUPS_DATA_PATH), false);
  for (const bad of ["/", "/app", "/mnt/i", "/mnt/missing", "/mnt/../mnt/i"])
    assert.throws(() => appdataRoots({ ...env, EXPORTS_DATA_PATH: bad }, info));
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
  if (process.platform !== "win32") {
    await symlink(root, join(folder, "loop"));
    assert.deepEqual(await checkTree(root), { checked: 4, blocked: 1 });
  }
  assert.equal(await readFile(file, "utf8"), "unchanged");
});
