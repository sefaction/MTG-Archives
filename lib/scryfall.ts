import { pauseScryfall, resetScryfallPaceForTests, scryfallIntervals, scryfallPausedMs, takeScryfallTurn } from "./scryfall-pace";
export type ScryfallErrorKind =
  | "NOT_FOUND"
  | "INVALID_QUERY"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "NETWORK"
  | "UPSTREAM"
  | "INVALID_RESPONSE";

export type ScryfallClientError = {
  kind: ScryfallErrorKind;
  message: string;
  status?: number;
  retryable: boolean;
  retryAfterMs?: number;
  details?: unknown;
};

export type ScryfallResult<T> =
  | { ok: true; data: T; correlationId: string; requestsMade: number }
  | {
      ok: false;
      error: ScryfallClientError;
      correlationId: string;
      requestsMade: number;
    };

export type ScryfallCard = {
  id: string;
  oracle_id?: string;
  multiverse_ids?: number[];
  mtgo_id?: number;
  arena_id?: number;
  name: string;
  printed_name?: string;
  lang?: string;
  released_at?: string;
  layout?: string;
  highres_image?: boolean;
  image_status?: string;
  mana_cost?: string;
  cmc: number;
  power?: string;
  toughness?: string;
  loyalty?: string;
  defense?: string;
  colors?: string[];
  color_identity: string[];
  color_indicator?: string[];
  produced_mana?: string[];
  keywords?: string[];
  legalities?: Record<string, string>;
  games?: string[];
  reserved?: boolean;
  foil?: boolean;
  nonfoil?: boolean;
  finishes?: string[];
  oversized?: boolean;
  promo?: boolean;
  reprint?: boolean;
  variation?: boolean;
  digital?: boolean;
  full_art?: boolean;
  textless?: boolean;
  booster?: boolean;
  story_spotlight?: boolean;
  type_line?: string;
  printed_type_line?: string;
  oracle_text?: string;
  printed_text?: string;
  set: string;
  set_id?: string;
  set_name: string;
  set_type?: string;
  collector_number: string;
  rarity: string;
  artist?: string;
  artist_ids?: string[];
  illustration_id?: string;
  border_color?: string;
  frame?: string;
  frame_effects?: string[];
  security_stamp?: string;
  preview?: unknown;
  image_uris?: Record<string, string>;
  card_faces?: Array<
    Record<string, unknown> & {
      name?: string;
      mana_cost?: string;
      type_line?: string;
      oracle_text?: string;
      image_uris?: Record<string, string>;
    }
  >;
  prices?: Record<string, string | null>;
  all_parts?: Array<{
    id?: string;
    object?: string;
    component?: string;
    name?: string;
    type_line?: string;
    uri?: string;
    scryfall_uri?: string;
  }>;
  related_uris?: Record<string, string>;
  purchase_uris?: Record<string, string>;
  scryfall_uri?: string;
  uri?: string;
  object?: string;
};

export type ScryfallCollectionIdentifier =
  | { id: string }
  | { set: string; collector_number: string }
  | { name: string }
  | { name: string; set: string };

export type ScryfallCollectionResponse = {
  object: "list";
  data: ScryfallCard[];
  not_found?: ScryfallCollectionIdentifier[];
};

const DEFAULT_BASE_URL = "https://api.scryfall.com";
const DEFAULT_USER_AGENT = "MTG-Archives/1.0";
const DEFAULT_ACCEPT = "application/json;q=0.9,*/*;q=0.8";
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const COLLECTION_BATCH_SIZE = 75;
// When Scryfall says to slow down without saying for how long.
const DEFAULT_PAUSE_MS = 30_000;
const LONGEST_PAUSE_TO_WAIT_MS = 35_000;

type ClientConfig = {
  baseUrl: string;
  userAgent: string;
  minRequestIntervalMs: number;
  maxRetries: number;
  timeoutMs: number;
};

let lastSuccessfulRequestAt: Date | null = null;
let lastFailedRequestAt: Date | null = null;
let recentErrorKind: ScryfallErrorKind | null = null;
let requestCount = 0;

