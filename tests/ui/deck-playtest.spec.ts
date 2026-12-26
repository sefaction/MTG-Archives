import { expect, test } from "@playwright/test";

const username = process.env.UI_ADMIN_USERNAME || "admin";
const password = process.env.UI_ADMIN_PASSWORD || "admin123";
const deckName = "Playwright Playtest Deck";

async function logIn(page: import("@playwright/test").Page) {
  await page.goto("/");
  if (
    await page
      .getByRole("link", { name: /^log in$/i })
      .first()
      .isVisible()
  ) {
    await page.goto("/login");
  }
  if (await page.getByLabel(/username or email/i).isVisible()) {
    await page.getByLabel(/username or email/i).fill(username);
    await page.getByLabel(/^password$/i).fill(password);
    await page.getByRole("button", { name: /^log in$/i }).click();
    await page.waitForURL(/\/(dashboard|change-password)/);
  }
  if (page.url().includes("/change-password")) {
    await page.getByLabel(/current password/i).fill(password);
    await page.getByLabel(/^new password$/i).fill(password);
    await page.getByLabel(/confirm new password/i).fill(password);
    await page.getByRole("button", { name: /change password/i }).click();
    await page.waitForURL(/\/dashboard/);
  }
}

async function openOrCreatePrivateDeck(page: import("@playwright/test").Page) {
  await page.goto("/decks");
  const existing = page.getByRole("link", { name: deckName }).first();
  if (await existing.isVisible()) {
    await existing.click();
    await page.waitForURL(/\/decks\/[^/]+$/);
    return new URL(page.url()).pathname;
  }
  await page.getByText("New deck").click();
  await page.getByLabel("Deck name").fill(deckName);
  await page.getByLabel("Visibility").selectOption("PRIVATE");
  await page.getByRole("button", { name: "Create deck" }).click();
  await page.waitForURL(/\/decks\/[^/]+$/);
  return new URL(page.url()).pathname;
}

