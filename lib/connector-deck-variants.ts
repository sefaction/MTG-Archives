import type { Prisma } from "@prisma/client";
import { readVersionSwitch } from "./deck-version-switch";
import { activeDeckTradeStatuses } from "./deck-write-fence";
import { MemberInputError } from "./connector-input-error";

type Tx = Prisma.TransactionClient;

// Editable child decks are not the historical snapshots used for game logs.
// Scope both sides to the member before reading the site's inventory plan.
export async function requirePersonalMain(tx: Tx, ownerUserId: string, mainDeckId: string) {
  const main = await tx.deck.findFirst({
    where: { id: mainDeckId, ownerUserId, mainDeckId: null, commanderLeagueDeck: null },
    select: { id: true, name: true },
  });
  if (!main) throw new MemberInputError("Choose an ordinary Main deck you own.");
  return main;
}

export async function compareVariant(tx: Tx, ownerUserId: string, input: {
  mainDeckId: string; variantId: string; offset: number; limit: number;
}) {
  const { mainDeckId, variantId, offset, limit } = input;
  const main = await requirePersonalMain(tx, ownerUserId, mainDeckId);
  const variant = await tx.deck.findFirst({
    where: { id: variantId, ownerUserId, mainDeckId, visibility: "PRIVATE" },
    select: { id: true, name: true },
  });
  if (!variant) throw new MemberInputError("Choose an editable version of this Main deck.");
  const plan = await readVersionSwitch(tx, variant.id);
  const reserved = await tx.tradeDeckBundle.findFirst({
    where: { deckId: main.id, trade: { status: { in: activeDeckTradeStatuses } } },
    select: { id: true },
  });
  // List changes and physical movement can describe the same copies.
  const rows = [
    ...plan.added.map(row => ({ kind: "add", ...row })),
    ...plan.cut.map(row => ({ kind: "cut", ...row })),
    ...plan.takeOut.map(row => ({ kind: "take_out", ...row })),
    ...plan.putIn.map(row => ({ kind: "put_in", ...row })),
    ...plan.stays.map(row => ({ kind: "stay", ...row })),
  ];
  return {
    main, variant, sameList: plan.sameList, totals: plan.totals,
    mainReservedForTrade: Boolean(reserved), proxyRowsClearedIfSwitched: plan.clearedProxies,
    rows: rows.slice(offset, offset + limit), totalRows: rows.length,
    nextOffset: offset + limit < rows.length ? offset + limit : null,
    guidance: "Compare add/cut separately from physical moves. This is a live estimate. Refresh after changes. Use Compare on the site to make a version Main.",
  };
}
