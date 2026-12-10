import {
  pointsForResult,
  type CommanderLeagueResultValue,
} from "./commander-league";
import { field, seasonRanks, whole, type SeasonContext } from "./league-season";
import {
  placementGroups,
  requireSelection,
  seasonPrizes,
  topPodChoices,
} from "./league-season-rules";

export async function configureMonth(ctx: SeasonContext, form: FormData) {
  ctx.requireOrganizer();
  const month = whole(form, "month", 1, 12);
  const where = {
    leagueId_monthNumber: { leagueId: ctx.league.id, monthNumber: month },
  };
  const round = await ctx.tx.commanderLeagueRound.findUniqueOrThrow({ where });
  const tradeLimit = whole(form, "tradeLimit", 0, 10000);
  if (tradeLimit < (round.tradeLimit ?? 0))
    throw new Error("The month's trade limit can only increase.");
  const setCode = field(form, "setCode");
  if (!setCode || setCode.length > 80)
    throw new Error("Enter the set for this month's packs.");
  const packsPerPlayer = whole(form, "packsPerPlayer", 0, 1000);
  const prizePacks = whole(form, "prizePacks", 0, 10000);
  await ctx.tx.commanderLeagueRound.update({
    where,
    data: { setCode, packsPerPlayer, prizePacks, tradeLimit },
  });
  if (prizePacks !== round.prizePacks)
    await ctx.tx.commanderLeague.update({
      where: { id: ctx.league.id },
      data: { prizeRollWinners: [] },
    });
}

export async function seatPods(ctx: SeasonContext, form: FormData) {
  ctx.requireOrganizer();
  const month = whole(form, "month", 1, 12);
  const leagueId = ctx.league.id;
  const round = await ctx.tx.commanderLeagueRound.findUniqueOrThrow({
    where: { leagueId_monthNumber: { leagueId, monthNumber: month } },
    include: { games: true },
  });
  if (round.games.length)
    throw new Error("This month already has pod assignments.");
  if (
    month > 1 &&
    (await ctx.tx.commanderLeagueGame.count({
      where: {
        leagueId,
        round: { monthNumber: month - 1 },
        status: "COMPLETED",
        podNumber: { in: [1, 2] },
      },
    })) !== 2
  )
    throw new Error(
      "Finalize both pods from the previous month before assigning these seats.",
    );
  const ranks = await seasonRanks(ctx.tx, leagueId, month - 1);
  const { guaranteed, candidates, seats } = topPodChoices(ranks);
  const selected =
    seats === candidates.length
      ? candidates
      : form.getAll("rollWinner").map(String);
  requireSelection(selected, candidates, seats);
  const top = [...guaranteed, ...selected];
  await ctx.tx.commanderLeagueRound.update({
    where: { id: round.id },
    data: { podRollWinners: seats < candidates.length ? selected : [] },
  });
  for (const podNumber of [1, 2]) {
    const seated = ranks.filter(
      (row) => top.includes(row.memberId) === (podNumber === 1),
    );
    await ctx.tx.commanderLeagueGame.create({
      data: {
        leagueId,
        roundId: round.id,
        podNumber,
        status: "DRAFT",
        playedAt: round.startDate,
        createdByUserId: ctx.userId,
        participants: {
          create: seated.map((row) => ({
            memberId: row.memberId,
            result: "LOSS",
            pointsAwarded: 0,
          })),
        },
      },
    });
  }
}

