import { pullTradeLineIntoHolding } from "../lib/trade-pull-holding";
import { readTradePull } from "../lib/trade-pull";
import { deckLocationName, ensureDeckLocation } from "../lib/deck-commitments";
import { seedMemberPriceDigest } from "./ci/member-price-digest-fixture";
import { moveInventoryStorageBatch } from "../lib/inventory-storage-move";
import { verifyPhysicalStock } from "./verify-physical-stock";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { createDeckVersion } from "../lib/deck-versions";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createScanConnectorServer } from "../lib/scan-connector-tools";
import {
  CONNECTOR_CLIENT_ID,
  connectorResource,
  pkceChallenge,
} from "../lib/scan-connector-policy";
import {
  createConnectorAuthorization,
  exchangeConnectorToken,
  revokeConnectorToken,
} from "../lib/scan-connector-auth";

async function connect(
  db: PrismaClient,
  userId: string,
  scope: string,
  write: boolean,
  admin: { adminMode: boolean; userDirectory?: boolean; deliveryHealth?: boolean; processingHealth?: boolean; statistics?: boolean } = { adminMode: false },
) {
  const verifier = randomUUID() + randomUUID();
  const redirect = "https://chatgpt.com/connector_platform_oauth_redirect";
  const params = new URLSearchParams({
    response_type: "code",
    client_id: CONNECTOR_CLIENT_ID,
    resource: connectorResource(),
    redirect_uri: redirect,
    code_challenge_method: "S256",
    code_challenge: pkceChallenge(verifier),
    scope,
    state: randomUUID(),
  });
  const callback = await createConnectorAuthorization(db, userId, params, {
    archiveWrite: write,
    confirm: false,
    allUsers: false,
    ...admin,
  });
  const issued = await exchangeConnectorToken(
    db,
    new URLSearchParams({
      grant_type: "authorization_code",
      client_id: CONNECTOR_CLIENT_ID,
      resource: connectorResource(),
      redirect_uri: redirect,
      code_verifier: verifier,
      code: new URL(callback).searchParams.get("code")!,
    }),
  );
  assert(issued);
  const server = createScanConnectorServer(db, issued.access_token);
  const client = new Client({ name: "member-connector-test", version: "1" });
  const [front, back] = InMemoryTransport.createLinkedPair();
  await server.connect(back);
  await client.connect(front);
  return {
    token: issued.access_token,
    scopes: issued.scope,
    client,
    call: async (name: string, args: Record<string, unknown> = {}) => {
      const reply = await client.callTool({ name, arguments: args });
      if (reply.isError) throw new Error(JSON.stringify(reply.content));
      const [content] = reply.content as Array<{ text: string }>;
      return JSON.parse(content.text);
    },
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}
export async function verifyMemberConnector(db: PrismaClient) {
  const tag = "member-connector-" + randomUUID(),
    ids = [tag + "-a", tag + "-b"];
  const connections: Awaited<ReturnType<typeof connect>>[] = [];
  const card = await db.card.create({
    data: {
      name: tag,
      typeLine: "Land",
      setCode: "tst",
      collectorNumber: "1",
      rarity: "common",
      lang: "en",
    },
  });
  try {
    for (const id of ids) {
      await db.player.create({ data: { id, name: id, displayName: id } });
      await db.user.create({
        data: {
          id,
          username: id,
          displayName: id,
          passwordHash: "fixture-only",
          playerId: id,
        },
      });
      await db.inventoryLocation.create({
        data: { id, ownerPlayerId: id, name: id, normalizedName: id },
      });
    }
    async function member(id: string, scopes: string, write = false) {
      const linked = await connect(db, id, scopes, write);
      connections.push(linked);
      return linked;
    }
    const old = await member(ids[0], "scans:read"),
      reader = await member(ids[0], "archive:read archive:write");
    const owner = await member(ids[0], "archive:read archive:write", true),
      other = await member(ids[1], "archive:read archive:write", true);
    // Each member sees only their own sharing choices. Keep the existing
    // preference fields stable and normalize duplicate saved categories.
    const preferences = "get_preferences";
    const original = await reader.call(preferences);
    const privateSettings = (await other.call(preferences)).sharing;
    assert.deepEqual(original.sharing, privateSettings);
    assert.equal(original.displayName, ids[0]);
    assert.deepEqual(privateSettings.publicWishlistCategories, []);
    await db.user.update({ where: { id: ids[0] }, data: {
      inventoryDefaultVisibility: "PUBLIC", publicDisplayName: "Fixture public name",
      publicInventoryHidePricing: true, publicInventoryHideDecks: true, publicCardRequestsEnabled: true,
      publicWishlistCategories: ["sets", "manual", "sets"],
    } });
    const current = await reader.call(preferences);
    assert.deepEqual(current, { ...original, sharing: {
      inventoryDefaultVisibility: "PUBLIC", deckDefaultVisibility: "PRIVATE", publicDisplayName: "Fixture public name",
      personalizedInventory: { hidePricing: true, hideDeckCopies: true, acceptCardRequests: true },
      publicWishlistCategories: ["manual", "sets"],
    } });
    assert.deepEqual((await other.call(preferences)).sharing, privateSettings);
    assert(!("passwordHash" in current || "username" in current || "id" in current));
    await assert.rejects(old.call(preferences), /authorized/);
    await db.user.update({ where: { id: ids[0] }, data: {
      inventoryDefaultVisibility: "PRIVATE", publicDisplayName: null,
      publicInventoryHidePricing: false, publicInventoryHideDecks: false, publicCardRequestsEnabled: false,
      publicWishlistCategories: [],
    } });
    assert.deepEqual(await reader.call(preferences), original);
    await verifyPhysicalStock(db, owner, other, ids, card.id);
    // Discover round IDs without requiring an existing game or guessing another league's IDs.
    const leagueId = tag + "-season";
    try {
      await db.commanderLeague.create({ data: {
        id: leagueId, name: tag, year: 2026, slug: tag, createdByUserId: ids[0],
        members: { create: [{ userId: ids[0] }, { userId: ids[1], active: false }] },
        rounds: { create: [2, 1].map(monthNumber => ({
          id: tag + "-round-" + monthNumber, monthNumber, name: "Round " + monthNumber,
          startDate: new Date(Date.UTC(2026, monthNumber - 1, 1)),
          endDate: new Date(Date.UTC(2026, monthNumber, 0)),
          setCode: "TST", tradeLimit: 3, podRollWinners: ["privateMarker"],
        })) },
      } });
      const roundId = tag + "-round-1";
      for (const status of ["COMPLETED", "DRAFT"] as const) {
        await db.commanderLeagueGame.create({ data: {
          leagueId, roundId, createdByUserId: ids[0], status, playedAt: new Date(), notes: "privateMarker",
        } });
      }
      const rounds = (afterMonth?: number) => reader.call("list_league_rounds", { leagueId, afterMonth, limit: 1 });
      const first = await rounds();
      assert.equal(first.total, 2);
      assert.equal(first.rows.length, 1);
      assert.equal(first.rows[0].id, roundId);
      assert.equal(first.rows[0].completedGames, 1);
      assert.equal(first.nextAfterMonth, 1);
      const last = await rounds(first.nextAfterMonth);
      assert.equal(last.total, 2);
      assert.equal(last.rows[0].monthNumber, 2);
      assert.equal(last.rows[0].completedGames, 0);
      assert.equal(last.nextAfterMonth, null);
      const games = await reader.call("list_league_games", { leagueId, roundId: first.rows[0].id, limit: 1 });
      assert.equal(games.total, 2);
      assert(games.nextAfterId);
      const tail = await reader.call("list_league_games", { leagueId, roundId, afterId: games.nextAfterId, limit: 1 });
      assert.equal(tail.total, 2);
      assert.equal(tail.nextAfterId, null);
      assert.notEqual(games.rows[0].id, tail.rows[0].id);
      assert(!JSON.stringify([first, last, games, tail]).includes("privateMarker"));
      const empty = { leagueId, roundId: last.rows[0].id };
      assert.equal((await reader.call("list_league_games", empty)).total, 0);
      assert.equal((await reader.call("get_league_standings", empty)).completedGames, 0);
      assert.equal((await reader.call("get_league_standings", { leagueId, roundId })).completedGames, 1);
      for (const name of ["list_league_rounds", "list_league_games"]) {
        const denied = await other.call(name, { leagueId });
        assert.equal(denied.total, 0);
        assert.deepEqual(denied.rows, []);
        await assert.rejects(old.call(name, { leagueId }), /authorized/);
      }
      await db.commanderLeagueMember.updateMany({ where: { leagueId }, data: { active: false } });
      assert.equal((await rounds()).total, 0);
    } finally {
      await db.commanderLeagueGame.deleteMany({ where: { leagueId } });
      await db.commanderLeague.deleteMany({ where: { id: leagueId } });
    }
    const outsider = tag + "-history-outsider";
    const timelineId = tag + "-history-a";
    try {
      await db.player.create({ data: { id: outsider, name: outsider, displayName: outsider } });
      const proposedAt = new Date();
      await db.trade.createMany({ data: [
        { id: timelineId, proposerPlayerId: ids[0], receiverPlayerId: outsider, status: "CANCELLED", proposedAt },
        { id: tag + "-history-b", proposerPlayerId: outsider, receiverPlayerId: ids[0], status: "CANCELED", proposedAt },
      ] });
      await db.tradeEvent.createMany({ data: ["a", "b"].map(suffix => ({
        id: timelineId + suffix, tradeId: timelineId, createdAt: proposedAt, eventType: "fixture",
        actorPlayerId: outsider, metadataJson: { privateMarker: true },
      })) });
      const filter = { query: outsider, status: "CANCELLED", limit: 1 };
      const first = await reader.call("search_trade_history", filter);
      assert.equal(first.total, 2);
      assert.equal(first.rows.length, 1);
      const second = await owner.call("search_trade_history", { ...filter, before: first.nextBefore });
      assert.equal(second.total, 2);
      assert.equal(second.nextBefore, null);
      assert.equal(second.rows[0].id, timelineId);
      assert.notEqual(second.rows[0].id, first.rows[0].id);
      assert.equal((await other.call("search_trade_history", filter)).total, 0);
      const eventPage = { tradeId: timelineId, limit: 1 };
      const events = await reader.call("list_trade_events", eventPage);
      assert.equal(events.total, 2);
      assert.equal(events.rows[0].actorPlayer.displayName, outsider);
      assert(!JSON.stringify(events).includes("privateMarker"));
      const tail = await reader.call("list_trade_events", { ...eventPage, after: events.nextAfter });
      assert.notEqual(events.rows[0].id, tail.rows[0].id);
      assert.equal(tail.nextAfter, null);
      await assert.rejects(other.call("list_trade_events", eventPage), /unavailable/);
      await assert.rejects(old.call("list_trade_events", eventPage), /authorized/);
      const batchId = tag + "-history";
      await db.importBatch.create({ data: {
        id: batchId, selectedPlayerId: ids[0], selectedOriginalOpenerId: ids[1],
        status: "PENDING", importType: "fixture", filename: "fixture.csv", totalRows: 4,
        items: { create: ["ERROR", "ERROR", "MATCHED"].map((status, rowNumber) => ({
          rowNumber: rowNumber + 1, status, rawRowJson: { privateMarker: true }, parsedRowJson: {},
        })) },
        resolutionJobs: { create: { status: "RUNNING", processedRows: 1, errorSummary: "privateMarker" } },
      } });
      const progress = await reader.call("get_import_progress", { batchId });
      assert.equal(progress.reportedRows, 4);
      assert.equal(progress.storedRows, 3);
      assert.deepEqual(progress.byStatus, [{ status: "ERROR", count: 2 }, { status: "MATCHED", count: 1 }]);
      assert.equal(progress.latestResolution.processedRows, 1);
      assert(!JSON.stringify(progress).includes("privateMarker"));
      await assert.rejects(other.call("get_import_progress", { batchId }), /unavailable/);
      await assert.rejects(old.call("get_import_progress", { batchId }), /authorized/);
    } finally {
      await db.importBatchItem.deleteMany({ where: { importBatchId: tag + "-history" } });
      await db.importBatch.deleteMany({ where: { id: tag + "-history" } });
      await db.tradeEvent.deleteMany({ where: { tradeId: timelineId } });
      await db.trade.deleteMany({ where: { id: { in: [timelineId, tag + "-history-b"] } } });
      await db.player.deleteMany({ where: { id: outsider } });
    }
    const directoryScopes = "archive:read admin:users:read";
    const notification = { category: "test", type: "test", title: "Inbox fixture", createdAt: new Date(0) };
    await db.notification.createMany({ data: [ids[0], ids[0], ids[1]].map(recipientUserId => ({ ...notification, recipientUserId })) });
    const inbox = await owner.call("list_notifications", { limit: 1 });
    assert.equal(inbox.unreadCount, 2);
    assert.ok(inbox.nextAfterId);
    const arrival = await db.notification.create({ data: { ...notification, recipientUserId: ids[0], createdAt: new Date() } });
    const nextPage = await owner.call("list_notifications", { limit: 1, before: inbox.before, afterId: inbox.nextAfterId });
    assert.equal(nextPage.rows.length, 1);
    assert.equal(nextPage.nextAfterId, null);
    assert.notEqual(nextPage.rows[0].id, arrival.id);
    await assert.rejects(reader.call("mark_inbox_read", { before: inbox.before }));
    await assert.rejects(owner.call("mark_inbox_read", { before: "2100-01-01T00:00:00.000Z" }));
    assert.equal((await owner.call("mark_inbox_read", { before: inbox.before })).count, 2);
    assert.equal((await owner.call("mark_inbox_read", { before: inbox.before })).count, 0);
    assert.equal((await db.notification.findUniqueOrThrow({ where: { id: arrival.id } })).readAt, null);
    assert.equal(await db.notification.count({ where: { recipientUserId: ids[1], readAt: null } }), 1);
    const requestData = { ownerUserId: ids[0], guestName: "Fixture guest", note: "Fixture note", cardCount: 2, lineCount: 1,
      lines: { create: { position: 0, cardId: card.id, cardName: card.name, setCode: card.setCode, collectorNumber: "1", quantity: 2, availableAtSubmit: 3 } } };
    const request = await db.cardRequest.create({ data: { ...requestData, reference: randomUUID(), createdAt: new Date(0) } });
    await db.cardRequest.create({ data: { ...requestData, reference: randomUUID() } });
    const requests = await reader.call("list_card_requests", { limit: 1 });
    assert.equal(requests.counts.NEW, 2);
    assert.equal(requests.nextPage, 2);
    assert.equal(requests.rows[0].id, request.id);
    assert.notEqual((await reader.call("list_card_requests", { limit: 1, page: 2 })).rows[0].id, request.id);
    assert.equal((await other.call("list_card_requests")).counts.NEW, 0);
    const requestId = { requestId: request.id };
    const detail = await reader.call("get_card_request", requestId);
    assert.equal(detail.lines[0].availableAtSubmit, 3);
    assert.equal(detail.lines[0].availableNow, 0);
    assert.equal(detail.lines[0].cardId, card.id);
    await assert.rejects(other.call("get_card_request", requestId));
    const hunt = { sources: [{ kind: "REQUEST", id: "guest", ...requestId }] };
    assert.equal((await reader.call("plan_card_hunt", { hunt })).sources[0].id, "guest");
    await assert.rejects(other.call("plan_card_hunt", { hunt }));
    const progress = { ...requestId, expectedStatus: "NEW", status: "IN_PROGRESS" };
    await assert.rejects(reader.call("set_card_request_status", progress));
    await assert.rejects(other.call("set_card_request_status", progress));
    assert.equal((await owner.call("set_card_request_status", progress)).status, "IN_PROGRESS");
    await assert.rejects(owner.call("set_card_request_status", { ...progress, status: "DONE" }), /changed/);
    const done = { ...requestId, expectedStatus: "IN_PROGRESS", status: "DONE" };
    await owner.call("set_card_request_status", done);
    const closed = await reader.call("get_card_request", requestId);
    assert.ok(closed.closedAt);
    await owner.call("set_card_request_status", done);
    assert.equal((await reader.call("get_card_request", requestId)).closedAt, closed.closedAt);
    await assert.rejects(owner.call("set_card_request_status", { ...requestId, expectedStatus: "DONE", status: "DECLINED" }));
    await owner.call("set_card_request_status", { ...requestId, expectedStatus: "DONE", status: "IN_PROGRESS" });
    assert.equal((await reader.call("get_card_request", requestId)).closedAt, null);
    const oracle = randomUUID(), setPrinting = randomUUID(), alternative = randomUUID();
    const setCard = { name: tag + "-set-wish", oracleId: oracle, collectorNumber: "7", rarity: "common", typeLine: "Artifact", digital: false, lang: "en" };
    await db.card.createMany({ data: [
      { ...setCard, id: setPrinting, scryfallId: setPrinting, setCode: "tst" },
      { ...setCard, id: alternative, scryfallId: alternative, setCode: "alt" },
    ] });
    try {
      const target = { ownerUserId: ids[0], setCode: "tst", cardName: setCard.name, preferredFinish: "nonfoil" };
      const group = await db.collectorWishlistItem.create({ data: { ...target, mode: "grouped", targetKey: oracle } });
      const variant = await db.collectorWishlistItem.create({ data: { ...target, mode: "variants", targetKey: setPrinting + ":nonfoil", collectorNumber: "7" } });
      await db.user.update({ where: { id: ids[0] }, data: { publicWishlistCategories: ["sets"] } });
      const mine = async () => (await reader.call("list_set_completion_wishes")).rows.map((row: { id: string }) => row.id);
      const shared = () => other.call("get_public_wishlist", { username: ids[0] });
      const stock = { cardId: setPrinting, quantity: 1, condition: "NM", language: "EN" };
      await db.inventoryItem.create({ data: { ...stock, currentOwnerId: ids[1] } });
      const held = await db.inventoryItem.create({ data: { ...stock, currentOwnerId: ids[0], foilStatus: "FOIL" } });
      assert.deepEqual(await mine(), [variant.id], "the specific printing covers the overlapping group without an extra request");
      assert.equal((await shared()).rows[0].quantity, 1);
      await db.inventoryItem.update({ where: { id: held.id }, data: { foilStatus: "NONFOIL", language: "FR" } });
      assert.deepEqual(await mine(), [variant.id]);
      await db.inventoryItem.update({ where: { id: held.id }, data: { language: "en" } });
      assert.deepEqual(await mine(), []);
      assert.equal((await shared()).totalMatches, 0);
      await db.inventoryItem.update({ where: { id: held.id }, data: { quantity: 0 } });
      assert.deepEqual(await mine(), [variant.id]);
      await db.inventoryItem.update({ where: { id: held.id }, data: { cardId: alternative, quantity: 1, foilStatus: "FOIL" } });
      await db.collectorWishlistItem.update({ where: { id: variant.id }, data: { allowOtherSets: true, allowOtherFinishes: true } });
      assert.deepEqual(await mine(), [group.id], "the alternate satisfies only the wish that accepts it");
      await db.inventoryItem.update({ where: { id: held.id }, data: { currentOwnerId: ids[1] } });
      assert.deepEqual(await mine(), [variant.id]);
      assert.equal((await shared()).rows[0].quantity, 1);
      const matches = "list_wishlist_matches";
      const search = { cardName: setCard.name.toUpperCase(), limit: 1 };
      await assert.rejects(old.call(matches, search));
      assert.equal((await reader.call(matches, search)).totalMatches, 0, "private stock stays hidden");
      const reverse = await other.call(matches, { ...search, direction: "have" });
      assert.equal(reverse.totalMatches, 2);
      assert.equal(reverse.rows[0].member, ids[0]);
      assert.deepEqual(reverse.rows[0].reasons, [{ label: "Set Completion", quantity: 1 }]);
      await db.user.update({ where: { id: ids[0] }, data: { publicWishlistCategories: [] } });
      assert.equal((await other.call(matches, { ...search, direction: "have" })).totalMatches, 0);
      await db.user.update({ where: { id: ids[1] }, data: { inventoryDefaultVisibility: "PUBLIC" } });
      const first = await reader.call(matches, search);
      assert.equal(first.totalMatches, 2);
      assert.equal(first.nextOffset, 1);
      assert.equal(first.rows[0].member, ids[1]);
      const second = await reader.call(matches, { ...search, offset: first.nextOffset });
      assert.equal(second.nextOffset, null);
      assert.notEqual(first.rows[0].setCode, second.rows[0].setCode);
      assert.equal((await reader.call(matches, { cardName: tag + "-no-match" })).totalMatches, 0);
      const saved = await db.collectorWishlistItem.findUniqueOrThrow({ where: { id: variant.id } });
      assert.ok(saved.allowOtherSets && saved.allowOtherFinishes);
      assert.equal(await db.collectorWishlistItem.count({ where: { ownerUserId: ids[0] } }), 2);
    } finally {
      await db.user.update({ where: { id: ids[0] }, data: { publicWishlistCategories: [] } });
      await db.user.update({ where: { id: ids[1] }, data: { inventoryDefaultVisibility: "PRIVATE" } });
      await db.collectorWishlistItem.deleteMany({ where: { ownerUserId: ids[0], cardName: setCard.name } });
      await db.inventoryItem.deleteMany({ where: { cardId: { in: [setPrinting, alternative] } } });
      await db.card.deleteMany({ where: { id: { in: [setPrinting, alternative] } } });
    }
    const checked = { adminMode: true, userDirectory: true };
    const adminId = tag + "-admin";
    await db.user.create({ data: {
      id: adminId, username: adminId, displayName: adminId, role: "ADMIN", passwordHash: "fixture-only",
    } });
    try {
      await assert.rejects(connect(db, ids[0], directoryScopes, false, checked));
      await assert.rejects(connect(db, adminId, directoryScopes, false, { ...checked, adminMode: false }));
      await assert.rejects(connect(db, adminId, "archive:read", false, checked));
      const unchecked = await connect(db, adminId, directoryScopes, false);
      connections.push(unchecked);
      await assert.rejects(unchecked.call("list_admin_accounts"), /administrator/);
      await assert.rejects(owner.call("list_admin_accounts"), /administrator/);
      const directory = await connect(db, adminId, directoryScopes, false, checked);
      connections.push(directory);
      const first = await directory.call("list_admin_accounts", { search: tag, limit: 1 });
      assert.equal(first.totalAccounts, 3);
      assert.equal(first.rows.length, 1);
      assert.deepEqual(Object.keys(first.rows[0]).sort(), ["id", "username", "displayName", "role", "isActive", "player"].sort());
      const rest = await directory.call("list_admin_accounts", { search: tag, afterId: first.nextAfterId });
      assert.equal(rest.rows.length, 2);
      assert.equal(rest.nextAfterId, null);
      assert.equal((await directory.call("list_admin_accounts", { search: tag, role: "ADMIN" })).rows[0].id, adminId);
      await assert.rejects(directory.call("list_all_open_batches"));
      await assert.rejects(directory.call("create_deck", { name: "Read-only account directory" }));
      const healthScopes = "archive:read admin:deliveries:read";
      const healthOptIn = { adminMode: true, deliveryHealth: true };
      await assert.rejects(connect(db, ids[0], healthScopes, false, healthOptIn));
      await assert.rejects(connect(db, adminId, healthScopes, false, { ...healthOptIn, adminMode: false }));
      await assert.rejects(connect(db, adminId, directoryScopes, false, healthOptIn));
      const noHealth = await connect(db, adminId, healthScopes, false);
      connections.push(noHealth);
      for (const denied of [reader, owner, directory, noHealth]) {
        await assert.rejects(denied.call("get_admin_delivery_health"), /administrator/);
        await assert.rejects(denied.call("list_admin_delivery_attempts", { jobId: "missing" }), /administrator/);
      }
      const health = await connect(db, adminId, healthScopes, false, healthOptIn);
      connections.push(health);
      assert.equal(health.scopes, healthScopes);
      await assert.rejects(health.call("list_admin_accounts"), /administrator/);
      const createdAt = new Date("2026-09-01T00:00:00.000Z");
      const baseJob = { transport: tag, sourceId: tag, payloadJson: { internal: "private fixture" }, createdAt };
      const sent = await db.notificationDeliveryJob.create({ data: { ...baseJob, id: tag + "-z", destinationKey: "first", status: "SENT" } });
      const failed = await db.notificationDeliveryJob.create({ data: {
        ...baseJob, id: tag + "-a", destinationKey: "second", status: "FAILED", attemptCount: 2, lastError: "private fixture",
        attempts: { create: [1, 2].map(attemptNumber => ({ attemptNumber, status: "FAILED" as const, startedAt: createdAt, errorMessage: "private fixture" })) },
      } });
      const healthPage = await health.call("get_admin_delivery_health", { transport: tag, limit: 1 });
      assert.deepEqual(healthPage.byStatus, { PENDING: 0, SENDING: 0, SENT: 1, FAILED: 1 });
      assert.deepEqual(healthPage.rows.map((row: { id: string }) => row.id), [sent.id]);
      const older = await health.call("get_admin_delivery_health", { transport: tag, before: healthPage.nextBefore });
      assert.deepEqual(older.rows.map((row: { id: string }) => row.id), [failed.id]);
      assert.equal(older.nextBefore, null);
      const failedOnly = await health.call("get_admin_delivery_health", { transport: tag, status: "FAILED" });
      assert.deepEqual(failedOnly.byStatus, healthPage.byStatus);
      assert.deepEqual(failedOnly.rows, older.rows);
      for (const field of ["payloadJson", "destinationKey", "lastError", "claimToken"]) assert.ok(!(field in older.rows[0]));
      const attempts = await health.call("list_admin_delivery_attempts", { jobId: failed.id, limit: 1 });
      assert.equal(attempts.rows[0].attemptNumber, 2);
      assert.equal(attempts.rows[0].errorMessage, undefined);
      const earlier = await health.call("list_admin_delivery_attempts", { jobId: failed.id, beforeAttempt: attempts.nextBeforeAttempt });
      assert.deepEqual(earlier.rows.map((row: { attemptNumber: number }) => row.attemptNumber), [1]);
      assert.equal(earlier.nextBeforeAttempt, null);
      const processingTool = "get_admin_processing_health";
      const processingScopes = "archive:read admin:processing:read";
      const processingOptIn = { adminMode: true, processingHealth: true };
      await assert.rejects(connect(db, ids[0], processingScopes, false, processingOptIn));
      await assert.rejects(connect(db, adminId, processingScopes, false, { ...processingOptIn, adminMode: false }));
      await assert.rejects(connect(db, adminId, healthScopes, false, processingOptIn));
      const noProcessing = await connect(db, adminId, processingScopes, false);
      connections.push(noProcessing);
      for (const denied of [reader, directory, health, noProcessing]) {
        await assert.rejects(denied.call(processingTool), /administrator/);
      }
      const processing = await connect(db, adminId, processingScopes, false, processingOptIn);
      connections.push(processing);
      assert.equal(processing.scopes, processingScopes);
      await assert.rejects(processing.call("list_admin_accounts"), /administrator/);
      await assert.rejects(processing.call("get_admin_delivery_health"), /administrator/);
      await assert.rejects(processing.call("list_all_open_batches"));
      await db.acquisitionCatalogRefresh.create({ data: {
        id: tag, sourceDigest: tag, sourceType: "fixture", requestedByUserId: adminId, sourceBytes: BigInt(100),
        sourceUpdatedAt: new Date(), expectedRows: 12, processedRows: 5, createdCards: 5,
        createdAt: new Date("2099-01-01T00:00:00Z"), status: "FAILED", errorCode: "private fixture",
      } });
      const snapshot = await processing.call(processingTool);
      assert.equal(snapshot.latestCatalogRefresh.processedRows, 5);
      assert.equal(snapshot.latestCatalogRefresh.expectedRows, 12);
      assert.equal(snapshot.totalJobs, await db.acquisitionProcessingJob.count());
      for (const field of ["sourceDigest", "requestedByUserId", "errorCode", "sourceType", "id"]) {
        assert.ok(!(field in snapshot.latestCatalogRefresh));
      }
      for (const group of snapshot.jobs) {
        assert.deepEqual(Object.keys(group).sort(), ["count", "lastUpdated", "stage", "status"]);
      }
      const revokeProcessing = await connect(db, adminId, processingScopes, false, processingOptIn);
      connections.push(revokeProcessing);
      await revokeConnectorToken(db, revokeProcessing.token);
      await assert.rejects(revokeProcessing.call(processingTool), /administrator/);
      const revocable = await connect(db, adminId, healthScopes, false, healthOptIn);
      connections.push(revocable);
      await revokeConnectorToken(db, revocable.token);
      await assert.rejects(revocable.call("get_admin_delivery_health"), /administrator/);
      await db.user.update({ where: { id: adminId }, data: { role: "PLAYER" } });
      await assert.rejects(directory.call("list_admin_accounts"), /administrator/);
      await assert.rejects(health.call("get_admin_delivery_health"), /administrator/);
      await assert.rejects(processing.call(processingTool), /administrator/);
    } finally {
      await db.acquisitionCatalogRefresh.deleteMany({ where: { id: tag, requestedByUserId: adminId } });
      await db.notificationDeliveryJob.deleteMany({ where: { transport: tag, sourceId: tag } });
      await db.user.deleteMany({ where: { id: adminId } });
    }
    const alertDefaults = await reader.call("get_price_alert_settings");
    assert.equal(alertDefaults.enabled, false);
    assert.equal(alertDefaults.minPercent, 25);
    const setAlerts = (changes: Record<string, unknown>) => owner.call("set_price_alert_settings", { changes });
    await assert.rejects(reader.call("set_price_alert_settings", { changes: { enabled: true } }), /authorized/);
    await assert.rejects(old.call("get_price_alert_settings"), /authorized/);
    await assert.rejects(setAlerts({}));
    await assert.rejects(setAlerts({ minPercent: 20_000 }));
    await assert.rejects(setAlerts({ userId: ids[1], enabled: true }));
    assert.equal(await db.pricingAlertPreference.count({ where: { userId: ids[0] } }), 0);
    await setAlerts({ enabled: true, provider: "cardmarket", finish: "foil", currency: "eur" });
    const enabledAt = new Date("2026-09-20T14:00:00Z"), lastCheckedAt = new Date("2026-09-21T03:00:00Z");
    const lastProcessedImportDate = new Date("2026-09-20T00:00:00Z");
    await db.pricingAlertPreference.update({ where: { userId: ids[0] }, data: { enabledAt, lastCheckedAt, lastSentAt: lastCheckedAt, lastProcessedImportDate } });
    const savedAlert = await setAlerts({ minPercent: 12.25 });
    assert.equal(savedAlert.minPercent, 12.25);
    assert.equal(savedAlert.currency, "EUR");
    assert.equal(savedAlert.provider, "cardmarket");
    assert.equal(savedAlert.finish, "foil");
    assert.equal(savedAlert.enabledAt, enabledAt.toISOString());
    assert.equal(savedAlert.lastCheckedAt, lastCheckedAt.toISOString());
    assert.equal(savedAlert.lastSentAt, lastCheckedAt.toISOString());
    assert.equal(savedAlert.lastProcessedImportDate, lastProcessedImportDate.toISOString());
    assert.deepEqual(await other.call("get_price_alert_settings"), alertDefaults);
    await setAlerts({ enabled: false });
    const subscribedAgain = await setAlerts({ enabled: true });
    assert.ok(Date.parse(subscribedAgain.enabledAt) > enabledAt.getTime());
    assert.equal(subscribedAgain.lastProcessedImportDate, null);
    const discovery = await reader.client.listTools();
    for (const required of [
      "search_inventory",
      "summarize_inventory",
      "list_trade_returns",
      "get_printing_price",
      "analyze_deck_mana",
      "preview_member_change",
      "confirm_member_change",
      "list_open_batches",
    ])
      assert.ok(discovery.tools.some((tool) => tool.name === required));
    const deliveryDefaults = {
      inApp: { trades: true, wishlistDigest: true },
      email: { trades: false, wishlistDigest: false, cardRequests: false },
      webhook: { trades: false, wishlistDigest: false },
    };
    const deliveryRead = "get_notification_delivery_preferences", deliveryWrite = "set_notification_delivery_preferences";
    assert.deepEqual(await reader.call(deliveryRead), deliveryDefaults);
    await assert.rejects(old.call(deliveryRead), /authorized/);
    await assert.rejects(reader.call(deliveryWrite, { channel: "inApp", trades: false }), /authorized/);
    await assert.rejects(owner.call(deliveryWrite, { channel: "inApp", cardRequests: true }), /email/);
    await assert.rejects(owner.call(deliveryWrite, { channel: "email" }), /at least one/);
    await owner.call(deliveryWrite, { channel: "email", trades: true });
    assert.equal(await db.notificationPreference.count({ where: { userId: ids[0], category: "card_requests" } }), 0);
    await owner.call(deliveryWrite, { channel: "email", cardRequests: false });
    assert.equal(await db.notificationPreference.count({ where: { userId: ids[0], category: "card_requests", emailEnabled: false } }), 1);
    await owner.call(deliveryWrite, { channel: "webhook", wishlistDigest: true });
    for (let attempt = 0; attempt < 2; attempt++) await owner.call(deliveryWrite, { channel: "inApp", trades: false });
    assert.deepEqual(await reader.call(deliveryRead), {
      inApp: { trades: false, wishlistDigest: true },
      email: { trades: true, wishlistDigest: false, cardRequests: false },
      webhook: { trades: false, wishlistDigest: true },
    });
    assert.deepEqual(await other.call(deliveryRead), deliveryDefaults);
    assert.equal(await db.inventoryAuditLog.count({ where: { changedByUserId: ids[0], changeType: "account_notifications_updated" } }), 1);
    await db.notificationPreference.deleteMany({ where: { userId: ids[0] } });
    assert.equal(reader.scopes, "archive:read");
    await assert.rejects(old.call("search_inventory"), /authorized/);
    await assert.rejects(reader.call("list_open_batches"), /authorized/);
    await assert.rejects(
      reader.call("set_manual_wish", { cardId: card.id, quantity: 2 }),
      /authorized/,
    );
    assert.equal(
      (await owner.call("search_catalog", { name: tag })).rows[0].id,
      card.id,
    );
    const catalog = await reader.call("search_catalog", { setCode: "TST", typeLine: "land", collectorNumber: "1" });
    assert.ok(catalog.rows.some((printing: { id: string }) => printing.id === card.id));
    await owner.call("set_manual_wish", { cardId: card.id, quantity: 2 });
    assert.equal((await owner.call("list_manual_wishes")).rows[0].quantity, 2);
    assert.equal((await other.call("list_manual_wishes")).rows.length, 0);
    const add = {
      requestId: randomUUID(),
      cardId: card.id,
      locationId: ids[0],
      quantity: 4,
    };
    const added = await owner.call("add_inventory_copies", add);
    assert.equal((await owner.call("add_inventory_copies", add)).replay, true);
    await assert.rejects(
      owner.call("add_inventory_copies", { ...add, quantity: 5 }),
    );
    assert.equal((await owner.call("search_inventory")).totalCopies, 4);
    assert.equal((await other.call("search_inventory")).totalCopies, 0);
    {
      const inventoryItemId = added.inventoryItemId;
      const history = "list_stack_history";
      const input = { inventoryItemId, limit: 1 };
      const event = randomUUID();
      const before = { currentOwnerId: ids[1], quantity: 987, notes: "private-old" };
      const after = { currentOwnerId: ids[0], quantity: 4, foilStatus: "NONFOIL", notes: "private-new" };
      const record = { inventoryItemId, changedByUserId: ids[0], reason: "private-reason",
        createdAt: new Date("2099-01-01T00:00:00.000Z") };
      await db.inventoryAuditLog.createMany({ data: [
        { ...record, id: event + "3", changeType: "outside", beforeJson: before, afterJson: before },
        { ...record, id: event + "2", changeType: "correction", beforeJson: { ...after, quantity: 0 }, afterJson: after },
        { ...record, id: event + "1", changeType: "received", beforeJson: before, afterJson: after },
        { ...record, id: event + "0", changeType: "unattributed", beforeJson: {}, afterJson: {} },
      ] });
      await assert.rejects(old.call(history, input), /authorized/);
      await assert.rejects(other.call(history, input), /own Inventory/);
      const newest = await reader.call(history, input);
      assert.equal(newest.rows.length, 1);
      assert.equal(newest.rows[0].changeType, "correction");
      assert.deepEqual(newest.rows[0].before, { quantity: 0, finish: "NONFOIL" });
      assert.equal(newest.nextAfterId, event + "2");
      const older = await reader.call(history, { inventoryItemId, afterId: newest.nextAfterId });
      assert.equal(older.rows[0].changeType, "received");
      assert.equal(older.rows[0].before, null);
      assert.deepEqual(older.rows[0].after, { quantity: 4, finish: "NONFOIL" });
      assert.equal(older.nextAfterId, null);
      const visible = JSON.stringify([newest, older]);
      assert(!/private-|outside|unattributed|beforeJson|afterJson|changedByUserId|currentOwnerId/.test(visible));
      assert(!visible.includes(ids[1]));
      await assert.rejects(reader.call(history, { ...input, afterId: event + "3" }), /Refresh/);
      const temp = await member(ids[0], "archive:read");
      await temp.call(history, input);
      await revokeConnectorToken(db, temp.token);
      await assert.rejects(temp.call(history, input), /authorized/);
      await db.inventoryAuditLog.deleteMany({ where: { inventoryItemId, id: { startsWith: event } } });
      console.log("PASS: owner-only stack history, tied times, transfer redaction, cursor scope and revocation");
    }
    const directoryCards = [tag + "-printing", tag + "-set"];
    await db.card.createMany({ data: directoryCards.map((id, i) => ({
      id, name: id, setCode: i ? "aaa" : "tst", setName: i ? null : "Directory fixture",
      collectorNumber: "42", rarity: "common", typeLine: "Land", lang: "en",
    })) });
    try {
      const lot = { currentOwnerId: ids[0], condition: "NM", cardId: directoryCards[0], language: "EN" };
      await db.inventoryItem.createMany({ data: [
        ...Array.from({length: 1500}, (_, i) => ({ ...lot, quantity: i === 0 ? 96 : 100 })),
        { ...lot, language: "fr", quantity: 7 },
        { ...lot, cardId: directoryCards[1], language: "en", quantity: 2 },
        { ...lot, cardId: directoryCards[1], quantity: 0 },
        { ...lot, currentOwnerId: ids[1], quantity: 3 },
      ] });
      const directory = await reader.call("list_owned_collector_sets", { limit: 1 });
      assert.equal(directory.totalSets, 2);
      assert.deepEqual(directory.rows, [{ setCode: "aaa", setName: null, copies: 2, printings: 1 }]);
      const remaining = await reader.call("list_owned_collector_sets", { afterSet: directory.nextAfterSet, limit: 1 });
      assert.deepEqual(remaining.rows, [{ setCode: "tst", setName: "Directory fixture", copies: 150000, printings: 2 }]);
      assert.equal(remaining.nextAfterSet, null);
      const peer = await other.call("list_owned_collector_sets");
      assert.equal(peer.totalSets, 1);
      assert.equal(peer.rows[0].copies, 3);
      await assert.rejects(other.call("list_owned_collector_sets", { afterSet: "aaa" }), /first page/);
    } finally {
      await db.inventoryItem.deleteMany({ where: { cardId: { in: directoryCards } } });
      await db.card.deleteMany({ where: { id: { in: directoryCards } } });
    }
    assert.equal(
      (await other.call("search_inventory", { scope: "public", cardName: tag }))
        .totalCopies,
      0,
    );
    await assert.rejects(
      other.call("add_inventory_copies", { ...add, requestId: randomUUID() }),
    );
    assert.equal(
      (await owner.call("get_collection_value")).missingPriceCopies,
      4,
    );
    const locations = await owner.call("find_storage_space", {
      onlyWithSpace: false,
    });
    assert.equal(
      locations.rows.find((location: { id: string }) => location.id === ids[0])
        .quantity,
      4,
    );
    const destination = await owner.call("create_location", {
      name: "Second fixture box",
    });
    await owner.call("move_inventory_copies", {
      inventoryItemId: added.inventoryItemId,
      sourceQuantity: 4,
      sourceLocationId: ids[0],
      sourceSection: null,
      destinationLocationId: destination.id,
      quantity: 1,
    });
    assert.equal((await owner.call("search_inventory")).totalCopies, 4);
    const firstStack = await owner.call("search_inventory", {
      limit: 1,
      exactName: true,
      cardName: tag,
    });
    const secondStack = await owner.call("search_inventory", {
      limit: 1,
      exactName: true,
      cardName: tag,
      afterId: firstStack.nextAfterId,
    });
    assert.equal(firstStack.totalCopies, 4);
    assert.equal(secondStack.nextAfterId, null);
    assert.notEqual(firstStack.rows[0].id, secondStack.rows[0].id);
    const disabled = await reader.call("get_bulk_cleanup_plan");
    assert.equal(disabled.enabled, false);
    await assert.rejects(old.call("get_bulk_cleanup_plan"), /authorized/);
    const cleanupSettings = { revision: disabled.settings.revision, enabled: true, maxCopies: 1, includeDecks: false };
    await assert.rejects(reader.call("set_bulk_cleanup_settings", cleanupSettings), /authorized/);
    const saved = await owner.call("set_bulk_cleanup_settings", cleanupSettings);
    assert.equal(saved.revision, disabled.settings.revision + 1);
    await assert.rejects(owner.call("set_bulk_cleanup_settings", { ...cleanupSettings, maxCopies: 0 }), /settings changed/i);
    const clustered = await reader.call("get_bulk_cleanup_plan", { scope: { strategy: "FEWER_SECTIONS" } });
    assert.equal(clustered.settings.maxCopies, 1);
    assert.equal(clustered.plan.totalCopies, 3);
    assert.equal(clustered.plan.items.length, 1);
    assert.equal(clustered.plan.items[0].locationId, ids[0]);
    const restricted = await reader.call("get_bulk_cleanup_plan", { scope: { excludedLocations: [ids[0]] } });
    assert.equal(restricted.plan.totalCopies, 1);
    assert.equal((await other.call("get_bulk_cleanup_plan")).enabled, false);
    await assert.rejects(reader.call("get_bulk_cleanup_plan", { batchId: tag }), /unavailable/);
    assert.equal((await reader.call("search_inventory")).totalCopies, 4);
    const grouping = { groupBy: ["section", "printing"], setCode: "TST", typeLine: "land", limit: 1 };
    const summary = await reader.call("summarize_inventory", grouping);
    assert.equal(summary.totalCopies, 4);
    assert.equal(summary.totalStacks, 2);
    assert.equal(summary.rows[0].copies, 3);
    assert.equal(summary.locations[0].id, ids[0]);
    assert.equal(summary.printings[0].id, card.id);
    const lastGroup = await reader.call("summarize_inventory", { ...grouping, offset: summary.nextOffset });
    assert.equal(lastGroup.rows[0].copies, 1);
    assert.equal(lastGroup.locations[0].id, destination.id);
    assert.equal(lastGroup.nextOffset, null);
    assert.equal((await reader.call("search_inventory", { setCode: "no-match" })).totalCopies, 0);
    assert.equal((await other.call("summarize_inventory", { ...grouping, ownerPlayerId: ids[0] })).totalCopies, 0);
    assert.equal((await other.call("summarize_inventory", { ...grouping, scope: "public", ownerPlayerId: ids[0] })).rows.length, 0);
    await assert.rejects(old.call("summarize_inventory", grouping), /authorized/);
    const target = await db.inventoryItem.findFirstOrThrow({
      where: { currentOwnerId: ids[0], locationId: destination.id },
    });
    const change = {
      kind: "delete_stack",
      inventoryItemId: target.id,
      reason: "disposable connector fixture",
    };
    await assert.rejects(other.call("preview_member_change", { change }));
    const first = await owner.call("preview_member_change", { change });
    const realNow = Date.now;
    try {
      Date.now = () => realNow() + 11 * 60_000;
      await assert.rejects(
        owner.call("confirm_member_change", {
          confirmationToken: first.confirmationToken,
        }),
        /expired/,
      );
    } finally {
      Date.now = realNow;
    }

    assert.equal(first.summary.stack.quantity, 1);
    await assert.rejects(
      other.call("confirm_member_change", {
        confirmationToken: first.confirmationToken,
      }),
    );
    await db.inventoryItem.update({
      where: { id: target.id },
      data: { quantity: 2 },
    });
    await assert.rejects(
      owner.call("confirm_member_change", {
        confirmationToken: first.confirmationToken,
      }),
      /changed/,
    );
    assert.equal(
      (await db.inventoryItem.findUniqueOrThrow({ where: { id: target.id } }))
        .quantity,
      2,
    );
    const fresh = await owner.call("preview_member_change", { change });
    const confirmed = { confirmationToken: fresh.confirmationToken };
    assert.equal(
      (await owner.call("confirm_member_change", confirmed)).replay,
      false,
    );
    assert.equal(
      (await owner.call("confirm_member_change", confirmed)).replay,
      true,
    );
    const apply = async (
      who: typeof owner,
      change: Record<string, unknown>,
    ) => {
      const preview = await who.call("preview_member_change", { change });
      assert.ok(preview.summary);
      return (
        await who.call("confirm_member_change", {
          confirmationToken: preview.confirmationToken,
        })
      ).result;
    };
    const deck = await owner.call("create_deck", { name: "Fixture deck" });
    const unlabeled = await reader.call("list_decks", { tag: null, bracket: null, folderId: null });
    assert.ok(unlabeled.rows.some((row: { id: string }) => row.id === deck.id));
    await assert.rejects(old.call("list_deck_folders", {}));
    {
      const manage = (type: string, input: Record<string, unknown>) => ({ kind: "manage_deck_folder", operation: { type, ...input } });
      const previewFolder = (type: string, input: Record<string, unknown>) => owner.call("preview_member_change", { change: manage(type, input) });
      const save = (type: string, input: Record<string, unknown>) => apply(owner, manage(type, input));
      const root = await save("create", { name: "Organize fixture", parentId: null });
      const child = await save("create", { name: "Child", parentId: root.id });
      const target = await save("create", { name: "Destination", parentId: null });
      await assert.rejects(previewFolder("create", { name: root.name, parentId: null }));
      await assert.rejects(previewFolder("move", { folderId: root.id, parentId: child.id }));
      await assert.rejects(reader.call("preview_member_change", { change: manage("rename", { folderId: root.id, name: "Read only" }) }));
      await assert.rejects(other.call("preview_member_change", { change: manage("delete", { folderId: root.id }) }));
      await assert.rejects(other.call("preview_member_change", { change: manage("create", { name: "Other", parentId: root.id }) }));
      await assert.rejects(old.call("get_deck_folder_undo"));
      assert.equal((await reader.call("get_deck_folder_undo")).undo, null);
      const pending = await previewFolder("rename", { folderId: root.id, name: "New name" });
      assert.equal((await db.deckFolder.findUniqueOrThrow({ where: { id: root.id } })).name, root.name);
      await save("rename", { folderId: root.id, name: "Changed since preview" });
      await assert.rejects(owner.call("confirm_member_change", { confirmationToken: pending.confirmationToken }), /changed/);

      await save("file_deck", { deckId: deck.id, folderId: root.id });
      const moved = await save("move", { folderId: root.id, parentId: target.id });
      assert.equal((await reader.call("get_deck_folder_undo")).undo.token, moved.undoToken);
      assert.equal((await other.call("get_deck_folder_undo")).undo, null);
      assert.equal((await save("move", { folderId: root.id, parentId: target.id })).changed, false);
      await save("undo", { token: moved.undoToken });
      assert.equal((await db.deckFolder.findUniqueOrThrow({ where: { id: root.id } })).parentId, null);
      const deletion = await previewFolder("delete", { folderId: root.id });
      assert.equal(deletion.summary.deckCount, 1);
      assert.equal(deletion.summary.childFolderCount, 1);
      await save("file_deck", { deckId: deck.id, folderId: null });
      await assert.rejects(owner.call("confirm_member_change", { confirmationToken: deletion.confirmationToken }), /changed/);
      await save("file_deck", { deckId: deck.id, folderId: root.id });
      const finalDelete = await previewFolder("delete", { folderId: root.id });
      const ticket = { confirmationToken: finalDelete.confirmationToken };
      const removed = await owner.call("confirm_member_change", ticket);
      assert.equal((await owner.call("confirm_member_change", ticket)).replay, true);
      assert.equal((await db.deck.findUniqueOrThrow({ where: { id: deck.id } })).folderId, null);
      assert.equal((await db.deckFolder.findUniqueOrThrow({ where: { id: child.id } })).parentId, null);
      await assert.rejects(other.call("preview_member_change", { change: manage("undo", { token: removed.result.undoToken }) }));
      await save("undo", { token: removed.result.undoToken });
      assert.equal((await db.deck.findUniqueOrThrow({ where: { id: deck.id } })).folderId, root.id);
      assert.equal((await db.deckFolder.findUniqueOrThrow({ where: { id: child.id } })).parentId, root.id);
      assert.equal((await reader.call("get_deck_folder_undo")).undo, null);
      await save("file_deck", { deckId: deck.id, folderId: null });
      // Scope these folders to this scenario; later library browsing includes empty folders.
      await db.deckFolder.deleteMany({ where: { ownerUserId: ids[0], id: { in: [child.id, root.id, target.id] } } });
    }
    const row = await owner.call("add_deck_printing", {
      deckId: deck.id,
      cardId: card.id,
      quantity: 1,
      expectedQuantity: 0,
    });
    const manaDeck = await owner.call("create_deck", { name: "Mana evidence" });
    const land = await db.card.create({ data: {
      scryfallId: randomUUID(), oracleId: randomUUID(), name: tag + " land",
      setCode: "tst", collectorNumber: "101", rarity: "common", typeLine: "Land", manaValue: 0, producedMana: ["U"],
    } });
    const spell = await db.card.create({ data: {
      scryfallId: randomUUID(), oracleId: randomUUID(), name: tag + " spell",
      setCode: "tst", collectorNumber: "102", rarity: "common", typeLine: "Creature", manaValue: 3, manaCost: "{1}{U}{U}",
    } });
    await db.deckCard.createMany({ data: [
      { deckId: manaDeck.id, cardId: land.id, cardName: land.name, section: "MAINBOARD", quantity: 5 },
      { deckId: manaDeck.id, cardId: spell.id, cardName: spell.name, section: "COMMANDER", quantity: 1, isCommander: true },
      { deckId: manaDeck.id, cardName: tag + " unlinked", section: "MAINBOARD", quantity: 2 },
      { deckId: manaDeck.id, cardName: tag + " side", section: "SIDEBOARD", quantity: 20 },
    ] });
    const mana = await reader.call("analyze_deck_mana", { deckId: manaDeck.id });
    assert.equal(mana.curve.includedQuantity, 8);
    assert.equal(mana.curve.unresolvedQuantity, 2);
    assert.equal(mana.curve.averageWithoutLands, 3);
    assert.equal(mana.curve.buckets[3].permanentQuantity, 1);
    const blue = mana.production.colors.find((color: { color: string }) => color.color === "U");
    assert.equal(blue.sourceCount, 5);
    assert.equal(blue.fixedDemand, 2);
    assert.equal(blue.spells, undefined);
    assert.equal((await reader.call("analyze_deck_mana", { deckId: manaDeck.id, includeCommanders: false })).curve.spellQuantity, 0);
    await assert.rejects(other.call("analyze_deck_mana", { deckId: manaDeck.id }), /unavailable/);
    await assert.rejects(old.call("analyze_deck_mana", { deckId: manaDeck.id }), /authorized/);
    await db.deck.update({ where: { id: manaDeck.id }, data: { visibility: "PUBLIC" } });
    assert.deepEqual(await other.call("analyze_deck_mana", { deckId: manaDeck.id }), mana);
    const evidence = await other.call("list_deck_cards", { deckId: manaDeck.id, cardName: land.name, includeCardDetails: true });
    assert.deepEqual(evidence.rows[0].card.producedMana, ["U"]);
    await db.deck.update({ where: { id: manaDeck.id }, data: { visibility: "INHERIT" } });
    const previousDefaults = await db.user.findUniqueOrThrow({ where: { id: ids[0] }, select: { deckDefaultVisibility: true } });
    await db.user.update({ where: { id: ids[0] }, data: { deckDefaultVisibility: "PRIVATE" } });
    await assert.rejects(other.call("analyze_deck_mana", { deckId: manaDeck.id }), /unavailable/);
    await db.user.update({ where: { id: ids[0] }, data: { deckDefaultVisibility: "PUBLIC" } });
    assert.deepEqual(await other.call("analyze_deck_mana", { deckId: manaDeck.id }), mana);
    await db.user.update({ where: { id: ids[0] }, data: { isActive: false } });
    await assert.rejects(other.call("analyze_deck_mana", { deckId: manaDeck.id }), /unavailable/);
    await db.user.update({ where: { id: ids[0] }, data: { isActive: true, deckDefaultVisibility: previousDefaults.deckDefaultVisibility } });
    await db.deck.delete({ where: { id: manaDeck.id } });
    const deckQuery = { deckId: deck.id, includeCardDetails: true };
    assert.equal((await reader.call("list_deck_cards", deckQuery)).rows[0].card.typeLine, "Land");
    assert.equal((await reader.call("list_deck_cards", { deckId: deck.id })).rows[0].card, undefined);
    assert.equal((await other.call("list_deck_cards", deckQuery)).rows.length, 0);
    const renameTest = await owner.call("create_deck", { name: "Before storage" });
    await owner.call("rename_deck", { deckId: renameTest.id, name: "Before commitments" });
    assert.equal(await db.inventoryLocation.count({ where: { deckId: renameTest.id } }), 0);
    const publicDeck = await db.deck.update({
      where: { id: renameTest.id }, data: { visibility: "PUBLIC" }, include: { ownerUser: true },
    });
    const location = await ensureDeckLocation(db, publicDeck);
    const newName = "Updated public deck";
    assert.deepEqual(await owner.call("rename_deck", { deckId: publicDeck.id, name: newName }), { id: publicDeck.id, name: newName });
    await assert.rejects(other.call("rename_deck", { deckId: publicDeck.id, name: "Foreign rename" }));
    const publicLocation = await db.inventoryLocation.findUniqueOrThrow({ where: { id: location.id } });
    assert.equal(publicLocation.name, deckLocationName(newName));
    assert.equal(publicLocation.visibility, "PUBLIC");
    assert.equal(publicLocation.ownerPlayerId, ids[0]);
    assert.equal(publicLocation.description, "System-managed deck location for " + newName + ".");
    await db.user.update({ where: { id: ids[0] }, data: { publicWishlistCategories: ["decks"], deckDefaultVisibility: "PRIVATE" } });
    const sharedNeeds = () => other.call("get_public_wishlist", { username: ids[0] });
    assert.equal((await sharedNeeds()).totalMatches, 0);
    await db.deck.update({ where: { id: deck.id }, data: { visibility: "INHERIT" } });
    assert.equal((await sharedNeeds()).totalMatches, 0);
    await db.user.update({ where: { id: ids[0] }, data: { deckDefaultVisibility: "PUBLIC" } });
    assert.equal((await sharedNeeds()).totalMatches, 1);
    await db.deck.update({ where: { id: deck.id }, data: { visibility: "PRIVATE" } });
    assert.equal((await sharedNeeds()).totalMatches, 0);
    const exportList = (who: typeof reader) => who.call("export_decklist", { deckId: deck.id });
    const downloaded = await exportList(reader);
    assert.equal(downloaded.filename, "Fixture-deck-decklist.txt");
    assert.equal(downloaded.text, "Mainboard\n1 " + tag + " (TST) 1\n");
    assert.equal(new URL(downloaded.downloadUrl).pathname, "/api/decks/" + deck.id + "/export");
    await assert.rejects(exportList(old), /authorized/);
    await assert.rejects(exportList(other), /unavailable/);
    await db.deck.update({ where: { id: deck.id }, data: { visibility: "PUBLIC" } });
    assert.deepEqual(await exportList(other), downloaded);
    await db.deck.update({ where: { id: deck.id }, data: { visibility: "PRIVATE" } });
    await assert.rejects(exportList(other), /unavailable/);
    const bigList = await db.deck.create({ data: { ownerUserId: ids[0], name: "Large fixture list" } });
    await db.deckCard.createMany({ data: Array.from({ length: 501 }, (_, index) => ({
      deckId: bigList.id, cardName: "unresolved " + index, quantity: 1, section: "MAINBOARD" as const,
    })) });
    const large = await reader.call("export_decklist", { deckId: bigList.id });
    assert.equal(large.text, null);
    assert.equal(new URL(large.downloadUrl).pathname, "/api/decks/" + bigList.id + "/export");
    const practice = await db.deck.create({ data: { ownerUserId: ids[0], name: "Practice", visibility: "PRIVATE", cards: { create: [
      { cardName: tag, cardId: card.id, section: "MAINBOARD", quantity: 4 },
      { cardName: "Unknown fixture", section: "MAINBOARD", quantity: 7 }, { cardName: "Side fixture", section: "SIDEBOARD", quantity: 8 },
    ] } } });
    const practiceInput = { deckId: practice.id, seed: "repeatable" };
    const hand = await reader.call("sample_deck_hand", practiceInput);
    assert.equal(hand.hand.length, 7);
    assert.equal(hand.remainingLibrary, 4);
    assert.deepEqual(await reader.call("sample_deck_hand", practiceInput), hand);
    const oddsInput = { deckId: practice.id, match: { kind: "land_capable" }, atLeast: 2 };
    const odds = await reader.call("get_opening_hand_odds", oddsInput);
    assert.equal(odds.matchingCopies, 4);
    assert.equal(odds.unknownCopies, 7);
    assert.equal(odds.maximumProbability, 1);
    assert.ok(odds.minimumProbability > 0 && odds.minimumProbability < 1);
    await assert.rejects(old.call("sample_deck_hand", practiceInput), /authorized/);
    await assert.rejects(other.call("get_opening_hand_odds", oddsInput), /unavailable/);
    await assert.rejects(other.call("sample_deck_hand", practiceInput), /unavailable/);
    await db.deck.update({ where: { id: practice.id }, data: { visibility: "PUBLIC" } });
    assert.deepEqual(await other.call("sample_deck_hand", practiceInput), hand);
    const redeal = await reader.call("sample_deck_hand", { ...practiceInput, revision: hand.revision, mulligans: 1 });
    const keep = { ...practiceInput, revision: redeal.revision, mulligans: 1, bottomInstanceIds: [redeal.hand[0].instanceId], drawCount: 1 };
    assert.equal((await reader.call("sample_deck_hand", keep)).hand.length, 7);
    await db.deckCard.updateMany({ where: { deckId: practice.id, cardId: card.id }, data: { quantity: 3 } });
    await assert.rejects(reader.call("sample_deck_hand", keep), /changed/);
    await db.deck.update({ where: { id: practice.id }, data: { visibility: "PRIVATE" } });
    const second = await owner.call("create_deck", { name: "Second deck" });
    const context = (deckId: string) => reader.call("get_deck_label_context", { deckId });
    await db.commanderBracketRuleSet.create({ data: {
      id: tag, name: "Fixture bracket rules", version: tag, isActive: true, rulesJson: { fixture: true },
      gameChangers: { create: { cardName: card.name } },
    } });
    const firstContext = await context(deck.id), secondContext = await context(second.id);
    assert.equal(firstContext.bracketRules.version, tag);
    assert.deepEqual(firstContext.gameChangers.map((card: { cardName: string }) => card.cardName), [tag]);
    assert.equal(secondContext.gameChangers.length, 0);
    assert.equal(firstContext.decklistRows, 1);
    await assert.rejects(other.call("get_deck_label_context", { deckId: deck.id }));
    const organize = { kind: "organize_decks", decks: [
      { deckId: deck.id, sourceRevision: firstContext.sourceRevision, bracket: 2, addTags: ["Playgroup"], reason: "Member classification" },
      { deckId: second.id, sourceRevision: secondContext.sourceRevision, addTags: ["playgroup"], reason: "Same group" },
    ] };
    await assert.rejects(reader.call("preview_member_change", { change: organize }));
    await assert.rejects(other.call("preview_member_change", { change: organize }));
    const preview = await owner.call("preview_member_change", { change: organize });
    assert.equal((await context(deck.id)).bracket, null);
    assert.equal(preview.summary.decks[0].after.bracket, 2);
    const confirmation = { confirmationToken: preview.confirmationToken };
    const { result } = await owner.call("confirm_member_change", confirmation);
    assert.deepEqual(result.decks.map((d: { tags: string[] }) => d.tags), [["Playgroup"], ["Playgroup"]]);
    assert.equal((await context(deck.id)).bracket, 2);
    assert.equal((await owner.call("confirm_member_change", confirmation)).replay, true);
    const root = await db.deckFolder.create({ data: { ownerUserId: ids[0], name: "Library root" } });
    const child = await db.deckFolder.create({ data: { ownerUserId: ids[0], parentId: root.id, name: "Nested decks" } });
    const empty = await db.deckFolder.create({ data: { ownerUserId: ids[0], name: "Empty folder" } });
    const foreign = await db.deckFolder.create({ data: { ownerUserId: ids[1], name: "Library root" } });
    await db.deck.update({ where: { id: deck.id }, data: { folderId: child.id } });
    const roots = await reader.call("list_deck_folders", { parentId: null, limit: 1 });
    const nextFolders = await reader.call("list_deck_folders", { parentId: null, limit: 1, afterId: roots.nextAfterId });
    assert.deepEqual([...roots.rows, ...nextFolders.rows].map((folder: { id: string; directDeckCount: number }) => folder.id).sort(), [root.id, empty.id].sort());
    assert.equal(nextFolders.nextAfterId, null);
    assert.equal((await reader.call("list_deck_folders", { name: "LIBRARY" })).rows[0].childFolderCount, 1);
    const nested = await reader.call("list_deck_folders", { parentId: root.id });
    assert.deepEqual(nested.rows.map((folder: { id: string; directDeckCount: number }) => [folder.id, folder.directDeckCount]), [[child.id, 1]]);
    assert.equal((await reader.call("list_deck_folders", { parentId: foreign.id })).rows.length, 0);
    const filed = await reader.call("list_decks", { folderId: child.id, bracket: 2, tag: " PLAYGROUP " });
    assert.deepEqual(filed.rows.map((deck: { id: string; folderId: string; tags: string[] }) => [deck.id, deck.folderId, deck.tags]), [[deck.id, child.id, ["Playgroup"]]]);
    assert.deepEqual((await reader.call("list_decks", { folderId: null, bracket: null, tag: "Playgroup" })).rows.map((deck: { id: string }) => deck.id), [second.id]);
    assert.equal((await reader.call("list_decks", { folderId: child.id, tag: null })).rows.length, 0);
    assert.equal((await other.call("list_decks", { folderId: child.id })).rows.length, 0);
    await assert.rejects(other.call("list_decks", { scope: "public", folderId: child.id }));
    await db.deck.update({ where: { id: deck.id }, data: { visibility: "PUBLIC" } });
    {
      const directory = "list_deck_variants", compare = "compare_deck_variant";
      const main = await db.deck.create({ data: {
        ownerUserId: ids[0], name: "Public Main", visibility: "PUBLIC",
        cards: { create: { cardId: card.id, cardName: card.name, quantity: 1 } },
      } });
      const mainDeckId = main.id;
      const create = (name: string) => db.$transaction(tx => createDeckVersion(tx, {
        sourceDeckId: mainDeckId, ownerUserId: ids[0], name,
      }));
      const ramp = await create("Private ramp"), backup = await create("Private backup");
      const input = { mainDeckId, variantId: ramp.id };
      await assert.rejects(old.call(directory, { mainDeckId }), /authorized/);
      await assert.rejects(other.call(directory, { mainDeckId }), /Main deck/);
      await assert.rejects(other.call(compare, input), /Main deck/);
      await assert.rejects(reader.call(compare, { ...input, mainDeckId: deck.id }), /editable version/);
      await assert.rejects(reader.call(directory, { mainDeckId: ramp.id }), /Main deck/);
      const first = await reader.call(directory, { mainDeckId, limit: 1 });
      const secondPage = await reader.call(directory, { mainDeckId, afterId: first.nextAfterId });
      assert.deepEqual([first.rows[0].id, secondPage.rows[0].id].sort(), [ramp.id, backup.id].sort());
      assert.equal(secondPage.nextAfterId, null);
      assert.equal((await reader.call(compare, input)).sameList, true);
      await db.deckCard.updateMany({ where: { deckId: ramp.id }, data: { quantity: 2 } });
      await db.deckCard.create({ data: { deckId: ramp.id, cardName: land.name,
        cardId: land.id, oracleId: land.oracleId, quantity: 1 } });
      const before = await db.inventoryItem.aggregate({ where: { currentOwnerId: ids[0] }, _sum: { quantity: true } });
      const changes = await reader.call(compare, { ...input, limit: 1 });
      assert.equal(changes.sameList, false);
      assert.equal(changes.mainReservedForTrade, false);
      assert.equal(changes.nextOffset, 1);
      const more = await reader.call(compare, { ...input, offset: changes.nextOffset });
      const additions = [...changes.rows, ...more.rows].filter(line => line.kind === "add");
      assert.deepEqual(additions.map(line => line.cardId).sort(), [card.id, land.id].sort());
      assert(additions.every(line => line.quantity === 1));
      assert.equal((await reader.call(compare, { ...input, variantId: backup.id })).sameList, true);
      assert.deepEqual(await db.inventoryItem.aggregate({ where: { currentOwnerId: ids[0] }, _sum: { quantity: true } }), before);
      assert.equal((await db.deckCard.findFirstOrThrow({ where: { deckId: main.id } })).quantity, 1);
      const temporary = await member(ids[0], "archive:read");
      await temporary.call(compare, input);
      await revokeConnectorToken(db, temporary.token);
      await assert.rejects(temporary.call(compare, input), /authorized/);
      await db.deck.delete({ where: { id: mainDeckId } });
      console.log("PASS: private editable versions, published Main, exact comparison, paging and revocation");
    }
    const shared = await other.call("list_decks", { scope: "public", bracket: 2, tag: "Playgroup", name: "Fixture deck" });
    assert.ok(shared.rows.some((row: { id: string; tags: string[] }) => row.id === deck.id && row.tags.includes("Playgroup") && !("folderId" in row)));
    await db.deck.update({ where: { id: deck.id }, data: { visibility: "PRIVATE" } });
    const hidden = await other.call("list_decks", { scope: "public", bracket: 2, tag: "Playgroup" });
    assert.ok(!hidden.rows.some((row: { id: string }) => row.id === deck.id));
    const currentDeck = await context(deck.id), secondFresh = await context(second.id);
    const staleBatch = await owner.call("preview_member_change", { change: { ...organize, decks: [
      { ...organize.decks[0], sourceRevision: currentDeck.sourceRevision, bracket: 3 },
      { deckId: second.id, sourceRevision: secondFresh.sourceRevision, removeTags: ["Playgroup"], reason: "Remove label" },
    ] } });
    await owner.call("add_deck_printing", { deckId: second.id, cardId: card.id, quantity: 1, expectedQuantity: 0 });
    await assert.rejects(owner.call("confirm_member_change", { confirmationToken: staleBatch.confirmationToken }), /changed/);
    assert.equal((await context(deck.id)).bracket, 2);
    assert.deepEqual((await context(second.id)).tags, ["Playgroup"]);
    await apply(owner, {
      kind: "commit_to_deck",
      inventoryItemId: added.inventoryItemId,
      deckCardId: row.id,
      quantity: 1,
    });
    await assert.rejects(
      other.call("preview_member_change", {
        change: {
          kind: "wish_from_member",
          inventoryItemId: added.inventoryItemId,
          quantity: 2,
        },
      }),
    );
    await db.inventoryLocation.update({
      where: { id: ids[0] },
      data: { visibility: "PUBLIC" },
    });
    await apply(other, {
      kind: "wish_from_member",
      inventoryItemId: added.inventoryItemId,
      quantity: 1,
    });
    assert.equal(
      (await other.call("get_trade_wishlist_context", { cardName: tag }))
        .rows[0].requested,
      1,
    );
    await assert.rejects(
      owner.call("preview_member_change", {
        change: {
          kind: "commit_to_deck",
          inventoryItemId: added.inventoryItemId,
          deckCardId: row.id,
          quantity: 1,
        },
      }),
      /does not need/,
    );
    const proposal = {
      kind: "propose_trade",
      receiverPlayerId: ids[1],
      offeredLines: [{ inventoryItemId: added.inventoryItemId, quantity: 1 }],
      requestedLines: [],
    };
    const trade = await apply(owner, proposal);
    assert.equal(
      (await other.call("get_trade", { tradeId: trade.id })).lines[0].printing
        .name,
      tag,
    );
    await assert.rejects(
      owner.call("preview_member_change", {
        change: {
          kind: "respond_to_trade",
          tradeId: trade.id,
          decision: "accept",
        },
      }),
    );
    await apply(other, {
      kind: "respond_to_trade",
      tradeId: trade.id,
      decision: "accept",
    });
    assert.equal(
      (await owner.call("get_trade", { tradeId: trade.id })).status,
      "ACCEPTED_PENDING_EXCHANGE",
    );
    const gift = await owner.call("prepare_card_handoff", {
      inventoryItemIds: [added.inventoryItemId],
    });
    const handoff = {
      requestId: gift.requestId,
      inventoryItemId: added.inventoryItemId,
      expectedStamp: gift.lots[0].stamp,
      quantity: 1,
      kind: "GIFT",
      recipient: { type: "ARCHIVE", playerId: ids[1] },
    };
    await apply(owner, { kind: "give_cards", handoff });
    const ownedWarning = "You already own 1 copy of this printing.";
    const wishPreview = await other.call("preview_member_change", {
      change: { kind: "wish_from_member", inventoryItemId: added.inventoryItemId, quantity: 2 },
    });
    assert.equal(wishPreview.summary.ownershipWarning, ownedWarning);
    await other.call("confirm_member_change", { confirmationToken: wishPreview.confirmationToken });
    const wishContext = await other.call("get_trade_wishlist_context", { cardName: tag });
    assert.equal(wishContext.rows[0].ownershipWarning, ownedWarning);

    assert.equal((await other.call("search_inventory")).totalCopies, 1);
    const exchange = {
      kind: "confirm_physical_exchange",
      tradeId: trade.id,
      cardsChangedHands: true,
    };
    assert.equal(
      // No box: the owner's incoming cards land in Trade received (#1401).
      (await apply(owner, exchange)).status,
      "PARTIALLY_COMMITTED",
    );
    assert.equal(
      (await apply(other, { ...exchange, destinationLocationId: ids[1] }))
        .status,
      "COMPLETED",
    );
    assert.equal((await other.call("search_inventory")).totalCopies, 2);
    await db.user.updateMany({ where: { id: { in: ids } }, data: { bulkCleanupEnabled: true, bulkCleanupMaxCopies: 1 } });
    const bulkCard = await db.card.create({ data: {
      id: tag + "-bulk", name: tag + " Bulk", setCode: "tst", collectorNumber: "2", rarity: "common", lang: "en", typeLine: "Creature",
    } });
    const stack = await db.inventoryItem.create({ data: {
      currentOwnerId: ids[0], locationId: ids[0], cardId: bulkCard.id, condition: "NM", quantity: 7,
    } });
    const selected = [{ id: stack.id, quantity: 1 }];
    const remove = { kind: "record_bulk_cleanup", operation: { action: "REMOVE" }, selected };
    const previewCleanup = (change: Record<string, unknown>) => owner.call("preview_member_change", { change });
    const confirmCleanup = (preview: { confirmationToken: string }) =>
      owner.call("confirm_member_change", { confirmationToken: preview.confirmationToken });
    await assert.rejects(reader.call("preview_member_change", { change: remove }), /authorized/);
    await assert.rejects(old.call("preview_member_change", { change: remove }), /authorized/);
    await assert.rejects(other.call("preview_member_change", { change: remove }), /available/);
    await assert.rejects(previewCleanup({ ...remove, selected: [...selected, ...selected] }), /once/);
    await assert.rejects(previewCleanup({ ...remove, selected: [{ id: stack.id, quantity: 7 }] }), /available/);
    await assert.rejects(previewCleanup({ ...remove, scope: { excludedItems: [stack.id] } }), /available/);
    const stale = await previewCleanup(remove);
    await assert.rejects(other.call("confirm_member_change", { confirmationToken: stale.confirmationToken }), /invalid/);
    await db.inventoryItem.update({ where: { id: stack.id }, data: { notes: "connector-cleanup-rollback-fixture" } });
    const rejected = await confirmCleanup(stale);
    assert.equal(rejected.result.status, "REJECTED");
    assert.equal(rejected.result.quantity, 0);
    assert.deepEqual((await confirmCleanup(stale)).result, rejected.result);

    const boxName = tag + " Outgoing";
    const move = { ...remove, scope: { strategy: "FEWER_SECTIONS" }, operation: { action: "MOVE", boxName } };
    const previewMove = await previewCleanup(move);
    assert.equal(previewMove.summary.destination.targetId, null);
    assert.equal(previewMove.summary.rows[0].name, bulkCard.name);
    const box = () => db.inventoryLocation.findFirst({ where: { name: boxName, ownerPlayerId: ids[0] } });
    assert.equal(await box(), null);
    // A real constraint failure on the destination insert occurs after the source debit and box creation.
    // Only this disposable fixture's marked destination row can trip the trigger.
    const fault = "connector_bulk_" + randomUUID().replaceAll("-", "");
    await db.$executeRawUnsafe(`CREATE FUNCTION ${fault}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fixture destination rejected' USING ERRCODE='23514'; END $$`);
    try {
      await db.$executeRawUnsafe(`CREATE TRIGGER ${fault} BEFORE INSERT ON "InventoryItem" FOR EACH ROW WHEN (NEW.notes = 'connector-cleanup-rollback-fixture') EXECUTE FUNCTION ${fault}()`);
      const failedMove = await confirmCleanup(previewMove);
      assert.equal(failedMove.result.status, "REJECTED");
      assert.equal((await confirmCleanup(previewMove)).replay, true);
      assert.equal(await box(), null);
      assert.equal((await db.inventoryItem.findUniqueOrThrow({ where: { id: stack.id } })).quantity, 7);
    } finally {
      await db.$executeRawUnsafe(`DROP TRIGGER IF EXISTS ${fault} ON "InventoryItem"`);
      await db.$executeRawUnsafe(`DROP FUNCTION ${fault}()`);
    }
    const freshMove = await previewCleanup(move);
    const moved = await confirmCleanup(freshMove);
    assert.equal(moved.result.status, "APPLIED");
    assert.equal((await confirmCleanup(freshMove)).replay, true);
    const outgoingBox = await box();
    assert.ok(outgoingBox);
    await db.inventoryLocation.update({ where: { id: outgoingBox.id }, data: { storageLayout: { capacity: 10, sections: [{ name: "Front", capacity: 2 }] } } });
    const sectionMove = { ...remove, operation: { action: "MOVE", destinationId: outgoingBox.id, destinationSection: "Front" } };
    assert.equal((await apply(owner, sectionMove)).status, "APPLIED");
    assert.equal(await db.inventoryItem.count({ where: { cardId: bulkCard.id, locationId: outgoingBox.id, locationSection: "Front" } }), 1);
    for (const operation of [
      { action: "GIVE", kind: "GIFT", recipient: { type: "ARCHIVE", playerId: ids[1] } },
      { action: "GIVE", kind: "TRADE", recipient: { type: "EXTERNAL", name: "Fixture recipient" } },
    ]) assert.equal((await apply(owner, { ...remove, operation })).status, "APPLIED");
    const discarded = await apply(owner, { ...remove, selected: [{ id: stack.id, quantity: 2 }] });
    assert.equal(discarded.quantity, 2);
    assert.equal((await db.inventoryItem.findUniqueOrThrow({ where: { id: stack.id } })).quantity, 1);
    assert.equal((await db.inventoryItem.aggregate({ where: { cardId: bulkCard.id, currentOwnerId: ids[1] }, _sum: { quantity: true } }))._sum.quantity, 1);
    const nativeReceipt = await db.bulkCleanupAction.findUniqueOrThrow({ where: { actorUserId_requestId: { actorUserId: ids[0], requestId: discarded.requestId } } });
    assert.deepEqual(nativeReceipt.resultJson, discarded);
    await assert.rejects(previewCleanup(remove), /available/);
    // Exercise a real site receipt, including one split lot and one whole lot.
    {
      const actor = ids[0];
      const box = (name: string) => db.inventoryLocation.create({
        data: { ownerPlayerId: actor, name, normalizedName: name },
      });
      const origin = await box(tag + "-undo-a"), target = await box(tag + "-undo-b");
      const lot = (quantity: number) => db.inventoryItem.create({ data: {
        cardId: card.id, currentOwnerId: actor, quantity, condition: "NM",
        locationId: origin.id, locationSection: "A",
      } });
      const whole = await lot(2), partial = await lot(5);
      const move = () => moveInventoryStorageBatch(db, {
        actorUserId: actor, allowedOwnerId: actor, destinationLocationId: target.id,
        destinationLocationSection: "B", offerUndo: true, itemIds: [whole.id, partial.id],
        selectedQuantities: { [whole.id]: 2, [partial.id]: 3 },
      });
      await move();
      const read = "get_storage_move_undo";
      const notice = (await reader.call(read)).undo;
      assert.equal(notice.movedCards, 5);
      await assert.rejects(old.call(read), /authorized/);
      assert.equal((await other.call(read)).undo, null);
      const input = { change: { kind: "undo_storage_move", receiptId: notice.id } };
      await assert.rejects(other.call("preview_member_change", input), /no longer available/);
      await assert.rejects(reader.call("preview_member_change", input), /authorized/);
      const preview = await owner.call("preview_member_change", input);
      assert.equal(preview.expiresAt, notice.expiresAt);
      assert.equal(preview.summary.returns.length, 2);
      for (const line of preview.summary.returns) {
        assert.equal(line.fromLocationId, target.id);
        assert.equal(line.fromSection, "B");
        assert.equal(line.toLocationId, origin.id);
        assert.equal(line.toSection, "A");
        assert.equal(line.cardId, card.id);
        assert.equal(line.copies, line.restoreLotId === whole.id ? 2 : 3);
      }
      const byId = (id: string) => db.inventoryItem.findUniqueOrThrow({ where: { id } });
      assert.equal((await byId(partial.id)).quantity, 2);
      const ticket = { confirmationToken: preview.confirmationToken };
      await assert.rejects(other.call("confirm_member_change", ticket));
      const temporary = await member(actor, "archive:read archive:write", true);
      const pendingUndo = await temporary.call("preview_member_change", input);
      await revokeConnectorToken(db, temporary.token);
      await assert.rejects(temporary.call(read), /authorized/);
      await assert.rejects(temporary.call("confirm_member_change", {
        confirmationToken: pendingUndo.confirmationToken,
      }), /authorized/);
      const result = await owner.call("confirm_member_change", ticket);
      assert.equal(result.replay, false);
      assert.equal(result.result.restoredCopies, 5);
      const replay = await owner.call("confirm_member_change", ticket);
      assert.equal(replay.replay, true);
      assert.deepEqual(replay.result, result.result);
      assert.equal((await reader.call(read)).undo, null);
      assert.equal((await byId(partial.id)).quantity, 5);
      assert.equal((await byId(whole.id)).locationId, origin.id);
      assert.equal((await byId(whole.id)).locationSection, "A");
      assert.equal(await db.inventoryItem.count({ where: { locationId: target.id, quantity: { gt: 0 } } }), 0);
      await move();
      const second = (await reader.call(read)).undo;
      await assert.rejects(owner.call("preview_member_change", input), /no longer available/);
      const next = await owner.call("preview_member_change", {
        change: { ...input.change, receiptId: second.id },
      });
      await db.inventoryItem.update({ where: { id: whole.id }, data: { notes: "after preview" } });
      await assert.rejects(owner.call("confirm_member_change", { confirmationToken: next.confirmationToken }), /changed/);
      assert.equal((await byId(partial.id)).quantity, 2);
      assert.equal((await byId(whole.id)).locationId, target.id);
      await db.storageMoveUndo.update({ where: { id: second.id }, data: { expiresAt: new Date(0) } });
      assert.equal((await reader.call(read)).undo, null);
      await assert.rejects(owner.call("confirm_member_change", { confirmationToken: next.confirmationToken }), /no longer available/);
      console.log("PASS: storage undo preview, split and whole lots, replay, isolation, stale and expired notices");
    }
    const digestDate = "2026-09-21";
    await seedMemberPriceDigest(db, ids[0], digestDate, "Owner movement");
    await seedMemberPriceDigest(db, ids[0], "2026-09-19", "Earlier movement");
    await seedMemberPriceDigest(db, ids[1], digestDate, "Other movement");
    const recentDigests = await reader.call("list_price_digests", { limit: 1 });
    assert.equal(recentDigests.rows[0].observedDate, digestDate);
    const olderDigests = await reader.call("list_price_digests", { beforeDate: recentDigests.nextBeforeDate });
    assert.deepEqual(olderDigests.rows.map((digest: { observedDate: string }) => digest.observedDate), ["2026-09-19"]);
    assert.equal(olderDigests.nextBeforeDate, null);
    const digestArgs = { observedDate: digestDate, limit: 1 };
    const digest = await reader.call("get_price_digest", digestArgs);
    assert.equal(digest.totalMovers, 3);
    assert.equal(digest.storedMovers, 2);
    assert.equal(digest.storedRetractions, 1);
    assert.equal(digest.isCatchup, true);
    assert.equal(digest.rows[0].collectionImpact, 6);
    assert.equal(digest.rows[0].cardName, "Owner movement");
    const rest = await reader.call("get_price_digest", { ...digestArgs, offset: digest.nextOffset });
    assert.equal(rest.rows[0].cardName, "Owner movement second");
    assert.equal(rest.nextOffset, null);
    const corrected = await reader.call("get_price_digest", { ...digestArgs, section: "retractions" });
    assert.equal(corrected.rows[0].previouslyAlertedPrice, 20);
    assert.equal((await other.call("get_price_digest", digestArgs)).rows[0].cardName, "Other movement");
    await assert.rejects(other.call("get_price_digest", { observedDate: "2026-09-19" }), /unavailable/);
    await assert.rejects(old.call("list_price_digests"), /authorized/);
    await db.notification.updateMany({ where: { recipientUserId: ids[0], sourceType: "pricing_digest", sourceId: digestDate }, data: { metadataJson: { observedDate: "2000-11-01" } } });
    await assert.rejects(reader.call("get_price_digest", digestArgs), /unavailable/);
    // Two returns compete for one spot. The second page must include the
    // first page's capacity use, even though looking never moves any stock.
    const returns = "list_trade_returns";
    const returnBox = await db.inventoryLocation.create({ data: {
      ownerPlayerId: ids[0], name: tag, normalizedName: tag,
      storageLayout: { capacity: null, sections: [{ name: "A", capacity: 2 }, { name: "B", capacity: 2 }] },
    } });
    const held: string[] = [];
    for (const status of ["CANCELLED", "DECLINED", "ACCEPTED_PENDING_EXCHANGE"] as const) {
      const item = await db.inventoryItem.create({ data: {
        cardId: card.id, currentOwnerId: ids[0], originalOpenerId: ids[0], locationId: returnBox.id,
        locationSection: "A", quantity: 2, condition: "NM", language: "EN", sourceType: "MANUAL",
      } });
      const trade = await db.trade.create({ data: {
        proposerPlayerId: ids[0], receiverPlayerId: ids[1], status: "ACCEPTED_PENDING_EXCHANGE", acceptedAt: new Date(),
        lines: { create: [{ side: "PROPOSER", inventoryItemId: item.id, quantity: 2, snapshotJson: { privateMarker: true } }] },
      }, include: { lines: true } });
      await db.$transaction(tx => pullTradeLineIntoHolding(tx, trade.lines[0].id, { userId: ids[0], playerId: ids[0] }));
      held.push(item.id);
      await db.trade.update({ where: { id: trade.id }, data: { status } });
    }
    const firstReturn = await reader.call(returns, { limit: 1 });
    assert.equal(firstReturn.totalLines, 2);
    assert.equal(firstReturn.totalCopies, 4);
    assert.equal(firstReturn.nextAfterId, firstReturn.rows[0].id);
    const lastReturn = await reader.call(returns, { afterId: firstReturn.nextAfterId, limit: 1 });
    assert.equal(lastReturn.nextAfterId, null);
    const plan = [...firstReturn.rows, ...lastReturn.rows];
    assert.deepEqual(plan.map(row => row.spot.section), ["A", "B"]);
    assert.deepEqual(plan, (await readTradePull(db, { id: ids[0], playerId: ids[0] })).ended);
    assert(!JSON.stringify(plan).includes("privateMarker"));
    assert.equal(await db.inventoryItem.count({ where: {
      id: { in: held }, quantity: 2, location: { kind: "TRADE_OUTGOING" },
    } }), 3);
    assert.deepEqual((await other.call(returns)).rows, []);
    await assert.rejects(other.call(returns, { afterId: firstReturn.nextAfterId }), /first page/);
    await assert.rejects(old.call(returns), /authorized/);
    await revokeConnectorToken(db, owner.token);
    await assert.rejects(owner.call(returns), /authorized/);
    await assert.rejects(owner.call("search_inventory"), /authorized/);
    await assert.rejects(owner.call(preferences), /authorized/);
    console.log(
      "Member MCP passed scoped OAuth, discovery, private reads, write opt-in, inventory add and move, wishlist edits, deck commitments, trade proposal, acceptance, physical exchange, gifts, preview freshness, replay and revocation.",
    );
  } finally {
    for (const c of connections) await c.close();
    await db.commanderBracketRuleSet.deleteMany({ where: { id: tag } });
    await db.bulkCleanupAction.deleteMany({ where: { actorUserId: { in: ids } } });
    await db.cardHandoff.deleteMany({ where: { actorUserId: { in: ids } } });
    await db.trade.deleteMany({ where: { proposerPlayerId: { in: ids } } });
    await db.deck.deleteMany({ where: { ownerUserId: { in: ids } } });
    await db.inventoryAuditLog.deleteMany({
      where: { changedByUserId: { in: ids } },
    });
    await db.inventoryItem.deleteMany({
      where: { currentOwnerId: { in: ids } },
    });
    await db.inventoryLocation.deleteMany({
      where: { ownerPlayerId: { in: ids } },
    });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.player.deleteMany({ where: { id: { in: ids } } });
    await db.card.deleteMany({ where: { name: { in: [tag + " land", tag + " spell"] } } });
    await db.card.deleteMany({ where: { id: { in: [card.id, tag + "-bulk"] } } });
  }
}

export async function verifyAdminStatistics(
  db: PrismaClient, fixture: { ids: string[]; cardId: string; captures: { runId: string }[] },
) {
  const [owner, other, admin] = fixture.ids;
  const scopes = "archive:read admin:statistics:read";
  const optIn = { adminMode: true, statistics: true };
  const tool = "get_admin_statistics";
  const connections: Awaited<ReturnType<typeof connect>>[] = [];
  const stock = await db.inventoryItem.create({data: {
    cardId: fixture.cardId, currentOwnerId: other, locationId: other, locationSection: "A", quantity: 4, condition: "NM",
  }});
  const runId = fixture.captures[1].runId;
  const candidate = await db.acquisitionCandidate.findFirstOrThrow({where: {runId}});
  try {
    await assert.rejects(connect(db, owner, scopes, false, optIn));
    await assert.rejects(connect(db, admin, scopes, false, { ...optIn, adminMode: false }));
    await assert.rejects(connect(db, admin, "archive:read", false, optIn));
    for (const id of [owner, admin]) {
      const denied = await connect(db, id, scopes, false);
      connections.push(denied);
      await assert.rejects(denied.call(tool), /administrator/);
    }
    const reader = await connect(db, admin, scopes, false, optIn);
    connections.push(reader);
    const first = await reader.call(tool, {limit: 1});
    const rest = await reader.call(tool, {afterId: first.nextAfterId});
    assert.equal(rest.nextAfterId, null);
    assert.deepEqual(first.overall, rest.overall);
    const rows = [...first.rows, ...rest.rows];
    assert.deepEqual(rows.map(row => row.playerId), [...fixture.ids].sort());
    assert.deepEqual(rows.map(row => row.copies), [0, 4, 23]);
    assert.deepEqual(rows.map(row => row.unresolvedScans), [0, 1, 50]);
    const total = await db.inventoryItem.aggregate({ _sum: {quantity: true} });
    assert.deepEqual(first.overall, {
      playerId: null, displayName: null, copies: total._sum.quantity, distinctCards: 1, printings: 1,
      openBatches: 2, unresolvedScans: 51, readyBatches: 0,
    });
    assert(!/photoId|passwordHash|imageUri|cardId|grantId|deckId/.test(JSON.stringify(rest)));
    await db.acquisitionCandidate.update({where: {id: candidate.id}, data: {
      review: {cardId: fixture.cardId, condition: "NM", language: "en", finish: "NONFOIL"},
    }});
    assert.equal((await reader.call(tool)).overall.readyBatches, 1);
    await db.user.update({where: {id: admin}, data: {role: "PLAYER"}});
    await assert.rejects(reader.call(tool), /administrator/);
    await db.user.update({where: {id: admin}, data: {role: "ADMIN"}});
    await revokeConnectorToken(db, reader.token);
    await assert.rejects(reader.call(tool), /administrator/);
  } finally {
    for (const connection of connections) await connection.close();
    await db.acquisitionCandidate.update({where: {id: candidate.id}, data: {review: Prisma.DbNull}});
    await db.inventoryItem.delete({where: {id: stock.id}});
  }
}
