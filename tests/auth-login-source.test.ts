import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isAdminUser } from "../lib/auth-policy";

import { accountNames, publicNameInput, ACCOUNT_NAME_LIMIT } from "../lib/account-names";
import bcrypt from "bcryptjs";
import { loadServerActions } from "./helpers/server-actions";

test("login checks one password for unknown, disabled and active accounts", async () => {
  const stored = await bcrypt.hash("fixture password", 4);
  const failures = { ok: false, reason: "Invalid username/email or password." };
  const hashes: string[] = [];
  for (const user of [null, { isActive: false, passwordHash: stored }, { isActive: true, passwordHash: stored }]) {
    const { login } = loadServerActions("lib/auth.ts", {
      "./prisma": { prisma: { user: { findFirst: async () => user } } },
      bcryptjs: {
        default: {
          compare: async (password: string, hash: string) => {
            hashes.push(hash);
            assert.equal(password, "submitted password");
            // Even a successful dummy comparison must never create a session.
            return !user?.isActive;
          },
        },
      },
    }) as unknown as Pick<typeof import("../lib/auth"), "login">;
    assert.deepEqual(await login("identifier", "submitted password"), failures);
  }
  assert.equal(hashes.length, 3);
  assert.equal(bcrypt.getRounds(hashes[0]), 12);
  assert.deepEqual(hashes, [hashes[0], hashes[0], stored]);
  assert.notEqual(hashes[0], stored);
});

const authSource = readFileSync("lib/auth.ts", "utf8");

test("login treats username and email identifiers case-insensitively", () => {
  assert.match(
    authSource,
    /username:\s*\{\s*equals:\s*cleanIdentifier,\s*mode:\s*"insensitive"\s*\}/,
  );
  assert.match(
    authSource,
    /email:\s*\{\s*equals:\s*cleanIdentifier,\s*mode:\s*"insensitive"\s*\}/,
  );
});

test("only the stored role grants administrator access", () => {
  const legacy = { username: process.env.ADMIN_USERNAME || "admin", player: { isAdmin: true }, role: "PLAYER" as const };
  assert.equal(isAdminUser(legacy), false);
  assert.equal(isAdminUser({ ...legacy, role: "ADMIN" }), true);
  assert.equal(isAdminUser(null), false);
});

test("account names use trimmed fallback, bounded names and normalized email", () => {
  const input = { username: "  Jess  ", displayName: "  ", email: "  EXAMPLE@Example.org " };
  assert.deepEqual(accountNames(input), { value: { username: "Jess", displayName: "Jess", email: "example@example.org" } });
  assert.ok("error" in accountNames({ ...input, username: " " }));
  for (const field of ["username", "displayName"]) {
    assert.ok("value" in accountNames({ ...input, [field]: "a".repeat(ACCOUNT_NAME_LIMIT) }));
    assert.ok("error" in accountNames({ ...input, [field]: "a".repeat(ACCOUNT_NAME_LIMIT + 1) }));
  }
  assert.ok("error" in accountNames({ ...input, email: "a".repeat(255) }));
});

test("public display names stay unset until explicitly supplied", () => {
  assert.deepEqual(publicNameInput("  "), { value: null });
  assert.deepEqual(publicNameInput("  Public  "), { value: "Public" });
  assert.ok("error" in publicNameInput("n".repeat(ACCOUNT_NAME_LIMIT + 1)));
});