export async function updatePod(
  ctx: SeasonContext,
  form: FormData,
  action: string,
) {
  const game = await ctx.tx.commanderLeagueGame.findFirst({
    where: {
      id: field(form, "gameId"),
      leagueId: ctx.league.id,
      status: "DRAFT",
    },
    include: {
      round: true,
      participants: { include: { deckSubmission: true } },
    },
  });
  if (!game) throw new Error("Select a current draft pod.");
  if (action === "submitDeck") {
    const entry = game.participants.find(
      (p) => p.memberId === field(form, "memberId"),
    );
    if (!entry || (entry.memberId !== ctx.member.id && !ctx.organizer))
      throw new Error("Choose your own seat.");
    if (entry.deckSubmission)
      throw new Error("A decklist has already been submitted for this game.");
    if (entry.absent) throw new Error("This player conceded due to absence.");
    const deck = await ctx.tx.commanderLeagueDeck.findFirst({
      where: {
        leagueId: ctx.league.id,
        memberId: entry.memberId,
        roundId: game.roundId,
      },
      include: { archiveDeck: { include: { cards: true } } },
    });
    if (!deck?.archiveDeck.cards.length)
      throw new Error("Add cards to the player's monthly deck first.");
    await ctx.tx.commanderLeagueDeckSubmission.create({
      data: {
        participantId: entry.id,
        sourceLeagueDeckId: deck.id,
        deckName: deck.archiveDeck.name,
        submittedByUserId: ctx.userId,
        cards: {
          create: deck.archiveDeck.cards.map(
            ({
              cardId,
              scryfallId,
              oracleId,
              cardName,
              section,
              quantity,
              isCommander,
            }) => ({
              cardId,
              scryfallId,
              oracleId,
              cardName,
              section,
              quantity,
              isCommander,
            }),
          ),
        },
      },
    });
    return;
  }
  ctx.requireOrganizer();
  if (action === "finalizePod") {
    if (
      !game.outcomeRecorded ||
      game.participants.some((p) => !p.absent && !p.deckSubmission)
    )
      throw new Error(
        "Save the outcome and collect a decklist from everyone who played.",
      );
    await ctx.tx.commanderLeagueGame.update({
      where: { id: game.id },
      data: { status: "COMPLETED", finalizedAt: new Date() },
    });
    return;
  }
  const absentId = field(form, "absentId");
  if (absentId && !game.participants.some((p) => p.memberId === absentId))
    throw new Error("Select an absent player from this pod.");
  const entries = game.participants.map((p) => {
    const absent = p.memberId === absentId;
    const result = absent
      ? "LOSS"
      : (field(form, "result_" + p.id) as CommanderLeagueResultValue);
    if (!["WIN", "LOSS", "DRAW"].includes(result))
      throw new Error("Choose a result for each player.");
    const finishPosition = absent
      ? 4
      : whole(form, "place_" + p.id, 1, absentId ? 3 : 4);
    return { id: p.id, absent, result, finishPosition };
  });
  const groups = placementGroups(entries.map((e) => e.finishPosition));
  const winners = entries.filter((e) => e.result === "WIN");
  const draws = entries.filter((e) => e.result === "DRAW");
  if (
    !(
      winners.length === 1 &&
      winners[0].finishPosition === 1 &&
      groups.get(1) === 1 &&
      !draws.length
    ) &&
    !(
      winners.length === 0 &&
      draws.length >= 2 &&
      draws.every((e) => e.finishPosition === 1) &&
      groups.get(1) === draws.length
    )
  )
    throw new Error(
      "Record one winner in first place, or the surviving players tied in first for a draw.",
    );
  const playedAt = new Date(field(form, "playedAt"));
  if (
    !Number.isFinite(playedAt.getTime()) ||
    playedAt < game.round.startDate ||
    playedAt > game.round.endDate
  )
    throw new Error("Choose a game date within this round.");
  for (const { id, ...entry } of entries)
    await ctx.tx.commanderLeagueGameParticipant.update({
      where: { id },
      data: {
        ...entry,
        finishGroupSize: groups.get(entry.finishPosition),
        pointsAwarded: pointsForResult(entry.result, ctx.league),
      },
    });
  await ctx.tx.commanderLeagueGame.update({
    where: { id: game.id },
    data: { playedAt, outcomeRecorded: true },
  });
}

export async function recordPrizeRoll(ctx: SeasonContext, form: FormData) {
  ctx.requireOrganizer();
  const leagueId = ctx.league.id;
  if (
    (await ctx.tx.commanderLeagueGame.count({
      where: { leagueId, status: "COMPLETED", round: { monthNumber: 12 } },
    })) !== 2
  )
    throw new Error("Finalize December's pods before awarding prize packs.");
  const ranks = await seasonRanks(ctx.tx, leagueId, 12);
  const sum = await ctx.tx.commanderLeagueRound.aggregate({
    where: { leagueId },
    _sum: { prizePacks: true },
  });
  const { roll } = seasonPrizes(ranks, sum._sum.prizePacks ?? 0);
  if (!roll) throw new Error("There is no prize pack roll-off.");
  const winners = form.getAll("rollWinner").map(String);
  requireSelection(winners, roll.candidates, roll.seats);
  await ctx.tx.commanderLeague.update({
    where: { id: leagueId },
    data: { prizeRollWinners: winners },
  });
}
