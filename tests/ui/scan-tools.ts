import { expect, type Page } from "@playwright/test";

export async function openScanTools(page: Page, group: string, toolbar = "Scanning controls") {
  const bar = page.getByRole("region", { name: toolbar, exact: true });
  const button = bar.getByRole("button", { name: group, exact: true });
  if (await button.getAttribute("aria-expanded") !== "true") await button.click();
  return bar.getByRole("region", { name: group, exact: true });
}

export async function stopFixtureCapture(page: Page) {
  const panel = await openScanTools(page, "Capture");
  const stop = panel.getByRole("button", { name: "Stop capture", exact: true });
  await stop.click();
  await expect(stop).toBeHidden();
  await expect(panel).toBeVisible();
}

export async function openCardSelection(page: Page) {
  const panel = await openScanTools(page, "Inventory");
  const summary = panel.getByText("Choose specific cards instead", { exact: true });
  if (!(await summary.evaluate(element => element.closest("details")!.open))) await summary.click();
}
