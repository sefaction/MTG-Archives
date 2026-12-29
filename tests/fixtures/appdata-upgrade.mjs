// Read through stdin in the isolated Docker fixture only. No production
// entrypoint imports this file. The test volumes have no concurrent writers.
import assert from "node:assert/strict";
import { constants } from "node:fs";
import { lstat, open, opendir, readFile, realpath } from "node:fs/promises";
import { join } from "node:path";
import { appdataRoots } from "./scripts/check-appdata-access.mjs";

assert.equal(process.platform, "linux");
assert.equal(process.getuid(), 0);
assert.equal(process.env.MTG_DISPOSABLE_APPDATA, "1");
const roots = appdataRoots(process.env, await readFile("/proc/self/mountinfo", "utf8"));
assert.deepEqual(roots.map(({ root }) => root), [
  "/fixture/uploads", "/fixture/imports", "/fixture/exports", "/fixture/backups", "/fixture/scryfall",
]);

const secrets = "/fixture/backups/.system-secrets";
const key = join(secrets, "notification-webhook.key");
const target = 1000;
const entries = new Map();
let foundKey = false;

function validate(path, stat, root) {
  const mode = stat.mode & 0o7777;
  assert(stat.isDirectory() || (stat.isFile() && stat.nlink === 1), "unexpected entry or shared file");
  assert(!root || stat.isDirectory(), "expected a directory mount");
  assert((stat.uid === 0 && stat.gid === 0) || (stat.uid === target && stat.gid === target), "unknown owner");
  assert((mode & 0o7000) === 0, "unexpected special bits");
  if (path === secrets) assert(stat.isDirectory() && mode === 0o700, "unsafe key directory");
  if (path === key) assert(stat.isFile() && mode === 0o600 && stat.size > 0, "unsafe key file");
}

// Complete all validation before changing any object. Visit children first,
// leaving the mount root owned by root until its contents have been handled.
async function collect(path, root = false) {
  const stat = await lstat(path);
  validate(path, stat, root);
  if (path === key) foundKey = true;
  if (stat.isDirectory()) {
    for await (const entry of await opendir(path)) await collect(join(path, entry.name));
  }
  entries.set(path, stat);
}
for (const { root } of roots) {
  assert.equal(await realpath(root), root);
  await collect(root, true);
}
assert(foundKey, "missing original key");

// The small ownership record belongs only to this fixture. Always walk the
// five mounted roots first. Never open a path supplied by the record.
const operation = process.env.FIXTURE_OPERATION ?? "upgrade";
const identity = stat => [stat.dev, stat.ino, stat.mode];
if (operation === "snapshot") {
  console.log(JSON.stringify([...entries].map(([path, stat]) =>
    [path, { file: identity(stat), owner: stat.uid }])));
  process.exit(0);
}
assert(["upgrade", "restore"].includes(operation));
const originals = operation === "restore" ? new Map(JSON.parse(process.env.FIXTURE_ORIGINALS)) : null;
if (originals) {
  assert(originals.has(key));
  for (const [path, original] of originals) {
    const current = entries.get(path);
    assert(current, "missing original file");
    assert([0, target].includes(original.owner));
    assert.deepEqual(identity(current), original.file, "original object changed");
  }
}

let changed = 0;
for (const [path, stat] of entries) {
  if (originals && !originals.has(path)) continue;
  const owner = originals ? originals.get(path).owner : target;
  if (stat.uid === owner) continue;
  const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const current = await handle.stat();
    validate(path, current, false);
    assert.deepEqual([current.dev, current.ino, current.mode, current.uid, current.gid],
      [stat.dev, stat.ino, stat.mode, stat.uid, stat.gid]);
    await handle.chown(owner, owner);
    const after = await handle.stat();
    assert.deepEqual([after.uid, after.gid, after.mode], [owner, owner, stat.mode]);
  } finally {
    await handle.close();
  }
  changed++;
  if (process.env.STOP_AFTER_FIRST === "1") process.exit(75);
}
console.log(changed);
