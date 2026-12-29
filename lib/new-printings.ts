import type { PrismaClient } from "@prisma/client";
import { normalizeCardName } from "./card-face-name";
import { upsertScryfallCard } from "./card-import";
import { withScryfallCardIdentity } from "./scryfall-card-identity";
import { searchNewestPrintingsResult } from "./scryfall";

const CHECK_AGAIN_MS = 6 * 60 * 60 * 1000;
const REMEMBER = 5000;
type Result = { checked: boolean; added: number };
const checks = new Map<string, { at: number; result: Promise<Result> }>();

/**
 * Add the paper printings Scryfall has for this card and the site does not, such as a new Secret Lair.
 * Cards already on the site are left alone. A card is checked once every few hours, and people asking
 * at the same moment share one request.
 */
export function addNewPrintings(db: PrismaClient, name: string, search = searchNewestPrintingsResult, save = upsertScryfallCard): Promise<Result> {
  const key = normalizeCardName(name);
  const last = checks.get(key);
  // The caller reads the site's own list, which already has what the earlier check added.
  if (last && Date.now() - last.at < CHECK_AGAIN_MS) return last.result;
  const result = check(db, name, search, save).catch(() => ({ checked: false, added: 0 }));
  checks.delete(key);
  checks.set(key, { at: Date.now(), result });
  if (checks.size > REMEMBER) checks.delete(checks.keys().next().value!);
  // A failed check is tried again next time.
  void result.then(({ checked }) => { if (!checked && checks.get(key)?.result === result) checks.delete(key); });
  return result;
}

async function check(db: PrismaClient, name: string, search: typeof searchNewestPrintingsResult, save: typeof upsertScryfallCard): Promise<Result> {
  const found = await search(name);
  if (!found.ok) return { checked: false, added: 0 };
  const cards = found.data.data.filter((card) => normalizeCardName(withScryfallCardIdentity(card).name) === normalizeCardName(name));
  const known = new Set((await db.card.findMany({
    where: { scryfallId: { in: cards.map((card) => card.id) } }, select: { scryfallId: true },
  })).map((card) => card.scryfallId));
  let added = 0;
  // One at a time: each save opens its own transaction.
  for (const card of cards) if (!known.has(card.id)) {
    await save(card, db);
    added++;
  }
  return { checked: true, added };
}
