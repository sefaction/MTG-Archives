import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { ensureDeckLocation } from "../lib/deck-commitments";
import { createDeckVersion } from "../lib/deck-versions";
import { makeVersionMain, readVersionSwitch, wishForMissing, type SwitchChoices } from "../lib/deck-version-switch";
import { readDeckHistory } from "../lib/deck-history";

type Tx = Prisma.TransactionClient;

async function main() {
  const address = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1"].includes(address.hostname) || !["/import_integrity", "/app"].includes(address.pathname))
    throw Error("A local fixture database is required.");
  const db = new PrismaClient();
  const key = randomUUID().slice(0, 8), owner = `owner-${key}`;
  const run = <T>(work: (tx: Tx) => Promise<T>) => db.$transaction(work, { timeout: 60_000 });
  try {
    await db.player.create({ data: { id: owner, name: owner, displayName: owner } });
    await db.user.create({ data: { id: owner, playerId: owner, username: owner, displayName: owner, passwordHash: "x" } });
    const card = async (name: string, print = 1, typeLine = "Creature") => db.card.create({ data: { name: `${name} ${key}`, oracleId: `${key}-${name}`, typeLine,
      setCode: "tst", collectorNumber: String(print), rarity: "rare", manaValue: 2, prices: { usd: "1.50" } } });
    const [kept, cut, plain, free, freeOther, lent, wanted, split] = [await card("Kept"), await card("Cut"), await card("Plain"), await card("Free"),
      await card("Free", 2), await card("Lent"), await card("Wanted"), await card("Split")];
    const row = (item: typeof kept, quantity = 1, section: "MAINBOARD" | "MAYBEBOARD" = "MAINBOARD") => ({ cardId: item.id, oracleId: item.oracleId, cardName: item.name, quantity, section });
    const binder = await db.inventoryLocation.create({ data: { id: `binder-${key}`, ownerPlayerId: owner, name: "Binder", normalizedName: `binder-${key}` } });
    const shelf = await db.inventoryLocation.create({ data: { id: `shelf-${key}`, ownerPlayerId: owner, name: "Shelf", normalizedName: `shelf-${key}` } });
    const deck = await db.deck.create({ data: { name: "Elf Ball", ownerUserId: owner, format: "COMMANDER", cards: { create: [row(kept), row(cut), row(plain), row(split, 3)] } } });
    const goblins = await db.deck.create({ data: { name: "Goblins", ownerUserId: owner, cards: { create: row(lent) } } });
    const box = await run((tx) => ensureDeckLocation(tx, { ...deck, ownerUser: { playerId: owner } }));
    const other = await run((tx) => ensureDeckLocation(tx, { ...goblins, ownerUser: { playerId: owner } }));
    const stock = (item: typeof kept, locationId: string, quantity = 1) => db.inventoryItem.create({ data: { cardId: item.id, currentOwnerId: owner, originalOpenerId: owner, locationId, quantity, condition: "NM", sourceType: "MANUAL" } });
    for (const [item, where, quantity] of [[kept, box.id, 1], [cut, box.id, 1], [split, box.id, 3], [freeOther, binder.id, 1], [lent, other.id, 1]] as const) await stock(item, where, quantity);
    const holdings = async () => Object.fromEntries((await db.inventoryItem.findMany({ where: { currentOwnerId: owner, quantity: { gt: 0 } }, include: { card: true, location: true } }))
      .map((item) => [`${item.card.name.split(" ")[0]}@${item.location?.name.replace(/ \(.*/, "")}`, item.quantity]).sort());
    const before = await holdings();

    const version = await run((tx) => createDeckVersion(tx, { sourceDeckId: deck.id, ownerUserId: owner, name: "More ramp" }));
    await run(async (tx) => {
      await tx.deckCard.deleteMany({ where: { deckId: version.id, cardId: { in: [cut.id, plain.id] } } });
      await tx.deckCard.updateMany({ where: { deckId: version.id, cardId: split.id }, data: { quantity: 1 } });
      await tx.deckCard.createMany({ data: [row(free), row(lent), row(wanted, 2)].map((data) => ({ ...data, deckId: version.id })) });
    });
    const read = (id = version.id) => run((tx) => readVersionSwitch(tx, id));
    const short = (value: string) => value.split(" ")[0];
    let plan = await read();
    assert.deepEqual(plan.added.map((item) => [short(item.name), item.quantity, item.missing, item.note]),
      [["Free", 1, 0, "In Binder"], ["Lent", 1, 0, "In Goblins"], ["Wanted", 2, 2, "Not owned"]]);
    assert.deepEqual(plan.cut.map((item) => [short(item.name), item.quantity, item.note]),
      [["Cut", 1, "Real copy in deck"], ["Plain", 1, "No real copy"], ["Split", 2, "2 real copies in deck"]]);
    assert.deepEqual(plan.takeOut.map((copy) => [short(copy.name), copy.quantity]), [["Cut", 1], ["Split", 2]]);
    assert.deepEqual(plan.putIn.map((copy) => [short(copy.name), copy.quantity, copy.from]), [["Free", 1, "Binder"]]);
    assert.deepEqual(plan.stays.map((copy) => [short(copy.name), copy.place]), [["Lent", "Goblins"]]);
    assert.equal(plan.totals.version.cards - plan.totals.main.cards, 0);

    assert.equal(await run((tx) => wishForMissing(tx, owner, version.id)), 2);
    await run((tx) => wishForMissing(tx, owner, version.id));
    assert.deepEqual((await db.wishlistItem.findMany({ where: { ownerUserId: owner } })).map((wish) => [wish.cardId, wish.quantity]), [[wanted.id, 2]]);

    const choose = (locationId = binder.id, section = "A"): SwitchChoices => ({ revision: plan.revision, day: "Dec 26", putIn: plan.putIn.map((copy) => copy.key),
      takeOut: Object.fromEntries(plan.takeOut.map((copy) => [copy.id, { locationId, section }])) });
    const apply = (choices: SwitchChoices, id = version.id) => run((tx) => makeVersionMain(tx, { versionId: id, ownerUserId: owner, actorUserId: owner, choices }));
    // Every refusal leaves both lists and all cards as they were.
    await assert.rejects(apply({ ...choose(), takeOut: {} }), /Choose where Cut .*, Split .* should go first/);
    await assert.rejects(apply({ ...choose(), revision: "old" }), /changed since you opened this/);
    await assert.rejects(apply(choose(other.id)), /normal inventory location/);
    await assert.rejects(apply(choose(), deck.id), /no longer there/);
    await db.inventoryItem.updateMany({ where: { currentOwnerId: owner, cardId: freeOther.id }, data: { notes: "touched" } });
    await assert.rejects(apply(choose()), /changed since you opened this/);
    assert.deepEqual(await holdings(), before);
    assert.equal(await db.deck.count({ where: { mainDeckId: deck.id } }), 1);

    plan = await read();
    const choices = choose();
    const splitLot = plan.takeOut.find((copy) => copy.name.startsWith("Split"))!.id;
    choices.takeOut[splitLot] = { locationId: shelf.id, section: "" };
    const history = (await readDeckHistory(db, deck.id)).length;
    const race = await Promise.allSettled([apply(choices), apply(choices)]);
    assert.equal(race.filter((result) => result.status === "fulfilled").length, 1);
    assert.deepEqual(await holdings(), { "Cut@Binder": 1, "Free@Deck: Elf Ball": 1, "Kept@Deck: Elf Ball": 1, "Lent@Deck: Goblins": 1, "Split@Deck: Elf Ball": 1, "Split@Shelf": 2 });
    const list = async (id: string) => Object.fromEntries((await db.deckCard.findMany({ where: { deckId: id }, include: { card: true } })).map((item) => [`${short(item.cardName)} #${item.card!.collectorNumber}`, item.quantity]).sort());
    // The list names the printing that was put in.
    assert.deepEqual(await list(deck.id), { "Free #2": 1, "Kept #1": 1, "Lent #1": 1, "Split #1": 1, "Wanted #1": 2 });
    const old = await db.deck.findFirstOrThrow({ where: { mainDeckId: deck.id, name: "Main before Dec 26" } });
    assert.deepEqual(await list(old.id), { "Cut #1": 1, "Kept #1": 1, "Plain #1": 1, "Split #1": 3 });
    assert.equal((await readDeckHistory(db, deck.id)).length, history + 1);
    assert.equal((await db.deck.findUniqueOrThrow({ where: { id: version.id } })).mainDeckId, deck.id);

    // Going back uses the same steps. Leaving a card unticked leaves it in storage.
    plan = await read(old.id);
    assert.deepEqual(plan.putIn.map((copy) => [short(copy.name), copy.quantity, copy.from]), [["Cut", 1, "Binder / A"], ["Split", 2, "Shelf"]]);
    await apply({ ...choose(shelf.id, ""), putIn: plan.putIn.filter((copy) => copy.name.startsWith("Split")).map((copy) => copy.key) }, old.id);
    assert.deepEqual(await holdings(), { "Cut@Binder": 1, "Free@Shelf": 1, "Kept@Deck: Elf Ball": 1, "Lent@Deck: Goblins": 1, "Split@Deck: Elf Ball": 3 });
    assert.deepEqual(await list(deck.id), await list(old.id));
    plan = await read(old.id);
    assert.equal(plan.sameList, true);
    await assert.rejects(apply(choose(), old.id), /already the same/);
    // Today's Main is already kept as a version, so another switch makes no second copy of it.
    const versions = await db.deck.count({ where: { mainDeckId: deck.id } });
    plan = await read();
    assert.equal(plan.alreadyKeptAs, "Main before Dec 26");
    await apply(choose());
    assert.equal(await db.deck.count({ where: { mainDeckId: deck.id } }), versions);

    // A League deck changes only its list, until the deck is submitted for a recorded game.
    const league = await db.commanderLeague.create({ data: { name: key, slug: key, year: 2027, createdByUserId: owner, members: { create: { userId: owner } },
      rounds: { create: { monthNumber: 1, name: "January", startDate: new Date("2027-01-01"), endDate: new Date("2027-01-31") } } }, include: { members: true, rounds: true } });
    const leagueMain = await db.deck.create({ data: { name: "League", ownerUserId: owner, cards: { create: row(kept) } } });
    const leagueDeck = await db.commanderLeagueDeck.create({ data: { leagueId: league.id, memberId: league.members[0].id, archiveDeckId: leagueMain.id, name: "League" } });
    const leagueVersion = await run((tx) => createDeckVersion(tx, { sourceDeckId: leagueMain.id, ownerUserId: owner, name: "Try" }));
    await db.deckCard.create({ data: { deckId: leagueVersion.id, ...row(cut) } });
    const cardsBefore = await holdings();
    plan = await read(leagueVersion.id);
    assert.deepEqual([plan.takeOut, plan.putIn, plan.stays, plan.added.map((item) => item.note)], [[], [], [], ["Not owned"]]);
    await apply(choose(), leagueVersion.id);
    assert.deepEqual(await list(leagueMain.id), { "Cut #1": 1, "Kept #1": 1 });
    assert.deepEqual(await holdings(), cardsBefore);
    assert.equal((await db.commanderLeagueDeck.findUniqueOrThrow({ where: { id: leagueDeck.id } })).archiveDeckId, leagueMain.id);
    await db.commanderLeagueGame.create({ data: { leagueId: league.id, roundId: league.rounds[0].id, playedAt: new Date(), createdByUserId: owner, status: "COMPLETED",
      participants: { create: { memberId: league.members[0].id, result: "WIN", pointsAwarded: 3, deckSubmission: { create: { sourceLeagueDeckId: leagueDeck.id, deckName: "League" } } } } } });
    await db.deckCard.create({ data: { deckId: leagueVersion.id, ...row(wanted) } });
    plan = await read(leagueVersion.id);
    await assert.rejects(apply(choose(), leagueVersion.id), /locked because it was submitted/);
    assert.deepEqual(await list(leagueMain.id), { "Cut #1": 1, "Kept #1": 1 });
    console.log("Main switch: review, refusals, one winner, card conservation and switching back verified.");
  } finally {
    await db.commanderLeagueGame.deleteMany({ where: { createdByUserId: owner } });
    await db.wishlistItem.deleteMany({ where: { ownerUserId: owner } });
    await db.inventoryAuditLog.deleteMany({ where: { changedByUserId: owner } });
    await db.inventoryItem.deleteMany({ where: { currentOwnerId: owner } });
    await db.inventoryLocation.deleteMany({ where: { ownerPlayerId: owner } });
    await db.deck.deleteMany({ where: { ownerUserId: owner } });
    await db.commanderLeague.deleteMany({ where: { createdByUserId: owner } });
    await db.card.deleteMany({ where: { oracleId: { startsWith: `${key}-` } } });
    await db.user.deleteMany({ where: { id: owner } });
    await db.player.deleteMany({ where: { id: owner } });
    await db.$disconnect();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