function numericEnv(name: string, fallback: number) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function getScryfallConfig(): ClientConfig {
  const baseUrl = process.env.SCRYFALL_API_BASE_URL || DEFAULT_BASE_URL;
  return {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    userAgent: process.env.SCRYFALL_USER_AGENT || DEFAULT_USER_AGENT,
    minRequestIntervalMs: numericEnv("SCRYFALL_MIN_REQUEST_INTERVAL_MS", 125),
    maxRetries: numericEnv("SCRYFALL_MAX_RETRIES", 4),
    timeoutMs: numericEnv("SCRYFALL_REQUEST_TIMEOUT_MS", 15_000),
  };
}

export function getScryfallRuntimeStatus() {
  const config = getScryfallConfig();
  return {
    apiBaseUrl: config.baseUrl,
    userAgent: config.userAgent,
    minRequestIntervalMs: config.minRequestIntervalMs,
    maxRetries: config.maxRetries,
    timeoutMs: config.timeoutMs,
    lastSuccessfulRequestAt,
    lastFailedRequestAt,
    recentErrorKind,
    requestCount,
    cacheEnabled: process.env.SCRYFALL_CACHE_ENABLED !== "false",
    cardRefreshDays: numericEnv("SCRYFALL_CARD_REFRESH_DAYS", 30),
    priceRefreshHours: numericEnv("SCRYFALL_PRICE_REFRESH_HOURS", 24),
    bulkDataEnabled: process.env.SCRYFALL_BULK_DATA_ENABLED !== "false",
    bulkDataPath:
      process.env.SCRYFALL_CONTAINER_DATA_PATH ||
      process.env.SCRYFALL_BULK_DATA_PATH ||
      "/app/data/scryfall",
    bulkRefreshHours: numericEnv("SCRYFALL_BULK_REFRESH_HOURS", 24),
  };
}

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Cancelled", "AbortError"));
      return;
    }
    const finish = () => {
      signal?.removeEventListener("abort", abort);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    const abort = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      reject(new DOMException("Cancelled", "AbortError"));
    };
    signal?.addEventListener("abort", abort, { once: true });
  });
}

/** Wait for this request's turn. Returns how long Scryfall is off limits when that is too long to wait. */
async function throttle(path: string, config: ClientConfig, signal?: AbortSignal | null): Promise<number | null> {
  const official = new URL(config.baseUrl).hostname === "api.scryfall.com";
  const intervals = scryfallIntervals(path, config.minRequestIntervalMs, official);
  for (;;) {
    const { waitMs, pausedMs } = await takeScryfallTurn(intervals, official);
    if (pausedMs > LONGEST_PAUSE_TO_WAIT_MS) return pausedMs;
    if (waitMs > 0) await sleep(waitMs, signal ?? undefined);
    // Another request may have been told to slow down while this one waited.
    if (!scryfallPausedMs()) return null;
  }
}

function retryAfterMs(value: string | null) {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const dateMs = Date.parse(value);
  if (Number.isFinite(dateMs)) return Math.max(0, dateMs - Date.now());
  return undefined;
}

function jitteredBackoff(attempt: number, retryAfter?: number) {
  if (retryAfter !== undefined) return retryAfter;
  const base = Math.min(8_000, 500 * 2 ** Math.max(0, attempt - 1));
  return Math.round(base + Math.random() * 250);
}

