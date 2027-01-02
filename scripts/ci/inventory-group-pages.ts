import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { buildInventoryWhereFromFilters, parseInventoryFilters } from "../../lib/inventory-filters";
import { readInventoryGroupPage, readInventoryGroupPageInApplication } from "../../lib/read-inventory-group-page";
import { readInventorySqlPage } from "../../lib/inventory-sql-page";
import { INVENTORY_SORT_FIELDS } from "../../lib/inventory-sort";
import { buildPublicInventoryWhere } from "../../lib/public-collection";
import { leagueStockLocation } from "../../lib/league-inventory-scope";

const url = new URL(process.env.DATABASE_URL!);
assert.equal(url.hostname, "127.0.0.1");
assert.ok(["/inventory_group_page_fixture", "/inventory_delete_fixture"].includes(url.pathname));
const db = new PrismaClient(), prefix = "page-" + randomUUID();
const players = ["public", "private", "inactive"].map(suffix => prefix + suffix);
type Options = Parameters<typeof readInventorySqlPage>[1];
async function compare(options: Options) {
  const bounded = await readInventorySqlPage(db, options);
  assert.ok(bounded, "Expected a SQL page");
  const legacy = await readInventoryGroupPageInApplication(db, options);
  const keys = (page: typeof legacy) => page.groups.map(g => [g.cardId, g.cardIds, g.foilStatus, g.currentOwnerId, g.condition, g.language, g._sum.quantity, g._count._all]);
  assert.deepEqual(keys(bounded), keys(legacy));
  assert.deepEqual([bounded.totalGroups, bounded.totalCopies, bounded.firstName], [legacy.totalGroups, legacy.totalCopies, legacy.firstName]);
  return bounded;
}

