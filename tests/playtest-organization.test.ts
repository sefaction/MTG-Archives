import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const sandbox = readFileSync("components/PlaytestSandbox.tsx", "utf8");
const advanced = readFileSync("components/PlaytestTools.tsx", "utf8");

test("playtest keeps frequent actions and advanced tools separately labeled", () => {
  assert.match(sandbox, /aria-label="Frequent playtest actions"/);
  assert.match(sandbox, /aria-label="Playtest controls"/);
  for (const menu of ["Library", "Battlefield", "Game"]) assert.match(sandbox, new RegExp(`<ToolbarMenu label="${menu}"`));
  for (const tool of ["Selection", "TopCards", "Layout", "Players", "Dice"]) {
    assert.match(advanced, new RegExp(`export function Playtest${tool}\\(`));
    assert.match(sandbox, new RegExp(`<Playtest${tool} `));
  }
});
