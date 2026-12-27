import { createHash } from "node:crypto";
import { DeckSection, Prisma, type Card, type DeckCard } from "@prisma/client";
import { isBasicLandCard } from "./card-types";
import { mana, type Row } from "./connector-strategy-data";
import { matchesDeckCardPrinting } from "./deck-commitments";
import { commitInventoryToDeckRow } from "./deck-commit-row";
import { deckRowStock } from "./deck-committed-printings";
import { findSystemDeckLocation, isNormalInventoryLocation, returnCommittedInventoryFromDeckTx } from "./deck-inventory";
import { deckCopyCards } from "./deck-copy";
import { cardPriceNumber } from "./deck-view";
import { createDeckVersion, deckCardKey, DeckVersionError } from "./deck-versions";
import { lockDeckOwners, lockDeckRows, lockWritableDeck } from "./deck-write-fence";
import { isDeckTotalSection } from "./decks";
import { buildLocationPathMap } from "./inventory-locations";
import { bulkReservations } from "./inventory-reservations";
import { leagueStockLocation } from "./league-inventory-scope";
import { isHeldLocationKind } from "./location-kinds";

type Tx = Prisma.TransactionClient;
type ListRow = DeckCard & { card: Card | null };
const counted = (row: { section: DeckSection }) => row.section !== DeckSection.MAYBEBOARD;
const byLot = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);

export type ComparedCard = {
  key: string; name: string; quantity: number; cardId: string | null; setCode: string | null; collectorNumber: string | null;
  /** Added cards: where the copies are. Cut cards: whether real copies are in the deck. */
  note: string; owned: number; missing: number;
};
export type LeavingCopy = { id: string; name: string; printing: string; quantity: number };
export type ArrivingCopy = { key: string; rowId: string; inventoryItemId: string; name: string; printing: string; quantity: number; from: string };
export type ListTotals = { cards: number; price: number | null; average: number | null; lands: number; curve: { label: string; count: number }[] };

const printing = (item: { card: Card; foilStatus: string }) =>
  `${item.card.setCode.toUpperCase()} #${item.card.collectorNumber}${item.foilStatus === "NONFOIL" ? "" : ` · ${item.foilStatus === "FOIL" ? "Foil" : "Etched"}`}`;

function totals(rows: ListRow[]): ListTotals {
  const main = rows.filter((row) => isDeckTotalSection(row.section));
  const { curve } = mana(rows.map((row): Row => ({ ...row, notes: null, setCode: row.card?.setCode ?? null, collectorNumber: row.card?.collectorNumber ?? null })));
  const prices = main.flatMap((row) => { const price = cardPriceNumber(row.card?.prices); return price === null ? [] : [price * row.quantity]; });
  return {
    cards: main.reduce((sum, row) => sum + row.quantity, 0), price: prices.length ? prices.reduce((sum, price) => sum + price, 0) : null,
    average: curve.averageWithoutLands, lands: curve.landQuantity,
    curve: curve.buckets.map((bucket) => ({ label: bucket.label, count: bucket.totalQuantity })),
  };
}

/** Pair each wanted row with a row Main already has, the closest match first, so proxies stay with their card. */
export function pairDeckRows<A extends DeckCard, B extends DeckCard>(current: A[], wanted: B[]) {
  const free = new Set(current), pairs = new Map<B, A>();
  const ident = (row: DeckCard) => row.cardId ?? deckCardKey(row);
  const rules: ((a: DeckCard, b: DeckCard) => boolean)[] = [
    (a, b) => ident(a) === ident(b) && a.section === b.section && a.notes === b.notes,
    (a, b) => ident(a) === ident(b) && a.section === b.section,
    (a, b) => ident(a) === ident(b),
    (a, b) => deckCardKey(a) === deckCardKey(b),
  ];
  for (const same of rules) for (const row of wanted) {
    if (pairs.has(row)) continue;
    const match = [...free].find((candidate) => same(candidate, row));
    if (match) { pairs.set(row, match); free.delete(match); }
  }
  return { pairs, removed: [...free] };
}

