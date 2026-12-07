import type { HuntRequest } from "./card-hunt";
import type { HuntAdjustments } from "./pull-scope";

export function replacementRequestId(base: string, outgoing: string) {
  return JSON.stringify(["replace", base, outgoing]);
}

// Each chosen replacement redirects one occupied deck slot into the pull plan.
// Reducing the original request by the same amount preserves total deck size.
export function applyHuntReplacements(requests: HuntRequest[], choices: HuntAdjustments["replacements"]) {
  if (!choices?.length) return requests;
  const remaining = new Map(requests.map(row => [row.id, { ...row }]));
  const replacements: HuntRequest[] = [];
  const seen = new Set<string>();
  for (const choice of choices) {
    const row = remaining.get(choice.requestId);
    const outgoing = row?.deckCopies?.find(copy => copy.id === choice.outgoingId);
    const id = replacementRequestId(choice.requestId, choice.outgoingId);
    if (!row?.deckId || !outgoing || outgoing.stamp !== choice.outgoingStamp || seen.has(id) ||
        !row.alreadyInDeck || outgoing.quantity < 1 ||
        (choice.cardId === outgoing.cardId && choice.finish === outgoing.finish))
      throw Error("A replacement changed or is no longer available. Refresh the hunt and choose it again.");
    seen.add(id);
    replacements.push({ ...row, id, quantity: 1, alreadyInDeck: 0, deckCopies: [],
      cardId: choice.cardId, finish: choice.finish,
      replacement: { outgoing, returnTo: choice.returnTo } });
    row.quantity--;
    row.alreadyInDeck--;
    row.deckCopies = row.deckCopies?.filter(copy => copy.id !== outgoing.id);
  }
  return [...remaining.values()].filter(row => row.quantity > 0).concat(replacements);
}
