// Read-only tools. The connector supplies the authenticated member, a single
// repeatable-read transaction, and the private per-row proxy reader.
export { readAvailability, recentlyAcquired, type AvailableLot } from "./connector-availability-stock";
export { availableCardsInput, searchAvailableCards } from "./connector-availability-search";
export {
  proxyReplacementsInput, findProxyReplacements, unusedCardsInput, findUnusedCards,
  crossDeckDemandInput, getCrossDeckDemand, readDeckDemand, type DeckNeed, type ReadProxies,
} from "./connector-availability-decks";
