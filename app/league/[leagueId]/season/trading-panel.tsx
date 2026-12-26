import Link from "next/link";
import { CardLink } from "@/components/CardLink";
import { ServerListPagination } from "@/components/ServerListPagination";
import { TradeBuilder } from "@/components/TradeBuilder";
import { TradeCardPreview } from "@/components/TradeCardPreview";
import { TradeCardViewSwitch } from "@/components/TradeCardView";
import { TradeHistoryControls } from "@/components/TradeHistoryControls";
import { TradeLane, TradeRow, TradeSection, tradeDeskGridClass } from "@/components/TradeLayout";
import { TradePairingCard } from "@/components/TradePairingCard";
import { TradeValueSummary } from "@/components/TradeValueSummary";
import { ViewerTime } from "@/components/ViewerTime";
import { BrowseSubmitButton } from "@/components/feedback/BrowseSubmitButton";
import { cn, filterButtonClass, filterFieldClass, filterPanelClass, filterSelectClass } from "@/components/filterStyles";
import { SeasonPrintingPicker } from "@/components/league/SeasonPrintingPicker";
import { leagueInventoryScope } from "@/lib/league-inventory-scope";
import type { LeagueTradeBoard } from "@/lib/league-trade-board";
import { browseLeagueHistory, finishedLeagueStates, leagueTradeLabels, leagueTradeSorts, readLeagueHistory, type LeagueHistoryParams } from "@/lib/league-trade-status";
import { leagueTradeStock } from "@/lib/league-trade-stock";
import { listPage, pageList } from "@/lib/list-browse";
import { prisma } from "@/lib/prisma";
import { toTradeBuilderItem } from "@/lib/trade-builder-item";
import { submitLeagueProposal } from "./actions";
import { SeasonForm, type SeasonView, monthName } from "./forms";

type Member = { id: string; role: string; userId: string; user: { displayName: string; playerId: string | null } };
type Trade = LeagueTradeBoard["trades"][number];
export type LeagueTradeParams = LeagueHistoryParams & {
  player?: string; card?: string; offer?: string; request?: string; counter?: string; focusTrade?: string; page?: string;
};

export async function TradingPanel({ board, params, pageSize, view, me, members, organizer, limit, preferredPriceProvider }: {
  board: LeagueTradeBoard;
  params: LeagueTradeParams;
  pageSize: number;
  view: SeasonView;
  me: Member;
  members: Member[];
  organizer: boolean;
  limit: number | null;
  preferredPriceProvider?: string | null;
}) {
  const shared = { board, params, view, me, members, organizer, preferredPriceProvider };
  if (view.view === "wishlist") return LeagueWishlist(shared);
  if (view.view === "active" || view.view === "history") return LeagueTrades({ ...shared, pageSize });
  return LeagueDesk({ ...shared, limit });
}

type Shared = Omit<Parameters<typeof TradingPanel>[0], "pageSize" | "limit">;

