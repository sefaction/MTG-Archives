import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { SeasonPrintingPicker } from "@/components/league/SeasonPrintingPicker";
import { SeasonForm, type SeasonView, dateTime, monthName } from "./forms";

type Member = {
  id: string;
  role: string;
  user: { displayName: string; playerId: string | null };
};
export async function TradingPanel({
  view,
  me,
  members,
  organizer,
  limit,
  card,
}: {
  view: SeasonView;
  me: Member;
  members: Member[];
  organizer: boolean;
  limit: number | null;
  card?: string;
}) {
  const { leagueId, month } = view;
  const partner =
    members.find((m) => m.id === view.player && m.id !== me.id) ??
    members.find((m) => m.id !== me.id);
  const [stock, trades, wishedCard] = await Promise.all([
    prisma.leagueOpeningCopy.findMany({
      where: {
        leagueId,
        inventoryItem: {
          currentOwnerId: {
            in: [me.user.playerId, partner?.user.playerId].filter(
              (id): id is string => !!id,
            ),
          },
          quantity: 1,
        },
      },
      select: {
        id: true,
        inventoryItem: {
          select: {
            currentOwnerId: true,
            foilStatus: true,
            card: {
              select: { name: true, setCode: true, collectorNumber: true },
            },
          },
        },
      },
      orderBy: [{ inventoryItem: { card: { name: "asc" } } }, { id: "asc" }],
    }),
    prisma.leagueSeasonTrade.findMany({
      where: {
        leagueId,
        month,
        ...(me.role === "ADMIN" || organizer
          ? {}
          : { OR: [{ proposerId: me.id }, { receiverId: me.id }] }),
      },
      include: {
        offeredCopy: {
          include: { inventoryItem: { include: { card: true } } },
        },
        requestedCopy: {
          include: { inventoryItem: { include: { card: true } } },
        },
      },
      orderBy: { proposedAt: "desc" },
    }),
    card
      ? prisma.card.findUnique({
          where: { id: card },
          select: { id: true, name: true },
        })
      : null,
  ]);
  const mine = stock.filter(
    (c) => c.inventoryItem.currentOwnerId === me.user.playerId,
  );
  const existing = await prisma.inventoryItem.findMany({
    where: {
      seasonCopy: null,
      quantity: { gt: 0 },
      currentOwnerId: {
        in: [
          me.user.playerId,
          organizer ? partner?.user.playerId : null,
        ].filter((id): id is string => !!id),
      },
      location: { active: true, commanderLeagueLinks: { some: { leagueId } } },
    },
    select: {
      id: true,
      quantity: true,
      updatedAt: true,
      currentOwner: { select: { displayName: true } },
      card: { select: { name: true, setCode: true, collectorNumber: true } },
    },
    orderBy: { card: { name: "asc" } },
  });
  const heldNames = await prisma.inventoryItem.findMany({
    where: {
      currentOwnerId: me.user.playerId ?? "",
      quantity: { gt: 0 },
      location: { active: true, commanderLeagueLinks: { some: { leagueId } } },
    },
    distinct: ["cardId"],
    select: { card: { select: { name: true } } },
  });
  const wanted = await prisma.leagueSeasonWish.findMany({
    where: {
      leagueId,
      fulfilledAt: null,
      OR: [
        { memberId: me.id },
        {
          nameKey: {
            in: [...new Set(heldNames.map((c) => c.card.name.toLowerCase()))],
          },
        },
      ],
    },
    orderBy: { cardName: "asc" },
  });
  const memberName = (id: string) =>
    members.find((m) => m.id === id)?.user.displayName ?? "Former member";
  const option = (c: (typeof stock)[number]) => (
    <option key={c.id} value={c.id}>
      {c.inventoryItem.card.name} · {c.inventoryItem.card.setCode.toUpperCase()}{" "}
      #{c.inventoryItem.card.collectorNumber} · {c.inventoryItem.foilStatus} ·{" "}
      {c.id.slice(-6)}
    </option>
  );
  return (
    <div className="space-y-4">
      <section className="app-panel space-y-3 p-4">
        <h2 className="text-xl font-semibold">
          One-for-one trades · {monthName(month)}
        </h2>
        <ul className="flex flex-wrap gap-3">
          {members
            .filter((m) => m.id !== me.id)
            .map((m) => {
              const used = trades.filter(
                (t) =>
                  t.acceptedAt &&
                  !t.cancelledAt &&
                  [t.proposerId, t.receiverId].includes(me.id) &&
                  [t.proposerId, t.receiverId].includes(m.id),
              ).length;
              return (
                <li key={m.id}>
                  <a
                    className="underline"
                    href={`?tab=trades&month=${month}&player=${m.id}`}
                  >
                    {m.user.displayName}
                  </a>{" "}
                  · {used} used ·{" "}
                  {limit === null ? "limit pending" : `${limit - used} left`}
                </li>
              );
            })}
        </ul>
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
                  {item.currentOwner.displayName} ? {item.quantity} ?{" "}
                  {item.card.name} ? {item.card.setCode.toUpperCase()} #
                  {item.card.collectorNumber}
                </p>
              </SeasonForm>
            ))}
          </details>
        )}
        {partner && (
          <SeasonForm
            view={{ ...view, player: partner.id }}
            action="offer"
            submit={`Offer trade to ${partner.user.displayName}`}
          >
            <label className="block">
              Your copy
              <select
                className="block w-full"
                required
                name="offeredCopyId"
                defaultValue=""
              >
                <option disabled value="">
                  Choose a copy
                </option>
                {mine.map(option)}
              </select>
            </label>
            <label className="block">
              {partner.user.displayName}&apos;s copy
              <select
                className="block w-full"
                required
                name="requestedCopyId"
                defaultValue=""
              >
                <option disabled value="">
                  Choose a copy
                </option>
                {stock
                  .filter(
                    (c) =>
                      c.inventoryItem.currentOwnerId === partner.user.playerId,
                  )
                  .map(option)}
              </select>
            </label>
          </SeasonForm>
        )}
      </section>
      <section className="app-panel space-y-3 p-4">
        <h2 className="text-xl font-semibold">League wishlist</h2>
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
        <ul>
          {wanted.map((w) => (
            <li key={w.id}>
              {w.cardName} ·{" "}
              {w.memberId === me.id
                ? "Your wish"
                : `Wanted by ${memberName(w.memberId)}`}
            </li>
          ))}
        </ul>
      </section>
      <section className="app-panel space-y-3 p-4">
        <h2 className="text-xl font-semibold">
          Trade history · {monthName(month)}
        </h2>
        {!trades.length && <p>No trades for this League month.</p>}
        {trades.map((t) => {
          const complete = !!t.proposerConfirmedAt && !!t.receiverConfirmedAt;
          const own = me.id === t.proposerId || me.id === t.receiverId;
          const confirmed =
            me.id === t.proposerId
              ? t.proposerConfirmedAt
              : t.receiverConfirmedAt;
          const fields = { tradeId: t.id };
          return (
            <article key={t.id} className="space-y-2 border-t py-3">
              <h3 className="font-semibold">
                {memberName(t.proposerId)} offers{" "}
                <Link
                  className="underline"
                  href={`/league/${leagueId}/season/copies/${t.offeredCopyId}`}
                >
                  {t.offeredCopy.inventoryItem.card.name}
                </Link>{" "}
                for {memberName(t.receiverId)}&apos;s{" "}
                <Link
                  className="underline"
                  href={`/league/${leagueId}/season/copies/${t.requestedCopyId}`}
                >
                  {t.requestedCopy.inventoryItem.card.name}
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
              <p className="text-sm">
                Proposed {dateTime(t.proposedAt)} UTC
                {t.acceptedAt && ` · Accepted ${dateTime(t.acceptedAt)} UTC`}
                {t.cancelledAt &&
                  ` · ${complete ? "Reversed" : "Cancelled"} ${dateTime(t.cancelledAt)} UTC by ${members.find((m) => "userId" in m && m.userId === t.cancelledByUserId)?.user.displayName ?? "season administrator"}`}
              </p>
              {t.acceptedAt && (
                <ul>
                  {[
                    [t.proposerId, t.proposerConfirmedAt],
                    [t.receiverId, t.receiverConfirmedAt],
                  ].map(([id, at]) => (
                    <li key={String(id)}>
                      {memberName(String(id))} ·{" "}
                      {at instanceof Date
                        ? `Confirmed ${dateTime(at)} UTC`
                        : "Handoff unconfirmed"}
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
                    />
                  )}
                  {t.acceptedAt && own && !confirmed && (
                    <SeasonForm
                      view={view}
                      action="confirm"
                      fields={fields}
                      submit="Confirm my physical handoff"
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
                    />
                  )}
                </div>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
