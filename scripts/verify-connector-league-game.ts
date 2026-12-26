import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { basename } from "node:path";
import { PrismaClient } from "@prisma/client";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createScanConnectorServer } from "../lib/scan-connector-tools";
import { CONNECTOR_CLIENT_ID, connectorResource, pkceChallenge } from "../lib/scan-connector-policy";
import { connectorAccess, createConnectorAuthorization, exchangeConnectorToken, revokeConnectorToken } from "../lib/scan-connector-auth";
import { recordLeagueGame } from "../lib/league-game";

async function connection(db: PrismaClient, token: string) {
  const server = createScanConnectorServer(db, token);
  const client = new Client({ name: "scoring-control", version: "1" });
  const [front, back] = InMemoryTransport.createLinkedPair();
  await server.connect(back);
  await client.connect(front);
  async function call(name: string, args: Record<string, unknown>) {
    const reply = await client.callTool({ name, arguments: args });
    const [content] = reply.content as Array<{ text: string }>;
    if (reply.isError) throw new Error(content.text);
    return JSON.parse(content.text);
  }
  return {
    call,
    preview: (change: Record<string, unknown>) => call("preview_member_change", { change }),
    confirm: (confirmationToken: string) => call("confirm_member_change", { confirmationToken }),
    close: async () => { await client.close(); await server.close(); },
  };
}

