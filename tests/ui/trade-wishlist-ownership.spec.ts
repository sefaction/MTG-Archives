import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { createStoredSession } from "../../lib/auth-sessions";

for (const width of [1280, 390]) {
  test(`own-copy warning before and after wishlisting at ${width}px`, async ({
    page,
    context,
    baseURL,
    playwright,
  }) => {
    test.skip(
      process.env.MTG_TRADE_WISHLIST_UI !== "1",
      "Requires a disposable wishlist database",
    );
    test.setTimeout(150000);
    const url = new URL(process.env.DATABASE_URL!);
    expect(url.hostname).toBe("127.0.0.1");
    expect(["/acquisition_integrity", "/trade_owned_warning_review"]).toContain(
      url.pathname,
    );
    expect(baseURL).toBe("http://127.0.0.1:13665");

    const db = new PrismaClient();
    const name = "Wishlist test " + randomUUID();
    const viewer = randomUUID(),
      seller = randomUUID(),
      printing = randomUUID(),
      other = randomUUID();
    const anonymous = await playwright.request.newContext({ baseURL });
    try {
      for (const id of [viewer, seller]) {
        await db.player.create({ data: { id, name: id, displayName: id } });
        const user = await db.user.create({
          data: {
            id,
            username: id,
            displayName: id,
            playerId: id,
            passwordHash: randomUUID(),
          },
        });
        if (id === viewer) {
          await context.addCookies([
            {
              name: "mtg_inventory_session",
              value: await createStoredSession(db, user),
              url: baseURL!,
            },
          ]);
        }
        await db.inventoryLocation.create({
          data: {
            id,
            ownerPlayerId: id,
            name: "Box",
            normalizedName: "box",
            visibility: id === viewer ? "PRIVATE" : "PUBLIC",
          },
        });
      }
      for (const [id, set] of [
        [printing, "tst"],
        [other, "alt"],
      ]) {
        await db.card.create({
          data: {
            id,
            name,
            typeLine: "Artifact",
            setCode: set,
            collectorNumber: "1",
            rarity: "common",
          },
        });
      }
      const exactQuantity = width === 390 ? 0 : 2;
      for (const [owner, cardId, quantity] of [
        [seller, printing, 8],
        [viewer, other, 1],
        [viewer, printing, exactQuantity],
      ] as const) {
        if (quantity)
          await db.inventoryItem.create({
            data: {
              cardId,
              currentOwnerId: owner,
              locationId: owner,
              quantity,
              sourceType: "MANUAL",
              condition: "NM",
            },
          });
      }
      const warning = exactQuantity
        ? "You already own 3 copies of this card (2 of this printing)."
        : "You already own 1 copy of this card in another printing.";
      const query = "?cardName=" + encodeURIComponent(name);
      const listUrl = "/api/public/inventory/list" + query;
      const publicResponse = await anonymous.get(listUrl);
      expect(publicResponse.ok()).toBe(true);
      expect(JSON.stringify(await publicResponse.json())).not.toContain(
        "ownershipWarning",
      );
      const personalResponse = await page.request.get(listUrl);
      expect(JSON.stringify(await personalResponse.json())).toContain(warning);

      await page.setViewportSize({ width, height: 844 });
      // Hold Next's scripts while the server-rendered card is visible. A
      // fast click here used to succeed without ever opening the drawer.
      let release!: () => void;
      const scripts = new Promise<void>(resolve => { release = resolve; });
      const chunks = /\/_next\/static\/.*\.js(?:\?.*)?$/;
      await page.route(chunks, async route => {
        await scripts;
        await route.continue();
      });
      const card = page.locator(".inventory-results").getByRole("button", { name, exact: true });
      try {
        await page.goto("/public/inventory" + query, { waitUntil: "commit" });
        await expect(card).toBeVisible();
        await expect(card).toBeDisabled();
      } finally {
        // Unrouting here can also resume paused requests. Let each handler
        // continue once and keep the resolved gate for this test's page.
        release();
      }
      await expect(card).toBeEnabled();
      await card.click();
      const drawer = page.getByRole("dialog", { name, exact: true });
      await expect(drawer).toBeVisible();
      await expect(drawer.getByText(warning, { exact: true })).toBeVisible();
      await drawer.getByRole("button", { name: /Wishlist from/ }).click();
      await expect
        .poll(() =>
          db.tradeWishlistItem.count({
            where: { ownerUserId: viewer, cardId: printing },
          }),
        )
        .toBe(1);
      for (const href of [
        "/wishlist?reason=members",
        "/trades?view=wishlist",
      ]) {
        await page.goto(href);
        await expect(
          page.getByText(warning, { exact: true }).first(),
        ).toBeVisible();
      }
      await db.inventoryItem.deleteMany({ where: { currentOwnerId: viewer } });
      await page.reload();
      await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
      await expect(page.getByText(/You already own/)).toHaveCount(0);
    } finally {
      await anonymous.dispose();
      await db.tradeWishlistItem.deleteMany({ where: { ownerUserId: viewer } });
      await db.inventoryItem.deleteMany({
        where: { currentOwnerId: { in: [viewer, seller] } },
      });
      await db.inventoryLocation.deleteMany({
        where: { ownerPlayerId: { in: [viewer, seller] } },
      });
      await db.user.deleteMany({ where: { id: { in: [viewer, seller] } } });
      await db.player.deleteMany({ where: { id: { in: [viewer, seller] } } });
      await db.card.deleteMany({ where: { id: { in: [printing, other] } } });
      await db.$disconnect();
    }
  });
}
