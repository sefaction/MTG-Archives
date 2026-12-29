import {
  type Prisma,
  DeckFormat,
  DeckSection,
  DefaultCollectionVisibility,
  Visibility,
} from "@prisma/client";
import { deckTokens, type DeckToken } from "./deck-tokens";
import { publicDeckWhere } from "./decks";
import { prisma } from "./prisma";
import { withMainLeague } from "./deck-versions";
import { resolveDeckVisibility } from "./visibility";

export type DeckSnapshotImageUris = {
  small?: string;
  normal?: string;
  large?: string;
  png?: string;
  art_crop?: string;
  border_crop?: string;
};

/** Printed numbers. Text, because some are * or X. */
type DeckSnapshotStats = {
  power?: string | null;
  toughness?: string | null;
  loyalty?: string | null;
  defense?: string | null;
};

export type DeckSnapshotFace = DeckSnapshotStats & {
  name: string;
  manaCost: string | null;
  typeLine: string;
  imageUris: DeckSnapshotImageUris;
};

export type DeckSnapshotCardPrinting = DeckSnapshotStats & {
  id: string;
  scryfallId: string | null;
  name: string;
  manaCost: string | null;
  manaValue: number | null;
  typeLine: string;
  colors: string[];
  colorIdentity: string[];
  producedMana: string[] | null;
  layout: string | null;
  imageUri: string | null;
  imageUris: DeckSnapshotImageUris;
  cardFaces: DeckSnapshotFace[];
  setCode: string;
  collectorNumber: string;
};

export type DeckSnapshotEntry = {
  id: string;
  cardId: string | null;
  cardName: string;
  section: DeckSection;
  quantity: number;
  isCommander: boolean;
  card: DeckSnapshotCardPrinting | null;
};

export type DeckSnapshot = {
  memberLeague: { id: string; name: string; seasonLocationTypeId: string | null } | null;
  /** Set when this list is a version kept inside another deck. */
  mainDeck: { id: string; name: string } | null;
  isLeagueDeck: boolean;
  canManage: boolean;
  canHunt: boolean;
  id: string;
  name: string;
  description: string | null;
  /** The deck has a primer, or this person could write one. */
  showPrimer: boolean;
  format: DeckFormat;
  visibility: Visibility;
  effectiveVisibility: DefaultCollectionVisibility;
  ownerDisplayName: string;
  cards: DeckSnapshotEntry[];
  tokens: DeckToken[];
};

function withoutParts<T extends { allParts: unknown }>({ allParts: _allParts, ...card }: T) {
  return card;
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];
}

function imageUris(value: unknown): DeckSnapshotImageUris {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  return Object.fromEntries(
    ["small", "normal", "large", "png", "art_crop", "border_crop"]
      .map((key) => [key, source[key]])
      .filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
  );
}

function stats(face: Record<string, unknown>): DeckSnapshotStats {
  return Object.fromEntries(["power", "toughness", "loyalty", "defense"]
    .filter((key) => typeof face[key] === "string").map((key) => [key, face[key]]));
}

function cardFaces(value: unknown): DeckSnapshotFace[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (face): face is Record<string, unknown> =>
        Boolean(face) && typeof face === "object" && !Array.isArray(face),
    )
    .map((face) => ({
      name: typeof face.name === "string" ? face.name : "",
      manaCost:
        typeof (face.manaCost ?? face.mana_cost) === "string"
          ? String(face.manaCost ?? face.mana_cost)
          : null,
      typeLine:
        typeof (face.typeLine ?? face.type_line) === "string"
          ? String(face.typeLine ?? face.type_line)
          : "",
      imageUris: imageUris(face.imageUris ?? face.image_uris),
      ...stats(face),
    }));
}

