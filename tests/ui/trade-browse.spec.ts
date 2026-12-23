import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { createStoredSession } from "../../lib/auth-sessions";

test.skip(process.env.MTG_TRADE_BROWSE_UI !== "1", "Requires a disposable Trades database");

for (const width of [1280, 390]) {
  test(`history and trade wishlist keep filters and ordering at ${width}px`, async ({ page, context, baseURL }) => {
    test.setTimeout(150_000);
    const url = new URL(process.env.DATABASE_URL!);
    expect(url.hostname).toBe("127.0.0.1");
    expect(url.pathname).toBe("/trades_1378");
    expect(new URL(baseURL!).hostname).toBe("127.0.0.1");

    const db = new PrismaClient();
    const people = [randomUUID(), randomUUID(), randomUUID()];
    const [me, partner, other] = people;
    const cards = Array.from({ length: 13 }, () => randomUUID());
    const trades = Array.from({ length: 3 }, () => randomUUID());
    try {
      for (const [index, id] of people.entries()) {
        const displayName = ["Me", "Partner", "Other"][index];
        await db.player.create({ data: { id, name: id, displayName } });
        const user = await db.user.create({ data: {
          id, username: id, displayName, playerId: id, passwordHash: randomUUID(),
        } });
        if (id === me) await context.addCookies([{
          name: "mtg_inventory_session", value: await createStoredSession(db, user), url: baseURL!,
        }]);
      }
      await db.trade.createMany({ data: trades.map((id, i) => ({
        id, proposerPlayerId: i === 2 ? other : me, receiverPlayerId: partner,
        status: i === 0 ? "CANCELED" as const : "CANCELLED" as const, message: "Archived request",
        proposedAt: new Date(2026, 1, i + 1),
      })) });
      await db.card.createMany({ data: cards.map((id, i) => ({
        id, scryfallId: randomUUID(), name: "Wish " + String(i).padStart(2, "0"),
        setCode: "tst", typeLine: "Artifact", collectorNumber: String(i), rarity: i === 0 ? "mythic" : "rare",
        oracleText: i === 1 ? "Draw a card." : null,
      })) });
      await db.tradeWishlistItem.createMany({ data: cards.map((cardId, i) => ({
        cardId, ownerUserId: i === 12 ? other : i === 11 ? partner : me,
        targetOwnerPlayerId: i === 11 ? me : partner, quantity: i + 1,
      })) });

      await page.setViewportSize({ width, height: 844 });
      await page.goto("/trades?view=history&historyStatus=CANCELED&historyQ=Archived&page=9&pageSize=10");
      const history = page.locator("details[data-trade-id]");
      await expect(history).toHaveCount(2);
      await expect(history.first()).toHaveAttribute("data-trade-id", trades[1]);
      await page.getByRole("button", { name: "Reverse sort direction" }).click();
      await expect(history.first()).toHaveAttribute("data-trade-id", trades[0]);
      await expect(page).not.toHaveURL(/[?&]page=/);
      const csv = await page.request.get((await page.getByRole("link", { name: "Export filtered CSV" }).getAttribute("href"))!);
      expect((await csv.text()).trim().split("\n").slice(1).map(line => line.split(",")[0])).toEqual(trades.slice(0, 2));
      await page.getByRole("link", { name: "Remove Status: Cancelled" }).click();
      await expect(page.getByLabel("Search trade history")).toHaveValue("Archived");
      await expect(page.getByLabel("History status")).toHaveValue("");
      await page.getByLabel("History status").selectOption("COMPLETED");
      await page.getByRole("button", { name: "Filter history" }).click();
      await expect(page.getByText(/No matching trade history/)).toBeVisible();
      await page.getByRole("link", { name: "Clear filters", exact: true }).click();
      await expect(history).toHaveCount(2);
      await expect(page).toHaveURL(/sortDir=asc/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);

      await page.goto("/trades?view=wishlist&rarity=mythic&rarity=rare&sort=cardName&sortDir=asc&pageSize=10");
      const paging = page.getByRole("navigation", { name: "Trade wishlist pagination" });
      await expect(paging).toContainText("1–10 of 12");
      const rows = page.locator(".inventory-results article");
      await expect(rows.first()).toContainText("Wish 00");
      await paging.getByRole("link", { name: "Next" }).click();
      await expect(paging).toContainText("11–12 of 12");
      await expect(rows.last()).toContainText("Wish 11");
      await page.getByRole("combobox", { name: "Sort cards by" }).selectOption("quantity");
      await expect(page).toHaveURL(/sort=quantity/);
      await expect(paging).toContainText("1–10 of 12");
      await page.getByRole("button", { name: "Reverse sort direction" }).click();
      await expect(rows.first()).toContainText("Wish 10");
      await page.getByRole("link", { name: "Remove Rarity: Mythic" }).click();
      await expect(paging).toContainText("1–10 of 11");
      await expect(page).toHaveURL(/rarity=rare/);
      await page.getByRole("button", { name: /Filters —/ }).click();
      await page.getByLabel("Oracle text").fill("Draw a card");
      await page.getByRole("button", { name: "Apply filters" }).click();
      await expect(paging).toContainText("1–1 of 1");
      await expect(rows.first()).toContainText("Wish 01");
      await expect(page).toHaveURL(/sort=quantity/);
      await expect(page).toHaveURL(/sortDir=desc/);
      await page.getByRole("link", { name: "Remove Oracle: Draw a card" }).click();
      await expect(paging).toContainText("1–10 of 11");
      await page.getByLabel("Quick card name search").fill("Wish 12");
      await page.getByRole("button", { name: "Search", exact: true }).click();
      await expect(paging).toContainText("0–0 of 0");
      await page.getByRole("link", { name: "Remove Name: Wish 12" }).click();
      await expect(paging).toContainText("1–10 of 11");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    } finally {
      await db.trade.deleteMany({ where: { id: { in: trades } } });
      await db.tradeWishlistItem.deleteMany({ where: { ownerUserId: { in: people } } });
      await db.inventoryLocation.deleteMany({ where: { ownerPlayerId: { in: people } } });
      await db.user.deleteMany({ where: { id: { in: people } } });
      await db.player.deleteMany({ where: { id: { in: people } } });
      await db.card.deleteMany({ where: { id: { in: cards } } });
      await db.$disconnect();
    }
  });
}