export async function verifyConnectorLeagueGame(db: PrismaClient) {
  const tag = "score-" + randomUUID(), leagueId = tag, roundId = tag + "-open", closed = tag + "-closed";
  const ids = [0, 1, 2, 3].map(n => tag + n);
  const connections: Awaited<ReturnType<typeof connection>>[] = [];
  async function link(userId: string) {
    const verifier = randomUUID() + randomUUID(), redirect = "https://chatgpt.com/connector_platform_oauth_redirect";
    const callback = await createConnectorAuthorization(db, userId, new URLSearchParams({
      response_type: "code", client_id: CONNECTOR_CLIENT_ID, redirect_uri: redirect, code_challenge: pkceChallenge(verifier),
      code_challenge_method: "S256", resource: connectorResource(), scope: "archive:read archive:write", state: randomUUID(),
    }), { archiveWrite: true, confirm: false, adminMode: false, allUsers: false });
    const issued = await exchangeConnectorToken(db, new URLSearchParams({ grant_type: "authorization_code",
      client_id: CONNECTOR_CLIENT_ID, resource: connectorResource(), redirect_uri: redirect,
      code: new URL(callback).searchParams.get("code")!, code_verifier: verifier }));
    assert(issued);
    const { grant } = await connectorAccess(db, issued.access_token, ["archive:read", "archive:write"]);
    const session = await connection(db, issued.access_token);
    connections.push(session);
    return { ...session, issued, toggle: (leagueScoring: boolean) =>
      db.scanConnectorGrant.update({ where: { id: grant.id }, data: { leagueScoring } }) };
  }
  const now = Date.now(), day = 86_400_000;
  const startDate = new Date(now - day), endDate = new Date(now + day);
  const playedAt = new Date(now - 60_000);
  try {
    for (const [index, id] of ids.entries()) {
      await db.player.create({ data: { id, name: id, displayName: id } });
      await db.user.create({ data: { id, playerId: id, username: id, passwordHash: "fixture-only",
        displayName: "Player " + index, role: index === 2 ? "ADMIN" : "PLAYER" } });
    }
    await db.commanderLeague.create({ data: {
      id: leagueId, name: tag, slug: tag, year: playedAt.getUTCFullYear(), createdByUserId: ids[0],
      winPoints: 7, drawPoints: 3, lossPoints: 1,
      members: { create: ids.map((id, i) => ({ id, userId: id, role: i === 0 ? "ADMIN" : "PLAYER" })) },
      rounds: { create: [{ id: roundId, name: "Current", monthNumber: 2, startDate, endDate },
        { id: closed, name: "Previous", monthNumber: 1, startDate: new Date(now - 5 * day), endDate: new Date(now - 2 * day) }] },
    } });
    for (const [index, memberId] of ids.entries()) {
      const deck = await db.deck.create({ data: {
        ownerUserId: memberId, name: "Deck " + index, format: "COMMANDER", visibility: "PUBLIC",
        cards: { create: [{ cardName: "Commander " + index, isCommander: true }, { cardName: "Island", quantity: 10 }] },
      } });
      await db.commanderLeagueDeck.create({ data: { id: memberId + "-deck", name: deck.name, leagueId,
        memberId, archiveDeckId: deck.id } });
    }
    const draft = await db.commanderLeagueGame.create({ data: { leagueId, roundId, playedAt, createdByUserId: ids[0],
      status: "DRAFT", participants: { create: { memberId: ids[2], result: "WIN", pointsAwarded: 999 } } } });
    const scorekeeper = await link(ids[0]), player = await link(ids[1]), siteAdmin = await link(ids[2]);
    const participants = ids.map((memberId, i) => ({ memberId, deckId: memberId + "-deck",
      result: i === 0 ? "WIN" as const : "LOSS" as const, finishPosition: i + 1 }));
    const change = { kind: "record_league_game", leagueId, roundId, playedAt: playedAt.toISOString(), participants };
    const options = await scorekeeper.call("get_league_game_options", { leagueId, roundId });
    assert.deepEqual(options.participants.map((p: { deckId: string }) => p.deckId), participants.map(p => p.deckId));
    await assert.rejects(scorekeeper.preview(change), /Enable league scoring/);
    for (const unauthorized of [player, siteAdmin]) {
      await unauthorized.toggle(true);
      await assert.rejects(unauthorized.call("get_league_game_options", { leagueId, roundId }));
      await assert.rejects(unauthorized.preview(change));
    }
    await scorekeeper.toggle(true);
    await assert.rejects(scorekeeper.call("get_league_game_options", { leagueId, roundId: closed }), /open monthly round/);
    await assert.rejects(scorekeeper.preview({ ...change, status: "DRAFT" }));
    await assert.rejects(scorekeeper.preview({ ...change, playtestId: "ordinary-playtest" }));
    await db.locationType.create({ data: { id: tag, name: tag, normalizedName: tag } });
    await db.commanderLeague.update({ where: { id: leagueId }, data: { seasonLocationTypeId: tag } });
    await assert.rejects(scorekeeper.preview(change), /season workspace/);
    await db.commanderLeague.update({ where: { id: leagueId }, data: { seasonLocationTypeId: null } });
    await assert.rejects(scorekeeper.preview({ ...change, participants: [participants[0], participants[0]] }));
    await assert.rejects(scorekeeper.preview({ ...change, participants: [participants[0],
      { ...participants[1], deckId: participants[0].deckId }] }));
    await assert.rejects(scorekeeper.preview({ ...change, participants: [participants[0],
      { ...participants[1], finishPosition: 1 }] }));
    await assert.rejects(scorekeeper.preview({ ...change, playedAt: new Date(now - 3 * day).toISOString() }));
    const before = await scorekeeper.preview(change);
    assert.deepEqual(before.summary.participants.map((p: { pointsAwarded: number }) => p.pointsAwarded), [7, 1, 1, 1]);
    assert.equal(before.summary.completedInRound, 0);
    const tryStale = async () => assert.rejects(scorekeeper.confirm(before.confirmationToken));
    await scorekeeper.toggle(false); await tryStale(); await scorekeeper.toggle(true);
    await db.commanderLeagueMember.update({ where: { id: ids[0] }, data: { role: "PLAYER" } });
    await tryStale();
    await db.commanderLeagueMember.update({ where: { id: ids[0] }, data: { role: "ADMIN" } });
    await db.commanderLeagueMember.update({ where: { id: ids[3] }, data: { active: false } });
    await tryStale();
    await db.commanderLeagueMember.update({ where: { id: ids[3] }, data: { active: true } });
    await db.commanderLeagueRound.update({ where: { id: roundId }, data: { endDate: new Date(now - 30_000) } });
    await tryStale();
    await db.commanderLeagueRound.update({ where: { id: roundId }, data: { endDate } });
    await db.commanderLeague.update({ where: { id: leagueId }, data: { status: "ARCHIVED" } });
    await tryStale();
    await db.commanderLeague.update({ where: { id: leagueId }, data: { status: "ACTIVE", winPoints: 10 } });
    await tryStale();
    await db.commanderLeague.update({ where: { id: leagueId }, data: { winPoints: 7 } });
    await db.deckCard.updateMany({ where: { deck: { ownerUserId: ids[0] }, cardName: "Island" }, data: { cardName: "Plains" } });
    await tryStale();
    const count = () => db.commanderLeagueGame.count({ where: { leagueId, status: "COMPLETED" } });
    assert.equal(await count(), 0);
    const live = await scorekeeper.preview(change);
    const first = await scorekeeper.confirm(live.confirmationToken);
    const replay = await scorekeeper.confirm(live.confirmationToken);
    assert.equal(replay.replay, true);
    assert.deepEqual(first.result, replay.result);
    assert.equal(await count(), 1);
    // Recording gave each draft its month, so another deck cannot take the same month.
    assert.equal(await db.commanderLeagueDeck.count({ where: { leagueId, roundId } }), ids.length);
    const spare = await db.deck.create({ data: { ownerUserId: ids[1], name: "Spare", format: "COMMANDER" } });
    await db.commanderLeagueDeck.create({ data: { id: tag + "-spare", name: spare.name, leagueId, memberId: ids[1], archiveDeckId: spare.id } });
    await assert.rejects(scorekeeper.preview({ ...change, participants: participants.map((p, i) =>
      i === 1 ? { ...p, deckId: tag + "-spare" } : p) }), /already played/);
    assert.equal(first.result.completedGames, 1);
    assert.equal(first.result.standings[0].points, 7);
    assert.equal(first.result.standings[0].memberId, ids[0]);
    assert.match(first.result.correction, /read-only/);
    assert.deepEqual(first.result.standings, (await scorekeeper.call("get_league_standings", { leagueId })).standings);
    assert.equal((await db.commanderLeagueGame.findUniqueOrThrow({ where: { id: draft.id } })).status, "DRAFT");
    await scorekeeper.toggle(false);
    await assert.rejects(scorekeeper.confirm(live.confirmationToken));
    await scorekeeper.toggle(true);
    const snapshot = (gameId: string) => db.commanderLeagueGameParticipant.findMany({
      where: { gameId }, orderBy: { memberId: "asc" },
      select: { memberId: true, pointsAwarded: true, result: true, finishPosition: true,
        deckSubmission: { select: { deckName: true, sourceLeagueDeckId: true, cards: {
          orderBy: { cardName: "asc" }, select: { cardName: true, quantity: true, isCommander: true },
        } } } },
    });
    const site = await db.$transaction(tx => recordLeagueGame(tx, ids[0], { leagueId, roundId, playedAt, participants, notes: null }));
    assert.deepEqual(await snapshot(first.result.gameId), await snapshot(site.id));
    const tie = { ...change, participants: participants.map(p => ({ ...p, result: "DRAW", finishPosition: null })) };
    const tieResult = await scorekeeper.confirm((await scorekeeper.preview(tie)).confirmationToken);
    assert.equal(tieResult.result.completedGames, 3);
    assert(tieResult.result.standings.every((p: { draws: number }) => p.draws === 1));
    assert.equal(tieResult.result.standings[0].points, 17);
    const denied = await link(ids[0]); await denied.toggle(true);
    const pending = await denied.preview(change);
    await revokeConnectorToken(db, denied.issued.access_token);
    await assert.rejects(denied.confirm(pending.confirmationToken));
    const narrowed = await exchangeConnectorToken(db, new URLSearchParams({ grant_type: "refresh_token", client_id: CONNECTOR_CLIENT_ID,
      resource: connectorResource(), refresh_token: scorekeeper.issued.refresh_token, scope: "archive:read" }));
    assert(narrowed);
    const readOnly = await connection(db, narrowed.access_token); connections.push(readOnly);
    await assert.rejects(readOnly.preview(change));
    await assert.rejects(readOnly.confirm(live.confirmationToken));
    assert.equal(await count(), 3);
    console.log("League scoring PASS: monthly scorekeeper consent, site snapshot parity, configured points, draws, drafts, stale state, replay, revocation and down-scope");
  } finally {
    for (const session of connections) await session.close();
    await db.inventoryAuditLog.deleteMany({ where: { changedByUserId: { in: ids } } });
    await db.commanderLeagueGame.deleteMany({ where: { leagueId } });
    await db.commanderLeagueDeck.deleteMany({ where: { leagueId } });
    await db.commanderLeague.deleteMany({ where: { id: leagueId } });
    await db.locationType.deleteMany({ where: { id: tag } });
    await db.deck.deleteMany({ where: { ownerUserId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.player.deleteMany({ where: { id: { in: ids } } });
  }
}

if (basename(process.argv[1] ?? "") === "verify-connector-league-game.ts" && process.argv.includes("--run")) {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid");
  if (process.env.MTG_LOCAL_PILOT_TEST !== "1" || !["localhost", "127.0.0.1", "mtg-connector-db"].includes(url.hostname) ||
      !url.pathname.startsWith("/acquisition_")) throw new Error("Explicit disposable local acquisition database required");
  const db = new PrismaClient();
  verifyConnectorLeagueGame(db).catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
}