function makeCorrelationId() {
  return `sf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function rateLimitedError(retryAfter?: number): ScryfallClientError {
  return {
    kind: "RATE_LIMITED",
    message: retryAfter
      ? `Scryfall is rate limiting requests. Retry after ${Math.ceil(retryAfter / 1000)} seconds.`
      : "Scryfall is rate limiting requests.",
    status: 429,
    retryable: true,
    retryAfterMs: retryAfter,
  };
}

async function parseScryfallError(res: Response): Promise<ScryfallClientError> {
  let details: unknown;
  let message = `Scryfall request failed with HTTP ${res.status}.`;
  try {
    details = await res.json();
    if (
      details &&
      typeof details === "object" &&
      "details" in details &&
      typeof details.details === "string"
    ) {
      message = details.details;
    }
  } catch {
    try {
      const text = await res.text();
      if (text) message = text.slice(0, 300);
    } catch {}
  }

  const retryAfter = retryAfterMs(res.headers.get("Retry-After"));
  if (res.status === 404) {
    return {
      kind: "NOT_FOUND",
      message,
      status: res.status,
      retryable: false,
      details,
    };
  }
  if (res.status === 400) {
    return {
      kind: "INVALID_QUERY",
      message,
      status: res.status,
      retryable: false,
      details,
    };
  }
  if (res.status === 429) {
    return { ...rateLimitedError(retryAfter), details };
  }
  return {
    kind: "UPSTREAM",
    message,
    status: res.status,
    retryable: RETRYABLE_STATUSES.has(res.status),
    retryAfterMs: retryAfter,
    details,
  };
}

function logScryfallEvent(event: Record<string, unknown>) {
  const level = event.finalResult === "success" ? "debug" : "warn";
  const logger = level === "debug" ? console.debug : console.warn;
  logger("[scryfall]", JSON.stringify(event));
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  endpointCategory = "unknown",
): Promise<ScryfallResult<T>> {
  const config = getScryfallConfig();
  const correlationId = makeCorrelationId();
  const url = new URL(path, `${config.baseUrl}/`);
  let attempts = 0;
  let requestsMade = 0;

  for (;;) {
    if (init.signal?.aborted) {
      return {
        ok: false,
        correlationId,
        requestsMade,
        error: {
          kind: "TIMEOUT",
          message: "Scryfall lookup was cancelled.",
          retryable: false,
        },
      };
    }
    attempts += 1;
    const started = Date.now();
    let pausedMs: number | null;
    try {
      pausedMs = await throttle(path, config, init.signal);
    } catch (error) {
      // Cancelled while waiting; the check above reports it.
      if (!init.signal?.aborted) throw error;
      continue;
    }
    if (pausedMs !== null) {
      return { ok: false, correlationId, requestsMade, error: rateLimitedError(pausedMs) };
    }
    requestsMade += 1;
    requestCount += 1;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
    try {
      const res = await fetch(url, {
        ...init,
        cache: "no-store",
        signal: init.signal
          ? AbortSignal.any([controller.signal, init.signal])
          : controller.signal,
        headers: {
          Accept: DEFAULT_ACCEPT,
          "User-Agent": config.userAgent,
          ...(init.body ? { "Content-Type": "application/json" } : {}),
          ...(init.headers ?? {}),
        },
      });
      clearTimeout(timeout);
      if (res.ok) {
        try {
          const data = (await res.json()) as T;
          lastSuccessfulRequestAt = new Date();
          logScryfallEvent({
            correlationId,
            endpointCategory,
            status: res.status,
            attempt: attempts,
            durationMs: Date.now() - started,
            finalResult: "success",
          });
          return { ok: true, data, correlationId, requestsMade };
        } catch (error) {
          const normalized: ScryfallClientError = {
            kind: "INVALID_RESPONSE",
            message:
              "Scryfall returned a response that could not be parsed as JSON.",
            status: res.status,
            retryable: false,
            details: error instanceof Error ? error.message : String(error),
          };
          lastFailedRequestAt = new Date();
          recentErrorKind = normalized.kind;
          return { ok: false, error: normalized, correlationId, requestsMade };
        }
      }

      const normalized = await parseScryfallError(res);
      if (res.status === 429) {
        await pauseScryfall(normalized.retryAfterMs ?? DEFAULT_PAUSE_MS, url.hostname === "api.scryfall.com");
      }
      if (
        init.signal?.aborted ||
        !normalized.retryable ||
        attempts > config.maxRetries ||
        (normalized.retryAfterMs ?? 0) > LONGEST_PAUSE_TO_WAIT_MS
      ) {
        lastFailedRequestAt = new Date();
        recentErrorKind = normalized.kind;
        logScryfallEvent({
          correlationId,
          endpointCategory,
          status: res.status,
          attempt: attempts,
          durationMs: Date.now() - started,
          finalResult: normalized.kind,
        });
        return { ok: false, error: normalized, correlationId, requestsMade };
      }
      const delayMs = jitteredBackoff(attempts, normalized.retryAfterMs);
      logScryfallEvent({
        correlationId,
        endpointCategory,
        status: res.status,
        attempt: attempts,
        retryDelayMs: delayMs,
        finalResult: "retrying",
      });
      await sleep(delayMs, init.signal ?? undefined);
    } catch (error) {
      clearTimeout(timeout);
      const isAbort = error instanceof Error && error.name === "AbortError";
      const normalized: ScryfallClientError = {
        kind: isAbort ? "TIMEOUT" : "NETWORK",
        message: isAbort
          ? "Scryfall request timed out."
          : "Network error while contacting Scryfall.",
        retryable: true,
        details: error instanceof Error ? error.message : String(error),
      };
      if (init.signal?.aborted || attempts > config.maxRetries) {
        lastFailedRequestAt = new Date();
        recentErrorKind = normalized.kind;
        logScryfallEvent({
          correlationId,
          endpointCategory,
          attempt: attempts,
          durationMs: Date.now() - started,
          finalResult: normalized.kind,
        });
        return { ok: false, error: normalized, correlationId, requestsMade };
      }
      const delayMs = jitteredBackoff(attempts);
      logScryfallEvent({
        correlationId,
        endpointCategory,
        attempt: attempts,
        retryDelayMs: delayMs,
        finalResult: "retrying",
      });
      await sleep(delayMs, init.signal ?? undefined);
    }
  }
}

export function formatScryfallError(error: ScryfallClientError) {
  return error.message || `Scryfall lookup failed (${error.kind}).`;
}

export async function getCardByScryfallIdResult(id: string) {
  return requestJson<ScryfallCard>(
    `cards/${encodeURIComponent(id)}`,
    {},
    "card_by_id",
  );
}

export async function getCardBySetAndCollectorResult(
  setCode: string,
  collectorNumber: string,
) {
  if (!setCode || !collectorNumber) {
    return {
      ok: false as const,
      correlationId: makeCorrelationId(),
      requestsMade: 0,
      error: {
        kind: "INVALID_QUERY" as const,
        message: "Set code and collector number are required.",
        retryable: false,
      },
    };
  }
  return requestJson<ScryfallCard>(
    `cards/${encodeURIComponent(setCode.toLowerCase())}/${encodeURIComponent(collectorNumber.trim())}`,
    {},
    "card_by_set_collector",
  );
}

export async function getExactCardByNameResult(name: string) {
  if (!name || name.trim().length < 2) {
    return {
      ok: false as const,
      correlationId: makeCorrelationId(),
      requestsMade: 0,
      error: {
        kind: "INVALID_QUERY" as const,
        message: "Card name must be at least 2 characters.",
        retryable: false,
      },
    };
  }
  const params = new URLSearchParams({ exact: name.trim() });
  return requestJson<ScryfallCard>(
    `cards/named?${params}`,
    {},
    "card_by_exact_name",
  );
}

export async function getFuzzyCardResult(name: string) {
  if (!name || name.trim().length < 2) {
    return {
      ok: false as const,
      correlationId: makeCorrelationId(),
      requestsMade: 0,
      error: {
        kind: "INVALID_QUERY" as const,
        message: "Card name must be at least 2 characters.",
        retryable: false,
      },
    };
  }
  const params = new URLSearchParams({ fuzzy: name.trim() });
  return requestJson<ScryfallCard>(
    `cards/named?${params}`,
    {},
    "card_by_fuzzy_name",
  );
}

export async function searchCardsResult(q: string) {
  if (!q || q.trim().length < 2) {
    return {
      ok: true as const,
      data: { object: "list" as const, data: [] as ScryfallCard[] },
      correlationId: makeCorrelationId(),
      requestsMade: 0,
    };
  }
  const params = new URLSearchParams({
    q: q.trim(),
    order: "name",
    unique: "prints",
  });
  return requestJson<{ object: "list"; data: ScryfallCard[] }>(
    `cards/search?${params}`,
    {},
    "card_search",
  );
}

// Metadata-only acquisition fallback. Pagination is constructed locally; never
// follow a provider-supplied URL or mistake a first page for complete coverage.
export async function searchAcquisitionPrintingsPageResult(
  name: string,
  page: number,
  language: string,
  signal?: AbortSignal,
  scanProfile?: "TOKEN" | "ART",
) {
  if (
    !name.trim() ||
    name.length > 200 ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100 ||
    !/^(en|fr|de|it|es|pt|ja|ko|ru|zhs|zht|he|la|grc|ar|sa|ph|qya)$/.test(
      language,
    )
  )
    throw new Error("Invalid bounded acquisition printing lookup");
  const escaped = name.trim().replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const params = new URLSearchParams({
    q: `!"${escaped}" game:paper lang:${language}${scanProfile ? " " + pairedCatalogLayoutQuery(scanProfile) : ""}`,
    unique: "prints",
    order: "set",
    include_extras: "true",
    include_variations: "true",
    include_multilingual: "true",
    page: String(page),
  });
  return requestJson<{
    object: "list";
    data: ScryfallCard[];
    has_more: boolean;
    total_cards?: number;
  }>(`cards/search?${params}`, { signal }, "acquisition_printings_page");
}

export async function getAcquisitionCardResult(
  query:
    | { kind: "printing"; set: string; number: string; language: string }
    | {
        kind: "name";
        name: string;
        fuzzy?: boolean;
        scanProfile?: "TOKEN" | "ART";
      }
    | { kind: "id"; id: string },
  signal?: AbortSignal,
) {
  let path: string;
  if (query.kind === "printing") {
    if (
      !/^[a-z0-9]{2,8}$/.test(query.set) ||
      !/^[a-z0-9★†-]{1,30}$/i.test(query.number) ||
      !/^[a-z]{2,3}$/.test(query.language)
    )
      throw new Error("Invalid printing lookup");
    path = `cards/${encodeURIComponent(query.set)}/${encodeURIComponent(query.number)}/${encodeURIComponent(query.language)}`;
  } else if (query.kind === "id") {
    if (!/^[a-f0-9-]{36}$/i.test(query.id))
      throw new Error("Invalid card identity");
    path = `cards/${encodeURIComponent(query.id)}`;
  } else {
    if (query.name.trim().length < 3 || query.name.length > 200)
      throw new Error("Invalid name lookup");
    if (query.scanProfile) {
      const escaped = query.name
        .trim()
        .replace(/\\/g, "\\\\")
        .replace(/"/g, '\\"');
      const result = await searchPairedCardsResult(
        `${query.fuzzy ? "name:" : "!"}"${escaped}" ${pairedCatalogLayoutQuery(query.scanProfile)} game:paper`,
        signal,
      );
      if (!result.ok) return result;
      if (!result.data.data.length)
        throw new Error("Empty paired catalog search response");
      return { ...result, data: result.data.data[0] };
    }
    path = `cards/named?${new URLSearchParams({ [query.fuzzy ? "fuzzy" : "exact"]: query.name.trim() })}`;
  }
  return requestJson<ScryfallCard>(path, { signal }, "acquisition_card_lookup");
}

export function buildCardNameSearchQuery(name: string) {
  const escaped = name.trim().replace(/"/g, '\\"');
  return escaped ? `name:"${escaped}"` : "";
}

export function hasScryfallSearchSyntax(query: string) {
  const trimmed = query.trim();
  if (!trimmed) return false;
  return (
    /(^|\s)-?[a-z][a-z0-9_-]*(?::|<=|>=|=|<|>)\s*(?:"[^"]*"|\S+)/i.test(
      trimmed,
    ) ||
    /(^|\s)(?:and|or|not)(?=\s|$)/i.test(trimmed) ||
    /(^|\s)!(?=")/.test(trimmed)
  );
}

export function buildCardPrintingSearchQuery(query: string) {
  const trimmed = query.trim();
  return hasScryfallSearchSyntax(trimmed)
    ? trimmed
    : buildCardNameSearchQuery(trimmed);
}

export function pairedCatalogLayoutQuery(profile: "TOKEN" | "ART") {
  return profile === "ART"
    ? "layout:art_series"
    : "(layout:token or layout:double_faced_token)";
}
export async function searchPairedCardsResult(
  query: string,
  signal?: AbortSignal,
) {
  if (!query.trim() || query.length > 1000)
    throw new Error("Invalid paired catalog search");
  const params = new URLSearchParams({
    q: query,
    unique: "prints",
    include_extras: "true",
    order: "set",
  });
  return requestJson<{ object: "list"; data: ScryfallCard[] }>(
    `cards/search?${params}`,
    { signal },
    "paired_card_search",
  );
}

export async function searchCardPrintsResult(query: string) {
  return searchCardsResult(buildCardPrintingSearchQuery(query));
}

export async function searchCardPrintsByNameResult(name: string) {
  return searchCardsResult(buildCardNameSearchQuery(name));
}

/** Paper printings of exactly this card, newest first, so a full first page still holds every recent one. */
export async function searchNewestPrintingsResult(name: string) {
  const params = new URLSearchParams({
    q: `!"${name.trim().replace(/"/g, '\\"')}" game:paper`,
    order: "released",
    dir: "desc",
    unique: "prints",
  });
  return requestJson<{ object: "list"; data: ScryfallCard[] }>(`cards/search?${params}`, {}, "newest_printings");
}

