import { readTradeHolding } from "./trade-pull";
import { MAX_DECK_TAG_LENGTH, normalizeDeckTagName } from "./deck-tags";
import { inventoryBrowseRevision } from "./inventory-browse-revision";
import { availableCardsInput, searchAvailableCards, proxyReplacementsInput, findProxyReplacements, unusedCardsInput, findUnusedCards, crossDeckDemandInput, getCrossDeckDemand } from "./connector-availability";
import { purchasePrioritiesInput, findPurchasePriorities, acquisitionCostInput, getDeckAcquisitionCost, tradeOpportunitiesInput, findTradeOpportunities } from "./connector-supply";
import { readDeckProxies } from "./connector-deck-settings";
import { bulkOwner, readBulkPlan } from "./bulk-cleanup-service";
import { saveBulkSettingsInTransaction } from "./bulk-cleanup-actions";
import { bulkSettingsInput } from "./bulk-cleanup-policy";
import { bulkScopeInput, pullBrowseInput } from "./pull-scope";
import { deckAnalysisContextInput, getDeckAnalysisContext, deckRolesInput, getDeckRoles, deckLegalityInput, getDeckLegality, functionalAlternativesInput, findFunctionalAlternatives, synergyCandidatesInput, findSynergyCandidates, upgradeCandidatesInput, findUpgradeCandidates } from "./connector-strategy";
import { recentUpgradesInput, findRecentUpgrades, buildFromPoolInput, planDeckFromPool } from "./connector-build";
import { readDeckProxies as readBuildProxies, readDeckSettings as readBuildSettings } from "./connector-deck-settings";
import { syncExistingDeckLocation } from "./deck-commitments";
import { analyzeManaCurve, analyzeManaProduction } from "./deck-analysis";
import { loadVisibleDeckSnapshot } from "./deck-snapshot";
import {
  getLocalNotificationPreferences, getEmailNotificationPreferences, getWebhookNotificationPreferences,
  setLocalNotificationPreferences, setEmailNotificationPreferences, setWebhookNotificationPreferences,
} from "./notification-preferences";
import { priceAlertPatch, priceAlertView, savePriceAlerts } from "./pricing-alert-preferences";
import { deckExportCardSelect, decklistFilename, formatDecklistText } from "./deck-export";
import { connectorOrigin } from "./scan-connector-policy";
import { leagueGameOptions } from "./connector-league-game";
import { readPriceDigest } from "./price-digest-detail";
import { sampleHandInput, sampleDeckHand, openingOddsInput, openingHandOdds } from "./connector-sample-hands";
import {
  simulateDeckInput, simulateDeck, compareSimulationsInput, compareSimulations, playtestHistoryInput, getPlaytestHistory,
} from "./connector-simulations";
import { deckPerformanceInput, getDeckPerformance, matchupStatisticsInput, getMatchupStatistics } from "./connector-results";
import { latestStorageMove, StorageUndoError } from "./storage-move-undo";
import { FolderUndoError, lastDeckFolderChange } from "./deck-folder-undo";
import { compareVariant, personalMainWhere } from "./connector-deck-variants";
import { deckPlanRead, readDeckPlan } from "./connector-deck-plan";
import { readDeckSettings, listDeckProxies, proxyQuery } from "./connector-deck-settings";
import { deckLabelContext } from "./connector-deck-labels";
import {
  historyInput, eventsInput, memberTradeHistory, memberTradeEvents, memberImportProgress,
} from "./connector-member-history";
import { inboxCutoff, markInboxReadBefore } from "./notifications";
import { cardRequestCounts, listCardRequests, getCardRequestDetail, setCardRequestStatus, CARD_REQUEST_STATUS_ERRORS } from "./card-request-inbox";
import { listActiveCollectorWishes } from "./active-collector-wishes";
import { readWishlistOwnership } from "./trade-wishlist-ownership";
import { collectorCatalog, type CollectorCatalog } from "./collector-catalog";
import { readCollectorDetail, readOwnedCollectorSets, saveCollectorWishes } from "./collector-service";
import { getStorageLocations } from "./storage-summary";
import { scannerCapacityDestinations } from "./scanner-capacity";
import {
  scanLocationHasRoom,
  scanParentRoom,
  scanSectionHasRoom,
} from "./scan-destination-filter";
import { sectionRoom } from "./storage-sections";
import { usdCopyValue } from "./pricing-workspace";
import { selectPreferredCardPrice, finishForFoilStatus } from "./price-history";
import { selectInventoryCardPrice } from "./inventory-price";
import { normalizePublicWishlistCategories, readPublicWishlistReferences } from "./public-wishlist";
import { addDeckPrinting } from "./deck-add-printing";
import { buildCardHunt, cardHuntInput } from "./card-hunt-service";
import {
  MemberInputError,
  memberChange,
  previewChange,
  confirmChange,
  tradeDetails,
} from "./archive-connector-confirmation";
import type { ScanConnectorGrant } from "@prisma/client";
import {
  tradeWishlistContext,
  readActiveTransfers,
  wishSelect,
} from "./trade-wishlist-context";
import { buildLeagueStandings } from "./commander-league";
import { getWishlistView } from "./wishlist";
import { readWishlistMatches } from "./wishlist-matches";
import { filterNamedRows } from "./list-browse";
import { moveInventoryStorageInTransaction } from "./inventory-storage-move";
import {
  DeckFormat,
  CardRequestStatus,
  DeckSection,
  FoilStatus,
  Prisma,
  TradeStatus,
  type PrismaClient,
} from "@prisma/client";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import {
  connectorAccess,
  ConnectorAuthorizationError,
} from "./scan-connector-auth";
import { connectorChallenge } from "./scan-connector-http";
import { credentialDigest } from "./scan-connector-policy";
import { stackHistory } from "./connector-stack-history";
import { inventoryQuery, inventoryQueryWhere, summarizeInventory, summaryInput } from "./archive-connector-inventory";
import { publicDeckWhere } from "./decks";
import { createLocation } from "./inventory-locations";
import { addInventoryCardToLocation } from "./inventory-manual";
import { lockDeckOwners, lockWritableDeck } from "./deck-write-fence";
import { cardViews } from "./card-view";
import { HandoffError, readHandoffHistory, readHandoffOptions } from "./card-handoffs";

const id = z.string().min(1).max(200);
const name = z.string().trim().min(1).max(120);
const quantity = z.number().int().min(1).max(999);
const paging = {
  afterId: id.optional(),
  limit: z.number().int().min(1).max(100).default(30),
};
const card = {
  id: true,
  name: true,
  setCode: true,
  collectorNumber: true,
  lang: true,
} as const;
type Paging = { afterId?: string; limit: number };
function pageArgs({ limit }: Paging) {
  return { take: limit + 1, orderBy: { id: "asc" as const } };
}
function after({ afterId }: Paging) {
  return afterId ? { id: { gt: afterId } } : {};
}
function page<T extends { id: string }>(rows: T[], { limit }: Paging) {
  return {
    rows: rows.slice(0, limit),
    nextAfterId: rows.length > limit ? rows[limit - 1].id : null,
  };
}
type Tx = Prisma.TransactionClient;
type Member = { id: string; playerId: string | null; displayName: string };
function player(user: Member) {
  if (!user.playerId)
    throw new MemberInputError(
      "Your account needs a linked player for this operation.",
    );
  return user.playerId;
}
const readScopes = ["archive:read"];
const writeScopes = ["archive:read", "archive:write"];
function tool(
  description: string,
  write = false,
  destructive = false,
  idempotent = false,
) {
  return {
    description,
    annotations: {
      readOnlyHint: !write,
      destructiveHint: destructive,
      idempotentHint: idempotent,
      openWorldHint: false,
    },
    _meta: {
      securitySchemes: [
        { type: "oauth2", scopes: write ? writeScopes : readScopes },
      ],
    },
  };
}

