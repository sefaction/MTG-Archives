import { TradePairingCard } from "@/components/TradePairingCard";
import { TradeBuilder } from "@/components/TradeBuilder";
import { TradeCardPreview } from "@/components/TradeCardPreview";
import { CardLink } from "@/components/CardLink";
import { leagueTradeStock } from "@/lib/league-trade-stock";
import { leagueInventoryScope } from "@/lib/league-inventory-scope";
import { toTradeBuilderItem } from "@/lib/trade-builder-item";
import { submitLeagueProposal } from "./actions";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { SeasonPrintingPicker } from "@/components/league/SeasonPrintingPicker";
import type { LeagueTradeBoard } from "@/lib/league-trade-board";
import { listPage, pageList } from "@/lib/list-browse";
import { ServerListPagination } from "@/components/ServerListPagination";
import { ViewerTime } from "@/components/ViewerTime";
import { BrowseSubmitButton } from "@/components/feedback/BrowseSubmitButton";
import { cn, filterButtonClass, filterSelectClass } from "@/components/filterStyles";
import { SeasonForm, type SeasonView, monthName } from "./forms";

type Member = {
  id: string;
  role: string;
  userId: string;
  user: { displayName: string; playerId: string | null };
};
export async function TradingPanel({
  board,
  page,
  pageSize,
  view,
  me,
  members,
  organizer,
  limit,
  card,
  initialOffer,
  initialRequest,
  preferredPriceProvider,
  historyStatus,
  historyMember,
}: {
  board: LeagueTradeBoard;
  page?: string;
  pageSize: number;
  view: SeasonView;
  me: Member;
  members: Member[];
  organizer: boolean;
  limit: number | null;
  card?: string;
  initialOffer?: string;
  initialRequest?: string;
  preferredPriceProvider?: string | null;
  historyStatus?: string;
  historyMember?: string;
}) {
  const { leagueId, month } = view;
  const partner =
    members.find((m) => m.id === view.player && m.id !== me.id) ??
    members.find((m) => m.id !== me.id);
  const section = view.view ?? "desk";
  const { trades, wanted, active, history } = board;
  const wishedCard = card
    ? await prisma.card.findUnique({
        where: { id: card },
        select: { id: true, name: true },
      })
    : null;
  const scope =
    section === "desk" ? await leagueInventoryScope(leagueId, me.userId) : null;
  const [offered, requested] = await Promise.all([
    scope && initialOffer && me.user.playerId
      ? leagueTradeStock(
          scope,
          month,
          me.user.playerId,
          { copyId: initialOffer },
          preferredPriceProvider,
        )
      : [],
    scope && initialRequest && partner?.user.playerId
      ? leagueTradeStock(
          scope,
          month,
          partner.user.playerId,
          { copyId: initialRequest },
          preferredPriceProvider,
        )
      : [],
  ]);
  const existing =
    section !== "desk"
      ? []
      : await prisma.inventoryItem.findMany({
          where: {
            seasonCopy: null,
            quantity: { gt: 0 },
            currentOwnerId: {
              in: [
                me.user.playerId,
                organizer ? partner?.user.playerId : null,
              ].filter((id): id is string => !!id),
            },
            location: {
              active: true,
              commanderLeagueLinks: { some: { leagueId } },
            },
          },
          select: {
            id: true,
            quantity: true,
            updatedAt: true,
            currentOwner: { select: { displayName: true } },
            card: {
              select: { id: true, name: true, setCode: true, collectorNumber: true },
            },
          },
          orderBy: { card: { name: "asc" } },
        });
  const memberName = (id: string) =>
    members.find((m) => m.id === id)?.user.displayName ?? "Former member";
  const mineWanted = wanted.filter((w) => w.memberId === me.id);
  const partnerWanted = wanted.filter((w) => w.memberId === partner?.id);
  const [giveWishes, receiveWishes] =
    scope && me.user.playerId && partner?.user.playerId
      ? await Promise.all([
          leagueTradeStock(
            scope,
            month,
            me.user.playerId,
            { names: partnerWanted.map((w) => w.cardName) },
            preferredPriceProvider,
          ),
          leagueTradeStock(
            scope,
            month,
            partner.user.playerId,
            { names: mineWanted.map((w) => w.cardName) },
            preferredPriceProvider,
          ),
        ])
      : [[], []];
  const finalStatus = (t: (typeof trades)[number]) =>
    !t.cancelledAt
      ? "complete"
      : t.proposerConfirmedAt && t.receiverConfirmedAt
        ? "reversed"
        : "cancelled";
  const filteredHistory = history.filter(
    (t) =>
      (!historyStatus || finalStatus(t) === historyStatus) &&
      (!historyMember ||
        t.proposerId === historyMember ||
        t.receiverId === historyMember),
  );
  const attention = (t: (typeof active)[number]) =>
    (t.receiverId === me.id && (!t.acceptedAt || !t.receiverConfirmedAt)) ||
    (t.proposerId === me.id && t.acceptedAt && !t.proposerConfirmedAt);
  active.sort(
    (a, b) => Number(Boolean(attention(b))) - Number(Boolean(attention(a))),
  );
  const historyPage = pageList(filteredHistory, listPage(page), pageSize);
  const pairUsed = (id: string) =>
    trades.filter(
      (t) =>
        t.acceptedAt &&
        !t.cancelledAt &&
        [t.proposerId, t.receiverId].includes(me.id) &&
        [t.proposerId, t.receiverId].includes(id),
    ).length;
  return (
    <div className="space-y-4">
      {section === "desk" && (
        <section className="app-panel space-y-3 p-4">
          <h2 className="text-xl font-semibold">Trade desk</h2>
          <form className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="tab" value="trades" />
            <input type="hidden" name="month" value={month} />
            {initialOffer && (
              <input type="hidden" name="offer" value={initialOffer} />
            )}
            <label>
              Trade partner
              <select
                className={cn(filterSelectClass, "block")}
                name="player"
                defaultValue={partner?.id}
              >
                {members
                  .filter((m) => m.id !== me.id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.user.displayName} · {pairUsed(m.id)} used ·{" "}
                      {limit === null
                        ? "limit pending"
                        : limit - pairUsed(m.id) + " left"}
                    </option>
                  ))}
              </select>
            </label>
            <BrowseSubmitButton pendingLabel="Loading…" className={filterButtonClass}>
              Open draft
            </BrowseSubmitButton>
          </form>
          {partner && (
            <p>
              {monthName(month)} · {partner.user.displayName} ·{" "}
              {pairUsed(partner.id)} used ·{" "}
              {limit === null
                ? "limit pending"
                : limit - pairUsed(partner.id) + " left"}
            </p>
          )}
          {!!existing.length && (
            <details>
              <summary>Register copies from existing season stock</summary>
              <p>
                Each registration identifies one physical copy for trading and
                preserves its current inventory count.
              </p>
              {existing.map((item) => (
                <SeasonForm
                  key={item.id}
                  view={view}
                  action="register"
                  fields={{
                    inventoryItemId: item.id,
                    revision: item.updatedAt.toISOString(),
                  }}
                  submit="Register one copy"
                >
                  <p>
                    {item.currentOwner.displayName} · {item.quantity} ×{" "}
                    <CardLink name={item.card.name} cardId={item.card.id} setCode={item.card.setCode}
                      collectorNumber={item.card.collectorNumber} /> · {item.card.setCode.toUpperCase()} #
                    {item.card.collectorNumber}
                  </p>
                </SeasonForm>
              ))}
            </details>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { label: "Cards I want", rows: receiveWishes, side: "request" },
              { label: "Wanted from me", rows: giveWishes, side: "offer" },
            ].map((lane) => (
              <section className="rounded-lg border p-3" key={lane.side}>
                <h3 className="font-semibold">{lane.label}</h3>
                {lane.rows.length ? (
                  <ul className="max-h-64 space-y-2 overflow-auto">
                    {lane.rows.map((item) => (
                      <li key={item.id}>
                        <TradePairingCard
                          item={item}
                          side={lane.side === "offer" ? "offered" : "requested"}
                          addLabel={lane.side === "offer" ? "Offer" : "Request"}
                        >
                          <TradeCardPreview
                            compact
                            card={{
                              ...item,
                              name: item.cardName,
                              roleLabel: item.locationName,
                            }}
                          />
                        </TradePairingCard>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm">
                    No matching wishes with this partner.
                  </p>
                )}
              </section>
            ))}
          </div>
          {((initialOffer && !offered.length) ||
            (initialRequest && !requested.length)) && (
            <p role="status">
              That copy is unavailable for this partner and League month. Choose
              another copy or month.
            </p>
          )}
          {partner?.user.playerId && me.user.playerId && (
            <TradeBuilder
              key={`${month}-${partner.id}-${initialOffer ?? ""}-${initialRequest ?? ""}`}
              createTradeAction={submitLeagueProposal.bind(
                null,
                leagueId,
                month,
                partner.id,
              )}
              proposerOwnerId={me.user.playerId}
              receiverPlayerId={partner.user.playerId}
              proposerName={me.user.displayName}
              receiverName={partner.user.displayName}
              initialOfferedItem={offered[0]}
              initialRequestedItem={requested[0]}
              allowWholeDecks={false}
              leagueSeason={{ leagueId, month, roundName: monthName(month) }}
            />
          )}
        </section>
      )}
      {section === "wishlist" && (
        <section className="app-panel space-y-3 p-4">
          <h2 className="text-xl font-semibold">Add a wish</h2>
          <SeasonForm
            view={view}
            action="wish"
            submit={
              wishedCard
                ? `Wish for ${wishedCard.name}`
                : "Add card name to wishlist"
            }
          >
            {wishedCard ? (
              <input type="hidden" name="cardId" value={wishedCard.id} />
            ) : (
              <SeasonPrintingPicker leagueId={leagueId} />
            )}
          </SeasonForm>
          {[
            {
              label: "Cards I want",
              rows: wanted.filter((w) => w.memberId === me.id),
            },
            {
              label: "Wanted from me",
              rows: wanted.filter((w) => w.memberId !== me.id),
            },
          ].map((lane) => (
            <div key={lane.label} className="rounded-lg border p-3">
              <h3 className="font-semibold">{lane.label}</h3>
              {lane.rows.length ? (
                <ul className="mt-2 divide-y divide-zinc-800">
                  {lane.rows.map((w) => (
                    <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span className="flex flex-wrap items-baseline gap-2">
                        <CardLink name={w.cardName} />
                        <a className="text-sm underline" href={`/league/${leagueId}/inventory?${new URLSearchParams({ cardName: w.cardName })}`}
                          aria-label={`Find ${w.cardName} in league inventory`}>In league inventory</a>
                      </span>
                      {w.memberId !== me.id && (
                        <a className="text-sm underline" href={`?tab=trades&month=${month}&player=${w.memberId}`}>
                          Trade with {memberName(w.memberId)}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No active wishes.</p>
              )}
            </div>
          ))}
        </section>
      )}
      {(section === "active" || section === "history") && (
        <section className="app-panel space-y-3 p-4">
          <h2 className="text-xl font-semibold">
            {section === "active" ? "Active trades" : "Trade history"} ·{" "}
            {monthName(month)}
          </h2>
          {section === "history" && (
            <form className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="tab" value="trades" />
              <input type="hidden" name="view" value="history" />
              <input type="hidden" name="month" value={month} />
              <label>
                History status
                <select
                  className={cn(filterSelectClass, "block")}
                  name="status"
                  defaultValue={historyStatus ?? ""}
                >
                  <option value="">All statuses</option>
                  <option value="complete">Complete</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="reversed">Reversed</option>
                </select>
              </label>
              <label>
                Participant
                <select
                  className={cn(filterSelectClass, "block")}
                  name="participant"
                  defaultValue={historyMember ?? ""}
                >
                  <option value="">All participants</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.user.displayName}
                    </option>
                  ))}
                </select>
              </label>
              <BrowseSubmitButton pendingLabel="Loading…" className={filterButtonClass}>
                Filter history
              </BrowseSubmitButton>
            </form>
          )}
          {!(section === "active" ? active : filteredHistory).length && (
            <p>
              No {section === "active" ? "active" : "completed or cancelled"}{" "}
              trades for this League month.
            </p>
          )}
          {(section === "active" ? active : historyPage.items).map((t) => {
            const complete = !!t.proposerConfirmedAt && !!t.receiverConfirmedAt;
            const own = me.id === t.proposerId || me.id === t.receiverId;
            const confirmed =
              me.id === t.proposerId
                ? t.proposerConfirmedAt
                : t.receiverConfirmedAt;
            const fields = { tradeId: t.id };
            return (
              <article key={t.id} className="space-y-2 border-t py-3">
                {section === "active" && attention(t) && (
                  <p className="text-sm font-semibold text-sky-300">
                    Needs your response
                  </p>
                )}
                <h3 className="font-semibold">
                  {memberName(t.proposerId)} offers{" "}
                  <CardLink
                    name={t.offeredCopy.inventoryItem.card.name}
                    cardId={t.offeredCopy.inventoryItem.card.id}
                  />{" "}
                  <Link
                    className="text-sm font-normal underline"
                    href={`/league/${leagueId}/season/copies/${t.offeredCopyId}`}
                    aria-label={`Copy history for ${t.offeredCopy.inventoryItem.card.name}`}
                  >
                    (copy history)
                  </Link>{" "}
                  for {memberName(t.receiverId)}&apos;s{" "}
                  <CardLink
                    name={t.requestedCopy.inventoryItem.card.name}
                    cardId={t.requestedCopy.inventoryItem.card.id}
                  />{" "}
                  <Link
                    className="text-sm font-normal underline"
                    href={`/league/${leagueId}/season/copies/${t.requestedCopyId}`}
                    aria-label={`Copy history for ${t.requestedCopy.inventoryItem.card.name}`}
                  >
                    (copy history)
                  </Link>
                </h3>
                <p>
                  {t.cancelledAt
                    ? complete
                      ? "Reversed"
                      : "Cancelled"
                    : complete
                      ? "Complete"
                      : t.acceptedAt
                        ? "Awaiting physical exchange"
                        : "Pending offer"}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { copy: t.offeredCopy, label: memberName(t.proposerId) },
                    { copy: t.requestedCopy, label: memberName(t.receiverId) },
                  ].map(({ copy, label }) => {
                    const item = toTradeBuilderItem(
                      copy.inventoryItem,
                      preferredPriceProvider,
                    );
                    return (
                      <TradeCardPreview
                        key={copy.id}
                        compact
                        card={{
                          ...item,
                          name: item.cardName,
                          roleLabel: label + " offers",
                          oracleText: copy.inventoryItem.card.oracleText ?? "",
                        }}
                        drawerActions={
                          <Link
                            className="underline"
                            href={`/league/${leagueId}/season/copies/${copy.id}`}
                          >
                            League copy history
                          </Link>
                        }
                      />
                    );
                  })}
                </div>
                <p className="text-sm">
                  Proposed <ViewerTime value={t.proposedAt} />
                  {t.acceptedAt && (
                    <> · Accepted <ViewerTime value={t.acceptedAt} /></>
                  )}
                  {t.cancelledAt && (
                    <>
                      {" "}· {complete ? "Reversed" : "Cancelled"}{" "}
                      <ViewerTime value={t.cancelledAt} /> by{" "}
                      {members.find((m) => m.userId === t.cancelledByUserId)?.user
                        .displayName ?? "season administrator"}
                    </>
                  )}
                </p>
                {t.acceptedAt && (
                  <ul>
                    {[
                      [t.proposerId, t.proposerConfirmedAt],
                      [t.receiverId, t.receiverConfirmedAt],
                    ].map(([id, at]) => (
                      <li key={String(id)}>
                        {memberName(String(id))} ·{" "}
                        {at instanceof Date ? (
                          <>Confirmed <ViewerTime value={at} /></>
                        ) : (
                          "Handoff unconfirmed"
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {!t.cancelledAt && (
                  <div className="flex flex-wrap gap-2">
                    {!t.acceptedAt && me.id === t.receiverId && (
                      <SeasonForm
                        view={view}
                        action="accept"
                        fields={fields}
                        submit="Accept and exchange ownership"
                        pending="Accepting…"
                        tone="primary"
                        confirm={`Accept this trade? Both cards change owner now and it uses one ${monthName(t.month)} trade slot.`}
                      />
                    )}
                    {t.acceptedAt && own && !confirmed && (
                      <SeasonForm
                        view={view}
                        action="confirm"
                        fields={fields}
                        submit="Confirm my physical handoff"
                        pending="Confirming…"
                        tone="primary"
                      />
                    )}
                    {(complete ? me.role === "ADMIN" : own || organizer) && (
                      <SeasonForm
                        view={view}
                        action="cancel"
                        fields={fields}
                        submit={
                          complete ? "Reverse completed trade" : "Cancel trade"
                        }
                        pending={complete ? "Reversing…" : "Cancelling…"}
                        tone="danger"
                        confirm={
                          complete
                            ? "Reverse this completed trade? Both cards go back to their previous owners and the trade slot is returned."
                            : t.acceptedAt
                              ? "Cancel this accepted trade? Both cards go back to their previous owners and the trade slot is returned."
                              : "Cancel this offer?"
                        }
                      />
                    )}
                  </div>
                )}
              </article>
            );
          })}
          {section === "history" && filteredHistory.length > 0 && (
            <ServerListPagination
              label="League trade history"
              path={`/league/${leagueId}/season`}
              query={{
                tab: "trades",
                view: "history",
                month: String(month),
                player: view.player,
                status: historyStatus,
                participant: historyMember,
                page,
                pageSize: String(pageSize),
              }}
              page={historyPage}
              rememberSize
            />
          )}
        </section>
      )}
    </div>
  );
}
