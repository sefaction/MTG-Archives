import { finishForFoilStatus } from "./price-history";

type Printing = {
  name: string;
  collectorNumber: string;
  rawScryfallJson?: unknown;
};

export function collectrLink(card: Printing, finish: string) {
  const raw = card.rawScryfallJson;
  const data = raw && typeof raw === "object" && !Array.isArray(raw)
    ? raw as Record<string, unknown>
    : {};
  const productId = finish === "etched" ? data.tcgplayer_etched_id : data.tcgplayer_id;
  const subtype = finish === "normal" ? "Normal" : "Foil";
  if (["normal", "foil", "etched"].includes(finish) &&
      typeof productId === "number" && Number.isSafeInteger(productId) && productId > 0) {
    return {
      href: `https://app.getcollectr.com/explore/product/${productId}?subtype=${subtype}`,
      label: "View on Collectr",
    };
  }
  const params = new URLSearchParams({ query: `${card.name} ${card.collectorNumber}`.trim() });
  return { href: `https://app.getcollectr.com/?${params}`, label: "Search on Collectr" };
}

export function inventoryCollectrLinks(printings: {
  card: Printing & { setCode: string };
  foilStatus: string;
}[]) {
  const links = new Map<string, { href: string; label: string; printing: string }>();
  for (const { card, foilStatus } of printings) {
    const finish = finishForFoilStatus(foilStatus);
    const link = collectrLink(card, finish);
    const printing = `${card.setCode.toUpperCase()} #${card.collectorNumber} · ${finish}`;
    links.set(printing, { ...link, printing });
  }
  return [...links.values()];
}
