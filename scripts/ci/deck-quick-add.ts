import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { deckCardLimits } from "../../lib/deck-card-limits";
import { copyDeck } from "../../lib/deck-copy";
import { searchDeckCards, searchDeckQuickAdd } from "../../lib/deck-quick-add";

const url = new URL(process.env.DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
assert.ok(["/deck_quick_add_fixture", "/inventory_delete_fixture"].includes(url.pathname));
const db = new PrismaClient();
const rollback = new Error("Fixtures complete.");

async function verify(tx: Prisma.TransactionClient) {
  const tag = "quickadd" + randomUUID().slice(0, 8);
  const person = async (id: string) => {
    await tx.player.create({ data: { id, name: id, displayName: id } });
    await tx.user.create({ data: { id, playerId: id, username: id, passwordHash: "fixture", displayName: id } });
  };
  const me = tag + "-me", other = tag + "-other";
  await person(me); await person(other);
  const card = (key: string, name: string, usd: string, extra: Partial<Prisma.CardUncheckedCreateInput> = {}) => tx.card.create({ data: {
    id: `${tag}-${key}`, name, setCode: key, collectorNumber: "1", typeLine: "Artifact", rarity: "common", prices: { usd }, ...extra } });
  const cheap = await card("cheap", `${tag} Ring`, "1.00");
  const dear = await card("dear", `${tag} Ring`, "9.00");
  const third = await card("third", `${tag} Ring`, "5.00");
  await card("token", `${tag} Token`, "0.01", { layout: "token" });
  await card("online", `${tag} Online`, "0.01", { digital: true });
  const deck = await tx.deck.create({ data: { ownerUserId: me, name: tag } });
  const pick = async (query: string, league: { id: string; season: boolean } | null = null, ownerPlayerId = me) =>
    (await searchDeckQuickAdd(tx as unknown as PrismaClient, { deckId: deck.id, query, ownerPlayerId, league })).map((row) => [row.cardId, row.owned]);

  assert.deepEqual(await pick(tag), [[cheap.id, 0]], "one cheapest printing; no tokens or online-only cards");
  const box = await tx.inventoryLocation.create({ data: { ownerPlayerId: me, name: tag, normalizedName: tag } });
  const outgoing = await tx.inventoryLocation.create({ data: { ownerPlayerId: me, name: tag + "o", normalizedName: tag + "o", kind: "TRADE_OUTGOING" } });
  await tx.inventoryItem.create({ data: { currentOwnerId: me, cardId: third.id, locationId: outgoing.id, quantity: 1, condition: "NM" } });
  assert.deepEqual(await pick(tag + " ring"), [[cheap.id, 0]], "a copy promised in a trade is not free");
  await tx.inventoryItem.create({ data: { currentOwnerId: me, cardId: dear.id, locationId: box.id, quantity: 2, condition: "NM" } });
  assert.deepEqual(await pick(tag + " ring"), [[dear.id, 2]], "an owned printing beats a cheaper one");
  await tx.deckCard.create({ data: { deckId: deck.id, cardId: third.id, cardName: third.name, quantity: 1 } });
  assert.deepEqual(await pick(tag + " ring"), [[third.id, 0]], "the printing already in the deck comes first");
  assert.deepEqual(await pick("q"), []);

  // Filters, and the deck's colors and format.
  const legal = { commander: "legal" }, banned = { commander: "banned" };
  const elf = await card("elf", `${tag} Elf`, "1.00", { typeLine: "Creature — Elf", manaValue: 1, power: "1", colorIdentity: ["G"], colors: ["G"], legalities: legal });
  const elfRare = await card("elfr", `${tag} Elf`, "3.00", { typeLine: "Creature — Elf", manaValue: 1, power: "1", colorIdentity: ["G"], colors: ["G"], rarity: "rare", legalities: legal });
  const drow = await card("drow", `${tag} Drow`, "1.00", { typeLine: "Creature — Elf", manaValue: 3, power: "4", colorIdentity: ["B", "G"], colors: ["B", "G"], legalities: legal });
  const outlaw = await card("ban", `${tag} Outlaw`, "1.00", { typeLine: "Creature — Elf", manaValue: 2, colorIdentity: ["G"], colors: ["G"], prices: {}, legalities: banned });
  const limits = deckCardLimits({ format: "COMMANDER", league: false }, [{ card: { colorIdentity: ["G"] } }]);
  const find = async (query: string, held = false) => {
    const result = await searchDeckCards(tx as unknown as PrismaClient, { deckId: deck.id, query, ownerPlayerId: me, league: null, limits: held ? limits : null });
    return result.options.map((option) => option.cardId + (option.outside ? "!" : ""));
  };
  assert.deepEqual(await find(`${tag} t:elf`), [drow.id, elf.id, outlaw.id]);
  assert.deepEqual(await find(`${tag} t:elf`, true), [elf.id], "off-color and banned cards are left out");
  assert.deepEqual(await find(`${tag} t:elf cmc>=2`), [drow.id, outlaw.id]);
  assert.deepEqual(await find(`${tag} t:elf r:rare`), [elfRare.id], "a printing filter picks that printing");
  assert.deepEqual(await find(`${tag} t:elf id:g`), [elf.id, outlaw.id], "id: means fits in these colors");
  assert.deepEqual(await find(`${tag} t:elf -id:g`), [drow.id]);
  assert.deepEqual(await find(`${tag} t:elf usd<2`), [drow.id, elf.id], "a missing price is not a low price");
  assert.deepEqual(await find(`${tag} t:elf pow>cmc`), [drow.id]);
  assert.deepEqual(await find(`${tag} drow`, true), [`${drow.id}!`], "a card typed in full is offered with a warning");
  assert.deepEqual(await find(`${tag} dro`, true), []);
  assert.match((await searchDeckCards(tx as unknown as PrismaClient, { deckId: deck.id, query: "foo:bar", ownerPlayerId: me, league: null, limits })).error!, /foo/);

  // Copying keeps the list and leaves private notes with their owner.
  await tx.deckCard.create({ data: { deckId: deck.id, cardId: elf.id, cardName: elf.name, quantity: 2, section: "COMMANDER", isCommander: true, tags: ["Ramp"], notes: "secret" } });
  for (const [who, notes] of [[me, "secret"], [other, null]] as const) {
    const copy = await copyDeck(tx, deck.id, who);
    assert.deepEqual([copy.ownerUserId, copy.visibility, copy.name], [who, "PRIVATE", `Copy of ${tag}`]);
    const copied = await tx.deckCard.findFirstOrThrow({ where: { deckId: copy.id, cardId: elf.id } });
    assert.deepEqual([copied.quantity, copied.section, copied.isCommander, copied.tags, copied.notes], [2, "COMMANDER", true, ["Ramp"], notes]);
    assert.equal(await tx.deckCard.count({ where: { deckId: copy.id } }), 2);
  }

  const type = await tx.locationType.create({ data: { name: tag, normalizedName: tag } });
  const league = await tx.commanderLeague.create({ data: { name: tag, slug: tag, year: 2027, createdByUserId: me, seasonLocationTypeId: type.id,
    members: { create: [{ userId: me }, { userId: other }] } } });
  const stock = async (owner: string, cardId: string) => {
    const location = await tx.inventoryLocation.create({ data: { ownerPlayerId: owner, name: tag, normalizedName: `${tag}-league-${cardId}`, type: type.name } });
    await tx.inventoryItem.create({ data: { currentOwnerId: owner, cardId, locationId: location.id, quantity: 1, condition: "NM" } });
  };
  const mine = await card("mine", `${tag} Mine`, "1.00"), theirs = await card("theirs", `${tag} Theirs`, "1.00");
  await stock(me, mine.id); await stock(other, theirs.id);
  assert.deepEqual(await pick(tag, { id: league.id, season: true }), [[mine.id, 1]], "a season deck offers only its player's League cards");
  await stock(me, drow.id);
  const league2 = { id: league.id, season: true };
  const inLeague = async (query: string) => (await searchDeckCards(tx as unknown as PrismaClient, { deckId: deck.id, query, ownerPlayerId: me, league: league2, limits: null })).options.map((option) => option.cardId);
  assert.deepEqual(await inLeague(`${tag} t:elf`), [drow.id], "filters keep to the player's League cards");
  const forest = await card("forest", "Forest", "0.10", { typeLine: "Basic Land — Forest" });
  assert.ok((await pick("forest", { id: league.id, season: true })).length === 1, "basic lands need no League copy");
  assert.ok(forest.id);
  assert.deepEqual((await pick(tag, { id: league.id, season: false })).map(([id]) => id).sort(), [mine.id, theirs.id, drow.id].sort());
}

db.$transaction(async (tx) => { await verify(tx); throw rollback; }, { timeout: 60_000 })
  .catch((error) => { if (error !== rollback) throw error; console.log("Quick add chose the right printings, kept to League cards and deck limits, and copied decks. Fixtures rolled back."); })
  .finally(() => db.$disconnect())
  .catch((error) => { console.error(error); process.exitCode = 1; });
