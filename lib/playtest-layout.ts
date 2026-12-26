import type { PlaytestCard } from "./playtest";

export type Spot = { x: number; y: number };
export type BoardSize = { width: number; height: number; card: number };

const GAP = 8;
const clamp = (value: number) => Math.max(0, Math.min(100, value));
export const isLand = (card: PlaytestCard) =>
  /\bland\b/i.test(card.entry.card?.cardFaces[card.faceIndex]?.typeLine || card.entry.card?.typeLine || "");
export const cardHeight = (width: number) => (width * 680) / 488;

/** Where a pointer position puts a card's top left corner, as a share of the room the card can move in. */
export function spotAt(left: number, top: number, board: BoardSize): Spot {
  const roomX = board.width - board.card, roomY = board.height - cardHeight(board.card);
  return { x: roomX > 0 ? clamp((left / roomX) * 100) : 0, y: roomY > 0 ? clamp((top / roomY) * 100) : 0 };
}

/**
 * A place for every battlefield card on the free table. Cards that were dragged stay where they are.
 * The rest line up in the gaps: lands from the bottom, everything else from the top.
 */
export function boardSpots(cards: PlaytestCard[], board: BoardSize): Map<string, Spot> {
  const spots = new Map<string, Spot>();
  for (const card of cards) if (card.position) spots.set(card.instanceId, card.position);
  const height = cardHeight(board.card);
  const roomX = Math.max(1, board.width - board.card), roomY = Math.max(1, board.height - height);
  const columns = Math.max(1, Math.floor((board.width + GAP) / (board.card + GAP)));
  const rows = Math.max(1, Math.floor((board.height + GAP) / (height + GAP)));
  const taken = [...spots.values()];
  const free = (spot: Spot) => !taken.some((other) =>
    Math.abs(((spot.x - other.x) / 100) * roomX) < board.card * 0.6 && Math.abs(((spot.y - other.y) / 100) * roomY) < height * 0.6);
  let crowded = 0;
  for (const card of cards) {
    if (card.position) continue;
    const slots: Spot[] = [];
    for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
      const y = clamp((row * (height + GAP) * 100) / roomY);
      slots.push({ x: clamp((column * (board.card + GAP) * 100) / roomX), y: isLand(card) ? 100 - y : y });
    }
    let spot = slots.find(free);
    if (!spot) {
      // A full table piles up, a little to the side each time round so every card can still be reached.
      const slot = slots[crowded % slots.length]!, round = 1 + Math.floor(crowded / slots.length);
      spot = { x: clamp(slot.x + round * 3), y: clamp(slot.y + (isLand(card) ? -4 : 4) * round) };
      crowded += 1;
    }
    taken.push(spot);
    spots.set(card.instanceId, spot);
  }
  return spots;
}
