import { spawn } from "node:child_process";
import { constants } from "node:fs";
import { lstat, open, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

// On Linux the inherited descriptor shares the open file description with
// the parent. Its advisory lock lives until the parent closes the handle,
// including on container death. Never infer ownership from an expired timer.
async function tryLock(directory: string) {
  const handle = await open(directory, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try {
    const code = await new Promise<number | null>((resolve, reject) => {
      spawn("flock", ["-n", "3"], { stdio: ["ignore", "ignore", "ignore", handle.fd] })
        .once("error", reject).once("close", resolve);
    });
    if (code === 0) {
      const [held, current] = await Promise.all([handle.stat(), lstat(directory)]);
      if (held.dev === current.dev && held.ino === current.ino) return handle;
    } else if (code !== 1) {
      // The flock utility reports unsupported filesystems via its process
      // exit status, not a Node filesystem error. Never mark or reap them.
      throw Object.assign(new Error("Could not verify backup workspace ownership."), { code: "ENOLCK" });
    }
    await handle.close();
    return null;
  } catch (error) {
    await handle.close();
    throw error;
  }
}

const marker = ".backup-lock-v1";
export async function protectBackupWorkspace(directory: string) {
  if (process.platform !== "linux") return;
  let lock;
  try {
    lock = await tryLock(directory);
    if (!lock) throw new Error("New backup workspace is in use.");
    await writeFile(join(directory, marker), "", { flag: "wx", mode: 0o600 });
    return lock;
  } catch (error) {
    await lock?.close();
    // A share without locking support still permits a normal backup. Leave
    // its unmarked workspace outside automatic reclamation if interrupted.
    if (!["ENOENT", "ENOLCK", "EOPNOTSUPP"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
    console.warn("Backup workspace locking unavailable. Interrupted backups need manual cleanup.");
  }
}

export async function sweepBackupWorkspaces(root: string) {
  if (process.platform !== "linux") return;
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^\.creating-\d{8}-\d{6}$/.test(entry.name)) continue;
    const directory = join(root, entry.name);
    // A pre-upgrade producer, a fresh reservation or another platform may
    // not participate in the locking protocol. Preserve those directories.
    try {
      if (!(await lstat(join(directory, marker))).isFile()) continue;
      const lock = await tryLock(directory);
      if (!lock) continue;
      try {
        if ((await lstat(join(directory, marker))).isFile()) await rm(directory, { recursive: true });
      } finally { await lock.close(); }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        console.warn("Could not reclaim an interrupted backup workspace. Verify the backup share and its locks.");
      }
    }
  }
}
