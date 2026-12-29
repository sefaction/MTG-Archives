import { expect, test, type BrowserContext } from "@playwright/test";
import { PrismaClient, type User } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { createStoredSession } from "../../lib/auth-sessions";

test.skip(process.env.MTG_REVIEW_REGRESSIONS !== "1", "Requires the disposable review database.");
const base = "http://127.0.0.1:13665";
const db = new PrismaClient();
const tag = randomUUID();
const cardName = "Fixture Lotus " + tag;
const instant = "2026-09-21T00:30:00.000Z";
const twin = "Twin box " + tag;
let admin: User, member: User, unlinked: User;
let memberDeck: string, emptyDeck: string, memberCard: string, adminCard: string, editing: string;

async function account(label: string, role: "ADMIN" | "PLAYER", linked = true) {
  const name = label + "-" + tag;
  const player = linked ? await db.player.create({ data: { name, displayName: name } }) : null;
  return db.user.create({ data: { username: name, displayName: name, passwordHash: randomUUID(), playerId: player?.id, role } });
}

async function signIn(context: BrowserContext, user: User) {
  await context.addCookies([{ name: "mtg_inventory_session", value: await createStoredSession(db, user), url: base }]);
  if (user.role === "ADMIN") await context.addCookies([{ name: "mtg_admin_mode", value: "1", url: base }]);
}

test.beforeAll(async ({ baseURL }) => {
  expect(baseURL).toBe(base);
  const url = new URL(process.env.DATABASE_URL!);
  expect(url.hostname).toBe("127.0.0.1");
  expect(url.pathname).toBe("/review_regressions_1278");
  admin = await account("Admin", "ADMIN");
  member = await account("Member", "PLAYER");
  unlinked = await account("Unlinked", "PLAYER", false);
  memberDeck = (await db.deck.create({ data: { ownerUserId: member.id, name: "Member deck" } })).id;
  emptyDeck = (await db.deck.create({ data: { ownerUserId: unlinked.id, name: "Empty deck" } })).id;
  const oracleId = randomUUID();
  for (const [user, setCode] of [[admin, "adm"], [member, "mem"]] as const) {
    const location = await db.inventoryLocation.create({ data: { ownerPlayerId: user.playerId!, name: twin, normalizedName: twin.toLowerCase() } });
    const card = await db.card.create({ data: {
      name: cardName, scryfallId: randomUUID(), oracleId, typeLine: "Artifact", setCode, collectorNumber: "1", rarity: "common",
    } });
    await db.inventoryItem.create({ data: { currentOwnerId: user.playerId!, originalOpenerId: user.playerId!, cardId: card.id,
      quantity: 1, locationId: location.id, notes: user.username, condition: "NM", language: "EN", sourceType: "MANUAL" } });
    if (user.id === admin.id) adminCard = card.id;
    else memberCard = card.id;
  }
  editing = (await db.inventoryLocation.create({ data: { ownerPlayerId: member.playerId!, name: "Editing", normalizedName: "editing", description: "Before edit" } })).id;
  await db.notification.create({ data: { recipientUserId: member.id, category: "system", type: "fixture",
    title: "Time zone boundary", createdAt: new Date(instant) } });
});

test.afterAll(async () => { await db.$disconnect(); });
test.beforeEach(() => { test.setTimeout(150_000); });

test("browser headers and login routing apply to signed-out and signed-in visits", async ({ context, page }) => {
  function protectedPage(headers: Record<string, string>) {
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("same-origin");
  }
  protectedPage((await page.goto("/login"))!.headers());
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await signIn(context, member);
  await page.setViewportSize({ width: 390, height: 844 });
  protectedPage((await page.goto("/login?next=%2Finventory"))!.headers());
  await expect(page).toHaveURL(base + "/inventory");
  for (const next of ["//elsewhere.example", "/login"]) {
    await page.goto("/login?next=" + encodeURIComponent(next));
    await expect(page).toHaveURL(base + "/dashboard");
  }
  await signIn(context, admin);
  protectedPage((await page.goto("/admin"))!.headers());
});

test("admin import resolves the deck owner's printing and personal import resolves the admin's", async ({ context }) => {
  await signIn(context, admin);
  for (const [deckId, expected] of [[memberDeck, memberCard], ["", adminCard]]) {
    const response = await context.request.post(base + "/api/decks/import/resolve", { headers: { origin: base },
      data: { deckId, text: "1 " + cardName, policy: "owned-only" } });
    expect(response.status()).toBe(200);
    const result = await response.json();
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toMatchObject({ selectedCardId: expected, ownedQuantity: 1 });
  }
});

test("Admin Backups flags unreadable webhooks without exposing destinations", async ({ context, page }) => {
  await signIn(context, admin);
  const endpoint = await db.notificationWebhookEndpoint.create({ data: {
    userId: member.id, name: "Private " + tag, urlHint: "Private destination " + tag,
    urlEncrypted: "Missing credential " + tag, enabled: false,
  } });
  try {
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/admin/backups");
      await expect(page.getByRole("alert").filter({ hasText: "cannot be decrypted" })).toBeVisible();
      await expect(page.locator("body")).not.toContainText(endpoint.urlHint);
      await expect(page.locator("body")).not.toContainText(endpoint.urlEncrypted);
    }
  } finally { await db.notificationWebhookEndpoint.delete({ where: { id: endpoint.id } }); }
  await page.reload();
  await expect(page.getByRole("heading", { name: "Backups", exact: true })).toBeVisible();
  await expect(page.getByText(/cannot be decrypted/)).toHaveCount(0);
});

