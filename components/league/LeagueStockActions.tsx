import { SubmitButton } from "../feedback/SubmitButton";
import { filterButtonClass } from "../filterStyles";
import { LeagueActionForm } from "./LeagueActionForm";

export type LeagueStockActionsProps = {
  cardId: string;
  stock: {
    leagueId: string;
    canWish: boolean;
    copies: {
      id: string;
      owner: string;
      mine: boolean;
      memberId?: string;
      set: string;
      number: string;
    }[];
    register: {
      id: string;
      owner: string;
      revision: string;
      quantity: number;
    }[];
  };
};

export function LeagueStockActions({ stock, cardId }: LeagueStockActionsProps) {
  const season = `/league/${stock.leagueId}/season`;
  return (
    <section className="w-full space-y-2" aria-label="League inventory actions">
      <h3 className="font-semibold">League copies</h3>
      {stock.copies.map((copy) => {
        const params = new URLSearchParams({
          tab: "trades",
          [copy.mine ? "offer" : "request"]: copy.id,
        });
        if (!copy.mine && copy.memberId) params.set("player", copy.memberId);
        return (
          <div className="flex flex-wrap gap-3" key={copy.id}>
            <a className="underline" href={`${season}/copies/${copy.id}`}>
              {copy.owner} · {copy.set.toUpperCase()} #{copy.number} · Copy{" "}
              {copy.id.slice(-6)}
            </a>
            <a className="underline" href={`${season}?${params}`}>
              {copy.mine ? "Offer copy" : "Request copy"}
            </a>
          </div>
        );
      })}
      {stock.register.map((lot) => (
        <LeagueActionForm key={lot.id}>
          <input type="hidden" name="leagueId" value={stock.leagueId} />
          <input type="hidden" name="action" value="register" />
          <input type="hidden" name="inventoryItemId" value={lot.id} />
          <input type="hidden" name="revision" value={lot.revision} />
          <span>
            {lot.owner} · {lot.quantity} in stack{" "}
          </span>
          <SubmitButton pendingLabel="Registering…" className={filterButtonClass}>
            Register one copy for trading
          </SubmitButton>
        </LeagueActionForm>
      ))}
      {!stock.copies.length && !stock.register.length && (
        <p>The owner or organizer can register this stock for trading.</p>
      )}
      {stock.canWish && (
        <a
          className="underline"
          href={`${season}?tab=trades&view=wishlist&card=${cardId}`}
        >
          Add to League wishlist
        </a>
      )}
    </section>
  );
}
