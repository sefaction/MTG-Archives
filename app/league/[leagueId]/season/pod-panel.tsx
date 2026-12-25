import Link from "next/link";
import { CardLink } from "@/components/CardLink";
import { prisma } from "@/lib/prisma";
import { seasonRanks } from "@/lib/league-season";
import { topPodChoices, seasonPrizes, podStatusLabel } from "@/lib/league-season-rules";
import { ViewerTime } from "@/components/ViewerTime";
import { isDeckTotalSection } from "@/lib/decks";
import { filterButtonClass, filterInputClass, filterPrimaryButtonClass, filterSelectClass } from "@/components/filterStyles";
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
    podRollWinners: string[];
  };
  me: string;
  organizer: boolean;
  adminMode: boolean;
}) {
  const { leagueId, month } = view;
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
      where: { leagueId, roundId: round.id },
      select: { memberId: true, archiveDeckId: true, archiveDeck: { select: { name: true, cards: { select: { quantity: true, section: true } } } } },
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
    const deck = decks.find((row) => row.memberId === p.memberId);
    const count = deck?.archiveDeck.cards.filter((row) => isDeckTotalSection(row.section)).reduce((sum, row) => sum + row.quantity, 0) ?? 0;
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>
          {!deck ? "No deck yet" : visible ? `${deck.archiveDeck.name} · ${count} cards` : count ? "Deck ready to submit" : "Deck started"}
        </span>
        {own && (deck
          ? <Link className={filterButtonClass} href={`/decks/${deck.archiveDeckId}`}>Open my deck</Link>
          : <Link className={filterPrimaryButtonClass} href={`/league/${leagueId}/decks?round=${round.id}`}>Create my deck</Link>)}
        {!own && organizer && !deck &&
          <Link className={filterButtonClass} href={`/league/${leagueId}/decks?round=${round.id}&player=${p.memberId}`}>Create their deck</Link>}
        {(own || organizer) && count > 0 && (
          <SeasonForm view={view} action="submitDeck" fields={{ gameId: game.id, memberId: p.memberId }}
            submit={own ? "Submit my decklist" : `Submit ${p.member.user.displayName}’s decklist`} pending="Submitting…"
            tone={own ? "primary" : "plain"}
            confirm={`Submit ${own ? "your" : `${p.member.user.displayName}’s`} decklist of ${count} cards? It is frozen for this game and cannot be changed or taken back.`} />
        )}
      </div>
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
              <fieldset>
                <legend>
                  {month === 1 ? "Opening dice roll" : "Fourth-place roll-off"}{" "}
                  · Select {choices.seats} for the top pod
                </legend>
                {choices.candidates.map((id) => (
                  <label key={id} className="mr-3 inline-block">
                    <input type="checkbox" name="rollWinner" value={id} />{" "}
                    {name(id)}
                  </label>
                ))}
              </fieldset>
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
                        defaultValue={game.playedAt.toISOString().slice(0, 10)}
                      />
                    </label>
                    <label className="block">
                      Someone was absent?{" "}
                      <select
                        name="absentId"
                        className={filterSelectClass}
                        defaultValue={
                          game.participants.find((p) => p.absent)?.memberId ??
                          ""
                        }
                      >
                        <option value="">Everyone played</option>
                        {game.participants.map((p) => (
                          <option key={p.id} value={p.memberId}>
                            {p.member.user.displayName}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p>
                      1 is the winner and 4 was knocked out first. Players knocked out
                      together share the better place.
                    </p>
                    {game.participants.map((p, i) => (
                      <fieldset key={p.id} className="flex flex-wrap gap-3">
                        <legend>{p.member.user.displayName}</legend>
                        <label>
                          Result{" "}
                          <select
                            name={`result_${p.id}`}
                            className={filterSelectClass}
                            defaultValue={
                              game.outcomeRecorded
                                ? p.result
                                : i === 0
                                  ? "WIN"
                                  : "LOSS"
                            }
                          >
                            <option value="WIN">Win</option>
                            <option value="LOSS">Loss</option>
                            <option value="DRAW">Draw</option>
                          </select>
                        </label>
                        <label>
                          Place{" "}
                          <select
                            name={`place_${p.id}`}
                            className={filterSelectClass}
                            defaultValue={p.finishPosition ?? i + 1}
                          >
                            {[1, 2, 3, 4].map((n) => (
                              <option key={n}>{n}</option>
                            ))}
                          </select>
                        </label>
                      </fieldset>
                    ))}
                  </SeasonForm>
                </details>
                {game.outcomeRecorded && !missing.length && (
                  <SeasonForm
                    view={view}
                    action="finalizePod"
                    fields={{ gameId: game.id }}
                    submit="Finish pod and add points"
                    pending="Finalizing…"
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
  rounds: { name: string; setCode: string | null; prizePacks: number }[];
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
            {r.name} · {r.setCode ?? "Set pending"} · {r.prizePacks} packs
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