test("builder keeps deck actions visible and a collapsed card filter clearable", async ({ context, page }) => {
  await signIn(context, member);
  for (const width of [1366, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/decks/" + memberDeck);
    const tools = page.locator(".deck-builder-tools");
    const paste = tools.getByRole("link", { name: "Paste decklist", exact: true });
    const download = tools.getByRole("link", { name: "Export list", exact: true });
    await expect(paste).toHaveAttribute("href", `/decks/${memberDeck}/import`);
    await expect(download).toHaveAttribute("href", `/api/decks/${memberDeck}/export`);
    await expect(tools.getByRole("button", { name: "Edit list", exact: true })).toBeVisible();
    await expect(tools.getByRole("button", { name: "Manage deck", exact: true })).toBeVisible();
    const quickAdd = page.getByRole("form", { name: "Quick add" });
    await expect(quickAdd).toBeVisible();
    for (const action of [paste, download]) {
      const box = (await action.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual((await quickAdd.boundingBox())!.y);
    }
    const toolbar = page.getByRole("form", { name: "Filter deck cards" });
    const toggle = toolbar.getByRole("button", { name: /^Filters/ });
    await expect(toolbar.getByRole("searchbox", { name: "Search deck cards" })).toBeVisible();
    await toggle.click();
    await toolbar.getByRole("combobox", { name: "Filter card type" }).selectOption("Artifact");
    await expect(toggle).toContainText("Filters (1)");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(page).toHaveURL(/cardType=Artifact/);
    await toolbar.getByRole("button", { name: "Clear card filters" }).click();
    await expect(page).not.toHaveURL(/cardType=/);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  }
});

test("unlinked member deletes their empty deck", async ({ context, page }) => {
  await signIn(context, unlinked);
  await page.goto("/decks/" + emptyDeck);
  await page.getByRole("button", { name: "Manage deck", exact: true }).click();
  await page.getByRole("menuitem", { name: "Delete deck…" }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#safe-delete").getByRole("button", { name: "Delete deck", exact: true }).click();
  await expect.poll(() => db.deck.count({ where: { id: emptyDeck } })).toBe(0);
  expect(await db.deck.count({ where: { id: memberDeck } })).toBe(1);
});

test("admin creates a missing default and reviews stock changes before merging", async ({ context, page }) => {
  const user = await account("Storage", "PLAYER");
  const ownerPlayerId = user.playerId!;
  const prior = await db.inventoryLocation.create({ data: {
    ownerPlayerId, name: "Previous default", normalizedName: "previous default", type: "Unassigned",
  } });
  const card = await db.card.create({ data: {
    name: "Storage fixture " + tag, scryfallId: randomUUID(), oracleId: randomUUID(), typeLine: "Artifact",
    setCode: "tst", collectorNumber: "1", rarity: "common",
  } });
  const stock = { currentOwnerId: ownerPlayerId, cardId: card.id, quantity: 2, condition: "NM" };
  const lot = await db.inventoryItem.create({ data: { ...stock, locationId: prior.id, locationSection: "A3" } });
  await signIn(context, admin);
  await page.goto("/locations?review=defaults");
  const create = page.getByRole("form", { name: "Create default for " + user.displayName });
  await create.getByRole("checkbox").check();
  await create.getByRole("button").click();
  const where = { ownerPlayerId, normalizedName: "unassigned" };
  await expect.poll(() => db.inventoryLocation.count({ where })).toBe(1);
  const current = await db.inventoryLocation.findFirstOrThrow({ where });
  await page.reload();
  const merge = page.getByRole("form", { name: "Merge " + prior.name });
  await merge.getByRole("checkbox").check();
  await db.inventoryItem.update({ where: { id: lot.id }, data: { quantity: 3 } });
  await merge.getByRole("button").click();
  await expect(merge.getByRole("alert")).toContainText("Storage changed");
  await page.reload();
  await merge.getByRole("checkbox").check();
  await merge.getByRole("button").click();
  await expect.poll(() => db.inventoryLocation.count({ where: { id: prior.id, active: false } })).toBe(1);
  expect(await db.inventoryItem.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({
    currentOwnerId: ownerPlayerId, quantity: 3, locationId: current.id, locationSection: "A3",
  });

  const box = await db.inventoryLocation.create({ data: { ownerPlayerId, name: "Box", normalizedName: "box" } });
  const retired = await db.inventoryLocation.create({ data: {
    ownerPlayerId, name: "Retired", normalizedName: "retired", active: false, parentLocationId: box.id,
  } });
  await db.inventoryItem.create({ data: { ...stock, locationId: retired.id } });
  await context.clearCookies();
  await signIn(context, user);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/locations?review=defaults&selected=" + box.id + "&edit=" + box.id);
  await expect(page.getByRole("region", { name: "Unassigned review" })).toHaveCount(0);
  const edit = page.getByRole("form", { name: "Edit location" });
  await edit.getByLabel("New location type").fill("Vault");
  await edit.getByRole("radio", { name: /Use the new type/ }).check();
  await edit.getByRole("button", { name: "Save location", exact: true }).click();
  await expect.poll(async () => (await db.inventoryLocation.findUniqueOrThrow({ where: { id: box.id } })).storageLayout)
    .toEqual({ capacity: null, sections: Array.from({ length: 6 }, (_, i) => ({ name: "Sect " + i, capacity: 85 })) });
  await page.goto("/inventory?locationId=" + retired.id);
  await expect(page.getByRole("link", { name: /Remove Location: Box.*Retired.*Inactive/ }).first()).toBeVisible();
});

test("failed location rename retains submitted values and preserves the saved location", async ({ context, page }) => {
  await signIn(context, member);
  await page.goto("/locations?selected=" + editing + "&edit=" + editing);
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Save location", exact: true }) });
  const name = form.getByLabel("Name", { exact: true });
  const description = form.getByLabel("Description", { exact: true });
  await name.fill(twin);
  await description.fill("Unsaved description");
  await form.getByRole("button", { name: "Save location", exact: true }).click();
  await expect(page.getByText(/already exists at this level/).first()).toBeVisible();
  await expect(name).toHaveValue(twin);
  await expect(description).toHaveValue("Unsaved description");
  expect(await db.inventoryLocation.findUniqueOrThrow({ where: { id: editing } })).toMatchObject({ name: "Editing", description: "Before edit" });
});

test("A mixed trade can replace an unavailable box and admins can only force eligible trades", async ({ context, page }) => {
  const first = await account("First", "PLAYER");
  const second = await account("Second", "PLAYER");
  const proposerPlayerId = first.playerId!, receiverPlayerId = second.playerId!;
  const replacement = await db.inventoryLocation.create({ data: { ownerPlayerId: proposerPlayerId, name: "New box", normalizedName: "new box" } });
  // A saved box that became unusable pauses the trade; no saved box would mean Trade received (#1401).
  const retired = await db.inventoryLocation.create({ data: { ownerPlayerId: proposerPlayerId, name: "Old box", normalizedName: "old box", active: false } });
  const trade = await db.trade.create({ data: { proposerPlayerId, receiverPlayerId, status: "PARTIALLY_COMMITTED",
    proposerCommittedAt: new Date(), proposerDestinationLocationId: retired.id, lines: { create: { side: "RECEIVER", snapshotJson: { name: "Loose" } } },
    deckBundles: { create: { side: "PROPOSER", snapshotDigest: "a".repeat(64),
      snapshotJson: { deck: { id: tag, name: "Offer", format: "CASUAL" }, cards: [], stock: [] } } } } });
  await signIn(context, first);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/trades?view=active");
  await expect(page.getByText("Choose a receiving location", { exact: true })).toBeVisible();
  await expect(page.getByText(/Exchange paused/)).toBeVisible();
  await page.locator("select[name=destinationLocationId]").selectOption(replacement.id);
  await page.getByRole("button", { name: "Update receiving location" }).click();
  await expect.poll(async () => (await db.trade.findUniqueOrThrow({ where: { id: trade.id } })).proposerDestinationLocationId).toBe(replacement.id);
  await page.reload();
  await expect(page.getByText(/Exchange paused/)).toHaveCount(0);
  const ordinary = await db.trade.create({ data: { proposerPlayerId, receiverPlayerId } });
  await signIn(context, admin);
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.goto("/trades?view=active&focusTrade=" + ordinary.id);
  const force = (id: string) => page.locator('form').filter({ has: page.locator('input[name=tradeId][value="' + id + '"]') })
    .getByRole("button", { name: "Force complete", includeHidden: true });
  await expect(force(ordinary.id)).toHaveCount(0);
  await expect(force(trade.id)).toHaveCount(0);
  await db.trade.update({ where: { id: ordinary.id }, data: { status: "ACCEPTED_PENDING_EXCHANGE" } });
  await page.reload();
  await expect(force(ordinary.id)).toBeVisible();
  await force(ordinary.id).locator("..").getByLabel("Force complete reason").fill("test");
  page.once("dialog", (dialog) => dialog.accept());
  await force(ordinary.id).click();
  await expect(page.getByText("One or more traded cards are no longer available.")).toBeVisible();
  expect(await db.tradeEvent.count({ where: { tradeId: ordinary.id, eventType: "admin_force_complete" } })).toBe(0);
});

test("admin move destination picker distinguishes identically named boxes by owner", async ({ context, page }) => {
  await signIn(context, admin);
  await page.goto("/inventory");
  await page.getByRole("button", { name: "Select all matching filters" }).click();
  await page.getByRole("button", { name: /Move cards/ }).click();
  const picker = page.getByTestId("storage-destination");
  await picker.getByLabel("Only destinations with free space").uncheck();
  await picker.getByRole("combobox").fill(twin);
  for (const user of [admin, member]) {
    await expect(picker.getByRole("option").filter({ hasText: twin }).filter({ hasText: user.displayName })).toBeVisible();
  }
});

test("Inventory selection waits until the page can respond", async ({ context, page }) => {
  await signIn(context, admin);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\.js(\?|$)/, async (route) => { await held; await route.continue(); });
  await page.goto("/inventory", { waitUntil: "commit" });
  const selectAll = page.getByRole("button", { name: "Select all matching filters" });
  await expect(selectAll).toBeDisabled({ timeout: 60_000 });
  await expect(page.getByRole("checkbox", { name: /^Select .*Fixture Lotus/ }).first()).toBeDisabled();
  release();
  await selectAll.click();
  await expect(page.getByRole("button", { name: /Move cards/ })).toBeVisible();
});

test("notification hydrates to each viewer's local calendar day for the same instant", async ({ browser }) => {
  for (const [timezoneId, date] of [["America/Chicago", "9/20/2026"], ["Asia/Tokyo", "9/21/2026"]]) {
    const context = await browser.newContext({ baseURL: base, locale: "en-US", timezoneId });
    try {
      await signIn(context, member);
      const initial = await context.request.get(base + "/notifications");
      expect(await initial.text()).toMatch(new RegExp('<time[^>]*datetime="' + instant.replaceAll(".", "\\.") +
        '"[^>]*>Sep 21, 2026 00:30:00 UTC</time>', "i"));
      const page = await context.newPage();
      if (timezoneId === "Asia/Tokyo") await page.setViewportSize({ width: 390, height: 844 });
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", msg => { if (msg.type() === "error" && /hydrat/i.test(msg.text())) errors.push(msg.text()); });
      await page.goto("/notifications");
      const expected = await page.evaluate(value => new Date(value).toLocaleString(), instant);
      expect(expected).toContain(date);
      await expect(page.locator('time[datetime="' + instant + '"]')).toHaveText(expected);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  }
});

test("member CSV export fetches bounded pages and delivers each scoped row exactly once", async ({ context }) => {
  await signIn(context, member);
  const prefix = "csv-" + tag + "-";
  await db.card.update({ where: { id: memberCard }, data: { oracleText: "+2: Draw a card." } });
  const notes = Array.from({ length: 513 }, (_, index) => prefix + index.toString().padStart(3, "0"));
  await db.inventoryItem.createMany({ data: notes.map(note => ({ currentOwnerId: member.playerId!,
    originalOpenerId: member.playerId!, cardId: memberCard, notes: note, condition: "NM", language: "EN", sourceType: "MANUAL" as const, quantity: 1 })) });
  const response = await context.request.get(base + "/api/inventory/export?format=full");
  expect(response.status()).toBe(200);
  const buffer = await response.body();
  // Next streams this response without a length since 15.5.31; the rows below prove it is complete.
  const length = response.headers()["content-length"];
  if (length !== undefined) expect(Number(length)).toBe(buffer.length);
  const csv = buffer.toString("utf8");
  expect(csv.match(new RegExp(prefix + "\\d{3}", "g"))?.sort()).toEqual(notes);
  expect(csv).toContain(member.username);
  expect(csv).toContain("+2: Draw a card.");
  expect(csv).not.toContain("'+2: Draw a card.");
  expect(csv).not.toContain(admin.username);
  // The hosted job checks this export's FETCH statements in its disposable database log.
});

test("Wishlist matches all reasons in both directions without exposing private stock or wishes", async ({ context, page }) => {
  const seeker = await account("Seeker", "PLAYER");
  const supplier = await account("Supplier", "PLAYER");
  const ownerUserId = seeker.id;
  const currentOwnerId = supplier.playerId!;
  const name = "Match Lotus " + tag;
  const oracleId = randomUUID();
  const card = await db.card.create({ data: { name, oracleId, scryfallId: randomUUID(), typeLine: "Artifact",
    setCode: "abc", collectorNumber: "3", rarity: "rare" } });
  const cardId = card.id;
  await db.wishlistItem.create({ data: { ownerUserId, cardId, quantity: 2, desiredFinish: "Foil", notes: "Hidden note" } });
  await db.tradeWishlistItem.create({ data: { ownerUserId, cardId, targetOwnerPlayerId: currentOwnerId } });
  await db.collectorWishlistItem.create({ data: { ownerUserId, cardName: name, setCode: "abc",
    mode: "variants", targetKey: card.scryfallId + ":foil", preferredFinish: "foil" } });
  const deck = await db.deck.create({ data: { ownerUserId, name: "Hidden deck", visibility: "PRIVATE",
    cards: { create: { cardId, cardName: name, oracleId, quantity: 3 } } } });
  const built = await db.deck.create({ data: { ownerUserId: supplier.id, name: "Built" } });
  const location = await db.inventoryLocation.create({ data: { ownerPlayerId: currentOwnerId, deckId: built.id,
    name: "Deck box", normalizedName: "deck box", kind: "DECK", visibility: "PUBLIC" } });
  const stock = { currentOwnerId, cardId, condition: "NM", foilStatus: "FOIL" as const, foil: true };
  await db.user.update({ where: { id: supplier.id }, data: { inventoryDefaultVisibility: "PUBLIC" } });
  const privateBox = await db.inventoryLocation.create({ data: { ownerPlayerId: currentOwnerId,
    name: "Hidden box", normalizedName: "hidden box", visibility: "PRIVATE" } });
  await db.inventoryItem.create({ data: { ...stock, quantity: 5, locationId: privateBox.id } });
  await db.inventoryItem.create({ data: { ...stock, quantity: 7, locationId: location.id } });
  const loose = await db.inventoryItem.create({ data: { ...stock, quantity: 3 } });
  await db.trade.create({ data: { proposerPlayerId: currentOwnerId, receiverPlayerId: seeker.playerId!,
    lines: { create: { inventoryItemId: loose.id, side: "PROPOSER", quantity: 1, snapshotJson: {} } } } });

  await signIn(context, seeker);
  await page.goto("/wishlist?reason=matches");
  const matches = page.getByRole("region", { name: "Matching cards" });
  await expect(page.getByText(/^1 match from 1 member/)).toBeVisible();
  const exportHref = await page.getByRole("link", { name: "Export filtered CSV" }).getAttribute("href");
  const csv = await (await page.request.get(exportHref!)).text();
  expect(csv).toContain("Member,Available,Wanted For,Requested");
  expect(csv).toContain(name + ",ABC,3,foil," + supplier.displayName + ",2,");
  await page.getByRole("button", { name: "Table View", exact: true }).click();
  await matches.getByLabel(/^Actions for /).first().click();
  // The open member wish targets this supplier, so the row offers a trade instead of a second request.
  await expect(matches.getByText("Already requested from " + supplier.displayName)).toBeVisible();
  await expect(matches.getByRole("link", { name: "Start a trade with " + supplier.displayName }))
    .toHaveAttribute("href", /receiverId=.+&requestedInventoryItemId=/);
  for (const text of [supplier.displayName, "2 available", "Manual wishes × 2", "Deck needs × 3", "From members × 1", "Set Completion × 1"]) {
    await expect(matches).toContainText(text);
  }
  await db.inventoryItem.update({ where: { id: loose.id }, data: { quantity: 1 } });
  await page.reload();
  await expect(page.getByText(/No other member has/)).toBeVisible();
  const spare = await db.inventoryItem.create({ data: { currentOwnerId, cardId, condition: "NM", quantity: 1 } });
  await page.reload();
  await expect(matches).toContainText("1 available");
  await expect(matches).not.toContainText(/Manual wishes|Set Completion/);
  await db.inventoryItem.update({ where: { id: spare.id }, data: { locationId: location.id } });
  await page.reload();
  await expect(page.getByText(/No other member has/)).toBeVisible();

  await signIn(context, supplier);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/wishlist?reason=matches");
  await page.getByRole("link", { name: "Cards others want" }).click();
  await expect(matches).toContainText("5 available");
  await expect(matches).toContainText(seeker.username);
  await expect(matches).toContainText("From members");
  await expect(matches).not.toContainText(/Manual wishes|Deck needs|Set Completion/);
  await db.user.update({ where: { id: seeker.id }, data: { publicWishlistCategories: ["manual", "decks", "sets"] } });
  await page.reload();
  await expect(matches).toContainText("Manual wishes × 2");
  await expect(matches).toContainText("Set Completion × 1");
  await expect(matches).not.toContainText(/Deck needs|Hidden note|Hidden deck/);
  await db.deck.update({ where: { id: deck.id }, data: { visibility: "PUBLIC" } });
  await db.wishlistItem.create({ data: { ownerUserId: unlinked.id, cardId, quantity: 4 } });
  await db.user.update({ where: { id: unlinked.id }, data: { publicWishlistCategories: ["manual"] } });
  await page.reload();
  await expect(matches).toContainText("Deck needs × 3");
  await expect(matches).toContainText(unlinked.username);
  await expect(matches).toContainText("Manual wishes × 4");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
});

test("Matches subtracts the requester's spare copies once across decks in both directions", async ({ context, page }) => {
  const seeker = await account("Builder", "PLAYER");
  const supplier = await account("Trader", "PLAYER");
  const ownerUserId = seeker.id;
  const currentOwnerId = seeker.playerId!;
  const name = "Shortage Lotus " + tag;
  const oracleId = randomUUID();
  const printing = { name, oracleId, typeLine: "Artifact", collectorNumber: "2", rarity: "rare" };
  const card = await db.card.create({ data: { ...printing, setCode: "one", scryfallId: randomUUID() } });
  const alternate = await db.card.create({ data: { ...printing, setCode: "two", scryfallId: randomUUID() } });
  const cardId = card.id;
  await db.user.update({ where: { id: ownerUserId }, data: { publicWishlistCategories: ["manual", "decks"] } });
  await db.user.update({ where: { id: supplier.id }, data: { inventoryDefaultVisibility: "PUBLIC" } });
  const spare = await db.inventoryItem.create({ data: { currentOwnerId: supplier.playerId!, cardId, condition: "NM", quantity: 5 } });
  const first = await db.deck.create({ data: { ownerUserId, name: "First", visibility: "PUBLIC",
    cards: { create: { cardId, cardName: name, oracleId, quantity: 3 } } } });
  await db.deck.create({ data: { ownerUserId, name: "Second", visibility: "PUBLIC",
    cards: { create: { cardId: alternate.id, cardName: name, oracleId, quantity: 2 } } } });
  const box = await db.inventoryLocation.create({ data: { ownerPlayerId: currentOwnerId, deckId: first.id,
    name: "First deck", normalizedName: "first deck", kind: "DECK" } });
  const stock = { currentOwnerId, condition: "NM", quantity: 1 };
  await db.inventoryItem.create({ data: { ...stock, cardId, locationId: box.id } });
  await db.inventoryItem.create({ data: { ...stock, cardId } });
  const stack = await db.inventoryItem.create({ data: { ...stock, cardId: alternate.id, quantity: 3 } });
  const trade = await db.trade.create({ data: { proposerPlayerId: currentOwnerId, receiverPlayerId: supplier.playerId!,
    lines: { create: { inventoryItemId: stack.id, side: "PROPOSER", quantity: 1, snapshotJson: {} } } } });

  // Five slots, one committed, three free and one reserved. Both members see one missing.
  const matches = page.getByRole("region", { name: "Matching cards" });
  await signIn(context, seeker);
  await page.goto("/wishlist?reason=matches");
  await expect(matches).toContainText("Deck needs × 1");
  await expect(matches).toContainText("5 available");
  await expect(page.getByRole("button", { name: "Request every deck shortage (1 copy from 1 member)" })).toBeVisible();
  // The trade desk shows the same match for this partner and adds the shortage in one click.
  await page.goto("/trades?receiverId=" + supplier.playerId);
  const alsoWanted = page.getByRole("region", { name: "Also on your Wishlist" });
  await expect(alsoWanted).toContainText(name);
  await expect(alsoWanted).toContainText("Deck needs × 1");
  await alsoWanted.getByRole("button", { name: "Add all 1 to the trade" }).click();
  await expect(page.getByText("0 cards offered · 1 requested")).toBeVisible();
  // Several copies can arrive prefilled from a link, with quantities.
  await page.goto(`/trades?receiverId=${supplier.playerId}&request=${spare.id}:2`);
  await expect(page.getByText("0 cards offered · 2 requested")).toBeVisible();
  await expect(page.getByLabel("Qty").first()).toHaveValue("2");
  await signIn(context, supplier);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/wishlist?reason=matches&direction=have");
  await expect(matches).toContainText("Deck needs × 1");
  await db.trade.update({ where: { id: trade.id }, data: { status: "CANCELLED" } });
  await page.reload();
  await expect(page.getByText(/No shared wishes or direct requests/)).toBeVisible();
  await signIn(context, seeker);
  await page.goto("/wishlist?reason=matches");
  await expect(page.getByText(/No other member has/)).toBeVisible();
  await db.wishlistItem.create({ data: { ownerUserId, cardId, quantity: 2 } });
  await page.reload();
  await expect(matches).toContainText("Manual wishes × 2");
  await expect(matches).not.toContainText("Deck needs");
  // Request straight from Matches: a member wish for the supplier, never a stock move.
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Table View", exact: true }).click();
  await matches.getByLabel(/^Actions for /).first().click();
  await matches.getByRole("button", { name: "Request 2 from " + supplier.displayName }).click();
  await expect.poll(() => db.tradeWishlistItem.findFirst({ where: { ownerUserId, cardId, targetOwnerPlayerId: supplier.playerId!,
    status: "OPEN" }, select: { quantity: true } })).toEqual({ quantity: 2 });
  await page.reload();
  await matches.getByLabel(/^Actions for /).first().click();
  await expect(matches.getByText("Already requested from " + supplier.displayName)).toBeVisible();
});

test("hidden pricing ignores price predicates on public member pages and list requests", async ({ page }) => {
  const shop = await account("Shop", "PLAYER");
  await db.user.update({ where: { id: shop.id }, data: { inventoryDefaultVisibility: "PUBLIC", publicInventoryHidePricing: true } });
  for (const usd of ["1", "100"]) {
    const card = await db.card.create({ data: { name: "Privacy Lotus " + usd, scryfallId: randomUUID(), oracleId: randomUUID(),
      typeLine: "Artifact", setCode: "prv", collectorNumber: usd, rarity: "rare", prices: { usd } } });
    await db.inventoryItem.create({ data: { currentOwnerId: shop.playerId!, cardId: card.id, quantity: 1, condition: "NM" } });
  }
  const path = "/public/inventory/" + shop.username;
  const query = "?scryfallQuery=usd%3E50";
  const result = () => page.request.get("/api" + path + "/list" + query).then(response => response.json());
  expect((await result()).totalMatchingCount).toBe(2);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(path + query);
    await expect(page.locator("body")).toContainText(/Privacy Lotus 1(?!\d)/);
    await expect(page.locator("body")).toContainText("Privacy Lotus 100");
  }
  await db.user.update({ where: { id: shop.id }, data: { publicInventoryHidePricing: false } });
  expect((await result()).totalMatchingCount).toBe(1);
});

test("Matches handles 22,000 grouped set wishes and overlapping variants in both directions", async ({ context, page }) => {
  const seeker = await account("Collector", "PLAYER");
  const supplier = await account("Stockist", "PLAYER");
  await db.user.update({ where: { id: seeker.id }, data: { publicWishlistCategories: ["sets"] } });
  await db.user.update({ where: { id: supplier.id }, data: { inventoryDefaultVisibility: "PUBLIC" } });
  // Many unfilled targets, just two stocked cards. The old correlated scan
  // compared every grouped wish with the entire list inside the transaction.
  await db.$executeRaw`
    INSERT INTO "CollectorWishlistItem" (id, "ownerUserId", "cardName", "setCode", mode, "targetKey",
      "preferredFinish", "allowOtherFinishes", "updatedAt")
    SELECT ${seeker.id} || '-' || n, ${seeker.id}, 'Scale ' || n, 'tst', 'grouped', 'scale-' || n,
      'nonfoil', true, now() FROM generate_series(1, 22000) n`;
  for (const n of [21999, 22000]) {
    const card = await db.card.create({ data: { name: "Scale " + n, oracleId: "scale-" + n, scryfallId: randomUUID(),
      typeLine: "Artifact", setCode: "tst", collectorNumber: String(n), rarity: "rare" } });
    await db.inventoryItem.create({ data: { currentOwnerId: supplier.playerId!, cardId: card.id, quantity: 2, condition: "NM" } });
    if (n === 22000) {
      // Both the oracle group and a legacy name group yield to this exact wish.
      const common = { ownerUserId: seeker.id, cardName: card.name, setCode: "tst", preferredFinish: "nonfoil" };
      await db.collectorWishlistItem.createMany({ data: [
        { ...common, mode: "grouped", targetKey: "name:scale 22000" },
        { ...common, mode: "variants", targetKey: card.scryfallId + ":nonfoil" },
      ] });
    }
  }

  for (const [user, direction, width] of [[seeker, "want", 1280], [supplier, "have", 390]] as const) {
    await signIn(context, user);
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/wishlist?reason=matches" + (direction === "have" ? "&direction=have" : ""));
    await page.getByRole("button", { name: "Table View", exact: true }).click();
    const rows = page.getByRole("region", { name: "Matching cards" }).getByRole("row").filter({ hasText: "Scale " });
    await expect(rows).toHaveCount(2);
    for (const n of [21999, 22000]) {
      const row = rows.filter({ hasText: "Scale " + n });
      await expect(row).toContainText("Set Completion × 1");
      await expect(row).toContainText("2 available");
    }
  }
});

test("a card opens the same drawer from the Dashboard and a trade put-back row", async ({ context, page }) => {
  const owner = await account("Drawer", "PLAYER");
  const partner = await account("Drawer partner", "PLAYER");
  const card = await db.card.create({ data: { name: "Drawer Card " + tag, oracleId: randomUUID(), scryfallId: randomUUID(),
    typeLine: "Sorcery", setCode: "drw", collectorNumber: "7", rarity: "uncommon",
    oracleText: "Draw two cards for drawer " + tag + "." } });
  const item = await db.inventoryItem.create({ data: { currentOwnerId: owner.playerId!, cardId: card.id, quantity: 3, condition: "NM" } });
  await signIn(context, owner);

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Drawer Card " + tag, exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Drawer Card " + tag, exact: true });
  await expect(drawer.getByText("Draw two cards for drawer " + tag + ".")).toBeVisible();
  await expect(drawer.getByRole("region", { name: "Your collection" })).toContainText("3 copies owned");
  await drawer.getByRole("button", { name: "Close", exact: true }).click();
  await expect(drawer).toHaveCount(0);

  // The same drawer from a put-back row of a cancelled trade.
  const trade = await db.trade.create({ data: { proposerPlayerId: owner.playerId!, receiverPlayerId: partner.playerId!,
    status: "ACCEPTED_PENDING_EXCHANGE", acceptedAt: new Date(),
    lines: { create: [{ inventoryItemId: item.id, side: "PROPOSER", quantity: 1, position: 0, snapshotJson: {} }] } } });
  await page.goto(`/trades/${trade.id}/pull`);
  await page.getByLabel("Trade pull list", { exact: true }).getByRole("button", { name: "Mark pulled", exact: true }).click();
  await expect(page.getByText("1 of 1 copy pulled")).toBeVisible();
  await db.trade.update({ where: { id: trade.id }, data: { status: "CANCELLED" } });
  await page.goto("/trades/pull");
  await page.getByRole("region", { name: "Put back" }).getByRole("button", { name: "Drawer Card " + tag, exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Drawer Card " + tag, exact: true })
    .getByText("Draw two cards for drawer " + tag + ".")).toBeVisible();
});

test("cards pulled for a cancelled trade go back to the next open section, with notices", async ({ context, page }) => {
  const giver = await account("Putback", "PLAYER");
  const taker = await account("Putback taker", "PLAYER");
  const box = await db.inventoryLocation.create({ data: { ownerPlayerId: giver.playerId!, name: "Return box " + tag,
    normalizedName: "return box " + tag.toLowerCase(),
    storageLayout: { capacity: null, sections: [{ name: "Row 1", capacity: 2 }, { name: "Row 2", capacity: 5 }] } } });
  const card = await db.card.create({ data: { name: "Put Back " + tag, oracleId: randomUUID(), scryfallId: randomUUID(), typeLine: "Artifact",
    setCode: "pbk", collectorNumber: "1", rarity: "rare" } });
  const item = await db.inventoryItem.create({ data: { currentOwnerId: giver.playerId!, cardId: card.id, quantity: 2, condition: "NM",
    locationId: box.id, locationSection: "Row 1" } });
  const trade = await db.trade.create({ data: { proposerPlayerId: giver.playerId!, receiverPlayerId: taker.playerId!,
    status: "ACCEPTED_PENDING_EXCHANGE", acceptedAt: new Date(),
    lines: { create: [{ inventoryItemId: item.id, side: "PROPOSER", quantity: 2, position: 0, snapshotJson: {} }] } } });

  await signIn(context, giver);
  await page.goto(`/trades/${trade.id}/pull`);
  await page.getByLabel("Trade pull list", { exact: true }).getByRole("button", { name: "Mark pulled", exact: true }).click();
  await expect(page.getByText("2 of 2 copies pulled")).toBeVisible();
  // While the cards were out, Row 1 filled up, and then the trade was cancelled.
  await db.inventoryItem.create({ data: { currentOwnerId: giver.playerId!, cardId: card.id, quantity: 2, condition: "LP",
    locationId: box.id, locationSection: "Row 1" } });
  await db.trade.update({ where: { id: trade.id }, data: { status: "CANCELLED" } });

  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: "2 cards to put back from ended trades" })).toBeVisible();
  await page.goto("/trades?view=active");
  await page.getByRole("link", { name: "2 cards to put back from ended trades" }).click();
  const section = page.getByRole("region", { name: "Put back" });
  await expect(section).toContainText("Put Back " + tag);
  await expect(section).toContainText("Return box " + tag + " / Row 2");
  await expect(section).toContainText("another section of the same box");
  // The personal connector and this page share the ordered placement plan.
  // Check the same alternative on both layouts before returning any copies.
  const putBack = section.getByRole("button", { name: "Put back here" });
  await expect(putBack).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(section).toContainText("Return box " + tag + " / Row 2");
  await expect(section).toContainText("another section of the same box");
  await expect(putBack).toBeVisible();
  await putBack.click();
  await expect(page.getByRole("region", { name: "Put back" })).toHaveCount(0);
  await expect.poll(() => db.inventoryItem.count({ where: { locationId: box.id, locationSection: "Row 2", quantity: 2 } })).toBe(1);
  expect((await db.inventoryItem.aggregate({ where: { locationId: box.id, locationSection: "Row 1" }, _sum: { quantity: true } }))._sum.quantity).toBe(2);
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: /to put back from ended trades/ })).toHaveCount(0);
});