const listText = (rows: DeckCard[]) => JSON.stringify(deckCopyCards(rows, true).map((row) => JSON.stringify(row)).sort());

/** Everything the comparison and the Main switch show. Reading it changes nothing. */
export async function readVersionSwitch(tx: Tx, versionId: string) {
  const league = { select: { leagueId: true, submissions: { select: { id: true } }, league: { select: { seasonLocationType: { select: { name: true } } } } } } as const;
  const cardOrder = [{ createdAt: "asc" }, { id: "asc" }] as Prisma.DeckCardOrderByWithRelationInput[];
  const version = await tx.deck.findUnique({ where: { id: versionId }, include: {
    cards: { include: { card: true }, orderBy: cardOrder },
    mainDeck: { include: { cards: { include: { card: true }, orderBy: cardOrder }, commanderLeagueDeck: league, ownerUser: { select: { playerId: true } } } },
  } });
  const main = version?.mainDeck;
  if (!version || !main) throw new DeckVersionError("This version is no longer there. Refresh the page.");
  const leagueDeck = main.commanderLeagueDeck, playerId = main.ownerUser.playerId;

  const differences = new Map<string, { quantity: number; row: ListRow }>();
  for (const [rows, sign] of [[main.cards, -1], [version.cards, 1]] as const) for (const row of rows.filter(counted)) {
    const known = differences.get(deckCardKey(row));
    differences.set(deckCardKey(row), { quantity: (known?.quantity ?? 0) + sign * row.quantity, row });
  }
  const changed = [...differences].filter(([, change]) => change.quantity).sort(([, a], [, b]) => a.row.cardName.localeCompare(b.row.cardName));
  const addedKeys = new Set(changed.filter(([, change]) => change.quantity > 0).map(([key]) => key));

  // The copies in the deck box that the new list still wants stay there. The rest have to go somewhere.
  const box = !leagueDeck && playerId ? await findSystemDeckLocation(tx, { deckId: main.id, ownerPlayerId: playerId }) : null;
  const stock = box ? await tx.inventoryItem.findMany({
    where: { currentOwnerId: playerId!, locationId: box.id, quantity: { gt: 0 } }, include: { card: true }, orderBy: { id: "asc" },
  }) : [];
  const { plans, lots } = deckRowStock(version.cards.filter(counted), stock);
  const kept = new Map<string, number>();
  for (const lot of lots.values()) for (const [id, quantity] of lot) kept.set(id, (kept.get(id) ?? 0) + quantity);
  const takeOut: LeavingCopy[] = stock.flatMap((item) => {
    const quantity = item.quantity - (kept.get(item.id) ?? 0);
    return quantity > 0 ? [{ id: item.id, name: item.card.name, printing: printing(item), quantity }] : [];
  }).sort((a, b) => a.name.localeCompare(b.name) || byLot(a, b));

  // Where the added cards are now.
  const addedRows = version.cards.filter((row) => counted(row) && addedKeys.has(deckCardKey(row)));
  const owned = playerId && addedRows.length ? (await tx.inventoryItem.findMany({
    where: { currentOwnerId: playerId, quantity: { gt: 0 }, ...(box ? { NOT: { locationId: box.id } } : {}),
      ...(leagueDeck ? { location: leagueStockLocation(leagueDeck.leagueId, leagueDeck.league.seasonLocationType?.name) } : {}),
      OR: [
        { cardId: { in: addedRows.flatMap((row) => row.cardId ?? []) } },
        { card: { oracleId: { in: addedRows.flatMap((row) => row.oracleId ?? []) } } },
        { card: { name: { in: addedRows.filter((row) => !row.oracleId).map((row) => row.cardName), mode: "insensitive" } } },
      ] },
    include: { card: true, location: { include: { deck: { select: { name: true } }, commanderLeagueLinks: { where: { league: { seasonLocationTypeId: { not: null } } }, select: { leagueId: true }, take: 1 } } } },
    orderBy: { id: "asc" },
  })) : [];
  const [paths, held] = await Promise.all([
    playerId && owned.length ? tx.inventoryLocation.findMany({ where: { ownerPlayerId: playerId }, select: { id: true, name: true, parentLocationId: true } }).then(buildLocationPathMap) : new Map<string, string>(),
    bulkReservations(tx, owned.map((item) => item.id)),
  ]);
  const place = (item: (typeof owned)[number]) => item.location?.deck?.name
    ?? [paths.get(item.locationId ?? "") ?? item.location?.name ?? "Unassigned", item.locationSection].filter(Boolean).join(" / ");
  const available = new Map(owned.map((item) => [item.id, Math.max(0, item.quantity - (held.get(item.id) ?? 0))]));
  const usable = (item: (typeof owned)[number]) => !leagueDeck && (!item.location || (isNormalInventoryLocation(item.location) &&
    !isHeldLocationKind(item.location.kind) && !item.location.commanderLeagueLinks.length && item.location.ownerPlayerId === playerId));

  const putIn: ArrivingCopy[] = [];
  const stays: { name: string; quantity: number; place: string }[] = [];
  const added: ComparedCard[] = [], cut: ComparedCard[] = [];
  const describe = (key: string, row: ListRow, quantity: number) => ({ key, name: row.cardName, quantity, cardId: row.cardId,
    setCode: row.card?.setCode ?? null, collectorNumber: row.card?.collectorNumber ?? null });
  for (const [key, { quantity, row }] of changed) {
    if (quantity < 0) {
      const real = takeOut.filter((copy) => { const item = stock.find((lot) => lot.id === copy.id)!; return deckCardKey({ cardName: item.card.name, oracleId: item.card.oracleId }) === key || item.cardId === row.cardId; })
        .reduce((sum, copy) => sum + copy.quantity, 0);
      cut.push({ ...describe(key, row, -quantity), owned: real, missing: 0,
        note: leagueDeck ? "" : !real ? "No real copy" : real === 1 ? "Real copy in deck" : `${real} real copies in deck` });
      continue;
    }
    const rows = addedRows.filter((item) => deckCardKey(item) === key);
    let need = Math.min(quantity, rows.reduce((sum, item) => sum + item.quantity - (plans.find((plan) => plan.rowId === item.id)?.committed ?? 0), 0));
    const places = new Set<string>(need < quantity ? ["the deck box"] : []);
    for (const item of rows) {
      let open = Math.min(need, item.quantity - (plans.find((plan) => plan.rowId === item.id)?.committed ?? 0));
      const options = owned.map((lot) => ({ lot, match: matchesDeckCardPrinting(item, lot) })).filter(({ lot, match }) => match && usable(lot))
        .sort((a, b) => Number(b.match === "exact") - Number(a.match === "exact") || place(a.lot).localeCompare(place(b.lot)) || byLot(a.lot, b.lot));
      for (const { lot } of options) {
        const take = Math.min(open, available.get(lot.id) ?? 0);
        if (take <= 0) continue;
        putIn.push({ key: `${item.id}:${lot.id}`, rowId: item.id, inventoryItemId: lot.id, name: item.cardName, printing: printing(lot), quantity: take, from: place(lot) });
        available.set(lot.id, available.get(lot.id)! - take);
        places.add(place(lot)); open -= take; need -= take;
      }
    }
    // Copies that cannot be moved for you: in another deck, promised in a trade, or a League's cards.
    for (const lot of owned) {
      if (need <= 0) break;
      const here = usable(lot) ? held.get(lot.id) ?? 0 : lot.quantity;
      if (!here || !rows.some((item) => matchesDeckCardPrinting(item, lot))) continue;
      const take = Math.min(need, here);
      if (!leagueDeck) stays.push({ name: row.cardName, quantity: take, place: place(lot) });
      places.add(place(lot)); need -= take;
    }
    const basic = isBasicLandCard(row.card);
    const missing = basic ? 0 : need;
    added.push({ ...describe(key, row, quantity), owned: quantity - missing, missing,
      note: basic && !places.size ? "Basic land" : [places.size && `In ${[...places].join(", ")}`, missing > 0 && (missing === quantity ? "Not owned" : `${missing} not owned`)].filter(Boolean).join(" · ") });
  }

  const { removed } = pairDeckRows(main.cards, version.cards);
  const clearedProxies = await tx.deckProxyCount.count({ where: { deckCardId: { in: removed.map((row) => row.id) } } });
  const siblings = await tx.deck.findMany({ where: { mainDeckId: main.id }, orderBy: { createdAt: "asc" }, include: { cards: true } });
  const oldMain = listText(main.cards);
  const plan = {
    versionId: version.id, versionName: version.name, mainId: main.id, mainName: main.name,
    sameList: listText(version.cards) === oldMain,
    /** A version that already holds today's Main list, so switching back and forth does not pile up copies. */
    alreadyKeptAs: siblings.find((deck) => listText(deck.cards) === oldMain)?.name ?? null,
    isLeague: Boolean(leagueDeck), locked: Boolean(leagueDeck?.submissions.length), clearedProxies,
    totals: { main: totals(main.cards), version: totals(version.cards) }, added, cut, takeOut, putIn, stays,
  };
  const revision = createHash("sha256").update(JSON.stringify([
    main.cards.map((row) => [row.id, row.updatedAt]), version.cards.map((row) => [row.id, row.updatedAt]),
    takeOut, putIn, stock.map((item) => [item.id, item.updatedAt]),
    owned.filter((item) => putIn.some((copy) => copy.inventoryItemId === item.id)).map((item) => [item.id, item.updatedAt]),
  ])).digest("hex");
  return { ...plan, revision };
}
export type VersionSwitch = Awaited<ReturnType<typeof readVersionSwitch>>;

