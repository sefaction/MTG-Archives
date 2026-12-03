import assert from "node:assert/strict";
import test from "node:test";
import { tradeWishlistContext, type Transfer, type Wish } from "../lib/trade-wishlist-context";

const wish = (id: string, giver: string, printing = "p1", quantity = 1): Wish => ({
  id, ownerUserId: "me", ownerUser: { playerId: "alice" }, targetOwnerPlayerId: giver,
  targetOwnerPlayer: { displayName: giver }, quantity, cardId: printing, card: { name: "Sol Ring" },
});
const line = (status: Transfer["status"], quantity: number, giver = "Bob"): Transfer => ({
  status, quantity, giver, giverName: giver, recipient: "alice", cardId: "p1", name: "Sol Ring", tradeId: "trade-" + status,
});
test("only accepted copies cover the exact printing, giver and recipient", () => {
  const rows = [wish("full","Bob"), wish("partial","Cara","p1",4), wish("alt","Bob","p2")];
  const transfers = [line("PROPOSED",8), line("ACCEPTED_PENDING_EXCHANGE",1), line("PARTIALLY_COMMITTED",2,"Cara")];
  const ctx = tradeWishlistContext(rows,transfers,"me","alice");
  assert.deepEqual([...ctx.remaining.values()],[0,2,1]);
  assert.deepEqual(ctx.forWish(rows[2]).otherSources,[{id:"Cara",label:"Cara"}]);
  assert.equal(ctx.forWish(rows[2]).transfers.length,3);
  assert.equal(tradeWishlistContext(rows,[],"me","alice").remaining.get("full"),1);
});
test("a partner sees only their side of the wish and never someone else's alternative sources", () => {
  const inbound = {...wish("in","alice"),ownerUserId:"bob",ownerUser:{playerId:"Bob"}};
  const outbound = wish("out","Dana");
  const given = {...line("PROPOSED",1,"alice"),recipient:"Bob"};
  const ctx = tradeWishlistContext([inbound,outbound],[given,line("ACCEPTED_PENDING_EXCHANGE",1,"Dana")],"me","alice");
  assert.deepEqual(ctx.forWish(inbound).otherSources,[]);
  assert.deepEqual(ctx.forWish(inbound).transfers,[given]);
  assert.equal(ctx.remaining.get("in"),1);
});