export async function loadVisibleDeckSnapshot(
  deckId: string,
  user: { id: string; playerId: string | null } | null,
  adminModeEnabled = false,
  store: Pick<Prisma.TransactionClient, "deck"> = prisma,
): Promise<DeckSnapshot | null> {
  const visibilityFilter = adminModeEnabled ? {} : {
    OR: [...(user ? [{ ownerUserId: user.id }] : []), publicDeckWhere()],
  };
  const leagueSelect = { select: { league: { select: {
    id: true, name: true, seasonLocationTypeId: true,
    members: { where: { active: true, userId: user?.id ?? "__anonymous__" }, select: { id: true } },
  } } } } as const;
  const found = await store.deck.findFirst({
    where: {
      id: deckId,
      ...visibilityFilter,
    },
    select: {
      id: true,
      name: true,
      description: true,
      primer: true,
      format: true,
      visibility: true,
      ownerUserId: true,
      commanderLeagueDeck: leagueSelect,
      mainDeck: { select: { id: true, name: true, commanderLeagueDeck: leagueSelect } },
      ownerUser: {
        select: {
          displayName: true,
          deckDefaultVisibility: true,
          isActive: true,
        },
      },
      cards: {
        orderBy: [{ section: "asc" }, { cardName: "asc" }, { id: "asc" }],
        select: {
          id: true,
          cardId: true,
          cardName: true,
          section: true,
          quantity: true,
          isCommander: true,
          card: {
            select: {
              id: true,
              scryfallId: true,
              name: true,
              manaCost: true,
              manaValue: true,
              typeLine: true,
              power: true,
              toughness: true,
              loyalty: true,
              defense: true,
              colors: true,
              colorIdentity: true,
              producedMana: true,
              layout: true,
              imageUri: true,
              imageUris: true,
              cardFaces: true,
              setCode: true,
              collectorNumber: true,
              allParts: true,
            },
          },
        },
      },
    },
  });
  if (!found) return null;
  const deck = withMainLeague(found);

  const league = deck.commanderLeagueDeck?.league;
  return {
    memberLeague: league?.members.length ? { id: league.id, name: league.name, seasonLocationTypeId: league.seasonLocationTypeId } : null,
    id: deck.id,
    canHunt: Boolean(user?.playerId && user.id === deck.ownerUserId && !deck.commanderLeagueDeck && !deck.mainDeck),
    name: deck.name,
    mainDeck: deck.mainDeck && { id: deck.mainDeck.id, name: deck.mainDeck.name },
    isLeagueDeck: Boolean(deck.commanderLeagueDeck),
    canManage: adminModeEnabled || user?.id === deck.ownerUserId,
    description: deck.description,
    showPrimer: !deck.mainDeck && (Boolean(deck.primer) || adminModeEnabled || user?.id === deck.ownerUserId),
    format: deck.format,
    visibility: deck.visibility,
    effectiveVisibility: resolveDeckVisibility(
      deck.ownerUser.deckDefaultVisibility,
      deck.visibility,
    ),
    ownerDisplayName: deck.ownerUser.displayName,
    tokens: deckTokens(deck.cards.filter((entry) => entry.section !== "MAYBEBOARD" || entry.isCommander)),
    cards: deck.cards.map((entry) => ({
      id: entry.id,
      cardId: entry.cardId,
      cardName: entry.cardName,
      section: entry.section,
      quantity: entry.quantity,
      isCommander: entry.isCommander,
      card: entry.card
        ? {
            ...withoutParts(entry.card),
            colors: stringArray(entry.card.colors),
            colorIdentity: stringArray(entry.card.colorIdentity),
            producedMana:
              entry.card.producedMana == null
                ? null
                : stringArray(entry.card.producedMana),
            imageUris: imageUris(entry.card.imageUris),
            cardFaces: cardFaces(entry.card.cardFaces),
          }
        : null,
    })),
  };
}

/** Adds the sizes the public catalog has for a deck's tokens. */
export async function withTokenStats(tokens: DeckToken[]): Promise<DeckToken[]> {
  const ids = tokens.flatMap((token) => token.scryfallId ?? []);
  const known = ids.length ? await prisma.card.findMany({
    where: { scryfallId: { in: ids } },
    select: { scryfallId: true, power: true, toughness: true, loyalty: true },
  }) : [];
  return tokens.map((token) => ({ ...token, ...known.find((card) => card.scryfallId === token.scryfallId) }));
}
