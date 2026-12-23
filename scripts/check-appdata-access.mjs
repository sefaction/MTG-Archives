import { constants } from "node:fs";
import { access, lstat, opendir, readFile, realpath } from "node:fs/promises";
import { isAbsolute, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const roles = ["UPLOADS_DATA_PATH", "IMPORTS_DATA_PATH", "EXPORTS_DATA_PATH", "BACKUP_DIR", "SCRYFALL_CONTAINER_DATA_PATH"];

export function appdataRoots(env, mountinfo) {
  const mounts = mountinfo.trim().split("\n").map(line =>
    line.split(" ")[4].replace(/\\([0-7]{3})/g, (_, code) => String.fromCharCode(parseInt(code, 8))));
  const roots = roles.map(role => {
    const root = env[role];
    // webhookEncryptionKeyPath trims BACKUP_DIR. Never inspect a different mount.
    if (role === "BACKUP_DIR" && root && root.trim() !== root)
      throw new Error("BACKUP_DIR must not contain leading or trailing whitespace.");
    if (!root || !isAbsolute(root) || resolve(root) !== root || ["/", "/app", "/app/data"].includes(root)
      || !mounts.includes(root) || mounts.some(path => path.startsWith(root + sep))) {
      throw new Error(`${role} must be a dedicated mounted directory without nested mounts.`);
    }
    return { role, root };
  });
  if (new Set(roots.map(item => item.root)).size !== roots.length)
    throw new Error("Application mounts must be distinct.");
  return roots;
}

export async function checkTree(root, role) {
  const secrets = join(root, ".system-secrets");
  const key = join(secrets, "notification-webhook.key");
  // On an existing install, startup must reuse the key. A missing file would
  // cause webhook:key:ensure to create a replacement, even on a wrong mount.
  const required = new Map(role === "BACKUP_DIR" ? [[root, secrets], [secrets, key]] : []);
  function validEntry(path, info) {
    if (path === root) return info.isDirectory();
    if ((path === secrets || path === key) && info.uid !== process.getuid()) return false;
    if (role === "BACKUP_DIR" && path === secrets)
      return info.isDirectory() && (info.mode & 0o7777) === 0o700;
    if (role === "BACKUP_DIR" && path === key)
      return info.isFile() && info.nlink === 1 && info.size > 0 && (info.mode & 0o7777) === 0o600;
    return info.isDirectory() || info.isFile();
  }

  let checked = 0, blocked = 0;
  async function visit(path) {
    checked++;
    try {
      const info = await lstat(path);
      if (!validEntry(path, info)) {
        blocked++;
        return;
      }
      if (info.isFile()) {
        await access(path, constants.R_OK);
        return;
      }
      await access(path, constants.R_OK | constants.W_OK | constants.X_OK);
      // Discover required children during the walk, never through an unchecked parent.
      let missing = required.get(path);
      for await (const entry of await opendir(path)) {
        const child = join(path, entry.name);
        if (child === missing) missing = undefined;
        await visit(child);
      }
      if (missing) blocked++;
    } catch { blocked++; }
  }
  await visit(root);
  return { checked, blocked };
}

async function main() {
  if (process.platform !== "linux" || process.getuid() !== 1000 || process.getgid() !== 1000)
    throw new Error("Run inside the Linux web container as the node user (1000:1000).");
  const roots = appdataRoots(process.env, await readFile("/proc/self/mountinfo", "utf8"));
  for (const { role, root } of roots) {
    if (await realpath(root) !== root) throw new Error(`${role} must not contain symlinks.`);
    const { checked, blocked } = await checkTree(root, role);
    console.log(`${role} checked ${checked}, blocked ${blocked}`);
    if (blocked) process.exitCode = 1;
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(error => {
    console.error(error.code ? "Appdata check failed. Inspect mount permissions privately." : error.message);
    process.exitCode = 1;
  });
}
