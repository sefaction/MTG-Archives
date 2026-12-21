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

export async function checkTree(root) {
  let checked = 0, blocked = 0;
  async function visit(path) {
    checked++;
    try {
      const info = await lstat(path);
      if (info.isSymbolicLink() || !(info.isDirectory() || info.isFile())) {
        blocked++;
        return;
      }
      if (info.isFile()) {
        await access(path, constants.R_OK);
        if (path === join(root, ".system-secrets", "notification-webhook.key") && info.uid !== process.getuid()) blocked++;
        return;
      }
      await access(path, constants.R_OK | constants.W_OK | constants.X_OK);
      if (path === join(root, ".system-secrets") && info.uid !== process.getuid()) blocked++;
      for await (const entry of await opendir(path)) await visit(join(path, entry.name));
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
    const { checked, blocked } = await checkTree(root);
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