export function registerArchiveTools(
  server: McpServer,
  db: PrismaClient,
  token: string,
) {
  async function run(
    write: boolean,
    work: (tx: Tx, user: Member, grant: ScanConnectorGrant) => Promise<unknown>,
    timeout = 30000,
  ): Promise<CallToolResult> {
    try {
      const result = await db.$transaction(
        async (tx) => {
          const { user, grant } = await connectorAccess(
            tx,
            token,
            write ? writeScopes : readScopes,
            write,
          );
          return work(
            tx,
            {
              id: user.id,
              playerId: user.playerId,
              displayName: user.displayName,
            },
            grant,
          );
        },
        write
          ? {
              isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
              timeout,
            }
          : {
              isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
              timeout,
            },
      );
      return { content: [{ type: "text", text: JSON.stringify(result) }] };
    } catch (error) {
      if (error instanceof ConnectorAuthorizationError) {
        const scopes = [
          ...new Set([
            ...error.scopes.split(" "),
            ...(write ? writeScopes : readScopes),
          ]),
        ];
        return {
          isError: true,
          content: [{ type: "text", text: error.message }],
          _meta: {
            "mcp/www_authenticate": [connectorChallenge(scopes.join(" "))],
          },
        };
      }
      return {
        isError: true,
        content: [
          {
            type: "text",
            text:
              error instanceof MemberInputError || error instanceof FolderUndoError || error instanceof StorageUndoError
                ? error.message
                : error instanceof Prisma.PrismaClientKnownRequestError &&
                    error.code === "P2034"
                  ? "Another change happened at the same time. Retry the same request."
                  : "The requested record or change is unavailable. Check the selection and refresh its current state.",
          },
        ],
      };
    }
  }
  async function withSetCatalog(
    write: boolean,
    set: string,
    work: (tx: Tx, user: Member, catalog: CollectorCatalog) => Promise<unknown>,
  ) {
    const allowed = await run(write, async (_tx, user) => {
      player(user);
      return true;
    });
    if (allowed.isError) return allowed;
    let catalog;
    try {
      catalog = await collectorCatalog(set);
    } catch {
      return {
        isError: true,
        content: [
          {
            type: "text" as const,
            text: "The set catalog is unavailable. Check the set code and try again.",
          },
        ],
      };
    }
    return run(write, (tx, user) => work(tx, user, catalog));
  }
  function runBulk(write: boolean, work: (tx: Tx, user: Member) => Promise<unknown>) {
    return run(write, async (tx, user) => {
      try {
        return await work(tx, user);
      } catch (error) {
        if (error instanceof HandoffError) throw new MemberInputError(error.message);
        throw error;
      }
    });
  }
  server.registerTool(
    "get_bulk_cleanup_plan",
    {
      ...tool("Plan pulls of excess copies from your own inventory, or review a scan batch's excess. Use FEWER_SECTIONS to cluster inventory pulls, HIGHEST_BOX for the default. Page through plan.pages. Inventory stays in place until you physically pull it and record the action."),
      inputSchema: {
        batchId: id.optional(),
        page: z.number().int().positive().default(1),
        scope: bulkScopeInput.optional(),
        browse: pullBrowseInput.optional(),
      },
    },
    async (input) => {
      const version = input.batchId ? null : await inventoryBrowseRevision(db);
      return runBulk(false, async (tx, user) => {
        if (input.batchId && (input.scope || input.browse))
          throw new MemberInputError("Scan cleanup uses physical order. Supply a batch ID and page only.");
        const context = await readBulkPlan(tx, await bulkOwner(tx, user.id), {
          ...input,
          browse: input.batchId ? undefined : pullBrowseInput.parse(input.browse ?? {}),
        }, { db, version });
        if (input.batchId && context.settings.enabled && !context.enabled)
          throw new MemberInputError("This cleanup batch is unavailable.");
        return { enabled: context.enabled, settings: context.settings, plan: context.plan };
      });
    },
  );
  server.registerTool(
    "set_bulk_cleanup_settings",
    {
      ...tool("Save your personal cleanup settings using the current revision from get_bulk_cleanup_plan. Choose whether cleanup is enabled, how many copies to keep and whether deck copies count.", true),
      inputSchema: bulkSettingsInput.omit({ action: true }).shape,
    },
    (input) => runBulk(true, (tx, user) => saveBulkSettingsInTransaction(tx, user.id, { ...input, action: "SETTINGS" })),
  );
  const setRequest = {
    set: z.string().regex(/^[a-z0-9]{2,8}$/),
    mode: z.enum(["grouped", "variants"]).default("grouped"),
  };
  server.registerTool(
    "list_owned_collector_sets",
    {
      ...tool("List the sets represented by positive English-language stock in your Collector directory, including copies and distinct printings. Use a set code with get_set_completion to see missing targets."),
      inputSchema: { afterSet: z.string().max(200).optional(), limit: paging.limit },
    },
    (input) => run(false, async (tx, user) => {
      const sets = await readOwnedCollectorSets(tx, player(user));
      const index = input.afterSet === undefined ? 0 : sets.findIndex(set => set.setCode === input.afterSet) + 1;
      if (input.afterSet !== undefined && !index) throw new MemberInputError("The set directory changed. Start again from the first page.");
      const rows = sets.slice(index, index + input.limit);
      return { totalSets: sets.length, rows, nextAfterSet: index + rows.length < sets.length ? rows[rows.length - 1].setCode : null };
    }),
  );
  server.registerTool(
    "get_set_completion",
    {
      ...tool(
        "See owned and missing cards for a set using the collector page's catalog, English printings and finish rules.",
      ),
      inputSchema: {
        ...setRequest,
        page: z.number().int().positive().default(1),
        missingOnly: z.boolean().default(false),
      },
    },
    (input) =>
      withSetCatalog(false, input.set, async (tx, user, catalog) => {
        const { preferredPriceProvider } = await tx.user.findUniqueOrThrow({
          where: { id: user.id }, select: { preferredPriceProvider: true },
        });
        const detail = await readCollectorDetail(tx, player(user), input.set, catalog.cards, input, preferredPriceProvider);
        return { set: input.set, checkedAt: catalog.checkedAt, ...detail };
      }),
  );
  server.registerTool(
    "wish_for_missing_set_cards",
    {
      ...tool(
        "Add one missing collector target or all missing targets in the selected set to your set completion wishlist. Existing wishes keep their preferences.",
        true,
        false,
        true,
      ),
      inputSchema: {
        ...setRequest,
        selection: z.discriminatedUnion("scope", [
          z.object({ scope: z.literal("one"), targetId: id }),
          z.object({ scope: z.literal("all") }),
        ]),
      },
    },
    (input) =>
      withSetCatalog(true, input.set, (tx, user, catalog) =>
        saveCollectorWishes(
          tx,
          { userId: user.id, playerId: player(user) },
          input.set,
          catalog.cards,
          input.mode,
          input.selection,
        ),
      ),
  );
  server.registerTool(
    "list_league_rounds",
    {
      ...tool(
        "List rounds in month order for an active membership, including rounds without games. Use a returned id as roundId for games or standings. Continue with nextAfterMonth as afterMonth.",
      ),
      inputSchema: {
        leagueId: id,
        afterMonth: z.number().int().optional(),
        limit: paging.limit,
      },
    },
    (input) =>
      run(false, async (tx, user) => {
        const where = {
          leagueId: input.leagueId,
          league: { members: { some: { userId: user.id, active: true } } },
        };
        const rows = await tx.commanderLeagueRound.findMany({
          where: {
            ...where,
            monthNumber: input.afterMonth === undefined ? undefined : { gt: input.afterMonth },
          },
          orderBy: { monthNumber: "asc" },
          take: input.limit + 1,
          select: {
            id: true, name: true, monthNumber: true, startDate: true, endDate: true,
            setCode: true, packsPerPlayer: true, prizePacks: true, tradeLimit: true,
            boxes: { orderBy: { position: "asc" }, select: { product: true, boxes: true, packsPerBox: true, packsPerPlayer: true, leftoverToPrizes: true } },
            _count: { select: { games: { where: { leagueId: input.leagueId, status: "COMPLETED" } } } },
          },
        });
        return {
          total: await tx.commanderLeagueRound.count({ where }),
          rows: rows.slice(0, input.limit).map(({ _count, ...round }) => ({
            ...round,
            completedGames: _count.games,
          })),
          nextAfterMonth: rows.length > input.limit ? rows[input.limit - 1].monthNumber : null,
        };
      }),
  );
  server.registerTool(
    "list_league_games",
    {
      ...tool(
        "Find games across all statuses, participants, results and points. Use list_league_rounds for a roundId. Total covers every matching page.",
      ),
      inputSchema: { leagueId: id, roundId: id.optional(), ...paging },
    },
    (input) =>
      run(false, async (tx, user) => {
        const where = {
          leagueId: input.leagueId,
          roundId: input.roundId,
          league: { members: { some: { userId: user.id, active: true } } },
          round: { leagueId: input.leagueId },
        };
        const rows = await tx.commanderLeagueGame.findMany({
          where: { ...where, ...after(input) },
          select: {
            id: true,
            status: true,
            playedAt: true,
            round: { select: { id: true, name: true } },
            participants: {
              orderBy: { id: "asc" },
              select: {
                member: {
                  select: { user: { select: { displayName: true } } },
                },
                result: true,
                finishPosition: true,
                pointsAwarded: true,
              },
            },
          },
          ...pageArgs(input),
        });
        return { ...page(rows, input), total: await tx.commanderLeagueGame.count({ where }) };
      }),
  );
  server.registerTool(
    "get_import_progress",
    {
      ...tool("Compare reported and stored row totals for one of your imports, grouped by current status. Latest resolution counters cover that pass only. Use list_import_rows for row messages."),
      inputSchema: { batchId: id },
    },
    input => run(false, (tx, user) => memberImportProgress(tx, player(user), input.batchId)),
  );
  server.registerTool(
    "list_import_rows",
    {
      ...tool(
        "Read row status, messages and matched printings for your import batch.",
      ),
      inputSchema: { batchId: id, status: name.optional(), ...paging },
    },
    (input) =>
      run(false, async (tx, user) =>
        page(
          await tx.importBatchItem.findMany({
            where: {
              ...after(input),
              importBatchId: input.batchId,
              importBatch: { selectedPlayerId: player(user) },
              status: input.status,
            },
            select: {
              id: true,
              rowNumber: true,
              status: true,
              message: true,
              cardPrinting: { select: card },
            },
            ...pageArgs(input),
          }),
          input,
        ),
      ),
  );
  server.registerTool(
    "search_catalog",
    {
      ...tool(
        "Search paper printings by any combination of name, set, collector number, card type or Oracle ID. Follow nextAfterId for all results. Match printing IDs to inventory and deck rows.",
      ),
      inputSchema: {
        name: name.optional(),
        typeLine: name.optional(),
        oracleId: id.optional(),
        setCode: z.string().max(12).optional(),
        collectorNumber: z.string().max(32).optional(),
        ...paging,
      },
    },
    (input) =>
      run(false, async (tx) =>
        page(
          await tx.card.findMany({
            where: {
              ...after(input),
              name: { contains: input.name, mode: "insensitive" },
              OR: [{ digital: false }, { digital: null }],
              setCode: { equals: input.setCode, mode: "insensitive" },
              typeLine: { contains: input.typeLine, mode: "insensitive" },
              oracleId: input.oracleId,
              collectorNumber: input.collectorNumber,
            },
            select: {
              ...card,
              oracleId: true,
              typeLine: true,
              manaCost: true,
              oracleText: true,
            },
            ...pageArgs(input),
          }),
          input,
        ),
      ),
  );

  server.registerTool(
    "search_available_cards",
    {
      ...tool("Search your physical paper cards by face, rules, cost, format, printing, recent receipts and storage. Compare total, reserved, committed and usable copies. Continue with nextOffset."),
      inputSchema: availableCardsInput.shape,
    },
    input => run(false, (tx, user) => searchAvailableCards(tx, user, input)),
  );
  server.registerTool(
    "find_proxy_replacements",
    {
      ...tool("Allocate real copies to your explicit proxies once in priority order. Review exact printing, alternatives and physical route. Use find_functional_alternatives for different cards if available. This plan reserves nothing."),
      inputSchema: proxyReplacementsInput.shape,
    },
    input => run(false, (tx, user) => findProxyReplacements(tx, user, input, readDeckProxies)),
  );
  server.registerTool(
    "find_unused_cards",
    {
      ...tool("Read idle copies, including competing needs. Set spareOnly to see surplus after deck demand."),
      inputSchema: unusedCardsInput.shape,
    },
    input => run(false, (tx, user) => findUnusedCards(tx, user, input, readDeckProxies)),
  );
  server.registerTool(
    "get_cross_deck_demand",
    {
      ...tool("Compare missing copies across your decks. Model releasing a deck with releaseDeckId. This does not dismantle a deck."),
      inputSchema: crossDeckDemandInput.shape,
    },
    input => run(false, (tx, user) => getCrossDeckDemand(tx, user, input, readDeckProxies)),
  );
  server.registerTool(
    "find_purchase_priorities",
    {
      ...tool("Rank purchases for your selected decks in deckIds priority order after sharing free stock. Report missing or stale prices separately."),
      inputSchema: purchasePrioritiesInput.shape,
    },
    input => run(false, (tx, user) => findPurchasePriorities(tx, user, input)),
  );
  server.registerTool(
    "get_deck_acquisition_cost",
    {
      ...tool("Estimate remaining costs in USD for deckIds in priority order. Distinguish quoted subtotals from unknown prices, shipping and taxes."),
      inputSchema: acquisitionCostInput.shape,
    },
    input => run(false, (tx, user) => getDeckAcquisitionCost(tx, user, input)),
  );
  server.registerTool(
    "find_trade_opportunities",
    {
      ...tool("Look for mutually useful matches using public stock and shared wishes. Treat each pair as an alternative. Recheck via propose_trade preview before any offer."),
      inputSchema: tradeOpportunitiesInput.shape,
    },
    input => run(false, (tx, user) => findTradeOpportunities(tx, user, input)),
  );
  server.registerTool(
    "search_inventory",
    {
      ...tool(
        "Search your collection or publicly shared stock. Returns stack IDs, printing, quantity, location and section. Totals cover every matching stack across pages.",
      ),
      inputSchema: { ...inventoryQuery.shape, ...paging },
    },
    (input) =>
      run(false, async (tx, user) => {
        const where = inventoryQueryWhere(input, input.scope === "mine" ? player(user) : undefined);
        const [totals, rows] = await Promise.all([
          tx.inventoryItem.aggregate({
            where,
            _sum: { quantity: true },
            _count: true,
          }),
          tx.inventoryItem.findMany({
            where: { AND: [where, after(input)] },
            select: {
              id: true,
              card: { select: card },
              currentOwner: { select: { id: true, displayName: true } },
              quantity: true,
              foilStatus: true,
              language: true,
              condition: true,
              locationId: true,
              locationSection: true,
              location: { select: { name: true } },
            },
            ...pageArgs(input),
          }),
        ]);
        return {
          totalCopies: totals._sum.quantity ?? 0,
          totalStacks: totals._count,
          ...page(rows, input),
        };
      }),
  );
  server.registerTool(
    "list_stack_history",
    {
      ...tool("Read recorded changes to a positive stack you own. Use an inventoryItemId from search_inventory and nextAfterId for older pages. Missing values do not imply zero. No public or admin lookup."),
      inputSchema: { inventoryItemId: id, ...paging },
    },
    input => run(false, (tx, user) => stackHistory(tx, player(user), input)),
  );
  server.registerTool(
    "summarize_inventory",
    {
      ...tool(
        "Compare recorded inventory copy and stack counts by printing, location, section, finish, condition or language. " +
        "Combine filters and groupings. Totals cover all matches. Groups with the most copies come first. " +
        "Follow nextOffset for more groups. Counts include reserved copies. Check availability separately before moving or trading stock.",
      ),
      inputSchema: summaryInput.shape,
    },
    input => run(false, (tx, user) =>
      summarizeInventory(tx, input, input.scope === "mine" ? player(user) : undefined)),
  );
  server.registerTool(
    "list_locations",
    {
      ...tool("Browse your storage hierarchy by name or parent ID."),
      inputSchema: {
        name: name.optional(),
        parentId: id.optional(),
        ...paging,
      },
    },
    (input) =>
      run(false, async (tx, user) =>
        page(
          await tx.inventoryLocation.findMany({
            where: {
              ...after(input),
              ownerPlayerId: player(user),
              name: { contains: input.name, mode: "insensitive" },
              parentLocationId: input.parentId,
            },
            select: {
              id: true,
              name: true,
              parentLocationId: true,
              active: true,
              kind: true,
              type: true,
              isBulk: true,
              description: true,
            },
            ...pageArgs(input),
          }),
          input,
        ),
      ),
  );
  server.registerTool(
    "simulate_deck",
    { ...tool("Run seeded trials for an owned deck or version. Report assumptions, unknowns, completed trials and uncertainty. This models opening hands, mana and line access only. Use save_simulation in a confirmed member change to keep a private summary."),
      inputSchema: simulateDeckInput.shape },
    (input, extra) => run(false, (tx, user) => simulateDeck(tx, user.id, input, extra.signal)),
  );
  server.registerTool(
    "compare_simulations",
    { ...tool("Compare two versions or an edited plan under one seed and scenario. Keep modeled differences separate from recorded results."),
      inputSchema: compareSimulationsInput.shape },
    (input, extra) => run(false, (tx, user) => compareSimulations(tx, user.id, input, extra.signal)),
  );
  server.registerTool(
    "get_playtest_history",
    { ...tool("Read your private saved simulations. Check the model and source versions when comparing runs."),
      inputSchema: playtestHistoryInput.shape },
    input => run(false, (tx, user) => getPlaytestHistory(tx, user.id, input)),
  );
  server.registerTool(
    "get_deck_performance",
    { ...tool("Review observed games tied to your saved deck versions. Use record_game_result in a member change to preview a private entry or correction. Never use playtest data to award league points."),
      inputSchema: deckPerformanceInput.shape },
    input => run(false, (tx, user) => getDeckPerformance(tx, user.id, input)),
  );
  server.registerTool(
    "get_matchup_statistics",
    { ...tool("Compare real matchup outcomes across your deck versions. Show sample sizes, exclusions and uncertainty."),
      inputSchema: matchupStatisticsInput.shape },
    input => run(false, (tx, user) => getMatchupStatistics(tx, user.id, input)),
  );
  server.registerTool(
    "sample_deck_hand",
    { ...tool("Deal a simulated opening hand for an owned or public deck. Reuse its seed and revision to reproduce it, mulligan, keep with bottomInstanceIds (empty to keep the first seven), or draw additional cards. Sideboards and commanders stay outside the library."), inputSchema: sampleHandInput.shape },
    input => run(false, async (tx, user) => {
      const deck = await loadVisibleDeckSnapshot(input.deckId, user, false, tx);
      if (!deck) throw new MemberInputError("Deck unavailable.");
      return { deckId: deck.id, name: deck.name, ...sampleDeckHand(deck.cards, input) };
    }),
  );
  server.registerTool(
    "get_opening_hand_odds",
    { ...tool("Calculate the chance of at least a chosen number of land-capable copies or selected deck row IDs in an opening hand before mulligans. Probabilities run from 0 to 1. Unknown card types produce lower and upper bounds."), inputSchema: openingOddsInput.shape },
    input => run(false, async (tx, user) => {
      const deck = await loadVisibleDeckSnapshot(input.deckId, user, false, tx);
      if (!deck) throw new MemberInputError("Deck unavailable.");
      return { deckId: deck.id, name: deck.name, ...openingHandOdds(deck.cards, input) };
    }),
  );
  server.registerTool(
    "read_deck_plan",
    { ...tool("Inspect an owned deck, compare saved versions or resolve a decklist before importing. Use edit_deck_plan in preview_member_change for an import, edit, save, clone or restore. Wait for explicit confirmation before applying it."),
      inputSchema: deckPlanRead.shape },
    input => run(false, (tx, user) => readDeckPlan(tx, user.id, input)),
  );
  server.registerTool(
    "get_deck_preferences",
    { ...tool("Read private goals and target bracket. Treat budget, owned-only, proxy policy, exclusions and row locks as constraints. Preview set_deck_preferences with a patch, including lockedRowIds for protected rows. Arrays replace the selected list."),
      inputSchema: {deckId: id} },
    input => run(false, (tx, user) => readDeckSettings(tx, user.id, input.deckId)),
  );
  server.registerTool(
    "list_deck_proxies",
    { ...tool("Read planned, committed, proxied and still empty slots for a deck you own. Use set_deck_proxy in preview_member_change for exact counts. Leave the real-copy need intact."),
      inputSchema: proxyQuery.shape },
    input => run(false, (tx, user) => listDeckProxies(tx, user.id, input)),
  );
  server.registerTool(
    "list_deck_folders",
    {
      ...tool("Browse your own Deck Library folders and count their direct child folders and decks. Set parentId to null for the root, pass an ID for its children, or omit it to search across your library. Follow nextAfterId."),
      inputSchema: { parentId: id.nullable().optional(), name: name.optional(), ...paging },
    },
    (input) => run(false, async (tx, user) => {
      const own = { ownerUserId: user.id };
      const rows = await tx.deckFolder.findMany({
        where: { ...own, ...after(input), parentId: input.parentId, name: { contains: input.name, mode: "insensitive" } },
        select: { id: true, parentId: true, name: true, sortOrder: true,
          _count: { select: { decks: { where: own }, children: { where: own } } } },
        ...pageArgs(input),
      });
      return page(rows.map(({ _count, ...folder }) => ({
        ...folder, directDeckCount: _count.decks, childFolderCount: _count.children,
      })), input);
    }),
  );
  server.registerTool(
    "list_decks",
    {
      ...tool("Find your own or published decks by name, format, exact tag and bracket. Set tag or bracket to null to find decks without one. For your own library you can also filter by folderId or use null for unfiled decks. Follow nextAfterId."),
      inputSchema: {
        scope: z.enum(["mine", "public"]).default("mine"),
        name: name.optional(),
        format: z.nativeEnum(DeckFormat).optional(),
        bracket: z.number().int().min(1).max(5).nullable().optional(),
        tag: z.string().trim().min(1).max(MAX_DECK_TAG_LENGTH).nullable().optional(),
        folderId: id.nullable().optional(),
        ...paging,
      },
    },
    (input) => run(false, async (tx, user) => {
      const mine = input.scope === "mine";
      if (!mine && input.folderId !== undefined) throw new MemberInputError("Choose your own library to filter by folder.");
      let tags: Prisma.DeckWhereInput["tags"];
      if (input.tag === null) tags = { none: {} };
      else if (input.tag !== undefined) tags = { some: { tag: { normalizedName: normalizeDeckTagName(input.tag) } } };
      const rows = await tx.deck.findMany({
        where: {
          AND: [mine ? { ownerUserId: user.id, mainDeckId: null } : publicDeckWhere(), {
            ...after(input),
            name: { contains: input.name, mode: "insensitive" },
            format: input.format,
            bracket: input.bracket,
            folderId: input.folderId,
            tags,
          }],
        },
        select: { id: true, name: true, format: true, description: true, bracket: true, folderId: mine,
          tags: { select: { tag: { select: { name: true } } }, orderBy: { tag: { name: "asc" } } } },
        ...pageArgs(input),
      });
      return page(rows.map(({ tags, ...deck }) => ({ ...deck, tags: tags.map(({ tag }) => tag.name) })), input);
    }),
  );
  server.registerTool(
    "list_deck_variants",
    {
      ...tool("List private editable versions under an ordinary Main deck you own. Use Main's id from list_decks. These are separate from saved snapshots for game history."),
      inputSchema: { mainDeckId: id, ...paging },
    },
    input => run(false, async (tx, user) => {
      const deck = await tx.deck.findFirst({
        where: personalMainWhere(user.id, input.mainDeckId),
        select: { id: true, name: true, versions: {
          where: { ownerUserId: user.id, visibility: "PRIVATE", ...after(input) },
          select: { id: true, name: true, createdAt: true },
          ...pageArgs(input),
        } },
      });
      if (!deck) throw new MemberInputError("Choose an ordinary Main deck you own.");
      const { versions: rows, ...main } = deck;
      return { main, ...page(rows, input) };
    }),
  );
  server.registerTool(
    "compare_deck_variant",
    {
      ...tool("Compare a private editable variant with Main using the site's list and physical stock plan. Use variantId from list_deck_variants. Follow nextOffset. Never add planned moves to list changes. Does not edit or move copies."),
      inputSchema: {
        mainDeckId: id, variantId: id, offset: z.number().int().min(0).max(2147483647).default(0),
        limit: z.number().int().min(1).max(50).default(30),
      },
    },
    input => run(false, (tx, user) => compareVariant(tx, user.id, input), 30000),
  );
  server.registerTool(
    "list_deck_cards",
    {
      ...tool(
        "Read your deck or a published deck. Include card details for rules text, faces, types, mana and color identity. Unresolved rows have no catalog card. Follow nextAfterId for the whole deck.",
      ),
      inputSchema: {
        deckId: id, cardName: name.optional(),
        includeCardDetails: z.boolean().default(false), ...paging,
      },
    },
    (input) =>
      run(false, async (tx, user) =>
        page(
          await tx.deckCard.findMany({
            where: {
              ...after(input),
              deckId: input.deckId,
              deck: { OR: [{ ownerUserId: user.id }, publicDeckWhere()] },
              cardName: { contains: input.cardName, mode: "insensitive" },
            },
            select: {
              id: true,
              cardId: true,
              cardName: true,
              section: true,
              quantity: true,
              isCommander: true,
              ...(input.includeCardDetails ? { card: { select: {
                ...card, oracleId: true, typeLine: true, oracleText: true, cardFaces: true,
                manaCost: true, manaValue: true, producedMana: true, colorIdentity: true, keywords: true,
              } } } : {}),
            },
            ...pageArgs(input),
          }),
          input,
        ),
      ),
  );
  server.registerTool(
    "get_deck_analysis_context",
    {
      ...tool("Read deck revision, commander, mana and evidence for roles. Use known goals and distinguish incomplete information."),
      inputSchema: deckAnalysisContextInput.shape,
    },
    input => run(false, (tx, user) => getDeckAnalysisContext(tx, user, input)),
  );
  server.registerTool(
    "get_deck_roles",
    {
      ...tool("Inspect overlapping functional groups and card-level evidence. Keep inferred roles and user corrections distinct."),
      inputSchema: deckRolesInput.shape,
    },
    input => run(false, (tx, user) => getDeckRoles(tx, user, input)),
  );
  server.registerTool(
    "get_deck_legality",
    {
      ...tool("Check the current list or proposed variant. Separate format and pool restrictions from bracket guidance and possible interactions. Identify missing rules data."),
      inputSchema: deckLegalityInput.shape,
    },
    input => run(false, (tx, user) => getDeckLegality(tx, user, input)),
  );
  server.registerTool(
    "find_functional_alternatives",
    {
      ...tool("Find substitutes for an expensive or proxied card in your deck with evidence, tradeoffs and availability. These are different cards, never exact replacements."),
      inputSchema: functionalAlternativesInput.shape,
    },
    input => run(false, (tx, user) => findFunctionalAlternatives(tx, user, input)),
  );
  server.registerTool(
    "find_synergy_candidates",
    {
      ...tool("Find supported interactions for an owned deck and show their setup, limitations and strategy constraints."),
      inputSchema: synergyCandidatesInput.shape,
    },
    input => run(false, (tx, user) => findSynergyCandidates(tx, user, input)),
  );
  server.registerTool(
    "find_upgrade_candidates",
    {
      ...tool("Compare paired cuts and additions for one deck. Preserve favorites, review legality and ask before previewing any edit."),
      inputSchema: upgradeCandidatesInput.shape,
    },
    input => run(false, (tx, user) => findUpgradeCandidates(tx, user, input)),
  );
  server.registerTool(
    "find_recent_upgrades",
    {
      ...tool("Identify improvements and proxy replacements from recent stock across your decks. A recommendation does not commit cards."),
      inputSchema: recentUpgradesInput.shape,
    },
    input => run(false, (tx, user) => findRecentUpgrades(tx, user, input, readBuildProxies, readBuildSettings)),
  );
  server.registerTool(
    "plan_deck_from_pool",
    {
      ...tool("Draft from available personal or bulk stock under stated constraints. Review missing requirements and the pull plan before any separate import."),
      inputSchema: buildFromPoolInput.shape,
    },
    input => run(false, (tx, user) => planDeckFromPool(tx, user, input)),
  );
  server.registerTool(
    "analyze_deck_mana",
    {
      ...tool("Analyze the full mana curve and colored spell demand versus land sources in your deck or a published deck. Includes mainboard and optionally commanders. Report unresolved quantities and lands without production data when interpreting results. Use list_deck_cards with includeCardDetails for individual contributors."),
      inputSchema: { deckId: id, includeCommanders: z.boolean().default(true) },
    },
    (input) => run(false, async (tx, user) => {
      const deck = await loadVisibleDeckSnapshot(input.deckId, user, false, tx);
      if (!deck) throw new MemberInputError("Deck unavailable.");
      const { buckets, ...curve } = analyzeManaCurve(deck.cards, input.includeCommanders);
      const { colors, ...production } = analyzeManaProduction(deck.cards, input.includeCommanders);
      return {
        deckId: deck.id, name: deck.name, includeCommanders: input.includeCommanders,
        curve: { ...curve, buckets: buckets.map(({ cards: _cards, ...bucket }) => bucket) },
        production: { ...production, colors: colors.map(({ spells: _spells, lands: _lands, ...color }) => color) },
      };
    }),
  );
  server.registerTool(
    "export_decklist",
    { ...tool("Export an owned or published deck in the site's importable text format, including sections and known printings. The download always contains the complete deck. For large exports, share the download link."), inputSchema: { deckId: id } },
    ({ deckId }) => run(false, async (tx, user) => {
      const inlineRowLimit = 500;
      const deck = await tx.deck.findFirst({
        where: { id: deckId, OR: [{ ownerUserId: user.id }, publicDeckWhere()] },
        select: { name: true, cards: { where: { quantity: { gt: 0 } }, select: deckExportCardSelect, take: inlineRowLimit + 1 } },
      });
      if (!deck) throw new MemberInputError("This deck is unavailable.");
      const text = deck.cards.length <= inlineRowLimit ? formatDecklistText(deck.cards) : null;
      return {
        filename: decklistFilename(deck.name),
        downloadUrl: connectorOrigin() + "/api/decks/" + encodeURIComponent(deckId) + "/export",
        text: text !== null && Buffer.byteLength(text, "utf8") <= 24_000 ? text : null,
      };
    }),
  );
  server.registerTool(
    "get_deck_label_context",
    {
      ...tool("Read the current bracket, tags, decklist revision and installed bracket rules for an ordinary deck you own. Game Changers include their sections. Use list_deck_cards for the full list. Explain your recommendation and ask about play intent when needed. Use sourceRevision to preview tag and bracket changes with organize_decks."),
      inputSchema: { deckId: id },
    },
    ({ deckId }) => run(false, (tx, user) => deckLabelContext(tx, user.id, deckId)),
  );
  server.registerTool(
    "list_manual_wishes",
    {
      ...tool(
        "Look up exact printings and quantities on your manual wishlist.",
      ),
      inputSchema: { cardName: name.optional(), ...paging },
    },
    (input) =>
      run(false, async (tx, user) =>
        page(
          await tx.wishlistItem.findMany({
            where: {
              ...after(input),
              ownerUserId: user.id,
              card: { name: { contains: input.cardName, mode: "insensitive" } },
            },
            select: {
              id: true,
              quantity: true,
              priority: true,
              notes: true,
              desiredFinish: true,
              desiredCondition: true,
              desiredLanguage: true,
              card: { select: card },
            },
            ...pageArgs(input),
          }),
          input,
        ),
      ),
  );
  server.registerTool(
    "search_trade_history",
    {
      ...tool("Search your completed, declined and cancelled trades by ID, message or partner name. Exact total and newest proposals first. Pass nextBefore as before to continue."),
      inputSchema: historyInput,
    },
    input => run(false, (tx, user) => memberTradeHistory(tx, player(user), input)),
  );
  server.registerTool(
    "list_trade_returns",
    {
      ...tool("Plan where to put back your cards still in Trade outgoing after a declined or cancelled trade. Follow nextAfterId. Suggestions use current capacity. Nothing is moved or reserved. Use the site's trade pull page to put cards back."),
      inputSchema: paging,
    },
    input => run(false, async (tx, user) => {
      const { ended } = await readTradeHolding(tx, player(user));
      const start = input.afterId ? ended.findIndex(row => row.id === input.afterId) + 1 : 0;
      if (input.afterId && !start) throw new MemberInputError("Refresh your return plan from the first page.");
      return {
        ...page(ended.slice(start, start + input.limit + 1), input),
        totalLines: ended.length,
        totalCopies: ended.reduce((sum, row) => sum + row.quantity, 0),
      };
    }),
  );
  server.registerTool(
    "list_trade_events",
    {
      ...tool("Read recorded events for one of your active or past trades, oldest first. Pass nextAfter as after. A missing actor or event is not proof of who acted."),
      inputSchema: eventsInput,
    },
    input => run(false, (tx, user) => memberTradeEvents(tx, player(user), input)),
  );
  server.registerTool(
    "list_trades",
    {
      ...tool(
        "Read trades you proposed or received, including status, counterparties and exchange dates.",
      ),
      inputSchema: { status: z.nativeEnum(TradeStatus).optional(), ...paging },
    },
    (input) =>
      run(false, async (tx, user) =>
        page(
          await tx.trade.findMany({
            where: {
              ...after(input),
              status: input.status,
              OR: [
                { proposerPlayerId: player(user) },
                { receiverPlayerId: player(user) },
              ],
            },
            select: {
              id: true,
              status: true,
              proposerPlayer: { select: { displayName: true } },
              receiverPlayer: { select: { displayName: true } },
              message: true,
              proposedAt: true,
              acceptedAt: true,
              completedAt: true,
            },
            ...pageArgs(input),
          }),
          input,
        ),
      ),
  );
  server.registerTool(
    "get_trade_wishlist_context",
    {
      ...tool(
        "Which partners have the card I want? Shows your matching wishes, remaining quantities, active offers, accepted exchanges and alternative partners.",
      ),
      inputSchema: { cardName: name, ...paging },
    },
    (input) =>
      run(false, async (tx, user) => {
        const wishes = await tx.tradeWishlistItem.findMany({
          where: {
            ownerUserId: user.id,
            status: "OPEN",
            card: { name: { equals: input.cardName, mode: "insensitive" } },
          },
          select: wishSelect,
          orderBy: { id: "asc" },
        });
        const ownership = await readWishlistOwnership(tx, user.playerId, wishes.map(wish => wish.cardId));
        const context = tradeWishlistContext(
          wishes,
          await readActiveTransfers(tx, player(user)),
          user.id,
          user.playerId,
        );
        return page(
          wishes
            .filter((wish) => !input.afterId || wish.id > input.afterId)
            .map((wish) => ({
              id: wish.id,
              cardId: wish.cardId,
              cardName: wish.card.name,
              partner: wish.targetOwnerPlayer.displayName,
              requested: wish.quantity,
              ownershipWarning: ownership.get(wish.cardId),
              ...context.forWish(wish),
            })),
          input,
        );
      }),
  );
  server.registerTool(
    "list_wishlist_matches",
    {
      ...tool(
        "Match my wishes against other members' public stock (want), or my available stock against shared wishes and direct requests (have). Excludes deck and reserved copies. Rows can refer to the same copies across requesters or reasons. Do not sum them as separate stock.",
      ),
      inputSchema: {
        direction: z.enum(["want", "have"]).default("want"),
        cardName: name.optional(),
        offset: z.number().int().nonnegative().default(0),
        limit: paging.limit,
      },
    },
    ({ direction, cardName, offset, limit }) =>
      run(false, async (tx, user) => {
        const matches = filterNamedRows(await readWishlistMatches(tx, user.id, direction), cardName ?? "");
        return {
          direction,
          totalMatches: matches.length,
          nextOffset: offset + limit < matches.length ? offset + limit : null,
          rows: matches.slice(offset, offset + limit).map(({ trade: _trade, ...row }) => row),
        };
      }),
  );
  server.registerTool(
    "get_wishlist_needs",
    {
      ...tool(
        "Calculate manual and deck wishlist needs using the site's ownership and availability rules. Totals apply to the selected wishlist reason.",
      ),
      inputSchema: {
        reason: z.enum(["combined", "manual", "decks"]).default("combined"),
        cardName: name.optional(),
        offset: z.number().int().nonnegative().default(0),
        limit: paging.limit,
      },
    },
    (input) =>
      run(false, async (tx, user) => {
        const view = await getWishlistView(
          tx,
          user.id,
          user.playerId,
          input.reason,
        );
        const matches = view.groups.filter(
          (group) =>
            !input.cardName ||
            group.card.name
              .toLowerCase()
              .includes(input.cardName.toLowerCase()),
        );
        return {
          summary: view.summary,
          totalMatches: matches.length,
          nextOffset:
            input.offset + input.limit < matches.length
              ? input.offset + input.limit
              : null,
          rows: matches
            .slice(input.offset, input.offset + input.limit)
            .map((group) => ({
              name: group.card.name,
              cardId: group.card.id,
              manual: group.manualQuantity,
              deck: group.deckQuantity,
              needed: group.needQuantity,
              ready: group.readyQuantity,
              toAcquire: group.getQuantity,
            })),
        };
      }),
  );
  server.registerTool(
    "get_trade",
    {
      ...tool(
        "Inspect a trade you participate in, including both partners, offered and requested printings, quantities, whole decks and current status.",
      ),
      inputSchema: { tradeId: id },
    },
    (input) => run(false, (tx, user) => tradeDetails(tx, user, input.tradeId)),
  );
  server.registerTool(
    "list_leagues",
    {
      ...tool("Read Commander leagues in which you are an active member."),
      inputSchema: paging,
    },
    (input) =>
      run(false, async (tx, user) =>
        page(
          await tx.commanderLeague.findMany({
            where: {
              ...after(input),
              members: { some: { userId: user.id, active: true } },
            },
            select: {
              id: true,
              name: true,
              year: true,
              status: true,
              _count: { select: { games: true, rounds: true, members: true } },
            },
            ...pageArgs(input),
          }),
          input,
        ),
      ),
  );
  server.registerTool(
    "get_league_standings",
    {
      ...tool(
        "Calculate standings with the league scoring rules, optionally for one round.",
      ),
      inputSchema: { leagueId: id, roundId: id.optional() },
    },
    (input) =>
      run(false, async (tx, user) => {
        const league = await tx.commanderLeague.findFirstOrThrow({
          where: {
            id: input.leagueId,
            members: { some: { userId: user.id, active: true } },
          },
          select: {
            name: true,
            games: {
              where: { roundId: input.roundId, round: { leagueId: input.leagueId }, status: "COMPLETED" },
              select: {
                participants: {
                  select: {
                    memberId: true,
                    member: {
                      select: { user: { select: { displayName: true } } },
                    },
                    result: true,
                    pointsAwarded: true,
                    finishPosition: true,
                    finishGroupSize: true,
                  },
                },
              },
            },
          },
        });
        return {
          league: league.name,
          completedGames: league.games.length,
          standings: buildLeagueStandings(
            league.games.flatMap((game) =>
              game.participants.map((p) => ({
                memberId: p.memberId,
                displayName: p.member.user.displayName,
                result: p.result,
                pointsAwarded: p.pointsAwarded,
                finishPosition: p.finishPosition,
                finishGroupSize: p.finishGroupSize,
                participantCount: game.participants.length,
              })),
            ),
          ),
        };
      }),
  );
  server.registerTool(
    "get_league_game_options",
    {
      ...tool("Check your league scoring role, participants and eligible decks. Enable scoring on this connection in Settings, then preview record_league_game and wait for confirmation before recording a completed game."),
      inputSchema: {leagueId: id, roundId: id},
    },
    input => run(false, (tx, user) => leagueGameOptions(tx, user.id, input.leagueId, input.roundId)),
  );
  server.registerTool(
    "find_storage_space",
    {
      ...tool(
        "Find your active storage locations and sections, including occupancy, known capacity and pending scans. Uses your scanning or moving space preference by default.",
      ),
      inputSchema: {
        workflow: z.enum(["scan", "move"]).default("move"),
        onlyWithSpace: z.boolean().optional(),
        name: name.optional(),
        ...paging,
      },
    },
    (input) =>
      run(false, async (tx, user) => {
        const [prefs, locations] = await Promise.all([
          tx.user.findUniqueOrThrow({
            where: { id: user.id },
            select: { scanOnlyWithSpace: true, moveOnlyWithSpace: true },
          }),
          tx.inventoryLocation.findMany({
            where: {
              ...after(input),
              ownerPlayerId: player(user),
              kind: "NORMAL",
              active: true,
              systemManaged: false,
              name: { contains: input.name, mode: "insensitive" },
            },
            select: { id: true, name: true, type: true, storageLayout: true },
            ...pageArgs(input),
          }),
        ]);
        const window = page(locations, input);
        const occupied = await scannerCapacityDestinations(
          tx,
          await getStorageLocations(tx, window.rows),
        );
        const onlyWithSpace =
          input.onlyWithSpace ??
          (input.workflow === "scan"
            ? prefs.scanOnlyWithSpace
            : prefs.moveOnlyWithSpace);
        return {
          onlyWithSpace,
          nextAfterId: window.nextAfterId,
          rows: occupied
            .filter((loc) => !onlyWithSpace || scanLocationHasRoom(loc))
            .map((loc) => ({
              id: loc.id,
              name: loc.name,
              quantity: loc.quantity,
              capacity: loc.capacity,
              pending: loc.pendingQuantity ?? 0,
              remaining: scanParentRoom(loc),
              sections: loc.sections
                .filter(
                  (section) =>
                    !onlyWithSpace || scanSectionHasRoom(loc, section),
                )
                .map((section) => ({
                  ...section,
                  remaining: sectionRoom(section, scanParentRoom(loc)),
                })),
            })),
        };
      }),
  );
  server.registerTool(
    "get_collection_value",
    {
      ...tool(
        "Estimate your collection value in USD from the stored prices and your preferred provider, optionally for one location. Counts copies with missing or non-USD prices separately.",
      ),
      inputSchema: { locationId: id.optional(), cardName: name.optional() },
    },
    (input) =>
      run(false, async (tx, user) => {
        const groups = await tx.inventoryItem.groupBy({
          by: ["cardId", "foilStatus"],
          where: {
            currentOwnerId: player(user),
            quantity: { gt: 0 },
            locationId: input.locationId,
            card: { name: { contains: input.cardName, mode: "insensitive" } },
          },
          _sum: { quantity: true },
        });
        const { preferredPriceProvider } = await tx.user.findUniqueOrThrow({
          where: { id: user.id },
          select: { preferredPriceProvider: true },
        });
        let copies = 0,
          missingPriceCopies = 0,
          value = 0;
        for (let start = 0; start < groups.length; start += 500) {
          const batch = groups.slice(start, start + 500);
          const records = await tx.card.findMany({
            where: { id: { in: batch.map((group) => group.cardId) } },
            select: { id: true, prices: true },
          });
          const prices = new Map(records.map((row) => [row.id, row.prices]));
          for (const group of batch) {
            const quantity = group._sum.quantity ?? 0;
            const selected = selectPreferredCardPrice(
              undefined,
              prices.get(group.cardId),
              {
                finish: finishForFoilStatus(group.foilStatus),
                preferredProvider: preferredPriceProvider ?? undefined,
              },
            );
            const quote = usdCopyValue(selected, quantity);
            copies += quantity;
            missingPriceCopies += quote.missing;
            value += quote.value;
          }
        }
        return {
          currency: "USD",
          estimatedValue: Math.round(value * 100) / 100,
          copies,
          missingPriceCopies,
        };
      }),
  );
  server.registerTool(
    "list_members",
    {
      ...tool(
        "Find active archive members by their public player name. Use the player ID when choosing a trade partner.",
      ),
      inputSchema: { name: name.optional(), ...paging },
    },
    (input) =>
      run(false, async (tx) =>
        page(
          await tx.player.findMany({
            where: {
              ...after(input),
              active: true,
              users: { some: { isActive: true } },
              displayName: { contains: input.name, mode: "insensitive" },
            },
            select: { id: true, displayName: true },
            ...pageArgs(input),
          }),
          input,
        ),
      ),
  );
  server.registerTool(
    "list_price_digests",
    { ...tool("Find your own daily price digests, newest import date first. Follow nextBeforeDate for older digests."),
      inputSchema: { beforeDate: z.string().date().optional(), limit: z.number().int().min(1).max(100).default(25) } },
    ({ beforeDate, limit }) => run(false, async (tx, user) => {
      const matches = await tx.notification.findMany({
        where: { recipientUserId: user.id, sourceType: "pricing_digest", sourceId: { not: null, lt: beforeDate } },
        orderBy: { sourceId: "desc" }, take: limit + 1,
        select: { sourceId: true, title: true, createdAt: true },
      });
      const rows = matches.slice(0, limit).map(({ sourceId, ...item }) => ({ observedDate: sourceId, ...item }));
      return { rows, nextBeforeDate: matches.length > limit ? rows[limit - 1].observedDate : null };
    }),
  );
  server.registerTool(
    "get_price_digest",
    { ...tool("Read a dated personal price digest. Page through captured movers or retractions. Prices and owned quantities are historical. When totalMovers exceeds storedMovers, only the largest impacts were retained."),
      inputSchema: { observedDate: z.string().date(), section: z.enum(["movers", "retractions"]).default("movers"),
        offset: z.number().int().min(0).max(100).default(0), limit: z.number().int().min(1).max(50).default(25) } },
    ({ observedDate, section, offset, limit }) => run(false, async (tx, user) => {
      const digest = await readPriceDigest(tx, user.id, observedDate);
      if (!digest) throw new MemberInputError("This price digest is unavailable.");
      const { shownMovers, retractedMovers = [], ...facts } = digest.data;
      const all = section === "movers" ? shownMovers : retractedMovers;
      return { title: digest.title, ...facts, storedMovers: shownMovers.length, storedRetractions: retractedMovers.length,
        section, rows: all.slice(offset, offset + limit), nextOffset: offset + limit < all.length ? offset + limit : null };
    }),
  );
  server.registerTool(
    "get_printing_price",
    {
      ...tool(
        "Look up the archive's stored price for a printing and finish using your preferred price provider. Includes currency and provider when a quote exists.",
      ),
      inputSchema: {
        cardId: id,
        finish: z.nativeEnum(FoilStatus).default("NONFOIL"),
      },
    },
    (input) =>
      run(false, async (tx, user) => {
        const [printing, settings] = await Promise.all([
          tx.card.findUniqueOrThrow({
            where: { id: input.cardId },
            select: { ...card, prices: true },
          }),
          tx.user.findUniqueOrThrow({
            where: { id: user.id },
            select: { preferredPriceProvider: true },
          }),
        ]);
        const { prices, ...description } = printing;
        return {
          printing: description,
          finish: input.finish,
          quote: selectInventoryCardPrice(
            prices,
            input.finish,
            settings.preferredPriceProvider,
          ),
        };
      }),
  );
  server.registerTool(
    "get_public_wishlist",
    {
      ...tool(
        "Read the wishlist categories a member shares under their archive username.",
      ),
      inputSchema: {
        username: name,
        cardName: name.optional(),
        offset: z.number().int().nonnegative().default(0),
        limit: paging.limit,
      },
    },
    (input) =>
      run(false, async (tx) => {
        const view = await readPublicWishlistReferences(tx, input.username);
        if (!view) throw new MemberInputError("Public wishlist unavailable.");
        const rows = view.wishes.filter(
          (wish) =>
            !input.cardName ||
            wish.name.toLowerCase().includes(input.cardName.toLowerCase()),
        );
        return {
          username: view.username,
          categories: view.categories,
          totalMatches: rows.length,
          rows: rows.slice(input.offset, input.offset + input.limit),
          nextOffset:
            input.offset + input.limit < rows.length
              ? input.offset + input.limit
              : null,
        };
      }),
  );
  server.registerTool(
    "list_handoffs",
    {
      ...tool(
        "Review gifts and direct exchanges you gave or received. Continue with the returned next cursor.",
      ),
      inputSchema: {
        direction: z.enum(["all", "given", "received"]).default("all"),
        query: name.optional(),
        cardId: id.optional(),
        before: z.string().max(1024).optional(),
      },
    },
    (input) =>
      run(false, (tx, user) =>
        readHandoffHistory(tx, { userId: user.id, adminMode: false }, input),
      ),
  );
  server.registerTool(
    "list_card_requests",
    {
      ...tool("Read guest requests sent to your collection, with status counts and the first three requested cards. New and in-progress requests are oldest first."),
      inputSchema: { status: z.nativeEnum(CardRequestStatus).default("NEW"), page: z.number().int().min(1).max(1000000).default(1), limit: paging.limit },
    },
    (input) => run(false, async (tx, user) => {
      const counts = await cardRequestCounts(tx, user.id);
      const skip = (input.page - 1) * input.limit;
      const rows = await listCardRequests(tx, user.id, input.status, skip, input.limit);
      return { counts, rows, nextPage: skip + rows.length < counts[input.status] ? input.page + 1 : null };
    }),
  );
  server.registerTool(
    "get_card_request",
    {
      ...tool("Read a guest request sent to you, including exact printings and quantities listed now. Pass the request ID as a REQUEST source to plan_card_hunt to plan a pull."),
      inputSchema: { requestId: id },
    },
    ({ requestId }) => run(false, async (tx, user) => {
      const request = await getCardRequestDetail(tx, user, requestId);
      if (!request) throw new MemberInputError(CARD_REQUEST_STATUS_ERRORS.missing);
      return request;
    }),
  );
  server.registerTool(
    "set_card_request_status",
    {
      ...tool("Update a guest request in your inbox. Use the status you reviewed as expectedStatus. This tracks the request without moving or reserving cards.", true, false, true),
      inputSchema: { requestId: id, expectedStatus: z.nativeEnum(CardRequestStatus), status: z.nativeEnum(CardRequestStatus) },
    },
    ({ requestId, expectedStatus, status }) => run(true, async (tx, user) => {
      const result = await setCardRequestStatus(tx, user.id, requestId, status, new Date(), expectedStatus);
      if (!result.ok) throw new MemberInputError(CARD_REQUEST_STATUS_ERRORS[result.code]);
      return result;
    }),
  );
  server.registerTool(
    "plan_card_hunt",
    {
      ...tool(
        "Plan a picking route through your collection for a deck, pasted list or exact printing, using stock after reservations.",
      ),
      inputSchema: { hunt: cardHuntInput },
    },
    (input) => run(false, (tx, user) => buildCardHunt(tx, user, input.hunt)),
  );
  server.registerTool(
    "list_set_completion_wishes",
    {
      ...tool("Browse your missing set completion wishes and finish preferences. Saved wishes return if the last matching copy leaves your collection."),
      inputSchema: { setCode: name.optional(), ...paging },
    },
    (input) =>
      run(false, async (tx, user) =>
        page(
          (await listActiveCollectorWishes(tx, user.id, { setCode: input.setCode, afterId: input.afterId, byId: true, take: input.limit + 1 }))
            .map(({ id, setCode, cardName, collectorNumber, preferredFinish, allowOtherSets, allowOtherFinishes, mode }) =>
              ({ id, setCode, cardName, collectorNumber, preferredFinish, allowOtherSets, allowOtherFinishes, mode })),
          input,
        ),
      ),
  );
  server.registerTool(
    "list_imports",
    {
      ...tool("Check file import status and counts for your inventory."),
      inputSchema: paging,
    },
    (input) =>
      run(false, async (tx, user) =>
        page(
          await tx.importBatch.findMany({
            where: { ...after(input), selectedPlayerId: player(user) },
            select: {
              id: true,
              filename: true,
              status: true,
              totalRows: true,
              matchedRows: true,
              skippedRows: true,
              warningRows: true,
              errorRows: true,
              createdAt: true,
            },
            ...pageArgs(input),
          }),
          input,
        ),
      ),
  );
  server.registerTool(
    "list_notifications",
    {
      ...tool("Read your inbox or only unread notifications. Reuse the returned before value to page the same inbox or mark its unread notifications read."),
      inputSchema: { unreadOnly: z.boolean().default(false), before: z.string().datetime().optional(), ...paging },
    },
    (input) =>
      run(false, async (tx, user) => {
        const before = input.before ? inboxCutoff(input.before) : new Date();
        const rows = await tx.notification.findMany({
          where: {
            ...after(input),
            recipientUserId: user.id,
            createdAt: { lt: before },
            readAt: input.unreadOnly ? null : undefined,
          },
          select: {
            id: true,
            title: true,
            message: true,
            category: true,
            readAt: true,
            createdAt: true,
          },
          ...pageArgs(input),
        });
        const unreadCount = await tx.notification.count({
          where: { recipientUserId: user.id, readAt: null, createdAt: { lt: before } },
        });
        return { ...page(rows, input), before: before.toISOString(), unreadCount };
      }),
  );
  server.registerTool(
    "get_notification_delivery_preferences",
    {
      ...tool("Read your saved in-app, email and webhook choices for trade and Wishlist digests, plus guest card-request email. Delivery depends on configured destinations. Trade and Wishlist emails mirror notifications generated by their in-app categories."),
      inputSchema: {},
    },
    () => run(false, async (tx, user) => ({
      inApp: await getLocalNotificationPreferences(user.id, tx),
      email: await getEmailNotificationPreferences(user.id, tx),
      webhook: await getWebhookNotificationPreferences(user.id, tx),
    })),
  );
  server.registerTool(
    "set_notification_delivery_preferences",
    {
      ...tool("Change selected notification preferences for your own account on one channel. Omitted choices are preserved. Guest card-request preferences apply to email only.", true, false, true),
      inputSchema: {
        channel: z.enum(["inApp", "email", "webhook"]),
        trades: z.boolean().optional(), wishlistDigest: z.boolean().optional(), cardRequests: z.boolean().optional(),
      },
    },
    ({ channel, ...choices }) => run(true, async (tx, user) => {
      if (Object.values(choices).every(value => value === undefined))
        throw new MemberInputError("Choose at least one notification preference.");
      if (channel !== "email" && choices.cardRequests !== undefined)
        throw new MemberInputError("Card-request delivery preferences apply to email.");
      if (channel === "email") {
        await setEmailNotificationPreferences(user.id, choices, tx);
        return { channel, preferences: await getEmailNotificationPreferences(user.id, tx) };
      }
      if (channel === "webhook") {
        await setWebhookNotificationPreferences(user.id, choices, tx);
        return { channel, preferences: await getWebhookNotificationPreferences(user.id, tx) };
      }
      const before = await getLocalNotificationPreferences(user.id, tx);
      await setLocalNotificationPreferences(user.id, choices, tx);
      const after = await getLocalNotificationPreferences(user.id, tx);
      if (before.trades !== after.trades || before.wishlistDigest !== after.wishlistDigest) {
        await tx.inventoryAuditLog.create({ data: {
          changedByUserId: user.id, changeType: "account_notifications_updated", beforeJson: before, afterJson: after,
        } });
      }
      return { channel, preferences: after };
    }),
  );
  server.registerTool(
    "get_preferences",
    {
      ...tool(
        "Read your workflow defaults, appearance, price provider and public sharing settings. Individual decks and locations can override defaults. Personalized Inventory settings do not change the general public Inventory. Use Settings to change sharing.",
      ),
      inputSchema: {},
    },
    () =>
      run(false, async (tx, user) => {
        const {
          inventoryDefaultVisibility, deckDefaultVisibility, publicDisplayName,
          publicInventoryHidePricing, publicInventoryHideDecks, publicCardRequestsEnabled,
          publicWishlistCategories, ...preferences
        } = await tx.user.findUniqueOrThrow({
          where: { id: user.id },
          select: {
            displayName: true,
            defaultCardView: true,
            scanOnlyWithSpace: true,
            moveOnlyWithSpace: true,
            navigationLayout: true,
            theme: true,
            preferredPriceProvider: true,
            inventoryDefaultVisibility: true, deckDefaultVisibility: true, publicDisplayName: true,
            publicInventoryHidePricing: true, publicInventoryHideDecks: true, publicCardRequestsEnabled: true,
            publicWishlistCategories: true,
          },
        });
        return {
          ...preferences,
          sharing: {
            inventoryDefaultVisibility, deckDefaultVisibility, publicDisplayName,
            personalizedInventory: {
              hidePricing: publicInventoryHidePricing, hideDeckCopies: publicInventoryHideDecks,
              acceptCardRequests: publicCardRequestsEnabled,
            },
            publicWishlistCategories: normalizePublicWishlistCategories(publicWishlistCategories),
          },
        };
      }),
  );

  server.registerTool(
    "set_manual_wish",
    {
      ...tool(
        "Set the total desired quantity of an exact printing on your manual wishlist. Existing notes and printing preferences are preserved.",
        true,
        false,
        true,
      ),
      inputSchema: { cardId: id, quantity },
    },
    (input) =>
      run(true, (tx, user) =>
        tx.wishlistItem.upsert({
          where: {
            ownerUserId_cardId: { ownerUserId: user.id, cardId: input.cardId },
          },
          create: { ownerUserId: user.id, ...input },
          update: { quantity: input.quantity },
          select: { id: true, cardId: true, quantity: true },
        }),
      ),
  );
  server.registerTool(
    "remove_manual_wish",
    {
      ...tool(
        "Remove an exact printing from your manual wishlist.",
        true,
        true,
        true,
      ),
      inputSchema: { cardId: id },
    },
    (input) =>
      run(true, (tx, user) =>
        tx.wishlistItem.deleteMany({
          where: { ownerUserId: user.id, cardId: input.cardId },
        }),
      ),
  );
  server.registerTool(
    "mark_inbox_read",
    {
      ...tool("Mark your unread notifications from before the cutoff returned by list_notifications as read, across every page.", true, false, true),
      inputSchema: { before: z.string().datetime() },
    },
    ({ before }) => run(true, (tx, user) => markInboxReadBefore(tx, user.id, before)),
  );
  server.registerTool(
    "mark_notification_read",
    {
      ...tool(
        "Mark one of your inbox notifications as read.",
        true,
        false,
        true,
      ),
      inputSchema: { notificationId: id },
    },
    (input) =>
      run(true, (tx, user) =>
        tx.notification.updateMany({
          where: {
            id: input.notificationId,
            recipientUserId: user.id,
            readAt: null,
          },
          data: { readAt: new Date() },
        }),
      ),
  );
  server.registerTool(
    "set_workflow_defaults",
    {
      ...tool(
        "Change your default card view or whether scanning and moving search only locations with room. Supply only the settings to change.",
        true,
        false,
        true,
      ),
      inputSchema: {
        defaultCardView: z.enum(cardViews).optional(),
        scanOnlyWithSpace: z.boolean().optional(),
        moveOnlyWithSpace: z.boolean().optional(),
      },
    },
    (input) =>
      run(true, async (tx, user) => {
        if (!Object.keys(input).length)
          throw new MemberInputError("Choose at least one default.");
        const select = {
          defaultCardView: true,
          scanOnlyWithSpace: true,
          moveOnlyWithSpace: true,
        };
        const before = await tx.user.findUniqueOrThrow({
          where: { id: user.id },
          select,
        });
        const result = await tx.user.update({
          where: { id: user.id },
          data: input,
          select,
        });
        await tx.inventoryAuditLog.create({
          data: {
            changedByUserId: user.id,
            changeType: "account_defaults_updated",
            beforeJson: before,
            afterJson: result,
          },
        });
        return result;
      }),
  );
  server.registerTool(
    "create_location",
    {
      ...tool(
        "Create an ordinary storage location in your collection, optionally inside an existing parent.",
        true,
      ),
      inputSchema: { name, parentLocationId: id.optional() },
    },
    (input) =>
      run(true, async (tx, user) => {
        const created = await createLocation(tx, {
          ...input,
          ownerPlayerId: player(user),
        });
        const result = {
          id: created.id,
          name: created.name,
          parentLocationId: created.parentLocationId,
        };
        await tx.inventoryAuditLog.create({
          data: {
            changedByUserId: user.id,
            changeType: "location_created",
            beforeJson: {},
            afterJson: result,
          },
        });
        return result;
      }),
  );
  server.registerTool(
    "create_deck",
    {
      ...tool("Create a new private empty deck for the linked account.", true),
      inputSchema: { name, format: z.nativeEnum(DeckFormat).default("CASUAL") },
    },
    (input) =>
      run(true, async (tx, user) => {
        await lockDeckOwners(tx, [user.id]);
        return tx.deck.create({
          data: { ownerUserId: user.id, ...input, visibility: "PRIVATE" },
          select: { id: true, name: true, format: true, visibility: true },
        });
      }),
  );
  server.registerTool(
    "add_deck_printing",
    {
      ...tool(
        "Add a printing to the plan for one of your private ordinary decks. Supply the current row quantity (zero for a new row) to prevent accidental double adds.",
        true,
      ),
      inputSchema: {
        deckId: id,
        cardId: id,
        section: z.nativeEnum(DeckSection).default("MAINBOARD"),
        quantity,
        expectedQuantity: z.number().int().nonnegative(),
      },
    },
    (input) =>
      run(true, async (tx, user) => {
        const deck = await lockWritableDeck(tx, input.deckId, user.id);
        if (
          deck.visibility !== "PRIVATE" ||
          (await tx.commanderLeagueDeck.findUnique({
            where: { archiveDeckId: deck.id },
            select: { id: true },
          }))
        )
          throw new MemberInputError("Choose a private ordinary deck.");
        const row = await tx.deckCard.findFirst({
          where: {
            deckId: deck.id,
            cardId: input.cardId,
            section: input.section,
          },
        });
        if ((row?.quantity ?? 0) !== input.expectedQuantity)
          throw new MemberInputError(
            "The row quantity changed. Read the deck list again.",
          );
        const printing = await tx.card.findUniqueOrThrow({
          where: { id: input.cardId },
          select: { id: true, scryfallId: true, oracleId: true, name: true },
        });
        return addDeckPrinting(
          tx,
          deck.id,
          printing,
          input.section,
          input.quantity,
          null,
        );
      }),
  );
  server.registerTool(
    "rename_deck",
    {
      ...tool("Rename an ordinary deck you own.", true, false, true),
      inputSchema: { deckId: id, name },
    },
    (input) =>
      run(true, async (tx, user) => {
        await lockWritableDeck(tx, input.deckId, user.id);
        if (
          await tx.commanderLeagueDeck.findUnique({
            where: { archiveDeckId: input.deckId },
            select: { id: true },
          })
        )
          throw new MemberInputError(
            "Use the league deck workflow for this deck.",
          );
        const deck = await tx.deck.update({
          where: { id: input.deckId },
          data: { name: input.name },
          select: { id: true, name: true, visibility: true },
        });
        await syncExistingDeckLocation(tx, { ...deck, ownerUser: { playerId: user.playerId } });
        return { id: deck.id, name: deck.name };
      }),
  );
  server.registerTool(
    "add_inventory_copies",
    {
      ...tool(
        "Add physical copies of one exact printing to your location. Reuse the same requestId when retrying.",
        true,
        false,
        true,
      ),
      inputSchema: {
        requestId: z.string().uuid(),
        cardId: id,
        locationId: id,
        locationSection: z.string().max(100).optional(),
        quantity,
        foilStatus: z.nativeEnum(FoilStatus).default("NONFOIL"),
        condition: z.enum(["NM", "LP", "MP", "HP", "DMG"]).default("NM"),
        language: z.string().min(2).max(12).default("EN"),
      },
    },
    (input) =>
      run(true, async (tx, user) => {
        const { requestId, ...details } = input;
        const auditId =
          "mcp-add-" + credentialDigest(user.id + ":" + requestId);
        const reason =
          "Connector inventory add " +
          credentialDigest(JSON.stringify(details));
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${auditId}, 0))`;
        const previous = await tx.inventoryAuditLog.findUnique({
          where: { id: auditId },
          select: { inventoryItemId: true, reason: true },
        });
        if (previous) {
          if (previous.reason !== reason)
            throw new MemberInputError(
              "This request ID was used with different details.",
            );
          return {
            inventoryItemId: previous.inventoryItemId,
            quantityAdded: input.quantity,
            replay: true,
          };
        }
        const added = await addInventoryCardToLocation(tx, {
          ...details,
          ownerPlayerId: player(user),
          actingUserId: user.id,
          auditId,
          reason,
        });
        return {
          inventoryItemId: added.inventory.id,
          quantityAdded: input.quantity,
          replay: false,
        };
      }),
  );
  server.registerTool(
    "move_inventory_copies",
    {
      ...tool(
        "Move copies of your selected stack to a location or section. Supply the source quantity and location from search_inventory so a changed stack must be reviewed again.",
        true,
      ),
      inputSchema: {
        inventoryItemId: id,
        sourceQuantity: z.number().int().positive(),
        sourceLocationId: id.nullable(),
        sourceSection: z.string().max(100).nullable(),
        destinationLocationId: id,
        destinationSection: z.string().max(100).optional(),
        quantity: z.number().int().positive(),
      },
    },
    (input) =>
      run(true, (tx, user) =>
        moveInventoryStorageInTransaction(tx, {
          actorUserId: user.id,
          allowedOwnerId: player(user),
          destinationLocationId: input.destinationLocationId,
          destinationLocationSection: input.destinationSection,
          itemIds: [input.inventoryItemId],
          selectedQuantities: { [input.inventoryItemId]: input.quantity },
          expectedStacks: [
            {
              id: input.inventoryItemId,
              quantity: input.sourceQuantity,
              locationId: input.sourceLocationId,
              locationSection: input.sourceSection,
            },
          ],
        }),
      ),
  );
  server.registerTool(
    "get_price_alert_settings",
    { ...tool("Read your daily price digest settings, tracking start, last check and last sent time."), inputSchema: {} },
    () => run(false, async (tx, user) =>
      priceAlertView(await tx.pricingAlertPreference.findUnique({ where: { userId: user.id } }))),
  );
  server.registerTool(
    "set_price_alert_settings",
    { ...tool("Change your daily price digest subscription, source, finish, currency or thresholds. Send only the fields the user asks to change.", true, false, true),
      inputSchema: { changes: priceAlertPatch },
    },
    ({ changes }) => run(true, (tx, user) => {
      player(user);
      if (!Object.keys(changes).length) throw new MemberInputError("Choose at least one price alert setting.");
      return savePriceAlerts(tx, user.id, changes);
    }),
  );
  server.registerTool(
    "prepare_card_handoff",
    {
      ...tool(
        "See your eligible copies and recipients before giving cards. Use the returned request ID and stamp for the confirmed handoff.",
      ),
      inputSchema: { inventoryItemIds: z.array(id).min(1).max(100) },
    },
    (input) =>
      run(false, (tx, user) =>
        readHandoffOptions(
          tx,
          { userId: user.id, adminMode: false },
          input.inventoryItemIds,
        ),
      ),
  );
  server.registerTool(
    "get_storage_move_undo",
    { ...tool("Check your latest five-minute Inventory or Locations move notice. Preview undo_storage_move with the returned id as receiptId to check eligibility and see all returns."), inputSchema: {} },
    () => run(false, async (tx, user) => ({
      undo: user.playerId ? await latestStorageMove(tx, user.id, user.playerId) ?? null : null,
    })),
  );
  server.registerTool(
    "get_deck_folder_undo",
    { ...tool("Read your latest eligible Deck Library folder move or deletion and its undo token. Pass the token to a manage_deck_folder undo preview."), inputSchema: {} },
    () => run(false, async (tx, user) => ({ undo: await lastDeckFolderChange(tx, user.id, false) ?? null })),
  );
  server.registerTool(
    "preview_member_change",
    {
      ...tool(
        "For undo_storage_move, show every return and verify the cards are physically back before confirming. Review precise inventory attribute corrections (update_inventory_bulk), storage names or full layouts (update_location), and physical returns preserving the plan (uncommit_deck_card). Confirm a physical return with the user before recording it. Preview creating, renaming, moving, deleting or restoring your own folders and filing decks with manage_deck_folder. Preview tag and bracket changes for your own decks with organize_decks, review personal physical bulk moves, removals or handoffs with record_bulk_cleanup, or prepare a wishlist request from a member, card trade proposal, counteroffer, trade response, physical exchange, handoff, inventory deletion or deck commitment. For physical Bulk Cleanup, show each selected source, quantity and destination and confirm that the user completed the physical action before recording it. Show the exact summary to the user and ask them to confirm in this chat. Preview does not change the archive.",
      ),
      _meta: { securitySchemes: [{ type: "oauth2", scopes: writeScopes }] },
      inputSchema: { change: memberChange },
    },
    (input) =>
      run(
        true, (tx, user, grant) => previewChange(tx, user, grant, input.change),
        input.change.kind === "record_bulk_cleanup" ? 60000 : 30000,
      ),
  );
  server.registerTool(
    "confirm_member_change",
    {
      ...tool(
        "Apply an exact previously displayed preview only after the user explicitly confirms it in a subsequent chat message. If expired or changed, request and present a fresh preview. Retrying a completed confirmation returns the receipt.",
        true,
        true,
        true,
      ),
      inputSchema: { confirmationToken: z.string().min(1).max(65536) },
    },
    (input) =>
      run(true, (tx, user, grant) => confirmChange(tx, user, grant, input.confirmationToken), 60000),
  );
}