async function LeagueDesk({ board, params, view, me, members, organizer, limit, preferredPriceProvider }: Shared & { limit: number | null }) {
  const { leagueId, month } = view;
  const partners = members.filter((m) => m.id !== me.id);
  const partner = partners.find((m) => m.id === params.player);
  const used = (id: string) => board.trades.filter((t) => t.month === month && t.acceptedAt && !t.cancelledAt &&
    [t.proposerId, t.receiverId].includes(me.id) && [t.proposerId, t.receiverId].includes(id)).length;
  const left = (id: string) => limit === null ? "limit not set" : `${Math.max(0, limit - used(id))} of ${limit} left`;
  const scope = await leagueInventoryScope(leagueId, me.userId);
  const counter = params.counter
    ? board.active.find((t) => t.id === params.counter && !t.acceptedAt && t.receiverId === me.id && t.proposerId === partner?.id) : undefined;
  const stock = (owner: string | null | undefined, filter: Parameters<typeof leagueTradeStock>[3]) =>
    scope && owner ? leagueTradeStock(scope, month, owner, filter, preferredPriceProvider) : [];
  const names = (id?: string) => board.wanted.filter((w) => w.memberId === id).map((w) => w.cardName);
  const partnerId = partner?.user.playerId;
  const [offered, requested, give, receive, waiting] = await Promise.all([
    params.offer ? stock(me.user.playerId, { copyId: params.offer }) : [],
    params.request ? stock(partnerId, { copyId: params.request }) : [],
    partner ? stock(me.user.playerId, { names: names(partner.id) }) : [],
    partner ? stock(partnerId, { names: names(me.id) }) : [],
    prisma.inventoryItem.groupBy({
      by: ["currentOwnerId"],
      where: {
        seasonCopy: null, quantity: { gt: 0 },
        currentOwnerId: { in: [me.user.playerId, organizer ? partnerId : null].flatMap((id) => id ?? []) },
        location: { active: true, kind: "NORMAL", commanderLeagueLinks: { some: { leagueId } } },
      },
      _sum: { quantity: true },
    }),
  ]);
  const name = partner?.user.displayName ?? "";
  const lanes = [
    { title: "Cards I want", subtitle: `From ${name}`, rows: receive, side: "requested" as const, add: "Request",
      empty: `${name} has none of the cards on your League wishlist.` },
    { title: "Wanted from me", subtitle: `On ${name}’s League wishlist`, rows: give, side: "offered" as const, add: "Offer",
      empty: `You have none of the cards on ${name}’s League wishlist.` },
  ];
  const lane = ({ title, subtitle, rows, side, add, empty }: (typeof lanes)[number]) => (
    <TradeLane title={title} subtitle={subtitle} count={rows.length}>
      {rows.length ? rows.map((item) => (
        <TradePairingCard key={item.id} item={item} side={side} addLabel={add}>
          <TradeCardPreview compact card={{ ...item, name: item.cardName }} />
          {item.priceLabel && <p className="mt-2 text-xs text-zinc-400">{item.priceLabel}</p>}
        </TradePairingCard>
      )) : <p className="p-2 text-sm text-zinc-400">{empty}</p>}
    </TradeLane>
  );
  return (
    <section className="space-y-3">
      {waiting.map((row) => {
        const owner = members.find((m) => m.user.playerId === row.currentOwnerId)!;
        const count = row._sum.quantity ?? 0;
        return (
          <div key={owner.id} className={cn(filterPanelClass, "space-y-2")}>
            <p>{count} {count === 1 ? "card" : "cards"} in {owner.id === me.id ? "your" : `${owner.user.displayName}’s`} League storage can’t be traded yet because {count === 1 ? "it was" : "they were"} added outside League packs.</p>
            <SeasonForm view={view} action="registerAll" fields={{ memberId: owner.id }} pending="Updating cards…"
              submit={count > 200 ? "Make the next 200 tradeable" : "Make them tradeable"} />
          </div>
        );
      })}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/45 p-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">Trade desk</h2>
          <p className="text-xs text-zinc-500">
            {partner
              ? `${monthName(month)} trades with ${name}: ${left(partner.id)}. Each card can be traded once a month.`
              : "Choose who you want to trade with. League trades are one card for one card."}
          </p>
        </div>
        {partner && <TradeCardViewSwitch />}
        <form method="get" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="tab" value="trades" />
          <input type="hidden" name="month" value={month} />
          {params.offer && <input type="hidden" name="offer" value={params.offer} />}
          <label className={cn(filterFieldClass, "min-w-52")}>
            Trade partner
            <select name="player" required defaultValue={partner?.id ?? ""} className={cn(filterSelectClass, "mt-1 w-full")}>
              <option value="">Choose a partner</option>
              {partners.map((m) => <option key={m.id} value={m.id}>{m.user.displayName} · {left(m.id)}</option>)}
            </select>
          </label>
          <BrowseSubmitButton pendingLabel="Opening draft..." className={filterButtonClass}>Open draft</BrowseSubmitButton>
        </form>
      </div>
      {!partner && (
        <div className="rounded-lg border border-dashed border-zinc-800 px-3 py-8 text-center text-sm text-zinc-500">
          Choose a trade partner to see what you each want and start a proposal.
        </div>
      )}
      {partner && partnerId && me.user.playerId && (
        <div className={tradeDeskGridClass}>
          {lane(lanes[0])}
          <div className="xl:sticky xl:top-3">
            {params.counter && !counter && <p role="status" className="mb-2 rounded border border-amber-800 p-2 text-sm text-amber-200">This counter is unavailable. Open the current offer in Active trades.</p>}
            {((params.offer && !offered.length) || (params.request && !requested.length)) && (
              <p role="status" className="mb-2 rounded border border-amber-800 p-2 text-sm text-amber-200">
                A card you picked can’t be traded in {monthName(month)}. It was already traded this month or has moved. Choose another card or month.
              </p>
            )}
            <TradeBuilder
              key={[month, partner.id, params.offer, params.request, counter?.id].join(":")}
              createTradeAction={submitLeagueProposal.bind(null, leagueId, month, partner.id)}
              proposerOwnerId={me.user.playerId}
              receiverPlayerId={partnerId}
              counterTradeId={counter?.id}
              proposerName={me.user.displayName}
              receiverName={name}
              initialOfferedItem={offered[0]}
              initialRequestedItem={requested[0]}
              allowWholeDecks={false}
              leagueSeason={{ leagueId, month, roundName: monthName(month) }}
            />
          </div>
          {lane(lanes[1])}
        </div>
      )}
    </section>
  );
}