export type SwitchChoices = {
  revision: string; day: string;
  /** Where each leaving copy goes, by inventory item. */
  takeOut: Record<string, { locationId: string; section: string }>;
  /** The arriving copies that stayed ticked. */
  putIn: string[];
};

/** Give Main the version's list. Real cards move only as reviewed; the old list is kept as a version. */
export async function makeVersionMain(tx: Tx, input: { versionId: string; ownerUserId: string; actorUserId: string; choices: SwitchChoices }) {
  const { versionId, ownerUserId, actorUserId, choices } = input;
  const link = await tx.deck.findUnique({ where: { id: versionId }, select: { mainDeckId: true } });
  if (!link?.mainDeckId) throw new DeckVersionError("This version is no longer there. Refresh the page.");
  const mainId = link.mainDeckId;
  await lockDeckOwners(tx, [ownerUserId]);
  await lockDeckRows(tx, [mainId, versionId]);
  await lockWritableDeck(tx, mainId, ownerUserId);
  const first = await readVersionSwitch(tx, versionId);
  const lotIds = [...first.takeOut.map((copy) => copy.id), ...first.putIn.map((copy) => copy.inventoryItemId)].sort();
  if (lotIds.length) await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id = ANY(${lotIds}) ORDER BY id FOR UPDATE`;
  const plan = await readVersionSwitch(tx, versionId);
  if (plan.locked) throw new DeckVersionError("Main is locked because it was submitted for a recorded game.");
  if (plan.revision !== choices.revision) throw new DeckVersionError("The deck or your cards changed since you opened this. Close it and look again.");
  if (plan.sameList) throw new DeckVersionError("This version is already the same as Main.");
  const homeless = plan.takeOut.filter((copy) => !choices.takeOut[copy.id]?.locationId);
  if (homeless.length) throw new DeckVersionError(`Choose where ${homeless.map((copy) => copy.name).join(", ")} should go first.`);

  let keptAs = plan.alreadyKeptAs;
  if (!keptAs) {
    const taken = new Set((await tx.deck.findMany({ where: { mainDeckId: mainId }, select: { name: true } })).map((deck) => deck.name.toLowerCase()));
    const base = `Main before ${/^[A-Z][a-z]{2} \d{1,2}$/.test(choices.day) ? choices.day : "the switch"}`;
    keptAs = base;
    for (let copy = 2; taken.has(keptAs.toLowerCase()); copy++) keptAs = `${base} (${copy})`;
    await createDeckVersion(tx, { sourceDeckId: mainId, ownerUserId, name: keptAs });
  }

  const owner = await tx.user.findUniqueOrThrow({ where: { id: ownerUserId }, select: { playerId: true } });
  const destinations = new Map<string, { locationId: string; section: string; quantities: Map<string, number> }>();
  for (const copy of plan.takeOut) {
    const { locationId, section } = choices.takeOut[copy.id];
    const key = JSON.stringify([locationId, section]);
    const group = destinations.get(key) ?? { locationId, section, quantities: new Map<string, number>() };
    group.quantities.set(copy.id, copy.quantity);
    destinations.set(key, group);
  }
  for (const { locationId, section, quantities } of destinations.values()) await returnCommittedInventoryFromDeckTx(tx, {
    actorUserId, ownerPlayerId: owner.playerId!, deckId: mainId, deckName: plan.mainName, destinationLocationId: locationId, destinationLocationSection: section,
    mode: "returned_from_deck", quantities, reason: `Taken out of ${plan.mainName} when ${plan.versionName} became its Main list.`,
  });

  const read = (deckId: string) => tx.deckCard.findMany({ where: { deckId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  const [current, wanted] = [await read(mainId), await read(versionId)];
  const { pairs, removed } = pairDeckRows(current, wanted);
  if (removed.length) await tx.deckCard.deleteMany({ where: { id: { in: removed.map((row) => row.id) } } });
  const mainRow = new Map<string, string>();
  for (const [index, data] of deckCopyCards(wanted, true).entries()) {
    const row = wanted[index], match = pairs.get(row);
    if (!match) mainRow.set(row.id, (await tx.deckCard.create({ data: { ...data, deckId: mainId } })).id);
    else {
      mainRow.set(row.id, match.id);
      if (JSON.stringify(deckCopyCards([match], true)[0]) !== JSON.stringify(data)) await tx.deckCard.update({ where: { id: match.id }, data });
    }
  }
  await tx.deck.update({ where: { id: mainId }, data: { updatedAt: new Date() } });

  // Copies of another printing change the list to match, so the same printings go first.
  const ticked = new Set(choices.putIn);
  const copies = plan.putIn.filter((copy) => ticked.has(copy.key));
  const lots = new Map((await tx.inventoryItem.findMany({ where: { id: { in: copies.map((copy) => copy.inventoryItemId) } }, select: { id: true, cardId: true } })).map((lot) => [lot.id, lot.cardId]));
  const wantedRow = new Map(wanted.map((row) => [row.id, row]));
  const other = (copy: ArrivingCopy) => Number(lots.get(copy.inventoryItemId) !== wantedRow.get(copy.rowId)!.cardId);
  for (const copy of copies.sort((a, b) => other(a) - other(b))) {
    const row = wantedRow.get(copy.rowId)!, id = mainRow.get(copy.rowId)!;
    const target = await tx.deckCard.findFirst({ where: { deckId: mainId, id } })
      ?? await tx.deckCard.findFirst({ where: { deckId: mainId, section: row.section, cardId: row.cardId } });
    if (!target) throw new DeckVersionError(`${copy.name} could not be put in. Untick it and try again.`);
    await commitInventoryToDeckRow(tx, actorUserId, ownerUserId, { deckId: mainId, deckCardId: target.id, inventoryItemId: copy.inventoryItemId, quantity: copy.quantity });
  }
  return { mainId, keptAs };
}

/** Wish for the added cards the player does not own. Pressing it twice does not ask for more. */
export async function wishForMissing(tx: Tx, ownerUserId: string, versionId: string) {
  await lockDeckOwners(tx, [ownerUserId]);
  const missing = (await readVersionSwitch(tx, versionId)).added.filter((card) => card.missing > 0 && card.cardId);
  for (const card of missing) {
    const where = { ownerUserId_cardId: { ownerUserId, cardId: card.cardId! } };
    const wish = await tx.wishlistItem.findUnique({ where, select: { quantity: true } });
    if (!wish) await tx.wishlistItem.create({ data: { ownerUserId, cardId: card.cardId!, quantity: card.missing } });
    else if (wish.quantity < card.missing) await tx.wishlistItem.update({ where, data: { quantity: card.missing } });
  }
  return missing.reduce((sum, card) => sum + card.missing, 0);
}
