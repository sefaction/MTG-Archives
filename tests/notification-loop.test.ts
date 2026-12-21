import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import test from "node:test";
import { runNotificationLoop } from "../lib/notification-loop";

test("a stop during a tick finishes that tick without sleeping or starting another", async () => {
  const steps: string[] = [];
  // Exercise only this invocation's handler. The test runner owns other signals.
  const previous = new Set(process.listeners("SIGTERM"));
  await runNotificationLoop(async () => {
    steps.push("started");
    process.listeners("SIGTERM").find(listener => !previous.has(listener))!("SIGTERM");
    await Promise.resolve();
    steps.push("recorded");
  }, 60_000, false);
  assert.deepEqual(steps, ["started", "recorded"]);
  assert.deepEqual(new Set(process.listeners("SIGTERM")), previous);
});

test("SIGTERM wakes a worker during its 60 second interval", {
  skip: process.platform === "win32", timeout: 15_000,
}, async t => {
  const child = spawn(process.execPath, ["--import", "tsx", "--eval", `
    const { runNotificationLoop } = require("./lib/notification-loop.ts");
    runNotificationLoop(async () => { setImmediate(() => console.log("idle")); }, 60000, false);
  `], { stdio: ["ignore", "pipe", "inherit"] });
  t.after(() => { if (child.exitCode === null && !child.signalCode) child.kill("SIGKILL"); });
  const exited = once(child, "exit");
  const [idle] = await once(child.stdout, "data");
  assert.match(idle.toString(), /idle/);
  const start = Date.now();
  child.kill("SIGTERM");
  assert.deepEqual(await exited, [0, null]);
  assert.ok(Date.now() - start < 1000);
});
