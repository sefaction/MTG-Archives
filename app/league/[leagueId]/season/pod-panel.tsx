import Link from "next/link";
import { CardLink } from "@/components/CardLink";
import { productLabel, type MonthBox } from "@/lib/league-boxes";
import { prisma } from "@/lib/prisma";
import { seasonRanks } from "@/lib/league-season";
import { topPodChoices, seasonPrizes, podStatusLabel, submitDeckQuestion } from "@/lib/league-season-rules";
import { ViewerTime } from "@/components/ViewerTime";
import { isDeckTotalSection } from "@/lib/decks";
import { filterButtonClass, filterInputClass, filterPrimaryButtonClass } from "@/components/filterStyles";
import { PodResultFields } from "@/components/league/PodResultFields";
import { PickPlayers } from "@/components/league/PickPlayers";
import { SeasonForm, type SeasonView } from "./forms";

export async function PodPanel({
  view,
  round,
  me,
  organizer,
  adminMode,
}: {
  view: SeasonView;
  round: {
    id: string;
    name: string;
    startDate: Date;
    endDate: Date;
    podRollWinners: string[];
  };
  me: string;
  organizer: boolean;
  adminMode: boolean;
}) {
  const { leagueId, month } = view;
  const today = new Date();
  const [games, decks, ranks, previous] = await Promise.all([
    prisma.commanderLeagueGame.findMany({
      where: { roundId: round.id },
      orderBy: { podNumber: "asc" },
      include: {
        participants: {
          include: {
            member: { include: { user: { select: { displayName: true } } } },
            deckSubmission: { include: { cards: true } },
          },
          orderBy: { memberId: "asc" },
        },
      },
    }),
    prisma.commanderLeagueDeck.findMany({
      where: { leagueId, submissions: { none: {} } },
      orderBy: { createdAt: "desc" },
      select: { id: true, memberId: true, archiveDeckId: true, archiveDeck: { select: { name: true, cards: { select: { quantity: true, section: true } } } } },
    }),
    seasonRanks(prisma, leagueId, month - 1),
    month === 1
      ? 2
      : prisma.commanderLeagueGame.count({
          where: {
            leagueId,
            round: { monthNumber: month - 1 },
            status: "COMPLETED",
          },
        }),
  ]);
  const choices = ranks.length === 8 ? topPodChoices(ranks) : null;
  const name = (id: string) =>
    ranks.find((r) => r.memberId === id)?.displayName;
  type Game = (typeof games)[number];
  const deckStatus = (game: Game, p: Game["participants"][number]) => {
    const own = p.memberId === me;
    // Decks stay hidden from everyone else until this game is finished.
    const visible = own || adminMode || game.status === "COMPLETED";
    if (p.deckSubmission)
      return visible ? (
        <details>
          <summary className="cursor-pointer text-sm">
            {p.deckSubmission.deckName} · submitted <ViewerTime value={p.deckSubmission.submittedAt} />
          </summary>
          {p.deckSubmission.cards.map((c) => (
            <p key={c.id}>
              {c.quantity} × <CardLink name={c.cardName} cardId={c.cardId} scryfallId={c.scryfallId} />
              {c.section !== "MAINBOARD" && ` · ${c.section.charAt(0)}${c.section.slice(1).toLowerCase()}`}
            </p>
          ))}
        </details>
      ) : <p className="text-sm text-[var(--app-muted)]">Decklist submitted. It is shown after the game.</p>;
    if (game.status !== "DRAFT") return null;
    const drafts = decks.filter((row) => row.memberId === p.memberId).map((deck) => ({
      ...deck,
      count: deck.archiveDeck.cards.filter((row) => isDeckTotalSection(row.section)).reduce((sum, row) => sum + row.quantity, 0),
    }));
    const player = p.member.user.displayName;
    if (!drafts.length) return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>No deck yet</span>
        {own ? <Link className={filterPrimaryButtonClass} href={`/league/${leagueId}/decks?new=1`}>Create my deck</Link>
          : organizer && <Link className={filterButtonClass} href={`/league/${leagueId}/decks?new=1&player=${p.memberId}`}>Create their deck</Link>}
      </div>
    );
    // Deck names stay hidden too, so only the player (or Admin mode) can choose between several.
    if (!visible && drafts.length > 1) return (
      <p className="text-sm text-[var(--app-muted)]">
        {drafts.length} decks started. {organizer ? `${player} chooses which one to submit, or turn on Admin mode to choose for them.` : "None submitted yet."}
      </p>
    );
    return (
      <ul className="space-y-2">
        {drafts.map((deck) => (
          <li key={deck.id} className="flex flex-wrap items-center gap-2 text-sm">
            <span>{visible ? `${deck.archiveDeck.name} · ${deck.count} cards` : deck.count ? "Deck ready to submit" : "Deck started"}</span>
            {own && <Link className={filterButtonClass} href={`/decks/${deck.archiveDeckId}`}>Open</Link>}
            {(own || organizer) && deck.count > 0 && (
              <SeasonForm view={view} action="submitDeck" fields={{ gameId: game.id, memberId: p.memberId, leagueDeckId: deck.id }}
                submit={visible ? `Submit ${deck.archiveDeck.name}` : `Submit ${player}’s deck`} pending="Submitting…"
                tone={own && drafts.length === 1 ? "primary" : "plain"}
                confirm={submitDeckQuestion(visible ? deck.archiveDeck.name : `${player}’s deck`, deck.count, round.name)} />
            )}
          </li>
        ))}
      </ul>
    );
  };
  if (!games.length)
    return (
      <section className="app-panel space-y-3 p-4">
        <h2 className="text-xl font-semibold">Draw the {round.name} pods</h2>
        {previous !== 2 ? (
          <p>Finish both pods from the previous month first. The standings decide the next seats.</p>
        ) : !choices ? (
          <p>
            Seat eight active players. The season currently has {ranks.length}.
          </p>
        ) : organizer ? (
          <SeasonForm view={view} action="seat" submit="Save both pods" tone="primary"
            confirm={`Record these pods? ${round.name} seats cannot be changed afterwards.`}>
            {!!choices.guaranteed.length && (
              <p>Top pod · {choices.guaranteed.map(name).join(", ")}</p>
            )}
            {choices.candidates.length > choices.seats ? (
              <PickPlayers seats={choices.seats}
                legend={`${month === 1 ? "Opening dice roll" : "Fourth-place roll-off"} · Choose the ${choices.seats} ${choices.seats === 1 ? "player" : "players"} for the top pod`}
                players={choices.candidates.map((id) => ({ id, name: name(id) ?? "Player" }))} />
            ) : (
              <p>
                Top pod also includes {choices.candidates.map(name).join(", ")}.
              </p>
            )}
          </SeasonForm>
        ) : (
          <p>Waiting for the organizer to record the seats.</p>
        )}
      </section>
    );
  return (
    <div className="space-y-4">
      {!!round.podRollWinners.length && (
        <p>
          In-person roll for top-pod seats ·{" "}
          {round.podRollWinners.map(name).join(", ")}
        </p>
      )}
      {games.map((game) => {
        const required = game.participants.filter((p) => !p.absent),
          missing = required.filter((p) => !p.deckSubmission);
        return (
          <section className="app-panel space-y-3 p-4" key={game.id}>
            <h2 className="text-xl font-semibold">
              {round.name} · Pod {game.podNumber}
            </h2>
            <p>
              {podStatusLabel(game)}{" "}
              · {required.length - missing.length}/{required.length} decklists
              {!!missing.length &&
                ` · Missing: ${missing.map((p) => p.member.user.displayName).join(", ")}`}
            </p>
            <ul className="space-y-2">
              {game.participants.map((p) => (
                <li key={p.id}>
                  <strong>{p.member.user.displayName}</strong>
                  {p.absent ? " · Absent, counted as a loss" : ""}
                  {game.outcomeRecorded &&
                    ` · ${{ WIN: "Win", LOSS: "Loss", DRAW: "Draw" }[p.result]} · Place ${p.finishPosition}${p.finishGroupSize > 1 ? " (tied)" : ""} · ${p.pointsAwarded} points`}
                  {!p.absent && deckStatus(game, p)}
                </li>
              ))}
            </ul>
            {organizer && game.status === "DRAFT" && (
              <>
                <details open={!game.outcomeRecorded}>
                  <summary className="cursor-pointer font-semibold">Record the result</summary>
                  <SeasonForm
                    view={view}
                    action="saveOutcome"
                    fields={{ gameId: game.id }}
                    submit="Save result"
                    tone={game.outcomeRecorded ? "plain" : "primary"}
                  >
                    <label className="block">
                      Played on{" "}
                      <input
                        type="date"
                        required
                        name="playedAt"
                        className={filterInputClass}
                        min={round.startDate.toISOString().slice(0, 10)}
                        max={round.endDate.toISOString().slice(0, 10)}
                        defaultValue={(game.outcomeRecorded ? game.playedAt
                          : today < round.startDate ? round.startDate : today > round.endDate ? round.endDate : today).toISOString().slice(0, 10)}
                      />
                    </label>
                    <PodResultFields absentId={game.participants.find((p) => p.absent)?.memberId ?? ""}
                      players={game.participants.map((p) => ({
                        id: p.id, memberId: p.memberId, name: p.member.user.displayName,
                        place: game.outcomeRecorded ? p.finishPosition : null,
                      }))} />
                  </SeasonForm>
                </details>
                {game.outcomeRecorded && !missing.length && (
                  <SeasonForm
                    view={view}
                    action="finalizePod"
                    fields={{ gameId: game.id }}
                    submit="Finish pod and add points"
                    pending="Finishing…"
                    tone="primary"
                    confirm={`Finish pod ${game.podNumber}? The points are added to the standings and the result cannot be changed.`}
                  />
                )}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}

export async function PrizePanel({
  view,
  rounds,
  winners,
  organizer,
}: {
  view: SeasonView;
  rounds: { name: string; setCode: string | null; prizePacks: number; boxes: MonthBox[] }[];
  winners: string[];
  organizer: boolean;
}) {
  const ranks = await seasonRanks(prisma, view.leagueId, 12);
  const final =
    (await prisma.commanderLeagueGame.count({
      where: {
        leagueId: view.leagueId,
        round: { monthNumber: 12 },
        status: "COMPLETED",
      },
    })) === 2;
  const packs = rounds.reduce((sum, r) => sum + r.prizePacks, 0);
  const { awards, roll, total } = seasonPrizes(ranks, packs, winners);
  return (
    <section className="app-panel space-y-4 p-4">
      <h2 className="text-xl font-semibold">
        {final ? "Final prize awards" : "Projected prize awards"}
      </h2>
      <p>
        {packs} accumulated packs · {total} season points
      </p>
      {!total && (
        <p>
          Pack shares are available once the season has a positive score total.
        </p>
      )}
      <details>
        <summary>Monthly prize contributions</summary>
        {rounds.map((r) => (
          <p key={r.name}>
            {r.name} · {r.boxes.length ? r.boxes.map((box) => productLabel(box.product)).join(", ") : r.setCode ? productLabel(r.setCode) : "Set pending"} · {r.prizePacks} packs
          </p>
        ))}
      </details>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr>
              {[
                "Player",
                "Points",
                "Placement credit",
                "Share",
                "Exact packs",
                "Award",
              ].map((h) => (
                <th key={h} className="p-2">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {awards.map((a) => (
              <tr key={a.memberId}>
                <td>{a.displayName}</td>
                <td>{a.points}</td>
                <td>{a.finishScore}</td>
                <td>{a.percent.toFixed(2)}%</td>
                <td>{a.exact.toFixed(3)}</td>
                <td>
                  {a.base + Number(a.rounded)}
                  {a.rounded && " (+1 rounding)"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {roll && (
        <div>
          <p>
            {winners.length ? "Recorded roll-off" : "Prize roll-off"} ·{" "}
            {roll.seats} remaining pack(s) among{" "}
            {awards
              .filter((a) => roll.candidates.includes(a.memberId))
              .map((a) => a.displayName)
              .join(", ")}
          </p>
          {final && organizer && !winners.length && (
            <SeasonForm
              view={view}
              action="prizeRoll"
              submit="Record pack recipients"
              tone="primary"
            >
              {awards
                .filter((a) => roll.candidates.includes(a.memberId))
                .map((a) => (
                  <label key={a.memberId} className="mr-2">
                    <input
                      type="checkbox"
                      name="rollWinner"
                      value={a.memberId}
                    />{" "}
                    {a.displayName}
                  </label>
                ))}
            </SeasonForm>
          )}
        </div>
      )}
    </section>
  );
}