test("accepted trades get a pull list in storage order with saved progress", async ({ context, page }) => {
  const giver = await account("Giver", "PLAYER");
  const taker = await account("Taker", "PLAYER");
  const box = await db.inventoryLocation.create({ data: { ownerPlayerId: giver.playerId!, name: "Pull box " + tag,
    normalizedName: "pull box " + tag.toLowerCase() } });
  const lines = [];
  for (const [index, name] of ["Pull Beta " + tag, "Pull Alpha " + tag].entries()) {
    const card = await db.card.create({ data: { name, oracleId: randomUUID(), scryfallId: randomUUID(), typeLine: "Artifact",
      setCode: "pul", collectorNumber: String(index + 1), rarity: "rare" } });
    const item = await db.inventoryItem.create({ data: { currentOwnerId: giver.playerId!, cardId: card.id, quantity: 3,
      condition: "NM", locationId: box.id } });
    lines.push({ inventoryItemId: item.id, side: "PROPOSER" as const, quantity: 2, position: index, snapshotJson: {} });
  }
  const trade = await db.trade.create({ data: { proposerPlayerId: giver.playerId!, receiverPlayerId: taker.playerId!,
    status: "ACCEPTED_PENDING_EXCHANGE", acceptedAt: new Date(), lines: { create: lines } }, include: { lines: true } });

  await signIn(context, giver);
  await page.goto("/trades?view=active&focusTrade=" + trade.id);
  await expect(page.getByRole("link", { name: "Pull cards for all accepted trades" })).toBeVisible();
  await page.getByRole("link", { name: "Pull my cards for this trade" }).click();
  await expect(page.getByRole("heading", { name: "Pull cards for your trade with " + taker.displayName })).toBeVisible();
  const list = page.getByLabel("Trade pull list", { exact: true });
  await expect(list).toContainText("Pull box " + tag);
  await expect(page.getByText("0 of 4 copies pulled")).toBeVisible();
  // Card Hunt's exclusions do not apply to the fixed copies of a trade.
  await expect(list.getByText("Locations and exclusions")).toHaveCount(0);
  await list.getByRole("button", { name: "Mark pulled", exact: true }).first().click();
  await expect(page.getByText("2 of 4 copies pulled")).toBeVisible();
  await expect.poll(() => db.tradePullProgress.count({ where: { tradeLine: { tradeId: trade.id } } })).toBe(1);
  await page.reload();
  await expect(page.getByText("2 of 4 copies pulled")).toBeVisible();
  // The pulled copies moved to Trade outgoing; the row keeps its original spot and the exchange is not confirmed.
  await expect(list).toContainText("In Trade outgoing for " + taker.displayName);
  expect((await db.trade.findUniqueOrThrow({ where: { id: trade.id } })).status).toBe("ACCEPTED_PENDING_EXCHANGE");
  expect(await db.inventoryItem.count({ where: { currentOwnerId: giver.playerId!, locationId: box.id, quantity: 3 } })).toBe(1);
  expect(await db.inventoryItem.count({ where: { currentOwnerId: giver.playerId!, locationId: box.id, quantity: 1 } })).toBe(1);
  expect(await db.inventoryItem.count({ where: { currentOwnerId: giver.playerId!, quantity: 2,
    location: { kind: "TRADE_OUTGOING" } } })).toBe(1);
  // Unmarking puts them back into their stack.
  await list.getByRole("button", { name: "Unmark pulled", exact: true }).first().click();
  await expect(page.getByText("0 of 4 copies pulled")).toBeVisible();
  await expect.poll(() => db.inventoryItem.count({ where: { currentOwnerId: giver.playerId!, locationId: box.id, quantity: 3 } })).toBe(2);
  await list.getByRole("button", { name: "Mark pulled", exact: true }).first().click();
  await expect(page.getByText("2 of 4 copies pulled")).toBeVisible();

  await page.goto("/trades/pull");
  await expect(page.getByRole("list", { name: "Accepted trades" })).toContainText("With " + taker.displayName + " · 4 cards");

  // The receiver gives nothing here and cannot see or mark the giver's copies.
  await signIn(context, taker);
  await page.goto(`/trades/${trade.id}/pull`);
  await expect(page.getByText("You are not giving any single cards in this trade.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(context, giver);
  await page.goto(`/trades/${trade.id}/pull`);
  await expect(page.getByText("2 of 4 copies pulled")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBeTruthy();
});

// Use the same lot/printing distribution as inventory-browse-scale. The
// database and origin are restricted by beforeAll. Only this account grows.
test("grouped price navigation shows current finish totals at both collection sizes", async ({ context, page }) => {
  // Loading 100,000 lots alone has taken 80 to 165 seconds in CI. Page loads
  // keep their own 60-second limits below.
  test.setTimeout(360_000);
  const owner = await account("Price-scale", "PLAYER");
  const id = owner.playerId!;
  await signIn(context, owner);
  const path = "/inventory?displayMode=grouped&sort=priceUsd&finish=nonfoil&pageSize=50";
  const summary = page.locator(".inventory-result-summary");
  // Only Exact printings has selection checkboxes. Time the grouped
  // navigation through window load and a visible card plus current totals.
  const first = page.locator(".inventory-results").getByRole("button", { name: /^Scale card / }).first();
  let previous = 0;
  try {
    for (const lots of [10_000, 100_000]) {
      const loading = Date.now();
      await db.$executeRaw`INSERT INTO "Card" (id, name, "setCode", "collectorNumber", rarity, "typeLine", prices)
        SELECT ${id} || n, 'Scale card ' || ((n+1)/2), 'tst', n::text, 'common', 'Artifact',
          jsonb_build_object('usd', (1+n%101)::text)
        FROM generate_series(${previous/4+1}::int, ${lots/4}::int) n`;
      await db.$executeRaw`INSERT INTO "InventoryItem" (id, "cardId", "currentOwnerId", quantity, condition, "updatedAt")
        SELECT ${id} || n, ${id} || ((n-1)/4+1), ${id}, 1+n%2, 'NM', now()
        FROM generate_series(${previous+1}::int, ${lots}::int) n`;
      // One single-copy foil lot must stay outside the filter on every read.
      if (!previous) await db.inventoryItem.update({ where: { id: id + 2 }, data: { foilStatus: "FOIL" } });
      previous = lots;
      console.log("Test data", lots, "lots loaded in ms", Date.now() - loading);
      const copies = lots * 1.5;
      const expected = (lots / 8).toLocaleString("en-US") + " results · " +
        (copies - 1).toLocaleString("en-US") + " physical copies";
      for (const pass of ["after stock change", "repeat"]) {
        await page.goto(path, { waitUntil: "load", timeout: 60_000 });
        await expect(summary).toHaveText(expected, { timeout: 60_000 });
        await expect(first).toBeVisible();
        const ms = await page.evaluate(() => Math.round(performance.now()));
        console.log("Inventory Chromium", copies, "copies, grouped nonfoil price", pass, "ms through load and visible result", ms);
      }
    }
  } finally {
    await db.inventoryItem.deleteMany({ where: { currentOwnerId: id } });
    await db.card.deleteMany({ where: { id: { startsWith: id } } });
  }
});
