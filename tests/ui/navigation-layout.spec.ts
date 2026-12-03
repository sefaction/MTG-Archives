import { openAccountOptions } from "./account-options";
import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { openLocalPageAt200Percent } from "./local-browser-zoom";

test.use({ trace: "off", screenshot: "off", video: "off" });
const quote = JSON.stringify;
function database<T>(body: string): T {
  return JSON.parse(
    execFileSync("docker", ["exec", "-i", "mtg-archives-web-1", "node"], {
      input: `const {PrismaClient}=require('@prisma/client');const p=new PrismaClient();(async()=>{${body}})().then(x=>console.log(JSON.stringify(x))).catch(()=>{console.error('Navigation fixture operation failed');process.exitCode=1}).finally(()=>p.$disconnect());`,
      encoding: "utf8",
      timeout: 30_000,
    }),
  );
}

test("account navigation preference persists across sessions, isolates users and preserves desktop/phone routes", async ({
  page,
  browser,
  baseURL,
}) => {
  test.skip(
    process.env.MTG_LOCAL_PILOT_TEST !== "1",
    "Requires disposable local snapshot",
  );
  expect(baseURL).toBe("http://127.0.0.1:13001");
  test.setTimeout(120_000);
  const tag = `ui-navigation-${randomUUID()}`,
    password = randomUUID();
  const login = async (target: Page, username: string) => {
    await target.goto(`${baseURL}/login`);
    await target.getByLabel(/username or email/i).fill(username);
    await target.getByLabel(/^password$/i).fill(password);
    await target.getByRole("button", { name: /^log in$/i }).click();
    await target.waitForURL(/\/dashboard/);
  };
  try {
    database(
      `return p.$transaction(async tx=>{for(const username of [${quote(tag)},${quote(tag + "-other")}]) {const owner=await tx.player.create({data:{name:username,displayName:username}});await tx.user.create({data:{username,displayName:'Navigation reviewer',passwordHash:await require('bcryptjs').hash(${quote(password)},10),playerId:owner.id}});}return true;});`,
    );
    await page.setViewportSize({ width: 1366, height: 768 });
    await login(page, tag);
    const shell = page.locator(".archive-shell");
    await expect(shell).toHaveAttribute("data-navigation-layout", "sidebar");
    const rail = page.locator(".archive-rail");
    await expect(rail.locator(".archive-destination-heading > a")).toHaveCount(7);
    await expect(rail.getByRole("button", { expanded: true })).toHaveCount(4);
    await openAccountOptions(shell.locator(".archive-utilities"));
    await expect(
      shell.locator(".archive-utilities").getByRole("link", { name: "Settings", exact: true }),
    ).toHaveAttribute("href", "/settings");
    await expect(
      rail.getByRole("link", { name: "Password", exact: true }),
    ).toHaveCount(0);
    await expect(
      rail.getByRole("link", { name: "Email delivery", exact: true }),
    ).toHaveCount(0);
    await expect(
      rail.getByRole("link", { name: "Webhooks", exact: true }),
    ).toHaveCount(0);
    await page.goto("/settings");
    const accountOptions = page.getByRole("navigation", {
      name: "Account and settings",
    });
    await expect(
      accountOptions.getByRole("link", { name: "Password", exact: true }),
    ).toHaveAttribute("href", "/change-password");
    await expect(
      accountOptions.getByRole("link", { name: "Email delivery", exact: true }),
    ).toHaveAttribute("href", "/settings/email");
    await expect(
      accountOptions.getByRole("link", { name: "Webhooks", exact: true }),
    ).toHaveAttribute("href", "/settings/webhooks");
    await expect(
      page.getByRole("radio", { name: "Sidebar", exact: true }),
    ).toBeChecked();
    await page.getByRole("radio", { name: "Topbar", exact: true }).check();
    // Unsaved choices must not mutate account preferences or the current shell.
    await expect(shell).toHaveAttribute("data-navigation-layout", "sidebar");
    await page
      .getByRole("button", { name: "Save appearance", exact: true })
      .click();
    await expect(shell).toHaveAttribute("data-navigation-layout", "topbar");
    const saved = database<{ navigationLayout: string }>(
      `return p.user.findUniqueOrThrow({where:{username:${quote(tag)}},select:{navigationLayout:true}});`,
    );
    expect(saved.navigationLayout).toBe("topbar");
    await page
      .locator(".archive-rail")
      .getByRole("link", { name: "Inventory", exact: true })
      .click();
    await expect(page).toHaveURL(/\/inventory/);
    await expect(shell).toHaveAttribute("data-navigation-layout", "topbar");
    await expect(
      page
        .locator(".archive-rail")
        .getByRole("link", { name: "Inventory", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    const filters = page.getByRole("button", {
      name: /advanced inventory search/i,
    });
    const closedFilters = (await filters.boundingBox())!;
    expect(closedFilters.x).toBe(
      (await page.locator(".inventory-workspace").boundingBox())!.x,
    );
    await filters.click();
    await expect(
      page.getByRole("dialog", { name: "Filter inventory" }),
    ).toBeVisible();
    expect((await filters.boundingBox())!.x).toBe(closedFilters.x);
    expect((await filters.boundingBox())!.y).toBe(closedFilters.y);
    await filters.click();
    await expect(
      page.getByRole("dialog", { name: "Filter inventory" }),
    ).not.toBeVisible();
    for (const width of [1440, 1366, 1100]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page
          .locator("main")
          .evaluate((node) => getComputedStyle(node).marginLeft),
      ).toBe("0px");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      ).toBe(true);
      for (const name of [
        "Inventory",
        "Decks",
        "Commander League",
      ]) {
        await expect(
          page
            .locator(".archive-rail")
            .getByRole("link", { name, exact: true }),
        ).toBeVisible();
      }
      await expect(page.getByRole("navigation", { name: "Inventory sections" })
        .getByRole("link", { name: "Locations", exact: true })).toBeVisible();
      await openAccountOptions(shell.locator(".archive-utilities"));
      await expect(shell.locator(".archive-utilities").getByRole("link", { name: "Settings", exact: true })).toBeVisible();
    }
    await page.setViewportSize({ width: 1366, height: 768 });
    for (const theme of ["izzet", "azorius"]) {
      await page.evaluate((theme) => {
        document.documentElement.dataset.theme = theme;
      }, theme);
      await page.screenshot({
        path: `test-results/navigation-topbar-${theme}.png`,
        animations: "disabled",
      });
    }
    for (const width of [960, 900, 390, 320]) {
      await page.setViewportSize({ width, height: width >= 900 ? 455 : 844 });
      const menu = page.locator(".archive-navigation > summary");
      await expect(menu).toBeVisible();
      await expect(page.locator(".archive-rail")).not.toBeVisible();
      if (width >= 900) {
        expect((await page.getByRole("heading", { name: "Inventory" }).boundingBox())!.y)
          .toBeLessThan(150);
      }
      await menu.focus();
      await page.keyboard.press("Enter");
      await expect(
        page
          .locator(".archive-rail")
          .getByRole("link", { name: "Inventory", exact: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `test-results/navigation-phone-${width}.png`,
        animations: "disabled",
      });
      await page.keyboard.press("Escape");
      await expect(menu).toBeFocused();
    }
    const { context: zoomContext, page: zoomPage } = await openLocalPageAt200Percent(
      baseURL, tag, password, "/inventory",
    );
    try {
      await expect.poll(() => zoomPage.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]))
        .toEqual([683, 384, 2]);
      const zoomMenu = zoomPage.locator(".archive-navigation > summary");
      await expect(zoomMenu).toBeVisible();
      await zoomMenu.focus();
      await zoomPage.keyboard.press("Enter");
      const zoomRail = zoomPage.locator(".archive-rail");
      const decksLink = zoomRail.getByRole("link", { name: "Decks", exact: true });
      await expect(decksLink).toBeVisible();
      const railScroll = await zoomRail.evaluate((node) => ({
        overflow: getComputedStyle(node).overflowY,
        content: node.scrollHeight,
        viewport: node.clientHeight,
      }));
      expect(railScroll.overflow).toBe("auto");
      expect(railScroll.viewport).toBeLessThanOrEqual(384);
      expect(railScroll.content).toBeGreaterThan(railScroll.viewport);
      expect(await zoomPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
        .toBe(true);
      await zoomPage.screenshot({ path: "test-results/navigation-browser-zoom.png", animations: "disabled" });
      for (let index = 0; index < 12 && !(await decksLink.evaluate((node) => node === document.activeElement)); index++)
        await zoomPage.keyboard.press("Tab");
      await expect(decksLink).toBeFocused();
      const leagueLink = zoomRail.getByRole("link", { name: "Commander League", exact: true });
      for (const [role, name] of [
        ["link", "Wishlist"], ["button", "Wishlist sections"],
        ["link", "Trades"], ["button", "Trades sections"],
        ["link", "Public"], ["button", "Public sections"],
        ["link", "Commander League"],
      ] as const) {
        await zoomPage.keyboard.press("Tab");
        await expect(zoomRail.getByRole(role, { name, exact: true })).toBeFocused();
      }
      await expect(leagueLink).toBeFocused();
      await expect(leagueLink).toBeInViewport();
      await zoomPage.keyboard.press("Escape");
      await expect(zoomMenu).toBeFocused();
      for (const [name, route] of [
        ["Decks", "/decks"],
        ["Inventory", "/inventory"],
      ]) {
        await zoomMenu.focus();
        await zoomPage.keyboard.press("Enter");
        await zoomRail.getByRole("link", { name, exact: true }).click();
        await expect(zoomPage).toHaveURL(new RegExp(`${route}$`));
        await zoomMenu.focus();
        await zoomPage.keyboard.press("Enter");
        await expect(zoomRail.getByRole("link", { name, exact: true }))
          .toHaveAttribute("aria-current", "page");
        expect(await zoomPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
          .toBe(true);
        await zoomPage.keyboard.press("Escape");
        await expect(zoomMenu).toBeFocused();
      }
      const section = zoomPage.getByRole("navigation", { name: "Inventory sections" });
      await section.getByRole("link", { name: "Locations", exact: true }).click();
      await expect(zoomPage).toHaveURL(/\/locations$/);
      await expect(section.getByRole("link", { name: "Locations", exact: true })).toHaveAttribute("aria-current", "page");
      await openAccountOptions(zoomPage.locator(".archive-utilities"));
      await zoomPage.locator(".archive-utilities").getByRole("link", { name: "Settings", exact: true }).click();
      await expect(zoomPage).toHaveURL(/\/settings$/);
    } finally {
      await zoomContext.close();
    }
    // A fresh browser context has no shared cookies or local storage.
    const fresh = await browser.newContext();
    try {
      const other = await fresh.newPage();
      await login(other, tag);
      await expect(other.locator(".archive-shell")).toHaveAttribute(
        "data-navigation-layout",
        "topbar",
      );
      await other.goto(`${baseURL}/settings`);
      await expect(
        other.getByRole("radio", { name: "Topbar", exact: true }),
      ).toBeChecked();
      await openAccountOptions(other);
      await other.getByRole("button", { name: "Log out", exact: true }).click();
      await login(other, tag + "-other");
      await expect(other.locator(".archive-shell")).toHaveAttribute(
        "data-navigation-layout",
        "sidebar",
      );
    } finally {
      await fresh.close();
    }
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/settings");
    await page.getByRole("radio", { name: "Sidebar", exact: true }).check();
    await page
      .getByRole("button", { name: "Save appearance", exact: true })
      .click();
    await expect(shell).toHaveAttribute("data-navigation-layout", "sidebar");
    await page.goto("/change-password");
    expect(
      await page
        .locator("main")
        .evaluate((node) => getComputedStyle(node).marginLeft),
    ).toBe("196px");
    await openAccountOptions(shell.locator(".archive-utilities"));
    await expect(
      shell.locator(".archive-utilities").getByRole("link", { name: "Settings", exact: true }),
    ).toBeVisible();
    await openAccountOptions(page);
    await page.getByRole("button", { name: "Log out", exact: true }).click();
    await expect(shell).toHaveCount(0);
  } finally {
    database(
      `const users=await p.user.findMany({where:{username:{in:[${quote(tag)},${quote(tag + "-other")}] }},select:{id:true,playerId:true}});const ids=users.map(u=>u.id),owners=users.map(u=>u.playerId).filter(Boolean);await p.$transaction(async tx=>{await tx.inventoryAuditLog.deleteMany({where:{changedByUserId:{in:ids}}});await tx.inventoryLocation.deleteMany({where:{ownerPlayerId:{in:owners}}});await tx.user.deleteMany({where:{id:{in:ids}}});await tx.player.deleteMany({where:{id:{in:owners}}});});return true;`,
    );
  }
});