async function ensureMainboard(
  page: import("@playwright/test").Page,
  deckPath: string,
) {
  await page.goto(`${deckPath}/playtest`);
  await expect(page.getByRole("button", { name: "Game", exact: true })).toBeEnabled();
  // A deck with cards opens on its opening hand.
  if (await page.getByRole("region", { name: "Opening hand" }).isVisible()) return;

  await page.goto(deckPath);
  await page.getByRole("button", { name: "Edit list", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add exact printing…" }).click();
  const dialog = page.getByRole("dialog");
  const search = dialog.getByLabel("Search for a card or printing");
  await search.fill("Forest");
  const result = dialog.locator(".max-h-80 button").first();
  await expect(result).toBeVisible({ timeout: 15_000 });
  await result.click();
  await dialog.getByLabel("Quantity").fill("12");
  await dialog.getByRole("button", { name: "Add selected printing" }).click();
  await page.waitForLoadState("networkidle");
}

async function openPopulatedPlaytest(page: import("@playwright/test").Page) {
  await logIn(page);
  const deckPath = await openOrCreatePrivateDeck(page);
  await ensureMainboard(page, deckPath);
  await page.goto(`${deckPath}/playtest`);
  await page.getByRole("button", { name: /^Keep 7/ }).click();
  return deckPath;
}

test("manual playtest actions are reversible and never persist to the deck", async ({
  page,
}) => {
  const deckPath = await openPopulatedPlaytest(page);
  const writes: string[] = [];
  page.on("request", (request) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) {
      writes.push(`${request.method()} ${request.url()}`);
    }
  });

  await expect(page.getByRole("link", { name: "Playtest" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const library = page.getByRole("region", { name: "Library" });
  const initialLibraryCount = Number.parseInt(
    (await library.getByText(/\d+ cards/).textContent()) ?? "0",
    10,
  );
  expect(initialLibraryCount).toBeGreaterThanOrEqual(2);
  const hand = page.getByRole("region", { name: "Hand" });
  const battlefield = page.getByRole("region", { name: "Battlefield" });

  await expect(hand.locator("article")).toHaveCount(7);
  await hand.getByRole("button", { name: /^Play / }).first().click();
  await expect(battlefield.locator("article")).toHaveCount(1);

  const permanent = battlefield.locator("article").first();
  await permanent.getByRole("button", { name: /^Tap / }).click();
  await expect(permanent.getByRole("button", { name: /^Untap / })).toBeVisible();
  await permanent.click({ button: "right" });
  await page.getByRole("menuitem", { name: /Add counter/ }).click();
  await page.keyboard.press("Escape");
  await expect(permanent.getByLabel("1 counters")).toBeVisible();

  await page.getByRole("button", { name: "Game", exact: true }).click();
  await page.getByRole("menuitem", { name: "Draw each turn: on" }).click();
  await page.keyboard.press("n");
  await expect(page.getByText("Turn 2", { exact: true })).toBeVisible();
  await expect(permanent.getByRole("button", { name: /^Tap / })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(permanent.getByRole("button", { name: /^Untap / })).toBeVisible();
  await page.getByRole("button", { name: "Redo" }).click();

  const life = page.getByLabel("Life total");
  await page.getByRole("button", { name: "Lose 1 life" }).click();
  await expect(life).toHaveValue("19");
  await life.fill("15");
  await life.press("Enter");
  await expect(life).toHaveValue("15");

  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("menuitem", { name: "Search…" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Graveyard" })
    .first()
    .click();
  await expect(
    page.getByRole("region", { name: "Graveyard" }).locator("article"),
  ).toHaveCount(1);

  await page.keyboard.press("Escape");
  await page.reload();
  await expect(hand.locator("article")).toHaveCount(6);
  await expect(battlefield.locator("article")).toHaveCount(1);
  await expect(library).toContainText(`${initialLibraryCount - 1} cards`);
  await expect(
    page.getByText("Restored this device's saved playtest."),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Game", exact: true }).click();
  await page.getByRole("menuitem", { name: "Save or load…" }).click();
  await page.getByRole("button", { name: "Clear and start fresh" }).click();
  await expect(page.getByRole("region", { name: "Opening hand" })).toBeVisible();
  expect(writes).toEqual([]);

  await page.context().clearCookies();
  await page.goto(`${deckPath}/playtest`);
  await expect(page.getByText(/This page could not be found/i)).toBeVisible();
});

test("playtest controls and zones remain usable on a narrow touch layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPopulatedPlaytest(page);

  await expect(page.getByRole("region", { name: "Battlefield" })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Hand" }).locator("article"),
  ).toHaveCount(7);

  // The turn buttons stay on screen however far down the board is.
  await page.getByRole("region", { name: "Exile" }).scrollIntoViewIfNeeded();
  const turn = page.getByRole("group", { name: "Turn actions" }).getByRole("button", { name: "Next turn" });
  await expect(turn).toBeInViewport();
  await turn.click();
  await expect(page.getByRole("region", { name: "Hand" }).locator("article")).toHaveCount(8);

  const horizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(horizontalOverflow).toBe(false);
});

test("the full table takes dragged cards where they are dropped", async ({ page }) => {
  await openPopulatedPlaytest(page);
  await page.getByRole("button", { name: "Full table" }).click();
  const hand = page.getByRole("region", { name: "Hand" });
  const battlefield = page.getByRole("region", { name: "Battlefield" });
  const card = (await hand.locator("article").first().boundingBox())!;
  const board = (await battlefield.boundingBox())!;
  const target = { x: board.x + board.width / 2, y: board.y + board.height / 2 };
  await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 5 });
  await page.mouse.up();
  await expect(hand.locator("article")).toHaveCount(6);
  const landed = (await battlefield.locator("article").first().boundingBox())!;
  expect(Math.abs(landed.x + landed.width / 2 - target.x)).toBeLessThan(25);
  // Letting go is not also a click, which would have tapped it.
  await expect(battlefield.getByRole("button", { name: /^Tap / })).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Full table" })).toBeVisible();
});

test("creatures take counters and an effect that ends with the turn", async ({ page }) => {
  await openPopulatedPlaytest(page);
  await page.getByRole("button", { name: "Battlefield", exact: true }).click();
  await page.getByRole("menuitem", { name: "Tokens…" }).click();
  await page.getByLabel("Another token").fill("1/1 Soldier");
  await page.getByRole("button", { name: "Add token" }).click();
  await page.keyboard.press("Escape");
  const soldier = page.getByRole("region", { name: "Battlefield" }).locator("article").first();
  await expect(soldier.getByRole("button", { name: /is 1\/1/ })).toBeVisible();
  await soldier.hover();
  await soldier.getByRole("button", { name: "Add one +1/+1 to 1/1 Soldier" }).click();
  await expect(soldier.getByRole("button", { name: /is 2\/2/ })).toBeVisible();
  await page.getByRole("button", { name: "Battlefield", exact: true }).click();
  await page.getByRole("menuitem", { name: "All creatures…" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "+3/+3" }).click();
  await panel.getByRole("button", { name: "Trample" }).click();
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(soldier.getByRole("button", { name: /is 5\/5/ })).toBeVisible();
  await expect(soldier.getByText("Trample")).toBeVisible();
  await page.getByRole("button", { name: "Next turn" }).first().click();
  await expect(soldier.getByRole("button", { name: /is 2\/2/ })).toBeVisible();
  await expect(soldier.getByText("Trample")).toHaveCount(0);
});
