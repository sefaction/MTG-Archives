import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { APP_THEMES, normalizeAppTheme } from "../lib/themes";
const schema = readFileSync("prisma/schema.prisma", "utf8");
const migration = readFileSync(
  "prisma/migrations/20260627120000_user_theme/migration.sql",
  "utf8",
);
const layout = readFileSync("app/layout.tsx", "utf8");
const settings = readFileSync("app/settings/page.tsx", "utf8");
const playerColors = readFileSync("lib/player-colors.ts", "utf8");
const globals = readFileSync("app/globals.css", "utf8");

test("two appearance options preserve legacy brightness on read", () => {
  assert.deepEqual(APP_THEMES.map((theme) => theme.label), ["Dark", "Light"]);
  for (const id of ["azorius", "selesnya", "lotus"]) assert.equal(normalizeAppTheme(id), "azorius");
  for (const id of ["izzet", "golgari", "rakdos", null, "unknown"]) assert.equal(normalizeAppTheme(id), "izzet");
});

test("user theme is persisted with a safe default", () => {
  assert.match(schema, /theme\s+String\s+@default\("golgari"\)/);
  assert.match(
    migration,
    /ADD COLUMN IF NOT EXISTS "theme" TEXT NOT NULL DEFAULT 'golgari'/,
  );
});

test("root layout applies the current user's normalized theme", () => {
  assert.match(layout, /getRenderUser/);
  assert.match(layout, /normalizeAppTheme\(user\?\.theme\)/);
  assert.match(layout, /<html lang="en" data-theme=\{theme\}>/);
});

test("settings page renders and saves per-user theme selection", () => {
  assert.match(settings, /APP_THEMES\.map/);
  assert.match(settings, /name="theme"/);
  assert.match(settings, /normalizeAppTheme\(fd\.get\("theme"\)\)/);
  assert.match(settings, /theme,/);
});

test("settings page renders and saves per-user identity color", () => {
  assert.match(playerColors, /DEFAULT_PLAYER_COLOR = "#64748b"/);
  assert.match(playerColors, /normalizePlayerColor/);
  assert.match(settings, /name="playerColor"/);
  assert.match(settings, /type="color"/);
  assert.match(settings, /normalizePlayerColor\(fd\.get\("playerColor"\)\)/);
  assert.match(settings, /tx\.player\.update/);
  assert.match(settings, /tx\.player\.update\(\{ where: \{ id: user\.player\.id \}, data: \{ color \}/);
});

test("settings are organized as a responsive account dashboard", () => {
  assert.match(settings, /aria-label="Settings sections"/);
  for (const id of [
    "appearance",
    "identity",
    "pricing",
    "notifications",
    "collection",
  ]) {
    assert.match(settings, new RegExp(`id="${id}"`));
  }
  assert.match(settings, /grid items-start gap-4 xl:grid-cols-2/);
  assert.match(settings, /xl:col-span-2/);
  assert.match(settings, /has-\[:checked\]:border-/);
  for (const section of ["appearance", "identity", "pricing", "notifications", "collection"]) {
    assert.ok(settings.includes(`<form action={savePreferences.bind(null, "${section}")}`));
  }
  assert.match(settings, /className=\{filterPrimaryButtonClass\}/);
});

test("global stylesheet exposes theme tokens for each app theme", () => {
  for (const { id } of APP_THEMES) {
    assert.match(globals, new RegExp(`data-theme="${id}"`));
  }
  assert.match(globals, /--app-bg:/);
  assert.match(globals, /--app-surface:/);
  assert.match(globals, /--app-accent:/);
  assert.match(globals, /\.app-panel/);
});