async function LeagueWishlist({ board, params, view, me, members }: Shared) {
  const { leagueId, month } = view;
  const picked = params.card
    ? await prisma.card.findUnique({ where: { id: params.card }, select: { id: true, name: true } }) : null;
  const mine = board.wanted.filter((w) => w.memberId === me.id);
  const theirs = board.wanted.filter((w) => w.memberId !== me.id);
  const holdersOf = (card: string) => board.holders.get(card.toLowerCase()) ?? [];
  const desk = (values: Record<string, string>) =>
    `/league/${leagueId}/season?${new URLSearchParams({ tab: "trades", month: String(month), ...values })}`;
  return (
    <div className="space-y-3">
      <section className={cn(filterPanelClass, "space-y-3")}>
        <h2 className="text-lg font-semibold">Add a card</h2>
        <SeasonForm view={view} action="wish" tone="primary" submit={picked ? `Add ${picked.name}` : "Add to League wishlist"}>
          {picked ? <input type="hidden" name="cardId" value={picked.id} /> : <SeasonPrintingPicker leagueId={leagueId} />}
          <p className="text-sm text-[var(--app-muted)]">Any printing counts. Players holding the card see your wish, and it closes when you receive one.</p>
        </SeasonForm>
      </section>
      <div className="grid items-start gap-3 xl:grid-cols-2">
        <TradeLane title="Cards I want" subtitle="Your open League wishes and who has the card." count={mine.length}>
          {mine.length ? mine.map((wish) => {
            const sellers = members.filter((m) => m.id !== me.id).flatMap((m) => {
              const copy = holdersOf(wish.cardName).find((c) => c.playerId === m.user.playerId);
              return copy ? [{ m, copy }] : [];
            });
            return (
              <article key={wish.id} className="space-y-2 rounded border border-zinc-800 p-3">
                <CardLink className="card-link font-semibold" name={wish.cardName} />
                <div className="flex flex-wrap items-center gap-2">
                  {sellers.map(({ m, copy }) => (
                    <a key={m.id} className={filterButtonClass} href={desk({ player: m.id, request: copy.copyId })}>
                      Ask {m.user.displayName}
                    </a>
                  ))}
                  {!sellers.length && <p className="text-sm text-zinc-400">No other player has opened one yet.</p>}
                  <SeasonForm view={view} action="removeWish" fields={{ wishId: wish.id }} submit="Remove" pending="Removing…"
                    confirm={`Remove ${wish.cardName} from your League wishlist?`} />
                </div>
              </article>
            );
          }) : <p className="p-2 text-sm text-zinc-400">You have no open League wishes.</p>}
        </TradeLane>
        <TradeLane title="Wanted from me" subtitle="Cards you hold that other players want." count={theirs.length}>
          {theirs.length ? theirs.map((wish) => {
            const player = members.find((m) => m.id === wish.memberId);
            const copy = holdersOf(wish.cardName).find((c) => c.playerId === me.user.playerId);
            return player && (
              <article key={wish.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-800 p-3">
                <div className="min-w-0">
                  <CardLink className="card-link font-semibold" name={wish.cardName} />
                  <p className="text-sm text-zinc-400">{player.user.displayName} wants this</p>
                </div>
                <a className={filterButtonClass} href={desk({ player: player.id, ...(copy ? { offer: copy.copyId } : {}) })}>
                  Offer to {player.user.displayName}
                </a>
              </article>
            );
          }) : <p className="p-2 text-sm text-zinc-400">No one wants a card you hold right now.</p>}
        </TradeLane>
      </div>
    </div>
  );
}

function LeagueTrades({ board, params, view, me, members, organizer, preferredPriceProvider, pageSize }: Shared & { pageSize: number }) {
  const { leagueId } = view;
  const history = view.view === "history";
  const needsReply = (t: Trade) => !t.acceptedAt && t.receiverId === me.id;
  const needsConfirm = (t: Trade) => Boolean(t.acceptedAt) &&
    ((t.proposerId === me.id && !t.proposerConfirmedAt) || (t.receiverId === me.id && !t.receiverConfirmedAt));
  const ownTrade = (t: Trade) => t.proposerId === me.id || t.receiverId === me.id;

  const row = (t: Trade) => {
    const receiver = t.receiverId === me.id, own = ownTrade(t);
    const side = (proposing: boolean) => ({
      name: proposing ? t.proposerName : t.receiverName,
      copy: proposing ? t.offeredCopy : t.requestedCopy,
      item: toTradeBuilderItem((proposing ? t.offeredCopy : t.requestedCopy).inventoryItem, preferredPriceProvider),
    });
    const [left, right] = receiver ? [side(false), side(true)] : [side(true), side(false)];
    const fields = { tradeId: t.id };
    const active = !history;
    const confirmed = t.proposerId === me.id ? t.proposerConfirmedAt : t.receiverConfirmedAt;
    const waitingFor = !t.proposerConfirmedAt && !t.receiverConfirmedAt ? "both players"
      : t.proposerConfirmedAt ? t.receiverName : t.proposerName;
    const desk = (values: Record<string, string>) =>
      `/league/${leagueId}/season?${new URLSearchParams({ tab: "trades", month: String(t.month), ...values })}`;
    return (
      <TradeRow key={t.id} id={t.id} open={params.focusTrade === t.id}
        partner={own ? (receiver ? t.proposerName : t.receiverName) : `${t.proposerName} and ${t.receiverName}`}
        actionNeeded={active && (needsReply(t) || needsConfirm(t))} proposedAt={t.proposedAt} note={monthName(t.month)}
        left={left.item.cardName} right={right.item.cardName} status={leagueTradeLabels[t.state]}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-zinc-400">{left.name} {"<->"} {right.name}</p>
          {active && !t.acceptedAt && own && (
            <a className={filterButtonClass} href={receiver
              ? desk({ player: t.proposerId, offer: t.requestedCopyId, request: t.offeredCopyId, counter: t.id })
              : desk({ player: t.receiverId, offer: t.offeredCopyId, request: t.requestedCopyId })}>
              {receiver ? "Counter offer" : "Use as template"}
            </a>
          )}
        </div>
        <TradeValueSummary compact leftLabel={`${left.name} offers`} rightLabel={`${right.name} offers`}
          leftLines={[{ quantity: 1, priceAmount: left.item.priceAmount }]} rightLines={[{ quantity: 1, priceAmount: right.item.priceAmount }]} />
        <div className="grid gap-3 md:grid-cols-2">
          {[left, right].map(({ name, copy, item }) => (
            <section key={copy.id} className="space-y-2">
              <h4 className="text-xs font-semibold uppercase text-zinc-500">{name} offers</h4>
              <TradeCardPreview card={{ ...item, name: item.cardName, oracleText: copy.inventoryItem.card.oracleText ?? "" }}
                drawerActions={<Link className="underline" href={`/league/${leagueId}/season/copies/${copy.id}`}>League card history</Link>} />
            </section>
          ))}
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer">Timeline</summary>
          <div className="mt-2 space-y-1">
            {([
              ["Proposed", t.proposedAt, t.proposerName],
              ["Accepted", t.acceptedAt, t.receiverName],
              ["Exchange confirmed", t.proposerConfirmedAt, t.proposerName],
              ["Exchange confirmed", t.receiverConfirmedAt, t.receiverName],
              [leagueTradeLabels[t.state], t.cancelledAt, members.find((m) => m.userId === t.cancelledByUserId)?.user.displayName ?? "the organizer"],
            ] as const).filter((event) => event[1]).sort((a, b) => a[1]!.getTime() - b[1]!.getTime()).map(([label, at, by], index) => (
              <p key={index} className="border-l border-zinc-700 pl-2">
                <span className="font-semibold">{label}</span> - <ViewerTime value={at!} /> by {by}
              </p>
            ))}
          </div>
        </details>
        <div className="flex flex-wrap items-start gap-2">
          {active && needsReply(t) && (
            <>
              <SeasonForm view={view} action="accept" fields={fields} submit="Accept" pending="Accepting trade..." tone="primary"
                confirm="Accept this trade? Both cards change owner now and one trade for the month is used." />
              <SeasonForm view={view} action="cancel" fields={fields} submit="Decline" pending="Declining trade..."
                confirm="Decline this trade?" />
            </>
          )}
          {active && !t.acceptedAt && t.proposerId === me.id && (
            <SeasonForm view={view} action="cancel" fields={fields} submit="Withdraw proposal" pending="Withdrawing proposal..."
              confirm="Withdraw this proposal? Your partner can no longer accept it." />
          )}
          {active && needsConfirm(t) && (
            <SeasonForm view={view} action="confirm" fields={fields} submit="Confirm exchange" pending="Confirming exchange..." tone="primary">
              <p className="text-sm text-zinc-400">Confirm after you have handed over your card and received theirs.</p>
            </SeasonForm>
          )}
          {active && own && confirmed && <span className="rounded border border-emerald-800 px-3 py-2 text-sm text-emerald-200">You confirmed the exchange.</span>}
          {active && t.acceptedAt && !needsConfirm(t) && (
            <span className="rounded border border-zinc-800 px-3 py-2 text-sm text-zinc-300">Waiting for {waitingFor} to confirm the exchange.</span>
          )}
          {active && ((t.acceptedAt && own) || (organizer && !own)) && (
            <SeasonForm view={view} action="cancel" fields={fields} submit={own ? "Cancel trade" : "Cancel as organizer"} pending="Cancelling trade..."
              tone="danger" confirm={t.acceptedAt
                ? "Cancel this trade? Both cards go back to their previous owners and the month's trade is returned."
                : "Cancel this trade for both players?"} />
          )}
          {t.state === "completed" && me.role === "ADMIN" && (
            <SeasonForm view={view} action="cancel" fields={fields} submit="Reverse trade" pending="Reversing trade..." tone="danger"
              confirm="Reverse this completed trade? Both cards go back to their previous owners and the month's trade is returned." />
          )}
        </div>
      </TradeRow>
    );
  };

  if (history) {
    const order = readLeagueHistory(params);
    const page = pageList(browseLeagueHistory(board.history, params), listPage(params.page), pageSize);
    return (
      <TradeHistoryControls path={`/league/${leagueId}/season`} keep={{ tab: "trades" }} query={order.query}
        placeholder="Player or card" order={order} sortOptions={leagueTradeSorts}
        choices={[
          { name: "historyStatus", label: "History status", all: "All finished trades", value: order.status,
            options: finishedLeagueStates.map((value) => ({ value, label: leagueTradeLabels[value] })) },
          { name: "historyMonth", label: "League month", all: "All months", value: order.month ? String(order.month) : "",
            options: Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: monthName(i + 1) })) },
        ]}
        exportPath={`/api/league/${leagueId}/trades/export`} page={page}
        empty="No finished League trades yet. Completed, declined and cancelled trades appear here.">
        {!!page.items.length && (
          <TradeSection title="Finished trades" count={page.total} defaultOpen>
            <div className="space-y-2">{page.items.map(row)}</div>
          </TradeSection>
        )}
      </TradeHistoryControls>
    );
  }
  const sections = ([
    ["Needs my response", board.active.filter(needsReply)],
    ["Needs my exchange confirmation", board.active.filter(needsConfirm)],
    ["Waiting on partner", board.active.filter((t) => ownTrade(t) && !needsReply(t) && !needsConfirm(t))],
    ["Between other players", board.active.filter((t) => !ownTrade(t))],
  ] as const).filter(([, trades]) => trades.length);
  return (
    <div className="space-y-3">
      {sections.map(([title, trades], index) => (
        <TradeSection key={title} title={title} count={trades.length}
          defaultOpen={params.focusTrade ? trades.some((t) => t.id === params.focusTrade) : index === 0}>
          <div className="space-y-2">{trades.map(row)}</div>
        </TradeSection>
      ))}
      {!sections.length && (
        <section className={cn(filterPanelClass, "space-y-2")}>
          <h2 className="text-lg font-semibold">No active trades</h2>
          <p className="text-sm text-zinc-400">Proposals you send or receive appear here until they finish.</p>
          <a href={`/league/${leagueId}/season?tab=trades`} className={cn(filterButtonClass, "inline-flex")}>Open the Trade desk</a>
        </section>
      )}
    </div>
  );
}