export async function submitCardCollectionResult(
  identifiers: ScryfallCollectionIdentifier[],
) {
  const unique = identifiers.slice(0, COLLECTION_BATCH_SIZE);
  return requestJson<ScryfallCollectionResponse>(
    "cards/collection",
    {
      method: "POST",
      body: JSON.stringify({ identifiers: unique }),
    },
    "card_collection",
  );
}

export async function getBulkDataMetadataResult(type?: string) {
  return requestJson<unknown>(
    type ? `bulk-data/${encodeURIComponent(type)}` : "bulk-data",
    {},
    "bulk_data",
  );
}

export async function getCardByScryfallId(
  id: string,
): Promise<ScryfallCard | null> {
  const result = await getCardByScryfallIdResult(id);
  return result.ok ? result.data : null;
}

export async function getCardBySetAndCollector(
  setCode: string,
  collectorNumber: string,
): Promise<ScryfallCard | null> {
  const result = await getCardBySetAndCollectorResult(setCode, collectorNumber);
  return result.ok ? result.data : null;
}

export async function getFuzzyCard(name: string): Promise<ScryfallCard | null> {
  const result = await getFuzzyCardResult(name);
  return result.ok ? result.data : null;
}

export async function searchCards(q: string): Promise<ScryfallCard[]> {
  const result = await searchCardsResult(q);
  return result.ok ? result.data.data : [];
}

export function __resetScryfallClientForTests() {
  resetScryfallPaceForTests();
  lastSuccessfulRequestAt = null;
  lastFailedRequestAt = null;
  recentErrorKind = null;
  requestCount = 0;
}

// Collector metadata requests use the shared throttle/retry client. Pagination
// is constructed locally rather than following an upstream next_page URL.
export function getCollectorSetsResult(signal?: AbortSignal) {
  return requestJson<unknown>("sets", { signal }, "collector_sets");
}
export function getCollectorSetPageResult(
  set: string,
  page: number,
  signal?: AbortSignal,
) {
  if (
    !/^[a-z0-9]{2,8}$/.test(set) ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100
  )
    throw new Error("Invalid collector catalog request");
  const params = new URLSearchParams({
    q: `set:${set} game:paper lang:en`,
    unique: "prints",
    order: "set",
    include_extras: "true",
    include_variations: "true",
    page: String(page),
  });
  return requestJson<unknown>(
    `cards/search?${params}`,
    { signal },
    "collector_set_page",
  );
}
