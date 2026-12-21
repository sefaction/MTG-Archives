import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ViewerTime } from "../components/ViewerTime";

test("event instants show UTC before hydration and keep the machine-readable value", () => {
  const instant = "2026-09-21T00:30:01.567Z";
  for (const [format, label] of [
    ["datetime", "Sep 21, 2026 00:30:01 UTC"], ["date", "Sep 21, 2026 UTC"], ["time", "00:30:01 UTC"],
  ] as const) {
    const html = renderToStaticMarkup(createElement(ViewerTime, { value: new Date(instant), format }));
    assert.ok(html.includes(instant));
    assert.ok(html.includes(">" + label + "</time>"));
  }
  const offset = renderToStaticMarkup(createElement(ViewerTime, { value: "2026-09-20T19:30:01-05:00" }));
  assert.ok(offset.includes("Sep 21, 2026 00:30:01 UTC"));
});

test("calendar days and invalid dates do not acquire a clock or zone", () => {
  assert.match(renderToStaticMarkup(createElement(ViewerTime, { value: "2026-09-21" })), />2026-09-21<\/time>/);
  assert.equal(renderToStaticMarkup(createElement(ViewerTime, { value: "unknown" })), "unknown");
});
