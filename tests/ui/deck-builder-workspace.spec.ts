import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { openLocalPageAt200Percent } from "./local-browser-zoom";

test.skip(
  process.env.MTG_LOCAL_PILOT_TEST !== "1",
  "Requires disposable local Docker snapshot",
);
const quote = JSON.stringify;
function database<T>(body: string): T {
  return JSON.parse(
    execFileSync("docker", ["exec", "-i", "mtg-archives-web-1", "node"], {
      input: `const {PrismaClient}=require('@prisma/client');const p=new PrismaClient();(async()=>{${body}})().then(x=>console.log(JSON.stringify(x))).catch(e=>{console.error(e);process.exitCode=1}).finally(()=>p.$disconnect());`,
      encoding: "utf8",
      timeout: 60_000,
    }),
  );
}
async function noOverflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}

test("builder keeps cards visible, tasks keyboard accessible and views permission safe", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);
  expect(baseURL).toBe("http://127.0.0.1:13001");
  const tag = `ui-deck-workspace-${randomUUID()}`;
  const password = randomUUID();
  try {
    const fixture = database<{
      deck: string;
      empty: string;
      publicDeck: string;
      owner: string;
    }>(`
      const owner=await p.player.create({data:{name:${quote(tag)},displayName:${quote(tag)}}});
      const user=await p.user.create({data:{username:${quote(tag)},displayName:${quote(tag)},playerId:owner.id,passwordHash:await require('bcryptjs').hash(${quote(password)},10)}});
      const card=await p.card.findFirstOrThrow({where:{name:'Forest'},orderBy:{id:'asc'}});
      const deck=await p.deck.create({data:{ownerUserId:user.id,name:'Workspace fixture',description:'Saved deck description',format:'COMMANDER',visibility:'PRIVATE',cards:{create:{cardId:card.id,cardName:card.name,quantity:99,section:'MAINBOARD'}}}});
      const empty=await p.deck.create({data:{ownerUserId:user.id,name:'Empty workspace',visibility:'PRIVATE'}});
      const publicDeck=await p.deck.create({data:{ownerUserId:user.id,name:'Public workspace',visibility:'PUBLIC',cards:{create:{cardId:card.id,cardName:card.name,quantity:1,section:'MAINBOARD'}}}});
      return {deck:deck.id,empty:empty.id,publicDeck:publicDeck.id,owner:owner.id};
    `);
    await page.goto("/login");
    await page.getByLabel(/username or email/i).fill(tag);
    await page.getByLabel(/^password$/i).fill(password);
    await page.getByRole("button", { name: /^log in$/i }).click();
    await page.waitForURL(/dashboard/);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/decks/${fixture.deck}?deckView=compact`);
    const [decklistDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Export list", exact: true }).click(),
    ]);
    expect(decklistDownload.suggestedFilename()).toBe("Workspace-fixture-decklist.txt");
    expect(readFileSync(await decklistDownload.path(), "utf8")).toMatch(
      /^Mainboard\n99 Forest(?: \([A-Z0-9]+\) [A-Za-z0-9-]+)?\n$/,
    );
    const workspace = page.locator("#deck-workspace");
    const add = page.getByRole("button", { name: "Edit list", exact: true });
    const openAdd = async () => {
      await add.click();
      await page.getByRole("menuitem", { name: "Add exact printing…" }).click();
    };
    await expect(add).toBeVisible();
    expect((await workspace.boundingBox())!.y).toBeLessThan(420);
    expect(
      (await workspace
        .locator("[data-deck-row]")
        .first()
        .boundingBox())!.y,
    ).toBeLessThan(768);
    await page.screenshot({ path: "test-results/deck-workspace-desktop.png" });
    const details = page
      .locator("summary")
      .filter({ hasText: "Deck details, art" });
    await details.click();
    await expect(page.getByText("Saved deck description")).toBeVisible();
    await expect(
      page.getByText("Owned coverage", { exact: true }),
    ).toBeVisible();
    await details.click();

    // A keyboard opener is restored on Escape; Tab cannot escape the modal.
    await add.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu", { name: "Edit list" })).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    let dialog = page.getByRole("dialog", { name: "Add exact printing", exact: true });
    await expect(dialog).toBeVisible();
    for (let index = 0; index < 18; index++) {
      await page.keyboard.press("Tab");
      expect(
        await dialog.evaluate((node) => node.contains(document.activeElement)),
      ).toBe(true);
    }
    for (let index = 0; index < 18; index++) {
      await page.keyboard.press("Shift+Tab");
      expect(
        await dialog.evaluate((node) => node.contains(document.activeElement)),
      ).toBe(true);
    }
    await dialog
      .getByLabel("Search for a card or printing")
      .fill("Llanowar Elves");
    await dialog
      .locator(".max-h-80 button")
      .filter({ has: page.getByText("Llanowar Elves", { exact: true }) })
      .first()
      .click();
    await dialog.getByLabel("Quantity", { exact: true }).fill("2");
    await dialog.getByRole("button", { name: "Add selected printing" }).click();
    await expect
      .poll(() =>
        database<number>(
          `return (await p.deckCard.aggregate({where:{deckId:${quote(fixture.deck)}},_sum:{quantity:true}}))._sum.quantity;`,
        ),
      )
      .toBe(101);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(add).toBeFocused();

    const selection = page.getByRole("button", {
      name: "Select cards…",
      exact: true,
    });
    await selection.click();
    dialog = page.getByRole("dialog", {
      name: "Select cards",
      exact: true,
    });
    await expect(
      dialog.getByRole("button", { name: "Move selected", exact: true }),
    ).toHaveCount(0);
    await dialog
      .getByRole("button", { name: "All shown" })
      .click();
    await expect(dialog.getByText(/101 on the list/)).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Move selected", exact: true }),
    ).toBeVisible();
    await dialog
      .getByRole("button", { name: "Clear", exact: true })
      .click();
    await page.keyboard.press("Escape");
    await expect(selection).toBeFocused();

    await page
      .getByRole("button", { name: "Manage deck", exact: true })
      .click();
    await page.getByRole("menuitem", { name: "Settings…" }).click();
    dialog = page.getByRole("dialog", { name: "Deck settings", exact: true });
    await expect(dialog.locator('input[name="name"]')).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Manage deck", exact: true }).click();
    await page.getByRole("menuitem", { name: "Delete deck…" }).click();
    const deleteForm = page
      .getByRole("dialog", { name: "Delete deck", exact: true })
      .locator("form");
    await expect(
      deleteForm.getByRole("button", { name: "Delete deck", exact: true }),
    ).toBeVisible();
    page.once("dialog", async (confirmation) => {
      await confirmation.dismiss();
    });
    await deleteForm
      .getByRole("button", { name: "Delete deck", exact: true })
      .click();
    expect(
      database<number>(
        `return p.deck.count({where:{id:${quote(fixture.deck)}}});`,
      ),
    ).toBe(1);
    await page.keyboard.press("Escape");
    await page.getByRole("link", { name: "Paste decklist", exact: true }).click();
    await expect(
      page.getByLabel("Decklist text", { exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Back to deck", exact: true }).click();
    for (const label of ["Analysis", "Sample Hands", "Playtest"]) {
      await page
        .getByRole("navigation", { name: "Deck tools" })
        .getByRole("link", { name: label, exact: true })
        .click();
      await expect(
        page.getByRole("heading", { level: 1, name: "Workspace fixture" }),
      ).toBeVisible();
      await page
        .getByRole("link", { name: "Back to deck", exact: false })
        .click();
      await expect(add).toBeVisible();
    }
    for (const value of ["text", "grid", "compact"]) {
      await page
        .getByRole("combobox", { name: "View", exact: true })
        .selectOption(value);
      await expect(
        workspace
          .getByRole("checkbox", { name: "Select Forest", exact: true })
          .first(),
      ).toBeVisible();
    }
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await noOverflow(page);
      for (const name of ["Paste decklist", "Export list"]) {
        const box = await page.getByRole("link", { name, exact: true }).boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
        expect(box!.y).toBeLessThan((await page.getByRole("form", { name: "Quick add" }).boundingBox())!.y);
      }
      await openAdd();
      await noOverflow(page);
      await page.screenshot({
        path: `test-results/deck-workspace-add-${width}.png`,
      });
      await page.keyboard.press("Escape");
      await selection.click();
      await noOverflow(page);
      await page.keyboard.press("Escape");
    }
    for (const theme of ["izzet", "azorius"]) {
      await page.evaluate(
        (value) => (document.documentElement.dataset.theme = value),
        theme,
      );
      const color = await page.evaluate(
        () => getComputedStyle(document.body).color,
      );
      await expect(add).toHaveCSS("color", color);
      await openAdd();
      await expect(page.getByRole("dialog")).toHaveCSS("color", color);
      await expect(
        page
          .getByRole("dialog")
          .getByText("No printing selected", { exact: true }),
      ).toHaveCSS("color", color);
      await noOverflow(page);
      if (theme === "azorius")
        await page.screenshot({
          path: "test-results/deck-workspace-light.png",
          animations: "disabled",
        });
      await page.keyboard.press("Escape");
    }
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "200%"),
    );
    await noOverflow(page);
    await selection.click();
    await noOverflow(page);
    await page.screenshot({ path: "test-results/deck-workspace-enlarged.png" });
    await page.keyboard.press("Escape");
    await details.click();
    await noOverflow(page);
    await details.click();
    await page.evaluate(() => (document.documentElement.style.fontSize = ""));
    const { context: zoomContext, page: zoomPage } = await openLocalPageAt200Percent(
      baseURL, tag, password, `/decks/${fixture.deck}`,
    );
    try {
      await expect.poll(() => zoomPage.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]))
        .toEqual([683, 384, 2]);
      await noOverflow(zoomPage);
      const zoomAdd = zoomPage.getByRole("button", { name: "Edit list", exact: true });
      await expect(zoomAdd).toBeVisible();
      await zoomAdd.click();
      await zoomPage.getByRole("menuitem", { name: "Add exact printing…" }).click();
      const zoomAddDialog = zoomPage.getByRole("dialog", { name: "Add exact printing", exact: true });
      await expect(zoomAddDialog).toBeVisible();
      const addBox = (await zoomAddDialog.boundingBox())!;
      expect(addBox.y).toBeGreaterThanOrEqual(0);
      expect(addBox.y + addBox.height).toBeLessThanOrEqual(384);
      await expect(zoomAddDialog.getByLabel("Search for a card or printing")).toBeVisible();
      await noOverflow(zoomPage);
      await zoomPage.evaluate(() => window.scrollTo(0, 0));
      await zoomPage.screenshot({ path: "test-results/deck-builder-add-browser-zoom.png", animations: "disabled" });
      await zoomAddDialog.getByLabel("Search for a card or printing").fill("Llanowar Elves");
      await zoomAddDialog.locator(".max-h-80 button")
        .filter({ has: zoomPage.getByText("Llanowar Elves", { exact: true }) })
        .first().click();
      await zoomAddDialog.getByLabel("Quantity", { exact: true }).fill("1");
      await zoomAddDialog.getByRole("button", { name: "Add selected printing" }).click();
      await expect.poll(() => database<number>(
        `return (await p.deckCard.aggregate({where:{deckId:${quote(fixture.deck)}},_sum:{quantity:true}}))._sum.quantity;`,
      )).toBe(102);
      await zoomPage.keyboard.press("Escape");
      await expect(zoomAdd).toBeFocused();
      for (const [name, item] of [["Select cards…", ""], ["Manage deck", "Settings…"]]) {
        const opener = zoomPage.getByRole("button", { name, exact: true });
        await opener.click();
        if (item) await zoomPage.getByRole("menuitem", { name: item }).click();
        const panel = zoomPage.getByRole("dialog");
        await expect(panel).toBeVisible();
        const box = (await panel.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(384);
        await noOverflow(zoomPage);
        await zoomPage.keyboard.press("Escape");
        await expect(opener).toBeFocused();
      }
      await zoomPage.getByRole("navigation", { name: "Deck tools" })
        .getByRole("link", { name: "Analysis", exact: true }).click();
      await expect(zoomPage.getByRole("link", { name: "Back to deck", exact: false })).toBeVisible();
      await zoomPage.getByRole("link", { name: "Back to deck", exact: false }).click();
      await expect(zoomAdd).toBeVisible();
    } finally {
      await zoomContext.close();
    }
    await page.goto(`/decks/${fixture.empty}`);
    await expect(
      page.getByText("No cards in this deck yet.", { exact: true }),
    ).toBeVisible();
    await expect(add).toBeVisible();
    expect(
      database<number>(
        `return (await p.inventoryItem.aggregate({where:{currentOwnerId:${quote(fixture.owner)}},_sum:{quantity:true}}))._sum.quantity||0;`,
      ),
    ).toBe(0);
    await page.context().clearCookies();
    // The loading screen has already answered 200, so check what the page holds.
    const hidden = await (await page.goto(`/decks/${fixture.deck}`))!.text();
    expect(hidden).not.toMatch(/Workspace fixture|Saved deck description|Forest/);
    await expect(page.getByText(/could not be found/)).toBeVisible();
    expect((await page.request.get(`/api/decks/${fixture.deck}/export`)).status()).toBe(404);
    await page.goto(`/decks/${fixture.publicDeck}`);
    await expect(page.getByRole("link", { name: "Export list", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Paste decklist" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Manage deck", exact: true })).toHaveCount(0);
    const publicExport = await page.request.get(`/api/decks/${fixture.publicDeck}/export`);
    expect(publicExport.status()).toBe(200);
    expect(await publicExport.text()).toMatch(/^Mainboard\n1 Forest/);
    await expect(page.getByRole("main").getByText(/Read-only deck view/)).toBeVisible();
    await expect(add).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Select cards…", exact: true })).toHaveCount(0);
    await page.getByRole("link", { name: "Analysis", exact: true }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Public workspace" }),
    ).toBeVisible();
  } finally {
    database(
      `const owner=await p.player.findFirst({where:{name:${quote(tag)}}});if(owner){await p.inventoryLocation.deleteMany({where:{ownerPlayerId:owner.id}});await p.user.deleteMany({where:{playerId:owner.id}});await p.player.delete({where:{id:owner.id}});}return true;`,
    );
  }
});

test("builder options and selected returns conserve committed physical copies", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(90_000);
  expect(baseURL).toBe("http://127.0.0.1:13001");
  const tag = `ui-deck-return-${randomUUID()}`;
  const password = randomUUID();
  try {
    const fixture = database<{
      deck: string;
      owner: string;
      destination: string;
    }>(`
      const owner=await p.player.create({data:{name:${quote(tag)},displayName:${quote(tag)}}});
      const user=await p.user.create({data:{username:${quote(tag)},displayName:${quote(tag)},playerId:owner.id,passwordHash:await require('bcryptjs').hash(${quote(password)},10)}});
      const card=await p.card.findFirstOrThrow({where:{name:'Llanowar Elves'},orderBy:{id:'asc'}});
      const deck=await p.deck.create({data:{ownerUserId:user.id,name:'Committed workspace',visibility:'PRIVATE',cards:{create:{cardId:card.id,cardName:card.name,quantity:4,section:'MAINBOARD'}}}});
      const location=await p.inventoryLocation.create({data:{ownerPlayerId:owner.id,name:'Deck fixture',normalizedName:'deck fixture',deckId:deck.id,kind:'DECK',systemManaged:true}});
      const destination=await p.inventoryLocation.create({data:{ownerPlayerId:owner.id,name:'Return destination',normalizedName:'return destination'}});
      await p.inventoryItem.create({data:{cardId:card.id,currentOwnerId:owner.id,originalOpenerId:owner.id,locationId:location.id,quantity:4,sourceType:'MANUAL',condition:'NM'}});
      return {deck:deck.id,owner:owner.id,destination:destination.id};
    `);
    const quantities = () =>
      database<{ total: number; inDeck: number; listed: number }>(`
      const where={currentOwnerId:${quote(fixture.owner)}};
      return {total:(await p.inventoryItem.aggregate({where,_sum:{quantity:true}}))._sum.quantity||0,
        inDeck:(await p.inventoryItem.aggregate({where:{...where,location:{deckId:${quote(fixture.deck)}}},_sum:{quantity:true}}))._sum.quantity||0,
        listed:(await p.deckCard.aggregate({where:{deckId:${quote(fixture.deck)}},_sum:{quantity:true}}))._sum.quantity||0};
    `);
    await page.goto("/login");
    await page.getByLabel(/username or email/i).fill(tag);
    await page.getByLabel(/^password$/i).fill(password);
    await page.getByRole("button", { name: /^log in$/i }).click();
    await page.waitForURL(/dashboard/);
    await page.goto(`/decks/${fixture.deck}`, {
      waitUntil: "domcontentloaded",
    });
    await page
      .getByRole("button", { name: "My copies · 4 of 4 in deck", exact: true })
      .click();
    await page
      .getByRole("menuitem", { name: "Take all 4 out…" })
      .click();
    let dialog = page.getByRole("dialog", {
      name: "Take all 4 out of the deck",
      exact: true,
    });
    await dialog.getByRole("option", { name: /Return destination/ }).click();
    page.once("dialog", async (confirmation) => {
      await confirmation.dismiss();
    });
    await dialog
      .getByRole("button", { name: "Take all out of the deck", exact: true })
      .click();
    expect(quantities()).toEqual({ total: 4, inDeck: 4, listed: 4 });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Manage deck", exact: true }).click();
    await page.getByRole("menuitem", { name: "Delete deck…" }).click();
    await expect(
      page
        .getByRole("dialog", { name: "Delete deck", exact: true })
        .getByLabel("Type DELETE to confirm"),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", { name: "Select cards…", exact: true })
      .click();
    dialog = page.getByRole("dialog", {
      name: "Select cards",
      exact: true,
    });
    await dialog
      .getByRole("button", { name: "All shown" })
      .click();
    await expect(
      dialog.getByText(/4 on the list · 4 of your copies in the deck/),
    ).toBeVisible();
    await dialog.getByLabel("What to do").selectOption("return");
    await dialog.getByRole("option", { name: /Return destination/ }).click();
    await dialog
      .getByRole("button", {
        name: "Take selected copies out",
        exact: true,
      })
      .click();
    await expect.poll(quantities).toEqual({ total: 4, inDeck: 0, listed: 4 });
    await expect(
      page.getByText("0 of your copies in the deck", { exact: false }).first(),
    ).toBeVisible();
  } finally {
    database(`const owner=await p.player.findFirst({where:{name:${quote(tag)}}});if(owner){
      await p.inventoryAuditLog.deleteMany({where:{changedByUser:{username:${quote(tag)}}}});
      await p.inventoryItem.deleteMany({where:{currentOwnerId:owner.id}});
      await p.inventoryLocation.deleteMany({where:{ownerPlayerId:owner.id}});
      await p.user.deleteMany({where:{playerId:owner.id}});await p.player.delete({where:{id:owner.id}});}return true;`);
  }
});

test("the card drawer puts a copy in the deck, takes it out and protects it", async ({ page }) => {
  test.setTimeout(90_000);
  const tag = `ui-deck-copies-${randomUUID()}`;
  const password = randomUUID();
  try {
    const fixture = database<{ deck: string; owner: string }>(`
      const owner=await p.player.create({data:{name:${quote(tag)},displayName:${quote(tag)}}});
      const user=await p.user.create({data:{username:${quote(tag)},displayName:${quote(tag)},playerId:owner.id,passwordHash:await require('bcryptjs').hash(${quote(password)},10)}});
      const card=await p.card.findFirstOrThrow({where:{name:'Llanowar Elves'},orderBy:{id:'asc'}});
      const deck=await p.deck.create({data:{ownerUserId:user.id,name:'My copies',visibility:'PRIVATE',cards:{create:{cardId:card.id,cardName:card.name,quantity:1,section:'MAINBOARD'}}}});
      const box=await p.inventoryLocation.create({data:{ownerPlayerId:owner.id,name:'Elf box',normalizedName:'elf box'}});
      await p.inventoryItem.create({data:{cardId:card.id,currentOwnerId:owner.id,originalOpenerId:owner.id,locationId:box.id,quantity:3,sourceType:'MANUAL',condition:'NM'}});
      return {deck:deck.id,owner:owner.id};
    `);
    const stock = () => database<{ total: number; inDeck: number; listed: number }>(`
      const where={currentOwnerId:${quote(fixture.owner)}};
      return {total:(await p.inventoryItem.aggregate({where,_sum:{quantity:true}}))._sum.quantity||0,
        inDeck:(await p.inventoryItem.aggregate({where:{...where,location:{deckId:${quote(fixture.deck)}}},_sum:{quantity:true}}))._sum.quantity||0,
        listed:(await p.deckCard.aggregate({where:{deckId:${quote(fixture.deck)}},_sum:{quantity:true}}))._sum.quantity||0};
    `);
    await page.goto("/login");
    await page.getByLabel(/username or email/i).fill(tag);
    await page.getByLabel(/^password$/i).fill(password);
    await page.getByRole("button", { name: /^log in$/i }).click();
    await page.waitForURL(/dashboard/);
    await page.goto(`/decks/${fixture.deck}?deckView=compact`);
    await page.getByRole("button", { name: "Open details for Llanowar Elves" }).first().click();
    const drawer = page.getByRole("dialog", { name: "Llanowar Elves" });
    await drawer.getByRole("tab", { name: "My copies" }).click();
    await drawer.getByRole("button", { name: /^Put 1 in deck from Elf box/ }).click();
    await expect(drawer.getByText("In this deck: 1 of 1")).toBeVisible();
    expect(stock()).toEqual({ total: 3, inDeck: 1, listed: 1 });
    await drawer.getByRole("button", { name: "Remove from deck", exact: true }).click();
    await expect(drawer.getByRole("alert").filter({ hasText: "Take them out first" })).toBeVisible();
    expect(stock()).toEqual({ total: 3, inDeck: 1, listed: 1 });
    await drawer.getByRole("button", { name: "Take out…", exact: true }).click();
    await drawer.getByRole("option", { name: /Elf box/ }).click();
    await drawer.getByRole("button", { name: "Take out of deck", exact: true }).click();
    await expect(drawer.getByText("In this deck: 0 of 1")).toBeVisible();
    expect(stock()).toEqual({ total: 3, inDeck: 0, listed: 1 });
  } finally {
    database(`const owner=await p.player.findFirst({where:{name:${quote(tag)}}});if(owner){
      await p.inventoryAuditLog.deleteMany({where:{changedByUser:{username:${quote(tag)}}}});
      await p.inventoryItem.deleteMany({where:{currentOwnerId:owner.id}});
      await p.inventoryLocation.deleteMany({where:{ownerPlayerId:owner.id}});
      await p.user.deleteMany({where:{playerId:owner.id}});await p.player.delete({where:{id:owner.id}});}return true;`);
  }
});