async function main() {
  for (const [i, id] of players.entries()) {
    await db.player.create({ data: { id, name: id, displayName: id } });
    await db.user.create({ data: { id, username: id, displayName: id, playerId: id, passwordHash: "fixture",
      isActive: i !== 2, inventoryDefaultVisibility: i === 0 ? "PUBLIC" : "PRIVATE", deckDefaultVisibility: "PUBLIC" } });
  }
  const names = ["Land 20", "Land 2", "?lan", "elan", "A % _", "Private only", "Land  20", "Land\u00a020", "Oracle A", "Different Name"];
  const prices: Prisma.InputJsonObject[] = [
    { usd: "3.00", usd_foil: "6.25", mtgjson: { market: { normal: { retail: { EUR: { amount: 2.5 } } } } } },
    { usd: "2", usd_foil: "1.20", mtgjson: { market: { foil: { low: { USD: 12 } } } } },
    { usd: "8.50", usd_etched: "4.00" },
    { mtgjson: { other: { foil: { market: { GBP: 4.25 } } } } },
    { usd: null, usd_foil: "0" },
    { usd_foil: "90" },
    { usd: "1e1", mtgjson: { market: { normal: { retail: { USD: 9, EUR: 6 } } } } },
    { usd: "20" },
    { mtgjson: { other: { normal: { retail: { EUR: 5 } } } } },
    {},
  ];
  // Values whose order is easy to get wrong: equal, missing, oddly spaced, and differing only in case or accent.
  const details = (i: number) => ({
    collectorNumber: ["10", "2", "2\u00e4", "2A", " 7 ", "\u2605 5", "12\u2605", "A-10", "A-2", "2a"][i],
    rarity: ["common", "Rare", "mythic", "mythic_rare", "bonus", "special", "uncommon", "", "masterpiece", "rare"][i],
    typeLine: ["Land", "land", "Artifact \u2014 Equipment", "Artifact", "", "Instant", "Cr\u00e9ature", "Creature", "Sorcery", "Creature \u2014 Elf"][i],
    manaValue: [0, 1, 1, 1, null, 2.5, null, 10, 2, 1][i],
    manaCost: [null, "{W}", "", null, "{G}", "{2}{U}", null, "{10}", "{1}{G}", "{w}"][i],
    ...([{}, { colorIdentity: [] }, { colorIdentity: ["G"] }, { colorIdentity: ["W", "U"] }, { colorIdentity: ["U", "W"] },
      { colorIdentity: ["g", "G"] }, { colorIdentity: ["C"] }, { colorIdentity: ["B", "R", "G"] }, { colorIdentity: ["WG"] }, { colorIdentity: ["R"] }][i]),
    ...([{}, { keywords: [] }, { keywords: ["Flying"] }, { keywords: ["First strike", "Flying"] }, { keywords: ["flying", "Trample"] },
      { keywords: ["Flying"] }, { keywords: ["Trample"] }, { keywords: ["50%"] }, { keywords: ["Flying"] }, {}][i]),
  });
  const cards = await Promise.all(names.map((name, i) => db.card.create({ data: { id: prefix + i,
    name, prices: prices[i], oracleId: i === 8 || i === 9 ? prefix + "shared" : null,
    releasedAt: i > 5 ? new Date(Date.UTC(2020, i, 1)) : null, setCode: i % 2 ? "bb" : "aa", ...details(i) } })));
  let places = 0, added = 0;
  const sources = ["PULL", "TRADE", "MANUAL"] as const;
  const add = async (player: string, card: number, n: number, visibility: "PUBLIC" | "PRIVATE" | "INHERIT", active = true, deck = false) => {
    const storage = deck ? await db.deck.create({ data: { ownerUserId: player, name: prefix, visibility: "INHERIT" } }) : null;
    const tag = randomUUID();
    // Storage names repeat between owners and differ in case, so ties and numbers inside names matter.
    const name = deck ? tag : ["Box 10", "Box 2", "box 2", "Binder"][places++ % 4];
    const location = await db.inventoryLocation.create({ data: { name, normalizedName: tag, ownerPlayerId: player,
      visibility, active, kind: deck ? "DECK" : "NORMAL", deckId: storage?.id } });
    for (const condition of ["NM", "LP"]) await db.inventoryItem.create({ data: {
      quantity: n, currentOwnerId: player, cardId: cards[card].id, condition,
      locationId: condition === "LP" && n === 4 ? null : location.id,
      sourceType: condition === "LP" && card % 2 ? "CORRECTION" : sources[card % 3],
      foilStatus: n % 2 === 0 ? "FOIL" : "NONFOIL",
      // Repeated days make ties; the order differs from the order rows are made in.
      addedAt: new Date(Date.UTC(2026, 5, 1 + (added++ * 7) % 5)),
    } });
  };
  for (let i = 0; i < 5; i++) await add(players[0], i, i + 1, "INHERIT");
  await add(players[0], 0, 2, "PUBLIC", true, true);
  await add(players[0], 5, 10, "PRIVATE");
  await add(players[0], 5, 10, "PUBLIC", false);
  await add(players[1], 5, 10, "INHERIT");
  await add(players[1], 2, 3, "PUBLIC");
  await add(players[2], 5, 10, "PUBLIC");
  for (const i of [6, 7, 8, 9]) await add(players[0], i, i % 2 ? 3 : 5, "INHERIT");
  // A second account for a player: the oldest names the collection, the newest sets its default visibility.
  await db.user.create({ data: { id: prefix + "second", username: prefix + "second", displayName: "Second", publicDisplayName: "",
    playerId: players[0], passwordHash: "fixture", inventoryDefaultVisibility: "PRIVATE", createdAt: new Date(Date.now() + 60_000) } });
  // League inventory uses a restricted location relation. Its SQL page must
  // match the established reader and must not widen that scope to other stock.
  const leagueIds = [prefix + "league", prefix + "other-league"];
  const leagueLocations: string[] = [];
  const leagueType = prefix + "season";
  try {
    for (const id of leagueIds) await db.commanderLeague.create({
      data: { id, name: id, slug: id, year: 2026, createdByUserId: players[0] },
    });
    const addLeagueLot = async (id: string, owner: string, card: number, quantity: number,
        active: boolean, type: string, linkedLeague?: string) => {
      const location = await db.inventoryLocation.create({ data: {
        name: id, normalizedName: id, ownerPlayerId: owner, active, type,
      } });
      leagueLocations.push(location.id);
      if (linkedLeague) await db.commanderLeagueLocation.create({
        data: { leagueId: linkedLeague, locationId: location.id },
      });
      await db.inventoryItem.create({ data: {
        quantity, currentOwnerId: owner, cardId: cards[card].id, condition: "NM",
        foilStatus: "NONFOIL", locationId: location.id,
      } });
    };
    await addLeagueLot(prefix + "league-a", players[0], 0, 2, true, leagueType, leagueIds[0]);
    await addLeagueLot(prefix + "league-b", players[1], 1, 3, true, leagueType, leagueIds[0]);
    await addLeagueLot(prefix + "league-c", players[0], 2, 4, true, leagueType, leagueIds[0]);
    await addLeagueLot(prefix + "wrong-league", players[0], 3, 20, true, leagueType, leagueIds[1]);
    await addLeagueLot(prefix + "no-league", players[0], 4, 20, true, leagueType);
    await addLeagueLot(prefix + "inactive-league", players[0], 5, 20, false, leagueType, leagueIds[0]);
    await addLeagueLot(prefix + "wrong-type", players[0], 6, 20, true, "ordinary", leagueIds[0]);
    await addLeagueLot(prefix + "nonmember", players[2], 7, 20, true, leagueType, leagueIds[0]);
    const seasonWhere = { quantity: { gt: 0 }, currentOwnerId: { in: players.slice(0, 2) },
      location: leagueStockLocation(leagueIds[0], leagueType) };
    for (const displayMode of ["exact", "grouped"] as const) {
      for (const sort of ["cardName", "priceUsd"] as const) {
        const filters = parseInventoryFilters({});
        const where = { AND: [seasonWhere,
          buildInventoryWhereFromFilters(filters, { adminModeActive: true, playerId: players[0] })] };
        for (const skip of [0, 2, 100]) {
          const result = await compare({ where, filters, displayMode, grouping: "owner", sort,
            direction: "asc", skip, take: 2 });
          assert.equal(result.totalCopies, 9);
          assert.equal(result.totalGroups, 3);
          assert.equal(result.groups.length, skip === 0 ? 2 : skip === 2 ? 1 : 0);
          assert.ok(result.groups.every(g => (g.cardIds ?? [g.cardId]).every(id => cards.slice(0, 3).some(c => c.id === id))));
        }
      }
      const filters = parseInventoryFilters({ ownerId: players[0] });
      const result = await compare({
        where: { AND: [seasonWhere, buildInventoryWhereFromFilters(filters, { adminModeActive: true, playerId: players[0] })] },
        filters, displayMode, grouping: "owner", sort: "cardName", direction: "asc", skip: 0, take: 2,
      });
      assert.equal(result.totalCopies, 6);
      assert.equal(result.totalGroups, 2);
    }
  } finally {
    await db.inventoryItem.deleteMany({ where: { locationId: { in: leagueLocations } } });
    await db.commanderLeagueLocation.deleteMany({ where: { leagueId: { in: leagueIds } } });
    await db.inventoryLocation.deleteMany({ where: { id: { in: leagueLocations } } });
    await db.commanderLeague.deleteMany({ where: { id: { in: leagueIds } } });
  }
  if (url.pathname === "/inventory_delete_fixture") {
    const { verifyBrowseScale } = await import("./inventory-browse-scale");
    await verifyBrowseScale();
  }
  let compared = 0;
  for (const grouping of ["owner", "printing", "public"] as const) {
    for (const search of ["", "land", "?lan", "absent-name"]) {
      const filters = parseInventoryFilters({ cardName: search });
      const where = grouping === "public" ? buildPublicInventoryWhere({ owner: players, cardName: search })
        : buildInventoryWhereFromFilters(filters, { adminModeActive: grouping === "owner", playerId: players[0] });
      const scope = { AND: [where, { currentOwnerId: { in: players } }] };
      // Prices have their own comparisons below.
      for (const sort of INVENTORY_SORT_FIELDS.filter(field => field !== "priceUsd" && field !== "preferredPriceLabel")) {
        for (const direction of ["asc", "desc"] as const) {
          for (const skip of [0, 2, 100]) {
            for (const displayMode of ["exact", "grouped"] as const) {
              const result = await compare({ where: scope, filters, grouping, displayMode, sort, direction, skip, take: 2 });
              if (grouping === "public") {
                assert.ok(result.groups.every(g => !(g.cardIds ?? [g.cardId]).includes(cards[5].id)));
              }
              compared++;
            }
          }
        }
      }
    }
  }
  for (const params of [{ addedFrom: "2026-06-02" }, { addedTo: "2026-06-03" }, { addedFrom: "2026-06-02", addedTo: "2026-06-04", addedZone: "America/Chicago" }, { added: "7" }]) {
    const filters = parseInventoryFilters(params);
    for (const displayMode of ["exact", "grouped"] as const) for (const direction of ["asc", "desc"] as const) {
      const page = await compare({ where: buildInventoryWhereFromFilters(filters, { playerId: players[0] }), filters, grouping: "printing",
        displayMode, sort: "addedAt", direction, skip: 0, take: 20 });
      assert.equal(page.totalGroups === 0, "added" in params);
      const shared = await compare({ where: buildPublicInventoryWhere({ owner: players, ...params }), filters, grouping: "public",
        displayMode, sort: "addedAt", direction, skip: 0, take: 20 });
      assert.equal(shared.totalGroups === 0, "added" in params);
      compared += 2;
    }
  }
  for (const keyword of ["flying", "strike fly", "50%", "_", "\"", "absent"]) {
    for (const [sort, displayMode] of [["cardName", "exact"], ["quantity", "exact"], ["quantity", "grouped"], ["priceUsd", "grouped"], ["rarity", "exact"]] as const) {
      const filters = parseInventoryFilters({ keyword });
      await compare({ where: buildInventoryWhereFromFilters(filters, { playerId: players[0] }), filters, grouping: "printing",
        displayMode, sort, direction: "asc", skip: 0, take: 20 });
      compared++;
    }
  }
  // Card details in a shape only the application can read send the whole page to it.
  for (const [data, input] of [[{ keywords: "Flying" }, { params: { keyword: "flying" }, sort: "cardName" }],
    [{ colorIdentity: "W, U" }, { params: {}, sort: "colorIdentity" }]] as const) {
    const before = await db.card.findUniqueOrThrow({ where: { id: cards[2].id }, select: { keywords: true, colorIdentity: true } });
    await db.card.update({ where: { id: cards[2].id }, data });
    const filters = parseInventoryFilters(input.params);
    assert.equal(await readInventorySqlPage(db, { where: { currentOwnerId: players[0], quantity: { gt: 0 } }, filters, grouping: "printing",
      displayMode: "exact", sort: input.sort, direction: "asc", skip: 0, take: 20 }), null);
    await db.card.update({ where: { id: cards[2].id }, data: before as { keywords: Prisma.InputJsonValue; colorIdentity: Prisma.InputJsonValue } });
  }
  await db.card.update({where: {id: cards[0].id}, data: {colors: ["w", "G", "G"], colorIdentity: ["WG"]}});
  await db.card.update({where: {id: cards[1].id}, data: {colors: [], colorIdentity: "W, U",
    cardFaces: [{colors: [], colorIndicator: null, color_indicator: ["U"]}, {colors: ["R"]}]}});
  await db.card.update({where: {id: cards[2].id}, data: {colors: "['R', 'G']", colorIdentity: []}});
  await db.card.update({where: {id: cards[3].id}, data: {colors: ["C"], colorIdentity: ["C"],
    cardFaces: [{colors: ["B"], color_indicator: ["R"]}]}});
  for (const mode of ["any", "exact", "include", "atLeast", "atMost"]) {
    for (const params of [{colors: "WG", colorMode: mode}, {colorIdentity: "C", colorIdentityMode: mode},
      {colors: "CU", colorMode: mode, colorIdentity: "WU", colorIdentityMode: mode}]) {
      const filters = parseInventoryFilters(params);
      for (const grouping of ["printing", "owner", "public"] as const) {
        const where = grouping === "public" ? buildPublicInventoryWhere({owner: players}) :
          buildInventoryWhereFromFilters(filters, {adminModeActive: grouping === "owner", playerId: players[0]});
        await compare({where: {AND: [where, {currentOwnerId: {in: players}}]}, filters, grouping,
          displayMode: "exact", sort: "quantity", direction: "desc", take: 2, skip: 0});
      }
    }
  }
  // The established JS interpretation handles unusual legacy arrays. Only
  // eligible rows under the requested color dimension should cause fallback.
  await db.card.update({where: {id: cards[5].id}, data: {colorIdentity: [["R"]]}});
  const legacyOptions: Options = { where: {cardId: cards[5].id}, filters: parseInventoryFilters({colorIdentity:"R"}),
    grouping:"printing", displayMode:"exact", sort:"cardName", direction:"asc", take:2, skip:0 };
  assert.equal(await readInventorySqlPage(db, legacyOptions), null);
  assert.deepEqual(await readInventoryGroupPage(db, legacyOptions), await readInventoryGroupPageInApplication(db, legacyOptions));
  await compare({...legacyOptions, where:{AND:[legacyOptions.where,buildPublicInventoryWhere({owner:players})]}});
  await compare({...legacyOptions, filters:parseInventoryFilters({colors:"C"})});
  const options: Options = { where: {}, filters: parseInventoryFilters({}), grouping: "owner", displayMode: "exact", sort: "cardName", direction: "asc", skip: 0, take: 10 };
  assert.equal(await readInventorySqlPage(db, { ...options, where: { AND: [{ seasonCopy: { is: null } }] } }), null);
  for (const grouping of ["owner", "printing", "public"] as const) {
    for (const preferredProvider of ["scryfall", "market", "unlisted"]) {
      for (const displayMode of ["exact", "grouped"] as const) {
        for (const direction of ["asc", "desc"] as const) {
          for (const [sort, range] of [["priceUsd", {}], ["preferredPriceLabel", { priceMin: "2", priceMax: "10" }], ["cardName", { priceMax: "3" }]] as const) {
            const filters = parseInventoryFilters(range);
            const where = grouping === "public" ? buildPublicInventoryWhere({ owner: players })
              : buildInventoryWhereFromFilters(filters, { playerId: players[0], adminModeActive: grouping === "owner" });
            await compare({ ...options, where: { AND: [where, { currentOwnerId: { in: players } }] },
              grouping, preferredProvider, displayMode, filters, sort, direction, skip: 1, take: 5 });
            compared++;
          }
        }
      }
    }
  }
  // Compare the same mixed-finish inventory before and after the owner
  // printing totals are refreshed. Include an empty selection and both ends
  // of the price range, and keep more restrictive predicates intact.
  for (const refresh of [false, true]) {
    if (refresh) await db.$queryRaw`SELECT inventory_page_refresh(${players[0]}) IS NULL AS attempted`;
    for (const finish of ["nonfoil", "foil", "etched", "foil,nonfoil"]) {
      for (const direction of ["asc", "desc"] as const) {
        for (const range of [{}, { priceMin: "0", priceMax: "6.25" }]) {
          const filters = parseInventoryFilters({ finish, ...range });
          const where = buildInventoryWhereFromFilters(filters, { playerId: players[0] });
          const input: Options = { ...options, displayMode: "grouped", sort: "priceUsd", direction, where, filters, take: 2 };
          await compare(input);
          await compare({ ...input, skip: 2 });
          compared += 2;
        }
      }
    }
    const filters = parseInventoryFilters({ finish: "nonfoil,foil" });
    const where = buildInventoryWhereFromFilters(filters, { playerId: players[0] });
    const input: Options = { ...options, filters, displayMode: "grouped", sort: "priceUsd", where };
    await compare({ ...input, where: { ...where, condition: "LP" } });
    await compare({ ...input, where: { ...where, foilStatus: { in: filters.finishes, not: "FOIL" } } });
    compared += 2;
  }
  // Existing JavaScript accepts unusual coercions and preserves currency key
  // order. A rare ambiguous price must use that reader for the whole page.
  const fixtureScope = { cardId: cards[0].id };
  for (const legacy of [{ usd: "0x10" }, { mtgjson: { market: { normal: { retail: { CAD: 3, EUR: 4 } } } } }] as Prisma.InputJsonObject[]) {
    await db.card.update({ where: { id: cards[0].id }, data: { prices: legacy } });
    assert.equal(await readInventorySqlPage(db, { ...options, where: fixtureScope, preferredProvider: "market", sort: "priceUsd" }), null);
  }
  console.log(`${compared} SQL pages matched the established results, copy totals and ordering under owner, admin and public scopes.`);
}
main().finally(async () => {
  await db.inventoryItem.deleteMany({ where: { currentOwnerId: { in: players } } });
  await db.inventoryLocation.deleteMany({ where: { ownerPlayerId: { in: players } } });
  await db.user.deleteMany({ where: { playerId: { in: players } } });
  await db.player.deleteMany({ where: { id: { in: players } } });
  await db.card.deleteMany({ where: { id: { startsWith: prefix } } });
  await db.$disconnect();
}).catch(error => { console.error(error); process.exitCode = 1; });
