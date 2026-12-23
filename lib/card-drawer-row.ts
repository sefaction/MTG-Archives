import type { Card, FoilStatus, Prisma } from "@prisma/client";
import type { InventoryRow } from "@/components/InventoryBrowser";
import { getManaFacesForDto } from "@/lib/mtg/mana-display";
import { selectInventoryCardPrice } from "@/lib/inventory-price";
import { formatSelectedPrice } from "@/lib/price-history";
import { buildRelatedCardMetadataByScryfallId, enrichAllPartsWithLocalCardMetadata } from "@/lib/inventory-related-cards";

/** Which card a link points at: an exact printing when known, else a card name. */
export type CardDrawerTarget = {
  name: string;
  cardId?: string | null;
  scryfallId?: string | null;
  oracleId?: string | null;
  /** A printing named by set and number, when no id was kept (trade snapshots). */
  setCode?: string | null;
  collectorNumber?: string | null;
  finish?: FoilStatus | null;
};

const list = (value: unknown) => Array.isArray(value) ? value.join(",") : "";

/**
 * A catalog card in the shape Inventory's drawer reads, so every page opens
 * the same drawer (#1437). It carries no stack: the viewer's own copies come
 * from the drawer's personal details.
 */
export function cardDrawerRow(card: Card, options: { finish?: FoilStatus | null; preferredPriceProvider?: string | null;
  related?: Map<string, unknown>; grouped?: boolean } = {}): InventoryRow {
  const prices = card.prices as Record<string, string | null> | null;
  const images = card.imageUris as Record<string, string> | null;
  const finish = options.finish ?? undefined;
  return {
    id: `card:${card.id}`,
    catalog: true,
    rollupPrinting: true,
    // A link to a card name, not one printing: collection details cover every printing.
    displayMode: options.grouped ? "grouped" : "exact",
    cardId: card.id,
    cardName: card.name,
    quantity: 0,
    currentOwnerId: "",
    currentOwner: "",
    setCode: card.setCode.toUpperCase(),
    setName: card.setName ?? "",
    collectorNumber: card.collectorNumber,
    rarity: card.rarity,
    manaCost: card.manaCost ?? "",
    manaFaces: getManaFacesForDto(card.cardFaces),
    cardFaces: (Array.isArray(card.cardFaces) ? card.cardFaces : []) as InventoryRow["cardFaces"],
    allParts: enrichAllPartsWithLocalCardMetadata(card.allParts, (options.related ?? new Map()) as Map<string, never>),
    layout: card.layout ?? "",
    manaValue: card.manaValue ?? undefined,
    typeLine: card.typeLine,
    colorIdentity: list(card.colorIdentity),
    colors: list(card.colors),
    priceUsd: prices?.usd ?? "",
    priceUsdFoil: prices?.usd_foil ?? "",
    priceUsdEtched: prices?.usd_etched ?? "",
    preferredPriceLabel: formatSelectedPrice(selectInventoryCardPrice(card.prices, finish, options.preferredPriceProvider)),
    foil: finish === "FOIL",
    foilStatus: finish,
    oracleText: card.oracleText ?? "",
    powerToughness: [card.power, card.toughness].filter(Boolean).join("/"),
    power: card.power ?? "",
    toughness: card.toughness ?? "",
    loyalty: card.loyalty ?? "",
    defense: card.defense ?? "",
    legalities: (card.legalities as InventoryRow["legalities"]) ?? {},
    artist: card.artist ?? "",
    releasedAt: card.releasedAt?.toISOString().slice(0, 10) ?? "",
    keywords: list(card.keywords),
    imageUri: images?.normal ?? images?.small ?? card.imageUri ?? "",
    imageSmall: images?.small ?? "",
    scryfallUri: card.scryfallUri ?? "",
  };
}

/** Finds the printing a link names; a bare name opens its newest printing. */
export async function readCardDrawerRow(db: Prisma.TransactionClient, target: CardDrawerTarget,
  preferredPriceProvider?: string | null) {
  // An id missing from this catalog (an outside search result) falls back to the name.
  const card = target.cardId ? await db.card.findUnique({ where: { id: target.cardId } }) ?? await newest(db, target)
    : target.scryfallId ? await db.card.findFirst({ where: { scryfallId: target.scryfallId } }) ?? await newest(db, target)
    : target.setCode && target.collectorNumber ? await db.card.findFirst({ where: {
      setCode: { equals: target.setCode, mode: "insensitive" }, collectorNumber: target.collectorNumber,
      name: { equals: target.name, mode: "insensitive" } } })
      ?? await newest(db, target)
    : await newest(db, target);
  if (!card) return null;
  const related = await buildRelatedCardMetadataByScryfallId([{ card }]);
  return cardDrawerRow(card, { finish: target.finish, preferredPriceProvider, related,
    grouped: !target.cardId && !target.scryfallId && !(target.setCode && target.collectorNumber) });
}

function newest(db: Prisma.TransactionClient, target: CardDrawerTarget) {
  return db.card.findFirst({ where: target.oracleId ? { oracleId: target.oracleId } : { name: { equals: target.name, mode: "insensitive" } },
    orderBy: [{ releasedAt: { sort: "desc", nulls: "last" } }, { id: "asc" }] });
}
