import assert from "node:assert/strict";
import test from "node:test";
import { parsePrimer, primerSpans } from "../lib/primer-text";

test("a primer reads headings, lists, quotes and paragraphs", () => {
  const blocks = parsePrimer("# Game *plan*\r\nDraw cards.\nWin.\n\n- one\n- two\n1. first\n\n> a note\n---\n#not a heading");
  assert.deepEqual(blocks.map((block) => block.kind), ["heading", "paragraph", "list", "list", "quote", "rule", "paragraph"]);
  assert.equal(blocks[0].kind === "heading" && blocks[0].text, "Game plan");
  assert.equal(blocks[1].kind === "paragraph" && blocks[1].lines.length, 2);
  assert.equal(blocks[2].kind === "list" && blocks[2].items.length, 2);
});

test("cards, links and emphasis are found inside a line", () => {
  assert.deepEqual(primerSpans("Play **[[Sol Ring]]** *fast*. See https://example.com/a."), [
    { kind: "text", text: "Play " },
    { kind: "bold", spans: [{ kind: "card", name: "Sol Ring" }] },
    { kind: "text", text: " " },
    { kind: "italic", spans: [{ kind: "text", text: "fast" }] },
    { kind: "text", text: ". See " },
    { kind: "link", href: "https://example.com/a", text: "https://example.com/a" },
    { kind: "text", text: "." },
  ]);
  assert.deepEqual(primerSpans("[guide](https://example.com)"), [{ kind: "link", href: "https://example.com", text: "guide" }]);
});

test("HTML and unsafe addresses stay plain text", () => {
  for (const text of ["<script>alert(1)</script>", "[x](javascript:alert(1))", "2 * 3 * 4", "[[ ]]"])
    assert.equal(primerSpans(text).every((span) => span.kind === "text"), true, text);
});

test("a long line of loose marks stays quick", () => {
  const start = performance.now();
  for (const mark of ["*", "**a ", "[", "[[a", "https://"]) parsePrimer(mark.repeat(50_000 / mark.length));
  assert.ok(performance.now() - start < 2000);
});
