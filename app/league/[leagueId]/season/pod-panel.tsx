import Link from "next/link";
import { CardLink } from "@/components/CardLink";
import { prisma } from "@/lib/prisma";
import { seasonRanks } from "@/lib/league-season";
import { topPodChoices, seasonPrizes, podStatusLabel } from "@/lib/league-season-rules";
import { ViewerTime } from "@/components/ViewerTime";
import { filterInputClass, filterSelectClass } from "@/components/filterStyles";
import { SeasonForm, type SeasonView } from "./forms";

export async function PodPanel({
  view,
  round,
  me,
  organizer,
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
}) {
  const { leagueId, month } = view;
  const [games, ranks, previous] = await Promise.all([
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
  if (!games.length)
    return (
      <section className="app-panel space-y-3 p-4">
        <h2 className="text-xl font-semibold">{round.name} pod assignments</h2>
        {previous !== 2 ? (
          <p>Finalize both pods from the previous month to assign seats.</p>
        ) : !choices ? (
          <p>
            Seat eight active players. The season currently has {ranks.length}.
          </p>
        ) : organizer ? (
          <SeasonForm view={view} action="seat" submit="Record both pods" tone="primary"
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
                  {p.absent ? " · Absence concession" : ""}
                  {game.outcomeRecorded &&
                    ` · ${{ WIN: "Win", LOSS: "Loss", DRAW: "Draw" }[p.result]} · Place ${p.finishPosition}${p.finishGroupSize > 1 ? " (tied)" : ""} · ${p.pointsAwarded} points`}
                  {p.deckSubmission ? (
                    <details>
                      <summary>
                        {p.deckSubmission.deckName} · submitted{" "}
                        <ViewerTime value={p.deckSubmission.submittedAt} />
                      </summary>
                      {p.deckSubmission.cards.map((c) => (
                        <p key={c.id}>
                          {c.quantity} × <CardLink name={c.cardName} cardId={c.cardId} scryfallId={c.scryfallId} /> · {c.section}
                        </p>
                      ))}
                    </details>
                  ) : (
                    !p.absent &&
                    game.status === "DRAFT" &&
                    (organizer || p.memberId === me) && (
                      <SeasonForm
                        view={view}
                        action="submitDeck"
                        fields={{ gameId: game.id, memberId: p.memberId }}
                        submit={`Submit ${p.member.user.displayName}'s game decklist`}
                        pending="Submitting…"
                        tone="primary"
                        confirm="Submit this decklist? It is frozen for the game and cannot be changed or taken back."
                      >
                        <Link
                          className="underline text-sm"
                          href={`/league/${leagueId}/decks?round=${round.id}`}
                        >
                          Review monthly deck
                        </Link>
                      </SeasonForm>
                    )
                  )}
                </li>
              ))}
            </ul>
            {organizer && game.status === "DRAFT" && (
              <>
                <details open={!game.outcomeRecorded}>
                  <summary>Record outcome and elimination order</summary>
                  <SeasonForm
                    view={view}
                    action="saveOutcome"
                    fields={{ gameId: game.id }}
                    submit="Save draft result"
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
                      Absence concession{" "}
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
                      For a simultaneous elimination, give each tied player the
                      first place their group occupies.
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
                    submit="Finalize pod and apply points"
                    pending="Finalizing…"
                    tone="primary"
                    confirm={`Finalize pod ${game.podNumber}? The points are added to the standings and the result cannot be changed.`}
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
