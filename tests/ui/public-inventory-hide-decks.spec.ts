import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type BrowserContext } from "@playwright/test";
import { getCardRequestDetail } from "../../lib/card-request-inbox";
import { createStoredSession } from "../../lib/auth-sessions";
import { prisma } from "../../lib/prisma";
import { seedPersonalizedInventory } from "../../scripts/verify-personalized-inventory";

// Run with MTG_PERSONALIZED_INVENTORY_TEST=1 against a disposable local public_inventory_* database.
test.skip(process.env.MTG_PERSONALIZED_INVENTORY_TEST !== "1", "Requires a disposable personalized inventory database.");
test.afterAll(() => prisma.$disconnect());

test("the owner's link consistently hides only physical deck copies", async ({ page, browser, baseURL }) => {
  test.setTimeout(150_000);
  const database = new URL(process.env.DATABASE_URL!);
  expect(database.hostname).toBe("127.0.0.1");
  expect(database.pathname).toMatch(/^\/public_inventory_/);
  expect(new URL(baseURL!).hostname).toBe("127.0.0.1");
  const tag = "decks-" + randomUUID().slice(0, 8);
  const visitor = await browser.newContext({ baseURL });
  const guest = await visitor.newPage();
  const login = async (context: BrowserContext, id: string) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id } });
    await context.addCookies([{ name: "mtg_inventory_session", value: await createStoredSession(prisma, user), url: baseURL! }]);
  };
  const get = async (client: APIRequestContext, path: string) => {
    const response = await client.get(path);
    expect(response.status(), path).toBe(200);
    return response.json();
  };
  try {
    const { username, other, empty } = await seedPersonalizedInventory(tag);
    const split = tag + "-card-0", planned = tag + "-card-1", deckOnly = tag + "-deck-only";
    const splitName = tag + " Card 00", plannedName = tag + " Card 01", deckOnlyName = tag + " DeckOnly";
    const path = "/public/inventory/" + username;
    const api = "/api" + path;
    const overrides = `owner=${other}&ownerId=${other}&public=0&hideDecks=0&publicInventoryHideDecks=0&leagueId=fake`;
    await prisma.card.create({ data: { id: deckOnly, name: deckOnlyName, scryfallId: deckOnly, setCode: "dck",
      setName: "DeckOnly", typeLine: "Merfolk", collectorNumber: "1", rarity: "rare" } });
    for (const [owner, visibility] of [[username, "PUBLIC"], [username, "PRIVATE"], [empty, "PUBLIC"]] as const) {
      const name = owner + "-" + visibility;
      await prisma.deck.create({ data: { id: name, ownerUserId: owner, name, visibility,
        deckLocation: { create: { id: name, ownerPlayerId: owner, name, normalizedName: name.toLowerCase(), kind: "DECK", visibility } },
        cards: { create: [{ cardId: planned, cardName: plannedName }, { cardId: deckOnly, cardName: deckOnlyName }] },
      } });
      const stock = (cardId: string, quantity: number) => prisma.inventoryItem.create({ data: {
        id: name + "-" + cardId, currentOwnerId: owner, locationId: name, condition: "NM", cardId, quantity,
      } });
      await stock(deckOnly, 1);
      if (owner === username) await stock(split, visibility === "PUBLIC" ? 3 : 90);
    }
    await prisma.user.update({ where: { id: empty }, data: { publicInventoryHideDecks: true } });
    await prisma.user.update({ where: { id: username }, data: { publicCardRequestsEnabled: true } });
    await prisma.wishlistItem.create({ data: { ownerUserId: username, cardId: deckOnly } });
    await prisma.trade.create({ data: { id: tag, proposerPlayerId: username, receiverPlayerId: other,
      lines: { create: { side: "PROPOSER", inventoryItemId: tag + "-shop-item-0", quantity: 1, snapshotJson: {} } },
    } });
    const physicalState = () => Promise.all([
      prisma.inventoryItem.findMany({ where: { currentOwnerId: username }, orderBy: { id: "asc" } }),
      prisma.wishlistItem.findMany({ where: { ownerUserId: username } }),
      prisma.tradeLine.findMany({ where: { tradeId: tag } }),
    ]);
    const before = await physicalState();
    await login(page.context(), username);
    const privateInventory = await get(page.request, "/api/inventory/list?displayMode=grouped");
    await guest.goto(path);
    await expect(guest.locator(".inventory-result-summary")).toContainText("14 results · 30 public copies");
    await guest.getByRole("button", { name: "Add " + deckOnlyName + " to your request" }).click();
    await expect(guest.getByRole("region", { name: "Your card request" })).toBeVisible();

    const sharing = page.getByRole("region", { name: "Public Inventory sharing", exact: true });
    const hide = sharing.getByRole("checkbox", { name: "Hide cards in decks from my personalized inventory page" });
    await page.goto("/settings#public-inventory-sharing");
    await expect(hide).not.toBeChecked();
    await hide.check();
    await sharing.getByRole("button", { name: "Save Inventory sharing" }).click();
    await expect(page.getByText("Inventory sharing saved.")).toBeVisible();
    await expect(hide).toBeChecked();
    await page.reload();
    await expect(hide).toBeChecked();
    expect((await prisma.user.findUniqueOrThrow({ where: { id: other } })).publicInventoryHideDecks).toBe(false);

    for (const width of [1366, 390]) {
      await guest.setViewportSize({ width, height: 844 });
      await guest.goto(path + "?" + overrides);
      await expect(guest.locator(".inventory-result-summary")).toContainText("13 results · 26 public copies");
      await expect(guest.locator(".inventory-results")).not.toContainText(deckOnlyName);
      await expect(guest.getByRole("region", { name: "Your card request" })).toHaveCount(0);
      await guest.getByRole("button", { name: splitName, exact: true }).first().click();
      const drawer = guest.getByRole("dialog", { name: splitName });
      await expect(drawer).toContainText("shop public shelf");
      await expect(drawer).not.toContainText(username + "-PUBLIC");
      await expect(drawer.getByRole("button", { name: "Add " + splitName + " to your request" })).toBeVisible();
    }
    for (const displayMode of ["exact", "grouped"]) {
      const list = api + "/list?" + overrides + "&pageSize=10&displayMode=" + displayMode;
      const first = await get(visitor.request, list);
      expect(first).toMatchObject({ totalMatchingCount: 13, totalPages: 2, hasNextPage: true });
      expect(first.rows).toHaveLength(10);
      expect(first.rows[0]).toMatchObject({ cardName: splitName, quantity: 2, sourceItemIds: [tag + "-shop-item-0"],
        drawerLocationBreakdown: [{ locationId: username + "-public", quantity: 2 }] });
      expect(first.rows[1]).toMatchObject({ cardName: plannedName, quantity: 2 });
      const last = await get(visitor.request, list + "&page=2");
      expect(last.rows).toHaveLength(3);
      expect(last.hasNextPage).toBe(false);
      expect(JSON.stringify([first, last])).not.toContain(deckOnlyName);
      expect((await get(visitor.request, list + "&locationId=" + username + "-PUBLIC")).rows).toEqual([]);
    }
    const send = (cardId: string, quantity: number, anyPrinting = false) => visitor.request.post(api + "/requests?" + overrides, {
      headers: { Origin: baseURL! }, data: { name: "Guest", startedAt: Date.now() - 5000, lines: [{ cardId, quantity, anyPrinting }] },
    });
    for (const anyPrinting of [false, true]) {
      const excess = await send(split, 3, anyPrinting);
      expect(excess.status()).toBe(409);
      expect((await excess.json()).issues).toMatchObject([{ available: 2 }]);
    }
    expect((await send(deckOnly, 1)).status()).toBe(409);
    expect((await send(split, 2)).status()).toBe(201);
    const request = await prisma.cardRequest.findFirstOrThrow({ where: { ownerUserId: username } });
    const currentLines = async () => (await getCardRequestDetail(prisma, { id: username, playerId: username }, request.id))?.lines;
    expect(await currentLines()).toMatchObject([{ quantity: 2, availableAtSubmit: 2, availableNow: 2 }]);
    for (const signedIn of [false, true]) {
      if (signedIn) await login(visitor, other);
      for (const [kind, q] of [["cardName", "DeckOnly"], ["set", "dck"], ["typeLine", "Merfolk"], ["cardName", "OtherExclusive"]]) {
        const result = await get(visitor.request, api + "/filter-suggestions?" + overrides + "&kind=" + kind + "&q=" + q);
        expect(result.suggestions).toEqual([]);
      }
      const names = await get(visitor.request, api + "/filter-suggestions?" + overrides + "&kind=cardName&q=" + tag);
      expect(names.suggestions).toHaveLength(13);
      const quick = await get(visitor.request, `/api/cards/search?searchScope=memberInventory&member=${username}&q=DeckOnly&${overrides}`);
      expect(quick.suggestions).toEqual([]);
      expect((await get(visitor.request, api + "/list?" + overrides)).rows[0].quantity).toBe(2);
      const none = await get(visitor.request, "/api/public/inventory/" + empty + "/list?" + overrides);
      expect(none).toMatchObject({ rows: [], totalMatchingCount: 0 });
    }
    await guest.goto("/public/inventory/" + empty);
    await expect(guest.getByText("No public inventory is available yet.")).toBeVisible();
    await guest.goto("/public/decks");
    await expect(guest.getByText(username + "-PUBLIC", { exact: true }).first()).toBeVisible();
    await expect(guest.getByText(username + "-PRIVATE", { exact: true })).toHaveCount(0);
    const general = await get(visitor.request, "/api/public/inventory/list?owner=" + username);
    expect(general.rows[0]).toMatchObject({ cardName: splitName, quantity: 5 });
    expect(await get(page.request, "/api/inventory/list?displayMode=grouped")).toEqual(privateInventory);
    expect(await physicalState()).toEqual(before);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/settings#public-inventory-sharing");
    await expect(hide).toBeChecked();
    const bounds = await sharing.boundingBox();
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
    await hide.uncheck();
    await sharing.getByRole("button", { name: "Save Inventory sharing" }).click();
    await expect(page.getByText("Inventory sharing saved.")).toBeVisible();
    await expect(hide).not.toBeChecked();
    expect((await get(visitor.request, api + "/list")).rows[0].quantity).toBe(5);
    expect(await currentLines()).toMatchObject([{ quantity: 2, availableAtSubmit: 2, availableNow: 5 }]);
  } finally {
    await visitor.close();
    const owned = { startsWith: tag + "-" };
    await prisma.trade.deleteMany({ where: { id: tag } });
    await prisma.inventoryAuditLog.deleteMany({ where: { changedByUserId: owned } });
    await prisma.inventoryItem.deleteMany({ where: { id: owned } });
    await prisma.inventoryLocation.deleteMany({ where: { id: owned } });
    await prisma.user.deleteMany({ where: { id: owned } });
    await prisma.player.deleteMany({ where: { id: owned } });
    await prisma.card.deleteMany({ where: { id: owned } });
  }
});
