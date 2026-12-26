"use client";

import { CardDrawer, CardLink } from "./CardLink";
import { useViewPreference } from "./AccountViewPreferences";
import { useWorkflowDefaults } from "./WorkflowDefaults";
import { defaultDeckView } from "@/lib/view-preferences";

import { confirmAction } from "./feedback/confirmAction";
import { formatMoney } from "@/lib/format-money";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { DeckQuickAdd } from "./DeckQuickAdd";
import { DeckGroupHeading, DeckStacks } from "./DeckStacks";
import { DeckTagDialog } from "./DeckTagDialog";
import { DeckHistoryDialog } from "./DeckHistoryDialog";
import { cleanCardTags } from "@/lib/card-tags";
import { deckListRevision } from "@/lib/deck-text";
import { DeckTextEditor } from "./DeckTextEditor";
import { DeckEditToast } from "./DeckEditToast";
import { DeckCardMenu, DeckRowStepper } from "./DeckCardMenu";
import { deckShortcut, isPendingRow, withDeckChange, type DeckRowChange, type QuickAddition } from "@/lib/deck-quick-add-rows";
import { DeckWorkspaceDialog } from "./DeckWorkspaceDialog";
import { DeckStorageDestination } from "./DeckStorageDestination";
import type { StorageLocation } from "@/lib/storage-sections";
import { useBrowseQuery, setBrowseParam } from "./useBrowseQuery";
import { useFormDiscardGuard } from "./useFormDiscardGuard";
import {
  deckCardTypes,
  filterDeckCards,
  readDeckCardFilters,
} from "@/lib/deck-card-browse";
import { DeckSection, FoilStatus } from "@prisma/client";
import { SubmitButton } from "@/components/feedback/SubmitButton";
import { SetSymbol } from "@/components/mtg/CardSymbols";
import { ManaCost } from "@/components/mtg/ManaCost";
import {
  bulkCommitDeckCardsToDeck,
  addRealCopyToDeck,
  movePhysicalDeckCopy,
  quickAddDeckCard,
  quickEditDeckCard,
  undoDeckEdit,
  removeDeckCard,
  updateDeckCard,
  setDeckProxyCount,
} from "@/app/decks/actions";
import { deckSectionLabel, deckTotalQuantity } from "@/lib/decks";
import { deckCommitSourceLabel } from "@/lib/deck-commit-source";
import type { DeckCardSearchResult } from "@/lib/deck-search";
import { DeckPrintingChooser } from "@/components/DeckPrintingChooser";
import type { DeckOptimizationPreview } from "@/lib/deck-optimization";
import {
  getInventoryCardImagePair,
  type InventoryCardImageFace,
} from "@/lib/inventory-card-images";
import {
  buildDeckGroups,
  cardManaValue,
  cardPriceNumber,
  ownershipStatus,
  type DeckGroupMode,
  type DeckSortMode,
  type DeckViewMode,
} from "@/lib/deck-view";
import {
  cn,
  filterButtonClass,
  filterFieldClass,
  filterInputClass,
  filterPrimaryButtonClass,
  filterSelectedClass,
  filterSelectClass,
  filterTextareaClass,
} from "@/components/filterStyles";

export type DeckReturnLocation = StorageLocation;

export type DeckEditorRow = {
  id: string;
  cardName: string;
  leaguePoolStatus?: "IN_POOL" | "OTHER_PRINTING" | "OUTSIDE_POOL";
  section: DeckSection;
  quantity: number;
  notes: string | null;
  isCommander: boolean;
  exactOwned: number;
  otherOwned: number;
  available: number;
  availableExact: number;
  availableOther: number;
  committedToThisDeck: number;
  committedToOtherDecks: number;
  commitmentMissing: number;
  commitOptions: Array<{
    inventoryItemId: string;
    revision: string;
    locationName: string;
    locationSection: string | null;
    foilStatus: FoilStatus;
    quantity: number;
    cardName: string;
    setCode: string;
    collectorNumber: string;
    matchType: "exact" | "other";
  }>;
  returnOptions: Array<{
    inventoryItemId: string;
    revision: string;
    locationName: string;
    foilStatus: FoilStatus;
    quantity: number;
    cardName: string;
    setCode: string;
    collectorNumber: string;
  }>;
  missing: number;
  isBasicLand?: boolean;
  enoughOwned: boolean;
  matchType: string;
  locationSummary: string;
  committedQuantity: number;
  proxyQuantity?: number;
  tags?: string[];
  createdAt: string;
  card: {
    id: string;
    name: string;
    manaCost: string | null;
    manaFaces: unknown;
    cardFaces: unknown;
    layout: string | null;
    typeLine: string;
    setCode: string;
    setName: string | null;
    collectorNumber: string;
    rarity: string;
    prices: unknown;
    imageUri: string | null;
    imageUris: unknown;
    manaValue: number | null;
    colorIdentity: unknown;
    colors: unknown;
    artist?: string | null;
  } | null;
};

const viewModes: Array<{ value: DeckViewMode; label: string }> = [
  { value: "stacks", label: "Card stacks" },
  { value: "compact", label: "Compact text" },
  { value: "text", label: "Detailed table" },
  { value: "grid", label: "Visual grid" },
  { value: "spoiler", label: "Visual spoiler" },
];

const groupModes: Array<{ value: DeckGroupMode; label: string }> = [
  { value: "type", label: "Type" },
  { value: "section", label: "Section" },
  { value: "tag", label: "Tag" },
  { value: "subtype", label: "Subtype" },
  { value: "mana", label: "Mana value" },
  { value: "color", label: "Color" },
  { value: "rarity", label: "Rarity" },
  { value: "set", label: "Set" },
  { value: "artist", label: "Artist" },
  { value: "owned", label: "Owned status" },
];

const sortModes: Array<{ value: DeckSortMode; label: string }> = [
  { value: "name", label: "Name" },
  { value: "mana", label: "Mana value" },
  { value: "type", label: "Type" },
  { value: "color", label: "Color" },
  { value: "price", label: "Price" },
  { value: "owned", label: "Owned status" },
  { value: "set", label: "Set" },
  { value: "added", label: "Date added" },
];

function priceLabel(prices: unknown) {
  return formatMoney(cardPriceNumber(prices));
}

function imageUri(row: DeckEditorRow) {
  return deckCardImagePair(row).front;
}

function deckCardImagePair(row: DeckEditorRow) {
  const images = row.card?.imageUris as
    | { normal?: string; small?: string; art_crop?: string }
    | null
    | undefined;
  return getInventoryCardImagePair({
    imageUri: images?.normal ?? row.card?.imageUri,
    imageSmall: images?.small,
    cardFaces: Array.isArray(row.card?.cardFaces)
      ? (row.card.cardFaces as InventoryCardImageFace[])
      : [],
  });
}

function DeckCardImageFlipper({
  row,
  className,
  onOpen,
}: {
  row: DeckEditorRow;
  className?: string;
  /** Clicking the picture opens the card drawer. */
  onOpen?: () => void;
}) {
  const [showBack, setShowBack] = useState(false);
  const { front, back } = deckCardImagePair(row);
  const canFlip = Boolean(front && back);
  const currentLabel = showBack ? "Show front face" : "Show back face";

  return (
    <div className={cn("space-y-2", className)}>
      {front ? (
        <div className="[perspective:1000px]">
          <DeckCardImageOpener row={row} onOpen={onOpen}>
          <div
            className={cn(
              "relative aspect-[488/680] w-full transition-transform duration-500 motion-reduce:transition-none",
              "[transform-style:preserve-3d]",
            )}
            style={{
              transform: showBack ? "rotateY(180deg)" : "rotateY(0deg)",
            }}
          >
            <img
              src={front}
              alt={row.cardName}
              loading="lazy"
              decoding="async"
              width={488}
              height={680}
              className="absolute inset-0 h-full w-full rounded object-cover [backface-visibility:hidden]"
            />
            {back ? (
              <img
                src={back}
                alt={`${row.cardName} back face`}
                loading="lazy"
                decoding="async"
                width={488}
                height={680}
                className="absolute inset-0 h-full w-full rounded object-cover [backface-visibility:hidden] [transform:rotateY(180deg)]"
              />
            ) : null}
          </div>
          </DeckCardImageOpener>
        </div>
      ) : (
        <div className="flex aspect-[488/680] w-full items-center justify-center rounded bg-[#0d1210] text-xs text-stone-500">
          No image
        </div>
      )}
      {canFlip ? (
        <button
          type="button"
          aria-label={currentLabel}
          className={cn(
            filterButtonClass,
            "inline-flex w-full justify-center px-2 py-1 text-xs",
          )}
          onClick={() => setShowBack((value) => !value)}
        >
          {currentLabel}
        </button>
      ) : null}
    </div>
  );
}

function DeckCardImageOpener({ row, onOpen, children }: { row: DeckEditorRow; onOpen?: () => void; children: ReactNode }) {
  if (!onOpen) return <>{children}</>;
  return <button type="button" className="block w-full" onClick={onOpen} aria-haspopup="dialog"
    aria-label={`Open details for ${row.cardName}`}>{children}</button>;
}

function ownedBadge(row: DeckEditorRow, showLocations: boolean) {
  const status = ownershipStatus(row);
  const color =
    status === "Owned exact"
      ? "border-emerald-700 bg-emerald-950/40 text-emerald-100"
      : status === "Basic land"
        ? "border-zinc-700 bg-zinc-900/70 text-zinc-100"
        : status === "Owned other printing"
          ? "border-sky-700 bg-sky-950/40 text-sky-100"
          : status === "Partial"
            ? "border-amber-700 bg-amber-950/40 text-amber-100"
            : "border-red-800 bg-red-950/30 text-red-100";
  return (
    <span
      className={`inline-flex flex-wrap gap-1 rounded border px-2 py-0.5 text-xs ${color}`}
    >
      <span>{status}</span>
      {row.isBasicLand ? (
        <span>· not wishlisted</span>
      ) : (
        <span>
          Exact {row.exactOwned}/{row.quantity}
        </span>
      )}
      {row.isBasicLand && row.committedToThisDeck ? (
        <span>· {row.committedToThisDeck} committed</span>
      ) : null}
      {!row.isBasicLand && row.otherOwned ? (
        <span>· Other {row.otherOwned}</span>
      ) : null}
      {!row.isBasicLand && row.missing ? (
        <span>· Missing {row.missing}</span>
      ) : null}
      {showLocations && row.locationSummary ? (
        <span>· {row.locationSummary}</span>
      ) : null}
    </span>
  );
}

function commitmentBadge(row: DeckEditorRow) {
  const committed = row.committedToThisDeck;
  const status = row.isBasicLand
    ? "Basic land covered"
    : row.commitmentMissing <= 0 || committed >= row.quantity
      ? "Committed"
      : committed > 0
        ? "Partially committed"
        : row.available > 0
          ? "Ready to commit"
          : "Missing";
  const color =
    status === "Committed"
      ? "border-emerald-700 bg-emerald-950/40 text-emerald-100"
      : status === "Partially committed"
        ? "border-amber-700 bg-amber-950/40 text-amber-100"
        : status === "Ready to commit"
          ? "border-sky-700 bg-sky-950/40 text-sky-100"
          : status === "Basic land covered"
            ? "border-emerald-700 bg-emerald-950/40 text-emerald-100"
            : "border-red-800 bg-red-950/30 text-red-100";

  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium",
        color,
      )}
    >
      {status}
    </span>
  );
}

function isFullyCommitted(row: DeckEditorRow) {
  return (
    Boolean(row.isBasicLand) ||
    row.commitmentMissing <= 0 ||
    row.committedToThisDeck >= row.quantity
  );
}

function ownedStatusBadge(row: DeckEditorRow) {
  const status = ownershipStatus(row);
  const color =
    status === "Owned exact"
      ? "border-emerald-700 bg-emerald-950/40 text-emerald-100"
      : status === "Basic land"
        ? "border-[#4a584d] bg-[#151c18] text-stone-100"
        : status === "Owned other printing"
          ? "border-cyan-700 bg-cyan-950/40 text-cyan-100"
          : status === "Partial"
            ? "border-amber-700 bg-amber-950/40 text-amber-100"
            : "border-red-800 bg-red-950/30 text-red-100";

  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium",
        color,
      )}
    >
      {status}
    </span>
  );
}

function listOwnershipBadge(row: DeckEditorRow, showCommitment = true) {
  return showCommitment && isFullyCommitted(row)
    ? commitmentBadge(row)
    : ownedStatusBadge(row);
}

function listCommitmentBadge(row: DeckEditorRow) {
  return isFullyCommitted(row) ? (
    <span className="text-xs text-stone-600">—</span>
  ) : (
    commitmentBadge(row)
  );
}

function listStatusBadges(row: DeckEditorRow, showCommitment = true) {
  if (!showCommitment) return ownedStatusBadge(row);
  return isFullyCommitted(row) ? (
    commitmentBadge(row)
  ) : (
    <>
      {ownedStatusBadge(row)}
      {commitmentBadge(row)}
    </>
  );
}

function InventoryBreakdown({
  row,
  showPrivateInventory,
}: {
  row: DeckEditorRow;
  showPrivateInventory: boolean;
}) {
  return (
    <section className="space-y-3 rounded border border-zinc-800 p-3">
      <div>
        <h3 className="font-semibold text-zinc-100">Inventory status</h3>
        <p className="text-sm text-zinc-400">
          Detailed ownership and location information for this deck row.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {ownedBadge(row, false)}
        {commitmentBadge(row)}
      </div>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div className="rounded border border-zinc-800 bg-zinc-900/40 p-2">
          <dt className="text-xs uppercase tracking-wide text-zinc-500">
            Exact owned
          </dt>
          <dd className="text-zinc-100">{row.exactOwned}</dd>
        </div>
        <div className="rounded border border-zinc-800 bg-zinc-900/40 p-2">
          <dt className="text-xs uppercase tracking-wide text-zinc-500">
            Other printings
          </dt>
          <dd className="text-zinc-100">{row.otherOwned}</dd>
        </div>
        <div className="rounded border border-zinc-800 bg-zinc-900/40 p-2">
          <dt className="text-xs uppercase tracking-wide text-zinc-500">
            Available to commit
          </dt>
          <dd className="text-zinc-100">{row.available}</dd>
        </div>
        <div className="rounded border border-zinc-800 bg-zinc-900/40 p-2">
          <dt className="text-xs uppercase tracking-wide text-zinc-500">
            Physically in deck
          </dt>
          <dd className="text-zinc-100">{row.committedToThisDeck}</dd>
        </div>
        {row.committedToOtherDecks > 0 ? (
          <div className="rounded border border-zinc-800 bg-zinc-900/40 p-2">
            <dt className="text-xs uppercase tracking-wide text-zinc-500">
              In other decks
            </dt>
            <dd className="text-zinc-100">{row.committedToOtherDecks}</dd>
          </div>
        ) : null}
        {row.missing > 0 ? (
          <div className="rounded border border-zinc-800 bg-zinc-900/40 p-2">
            <dt className="text-xs uppercase tracking-wide text-zinc-500">
              Missing
            </dt>
            <dd className="text-zinc-100">{row.missing}</dd>
          </div>
        ) : null}
      </dl>
      {showPrivateInventory && row.locationSummary ? (
        <div className="rounded border border-zinc-800 bg-zinc-900/40 p-2">
          <h4 className="text-xs uppercase tracking-wide text-zinc-500">
            Location summary
          </h4>
          <p className="mt-1 text-sm text-zinc-300">{row.locationSummary}</p>
        </div>
      ) : null}
    </section>
  );
}

export function DeckListEditor({
  deckId,
  rows: savedRows,
  cardLimits,
  poolPicker,
  sections,
  canEdit,
  actionControls,
  defaultGroupMode = "type",
  showPrivateInventory = false,
  showOwnership = showPrivateInventory,
  returnLocations = [],
  cardSearchEndpoint = "/api/decks/card-search",
}: {
  deckId: string;
  rows: DeckEditorRow[];
  sections: DeckSection[];
  canEdit: boolean;
  /** A League player's own cards to pick from. */
  /** Which cards fit this deck, such as "Commander legal, green". Empty when any card does. */
  cardLimits: string;
  poolPicker?: ReactNode;
  actionControls?: ReactNode;
  defaultGroupMode?: DeckGroupMode;
  showPrivateInventory?: boolean;
  showOwnership?: boolean;
  returnLocations?: DeckReturnLocation[];
  cardSearchEndpoint?: string;
}) {
  const [selectionOpen, setSelectionOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [textOpen, setTextOpen] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const touching = useRef(false);
  const [dragLabel, setDragLabel] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const toggleGroup = (label: string) => setCollapsed((current) => {
    const next = new Set(current);
    if (!next.delete(label)) next.add(label);
    return next;
  });
  const [rows, showChange] = useOptimistic(savedRows, withDeckChange);
  const [, startAdding] = useTransition();
  const [quickAdd, setQuickAdd] = useState<{ message: string; error: string; undo?: boolean }>({ message: "", error: "" });
  function addQuickly(addition: QuickAddition) {
    const label = `${addition.quantity} ${addition.option.name}`;
    setQuickAdd({ message: `Adding ${label}…`, error: "" });
    startAdding(async () => {
      showChange({ add: addition });
      let error = "";
      try {
        error = (await quickAddDeckCard({ deckId, cardId: addition.option.cardId, quantity: addition.quantity, section: addition.section })).error ?? "";
      } catch {
        error = "It may not have been added. Refresh to check.";
      }
      setQuickAdd((current) => error
        ? { message: "", error: `${label}: ${error}` }
        : { ...current, undo: true, message: `Added ${label} to ${deckSectionLabel(addition.section)}.` });
    });
  }
  const justRemoved = useRef(false);
  const keyRow = useRef("");
  function editRow(rowId: string, change: DeckRowChange) {
    const row = rows.find((item) => item.id === rowId);
    if (!row || !canEdit) return;
    const removes = change.kind === "remove" || (change.kind === "count" && row.quantity + change.by < 1);
    if (removes) {
      justRemoved.current = true;
      window.setTimeout(() => { justRemoved.current = false; }, 400);
      setMenu(null);
    }
    const done = removes ? `Removed ${row.quantity} ${row.cardName}.`
      : change.kind === "section" ? `Moved ${row.quantity} ${row.cardName} to ${deckSectionLabel(change.section)}.`
      : change.kind === "count" ? `${row.quantity + change.by} ${row.cardName} in ${deckSectionLabel(row.section)}.`
      : change.kind === "tags" ? `${row.cardName}: ${change.tags.join(", ") || "no tags"}.` : "";
    setQuickAdd({ message: "Saving…", error: "" });
    startAdding(async () => {
      showChange({ edit: { rowId, change } });
      let error = "";
      try {
        error = (await quickEditDeckCard({ deckId, rowId, change })).error ?? "";
      } catch {
        error = "The change may not have been saved. Refresh to check.";
      }
      // A failed step keeps its message while later steps save.
      setQuickAdd((current) => error ? { message: "", error: `${row.cardName}: ${error}` } : { ...current, message: done, undo: true });
    });
  }
  async function undoLast(confirmed = false) {
    setQuickAdd({ message: "Undoing…", error: "" });
    startAdding(async () => {
      const result = await undoDeckEdit({ deckId, confirmed }).catch(() => ({ error: "The undo may not have been saved. Refresh to check.", confirm: undefined, done: undefined }));
      if (result.confirm) {
        setQuickAdd({ message: "", error: "" });
        if (confirmAction(`The last change touched ${result.confirm} cards. Undo all of it?`)) void undoLast(true);
      } else setQuickAdd({ message: result.done ?? "", error: result.error ?? "" });
    });
  }
  const [tagging, setTagging] = useState<string | null>(null);
  const [lastTags, setLastTags] = useState<string[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const knownTags = [...new Set(rows.flatMap((row) => row.tags ?? []))];
  const tagRow = tagging && rows.find((row) => row.id === tagging);
  /** For the card's own buttons and keys. The next card slides under the pointer after a
   * removal, so one press too many must not change it. */
  function stepRow(rowId: string, change: DeckRowChange) {
    if (!justRemoved.current) editRow(rowId, change);
  }
  const { params: browseParams, change: changeBrowse } = useBrowseQuery();
  const { cardView } = useWorkflowDefaults();
  const fallbackView = defaultDeckView(cardView);
  const [savedView, saveView] = useViewPreference("deckView");
  const explicitView = viewModes.find(mode => mode.value === browseParams.get("deckView"))?.value;
  const viewMode = explicitView ?? savedView ?? fallbackView;
  const groupMode = (groupModes.find(
    (mode) => mode.value === browseParams.get("deckGroup"),
  )?.value || defaultGroupMode) as DeckGroupMode;
  const sortMode = (sortModes.find(
    (mode) => mode.value === browseParams.get("deckSort"),
  )?.value || "name") as DeckSortMode;
  function setViewMode(value: DeckViewMode | "") {
    saveView(value || null);
    changeBrowse(params => {
      if (value) params.set("deckView", value);
      else params.delete("deckView");
    });
  }
  const setGroupMode = (value: DeckGroupMode) =>
    changeBrowse((params) =>
      setBrowseParam(params, "deckGroup", value, defaultGroupMode),
    );
  const setSortMode = (value: DeckSortMode) =>
    changeBrowse((params) => setBrowseParam(params, "deckSort", value, "name"));
  const canFilterPool = rows.some((row) => row.leaguePoolStatus !== undefined);
  const filterCapabilities = useMemo(
    () => ({ ownership: showPrivateInventory, pool: canFilterPool }),
    [showPrivateInventory, canFilterPool],
  );
  const filters = useMemo(
    () => readDeckCardFilters(browseParams, filterCapabilities, sections),
    [browseParams, filterCapabilities, sections],
  );
  const filteredRows = useMemo(
    () => filterDeckCards(rows, filters, filterCapabilities),
    [rows, filters, filterCapabilities],
  );
  const filtersActive = Boolean(
    filters.query ||
      filters.section ||
      filters.type ||
      filters.status !== "all",
  );
  function setCardFilter(key: string, value: string) {
    setFilterOpen(true);
    changeBrowse((params) =>
      setBrowseParam(params, key, value, key === "cardStatus" ? "all" : ""),
    );
  }
  function clearCardFilters() {
    changeBrowse((params) => {
      for (const key of ["cardQ", "cardSection", "cardType", "cardStatus"])
        params.delete(key);
    });
  }
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const router = useRouter();
  const [moving, setMovingRow] = useState<string | null>(null);
  // A card still being saved has no saved entry to open, move or select yet.
  const setMoving = (id: string | null) => { if (!id || !isPendingRow(id)) setMovingRow(id); };
  const moveRow = rows.find(row => row.id === moving);
  const [moveNotice, setMoveNotice] = useState("");
  const [bulkCommitOpen, setBulkCommitOpen] = useState(false);
  const [expanded, setExpandedRow] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<"overview" | "commit">("overview");
  const [menu, setMenu] = useState<{ rowId: string; x: number; y: number } | null>(null);
  const openMenu = (rowId: string, x: number, y: number) => setMenu({ rowId, x, y });
  const cardArea = useRef<HTMLDivElement>(null);
  const press = useRef<{ timer?: number; x: number; y: number; opened: boolean }>({ x: 0, y: 0, opened: false });
  const setExpanded = (id: string | null, tab: "overview" | "commit" = "overview") => {
    if (id && isPendingRow(id)) return;
    setDrawerTab(tab);
    setExpandedRow(id);
  };
  const [preview, setPreview] = useState<DeckOptimizationPreview | null>(null);
  const [included, setIncluded] = useState<Set<string>>(new Set());
  const [moveSection, setMoveSection] = useState<DeckSection>(
    DeckSection.MAINBOARD,
  );
  const [pending, setPending] = useState("");
  const [message, setMessage] = useState("");
  const [bulkHandling, setBulkHandling] = useState("keep");
  const [bulkTask, setBulkTask] = useState("move");
  const [returnSection, setReturnSection] = useState("");
  const [returnDestinationId, setReturnDestinationId] = useState("");
  const [previewRowId, setPreviewRowId] = useState(
    () =>
      rows.find((row) => row.isCommander)?.id ??
      rows.find((row) => imageUri(row))?.id ??
      rows[0]?.id ??
      "",
  );

  const groups = useMemo(
    () => buildDeckGroups(filteredRows, groupMode, sortMode),
    [filteredRows, groupMode, sortMode],
  );
  const currentGroupRows = groups.flatMap((group) => group.rows);
  const selectedRows = useMemo(
    () => rows.filter((row) => selected.has(row.id)),
    [rows, selected],
  );
  const visibleIds = new Set(filteredRows.map((row) => row.id));
  const hiddenSelectedCount = selectedRows.filter(
    (row) => !visibleIds.has(row.id),
  ).length;
  const outsidePoolRows = rows.filter(
    (row) => row.leaguePoolStatus === "OUTSIDE_POOL",
  );
  const selectedDrawerRow = useMemo(
    () => rows.find((row) => row.id === expanded) ?? null,
    [rows, expanded],
  );
  const previewRow = useMemo(
    () =>
      rows.find((row) => row.id === previewRowId) ??
      rows.find((row) => row.isCommander) ??
      rows[0] ??
      null,
    [previewRowId, rows],
  );
  const selectedQuantity = selectedRows.reduce(
    (total, row) => total + row.quantity,
    0,
  );
  const selectedCommittedQuantity = selectedRows.reduce(
    (total, row) => total + row.committedQuantity,
    0,
  );
  const totalQuantity = deckTotalQuantity(rows);
  const exactOwnedQuantity = rows.reduce(
    (total, row) => total + Math.min(row.quantity, row.exactOwned),
    0,
  );
  const missingQuantity = rows.reduce((total, row) => total + row.missing, 0);
  const committedQuantity = rows.reduce(
    (total, row) => total + row.committedQuantity,
    0,
  );
  const missingIds = rows.filter((row) => row.missing > 0).map((row) => row.id);
  const unownedExactIds = rows
    .filter((row) => row.exactOwned < row.quantity)
    .map((row) => row.id);
  const otherOwnedIds = rows
    .filter((row) => row.exactOwned < row.quantity && row.otherOwned > 0)
    .map((row) => row.id);
  const plannedByLot = new Map<string, number>();
  const bulkCommitMoves = rows
    .map((row) => {
      const option = [...row.commitOptions].sort((left, right) => {
        if (left.matchType !== right.matchType)
          return left.matchType === "exact" ? -1 : 1;
        return left.locationName.localeCompare(right.locationName);
      }).find(source => source.quantity > (plannedByLot.get(source.inventoryItemId) ?? 0));
      if (!option) return null;
      const alreadyPlanned = plannedByLot.get(option.inventoryItemId) ?? 0;
      const quantity = Math.min(row.commitmentMissing, option.quantity - alreadyPlanned);
      if (quantity <= 0) return null;
      plannedByLot.set(option.inventoryItemId, alreadyPlanned + quantity);
      return {
        deckCardId: row.id,
        inventoryItemId: option.inventoryItemId,
        sourceRevision: option.revision,
        quantity,
        cardName: row.cardName,
        source: deckCommitSourceLabel(option),
        availableExact: row.availableExact,
        availableOther: row.availableOther,
        alreadyCommitted: row.committedToThisDeck,
        needed: row.quantity,
        remainingMissing: Math.max(0, row.commitmentMissing - quantity),
        warning:
          option.matchType === "exact"
            ? ""
            : "Only the committed copies will use this printing.",
      };
    })
    .filter((move): move is NonNullable<typeof move> => Boolean(move));

  // The card under the pointer, or the focused one. The preview shows which card a key will change.
  const onShortcut = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    onShortcut.current = (event) => {
      const typing = (event.target as HTMLElement).closest("input:not([type=checkbox]), select, textarea, [contenteditable=true]");
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "z" && !typing &&
        !event.repeat && !document.querySelector("dialog[open]")) {
        event.preventDefault();
        void undoLast();
        return;
      }
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open]")) return;
      const target = event.target as HTMLElement;
      const inMenu = Boolean(target.closest("[role=menu]"));
      if (target.closest("input, select, textarea, [contenteditable=true]")) return;
      const shortcut = deckShortcut(event.key);
      if (!shortcut) return;
      if (shortcut === "add") {
        event.preventDefault();
        setMenu(null);
        document.querySelector<HTMLInputElement>("form[aria-label='Quick add'] input")?.focus();
        return;
      }
      const inArea = (element: Element | null | undefined) =>
        element && cardArea.current?.contains(element) ? element.closest<HTMLElement>("[data-deck-row]") : null;
      const hovered = inArea(cardArea.current?.querySelector("[data-deck-row]:hover"));
      const focused = inArea(document.activeElement);
      const element = [hovered, focused].find((item) => item?.dataset.deckRow === previewRowId) ?? hovered ?? focused;
      const rowId = inMenu ? menu?.rowId : element?.dataset.deckRow;
      if (!rowId) return;
      event.preventDefault();
      // Holding a key repeats on the same card only.
      if (event.repeat && keyRow.current !== rowId) return;
      keyRow.current = rowId;
      if (shortcut === "menu") {
        const box = element?.getBoundingClientRect();
        if (box && !inMenu) openMenu(rowId, box.left + 16, box.top + 28);
      } else if (shortcut === "more" || shortcut === "fewer") {
        stepRow(rowId, { kind: "count", by: shortcut === "more" ? 1 : -1 });
      } else if (event.repeat) {
        return;
      } else if (shortcut === "tags") {
        setMenu(null);
        const row = rows.find((item) => item.id === rowId);
        if (event.shiftKey && lastTags.length && row) editRow(rowId, { kind: "tags", tags: cleanCardTags([...(row.tags ?? []), ...lastTags]) });
        else setTagging(rowId);
      } else if (shortcut === "remove") {
        stepRow(rowId, { kind: "remove" });
      } else if (sections.includes(shortcut)) {
        setMenu(null);
        if (rows.find((row) => row.id === rowId)?.section !== shortcut) editRow(rowId, { kind: "section", section: shortcut });
      }
    };
  });
  useEffect(() => {
    if (!canEdit) return;
    const listen = (event: KeyboardEvent) => onShortcut.current(event);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, [canEdit]);
  /** What dropping the dragged card here would change. Groups such as color or price take no drops. */
  function dropChange(target: EventTarget): DeckRowChange | null {
    const row = rows.find((item) => item.id === dragging);
    const label = (target as HTMLElement).closest<HTMLElement>("[data-deck-group]")?.dataset.deckGroup;
    if (!row || !label || label === dragLabel) return null;
    if (groupMode === "tag" && row.section === DeckSection.MAINBOARD && !["Commander", "Sideboard", "Maybeboard"].includes(label)) {
      const kept = (row.tags ?? []).filter((tag) => tag !== dragLabel);
      return { kind: "tags", tags: label === "Untagged" ? kept : cleanCardTags([...kept, label]) };
    }
    if (groupMode !== "type" && groupMode !== "section") return null;
    const section = groups.find((group) => group.label === label)?.rows[0]?.section;
    return section && section !== row.section ? { kind: "section", section } : null;
  }
  const cancelPress = () => window.clearTimeout(press.current.timer);
  // Right-click, the keyboard's menu key, or a long press on a touch screen, in every view.
  const cardGestures = canEdit ? {
    onContextMenu: (event: React.MouseEvent) => {
      const element = (event.target as HTMLElement).closest<HTMLElement>("[data-deck-row]");
      if (!element) return;
      event.preventDefault();
      cancelPress();
      if (press.current.opened) return;
      const box = element.getBoundingClientRect();
      const fromKeyboard = !event.clientX && !event.clientY;
      openMenu(element.dataset.deckRow!, fromKeyboard ? box.left + 16 : event.clientX, fromKeyboard ? box.top + 28 : event.clientY);
    },
    onPointerDown: (event: React.PointerEvent) => {
      touching.current = event.pointerType === "touch";
      cancelPress();
      press.current.opened = false;
      const rowId = (event.target as HTMLElement).closest<HTMLElement>("[data-deck-row]")?.dataset.deckRow;
      if (event.pointerType !== "touch" || !rowId) return;
      const { clientX: x, clientY: y } = event;
      press.current = { x, y, opened: false, timer: window.setTimeout(() => { press.current.opened = true; openMenu(rowId, x, y); }, 450) };
    },
    onPointerMove: (event: React.PointerEvent) => {
      if (Math.hypot(event.clientX - press.current.x, event.clientY - press.current.y) > 10) cancelPress();
    },
    onDragStart: (event: React.DragEvent) => {
      // On a touch screen a long press opens the menu, so it must not start a drag.
      if (touching.current) { event.preventDefault(); return; }
      const element = (event.target as HTMLElement).closest<HTMLElement>("[data-deck-row]");
      if (!element) return;
      event.dataTransfer.setData("text/plain", rows.find((row) => row.id === element.dataset.deckRow)?.cardName ?? "");
      event.dataTransfer.effectAllowed = "move";
      setDragging(element.dataset.deckRow!);
      setDragLabel(element.closest<HTMLElement>("[data-deck-group]")?.dataset.deckGroup ?? "");
    },
    onDragEnd: () => setDragging(null),
    onDragOver: (event: React.DragEvent) => { if (dropChange(event.target)) event.preventDefault(); },
    onDrop: (event: React.DragEvent) => {
      const change = dropChange(event.target);
      if (!change || !dragging) return;
      event.preventDefault();
      editRow(dragging, change);
      setDragging(null);
    },
    onPointerUp: cancelPress,
    onPointerCancel: cancelPress,
    // Lifting the finger after a long press must not also open the card.
    onClickCapture: (event: React.MouseEvent) => {
      // Shift+click edits tags. Ctrl+Shift+click changes the printing.
      const rowId = event.shiftKey && !(event.target as HTMLElement).closest("input") && (event.target as HTMLElement).closest<HTMLElement>("[data-deck-row]")?.dataset.deckRow;
      if (rowId) {
        event.preventDefault();
        event.stopPropagation();
        if (event.ctrlKey || event.metaKey) setExpanded(rowId, "commit");
        else setTagging(rowId);
        return;
      }
      if (!press.current.opened) return;
      press.current.opened = false;
      event.preventDefault();
      event.stopPropagation();
    },
  } : {};
  const menuRow = menu && rows.find((row) => row.id === menu.rowId);

  function selectIds(ids: string[]) {
    setSelected(new Set(ids.filter((id) => !isPendingRow(id))));
    setPreview(null);
    setMessage("");
  }

  function toggleSelected(rowId: string, checked: boolean) {
    if (isPendingRow(rowId)) return;
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(rowId);
      else next.delete(rowId);
      return next;
    });
  }

  async function loadPreview(mode: "owned" | "cheapest", ids: string[]) {
    if (!canEdit) return;
    const rowIds = ids.filter((id) => !isPendingRow(id));
    if (!rowIds.length) {
      setMessage("Select at least one deck row first.");
      return;
    }
    setPending(`Previewing ${mode} printing changes…`);
    setMessage("");
    try {
      const res = await fetch(`/api/decks/${deckId}/optimize-preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, rowIds }),
      });
      if (!res.ok)
        throw new Error((await res.json()).error ?? "Preview failed.");
      const json = (await res.json()) as DeckOptimizationPreview;
      setPreview(json);
      setIncluded(
        new Set(
          json.rows
            .filter((row) => row.willChange)
            .map((row) => row.deckCardId),
        ),
      );
      setMessage(
        `${json.summary.analyzedRows} rows analyzed · ${json.summary.changeRows} changes available · ${json.summary.noChangeRows} unchanged/no suitable change.`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Preview failed.");
    } finally {
      setPending("");
    }
  }

  async function applyPreview() {
    if (!preview || !canEdit) return;
    setPending("Applying printing changes…");
    setMessage("");
    try {
      const changes = preview.rows
        .filter(
          (row) =>
            row.willChange && row.proposed && included.has(row.deckCardId),
        )
        .map((row) => ({
          deckCardId: row.deckCardId,
          proposedCardId: row.proposed!.cardId,
          include: true,
        }));
      const res = await fetch(`/api/decks/${deckId}/optimize-apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changes }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Apply failed.");
      const result = (await res.json()) as {
        updatedRows: number;
        mergedRows: number;
      };
      setMessage(
        `Applied printing changes: ${result.updatedRows} rows updated · ${result.mergedRows} rows merged.`,
      );
      setSelected(new Set());
      setPreview(null);
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Apply failed.");
    } finally {
      setPending("");
    }
  }

  async function bulkMove() {
    const rowIds = [...selected];
    if (!rowIds.length || !canEdit) return;
    setPending("Moving selected rows…");
    setMessage("");
    try {
      const res = await fetch(`/api/decks/${deckId}/bulk-move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rowIds,
          section: moveSection,
          destinationLocationId: returnDestinationId,
          destinationLocationSection: returnSection,
          maybeboardCommittedMode: bulkHandling,
        }),
      });
      if (!res.ok)
        throw new Error((await res.json()).error ?? "Bulk move failed.");
      const result = (await res.json()) as {
        movedRows: number;
        mergedRows: number;
      };
      setMessage(
        `${result.movedRows} rows moved · ${result.mergedRows} rows merged.`,
      );
      setSelected(new Set());
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Bulk move failed.");
    } finally {
      setPending("");
    }
  }

  async function bulkRemove() {
    const rowIds = [...selected];
    if (!rowIds.length || !canEdit) return;
    if (
      !confirmAction(
        `Remove ${rowIds.length} deck entries (${selectedQuantity} total cards) from this deck?${selectedCommittedQuantity ? " Committed copies will return to the selected storage destination." : ""}`,
      )
    )
      return;
    setPending("Removing selected rows…");
    setMessage("");
    try {
      const res = await fetch(`/api/decks/${deckId}/bulk-remove`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rowIds,
          destinationLocationId: returnDestinationId,
          destinationLocationSection: returnSection,
        }),
      });
      if (!res.ok)
        throw new Error((await res.json()).error ?? "Bulk remove failed.");
      const result = (await res.json()) as {
        deletedRows: number;
        deletedQuantity: number;
      };
      setMessage(
        `Removed ${result.deletedRows} rows (${result.deletedQuantity} total cards).`,
      );
      setSelected(new Set());
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Bulk remove failed.",
      );
    } finally {
      setPending("");
    }
  }

  async function returnSelectedCommitted() {
    const rowIds = [...selected];
    if (!rowIds.length || !canEdit) return;
    if (!returnDestinationId) {
      setMessage(
        "Choose a destination location for returned committed inventory.",
      );
      return;
    }
    setPending("Returning selected committed cards…");
    setMessage("");
    try {
      const res = await fetch(`/api/decks/${deckId}/return-committed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rowIds,
          destinationLocationId: returnDestinationId,
          destinationLocationSection: returnSection,
        }),
      });
      if (!res.ok)
        throw new Error((await res.json()).error ?? "Return failed.");
      const result = (await res.json()) as {
        movedEntries: number;
        movedCards: number;
        skippedRows: number;
        destinationLocationName: string;
      };
      setMessage(
        `Returned ${result.movedCards} committed cards from ${result.movedEntries} inventory entries. Skipped ${result.skippedRows} selected rows with no committed copies.`,
      );
      setSelected(new Set());
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Return failed.");
    } finally {
      setPending("");
    }
  }
  return (
    <section className="space-y-3" id="deck-workspace">
      {moveNotice && <p role="status" className="app-panel p-3">{moveNotice}</p>}
      {canEdit && <DeckQuickAdd deckId={deckId} limits={cardLimits} sections={sections} onAdd={addQuickly} />}
      {poolPicker}
      {outsidePoolRows.length ? (
        <details className="rounded border border-amber-700 bg-amber-950/20 p-3 text-sm text-amber-200">
          <summary className="cursor-pointer font-semibold">Outside League pool ({outsidePoolRows.length})</summary>
          <p>
            These cards are saved in the decklist, but no printing is currently
            in a linked League inventory location:
          </p>
          <ul className="mt-1 list-inside list-disc">
            {outsidePoolRows.slice(0, 3).map((row) => (
              <li key={row.id}>
                {row.quantity}{" "}
                <button type="button" className="card-link" aria-haspopup="dialog"
                  onClick={() => setExpanded(row.id)}>{row.cardName}</button>
              </li>
            ))}
          </ul>
          {outsidePoolRows.length > 3 ? (
            <button
              type="button"
              className={cn(filterButtonClass, "mt-2")}
              onClick={() =>
                changeBrowse((params) => {
                  for (const key of ["cardQ", "cardSection", "cardType"])
                    params.delete(key);
                  params.set("cardStatus", "pool-outside");
                })
              }
            >
              Show all {outsidePoolRows.length} outside-pool entries
            </button>
          ) : null}
        </details>
      ) : null}
      <div className="app-panel p-2">
        <div className="flex items-center gap-2 max-sm:overflow-x-auto max-sm:whitespace-nowrap max-sm:[&>*]:shrink-0 sm:flex-wrap">
          <label className={filterFieldClass}>
            View
            <select
              value={viewMode}
              onChange={(event) =>
                setViewMode(event.target.value as DeckViewMode)
              }
              className={cn(filterSelectClass, "ml-2")}
            >
              <option value="">Use default ({viewModes.find(mode => mode.value === fallbackView)?.label})</option>
              {viewModes.map((mode) => (
                <option key={mode.value} value={mode.value}>
                  {mode.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="deck-workspace-button" aria-expanded={filterOpen || filtersActive}
            disabled={filtersActive} onClick={() => setFilterOpen((open) => !open)}>
            Sort &amp; filter
          </button>
          {actionControls}
          {canEdit ? (
            <>
              <button
                type="button"
                id="bulk-edit"
                className="deck-workspace-button"
                onClick={() => setSelectionOpen(true)}
              >
                Selection
                {selectedRows.length
                  ? ` (${selectedRows.length})`
                  : " & printing tools"}
              </button>
              {selectionOpen ? (
                <DeckWorkspaceDialog workspace
                  title="Selection & printing tools"
                  onClose={() => setSelectionOpen(false)}
                >
                  <div className="grid gap-2 text-sm">
                    <p className="app-muted">
                      Selections stay selected when filters change. Current-view
                      selection uses matching entries; missing/ownership
                      shortcuts use the entire deck.
                      {viewMode === "stacks" && " To tick single cards, change View to Compact text."}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        className={cn(filterButtonClass, "px-2 py-1")}
                        onClick={() =>
                          selectIds(currentGroupRows.map((row) => row.id))
                        }
                      >
                        Select all in current view
                      </button>
                      <button
                        type="button"
                        className={cn(filterButtonClass, "px-2 py-1")}
                        onClick={() => selectIds(missingIds)}
                      >
                        Select all missing
                      </button>
                      <button
                        type="button"
                        className={cn(filterButtonClass, "px-2 py-1")}
                        onClick={() => selectIds(unownedExactIds)}
                      >
                        Select all unowned exact printings
                      </button>
                      <button
                        type="button"
                        className={cn(filterButtonClass, "px-2 py-1")}
                        onClick={() => selectIds([])}
                      >
                        Clear selection
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        className={cn(
                          filterPrimaryButtonClass,
                          "border-emerald-700 px-2 py-1 text-emerald-100 hover:bg-emerald-950/40",
                        )}
                        disabled={Boolean(pending)}
                        onClick={() => loadPreview("owned", otherOwnedIds)}
                      >
                        Preview missing to owned
                      </button>
                      <button
                        type="button"
                        className={cn(
                          filterButtonClass,
                          "px-2 py-1 text-cyan-100",
                        )}
                        disabled={Boolean(pending)}
                        onClick={() => loadPreview("cheapest", missingIds)}
                      >
                        Preview missing to cheapest
                      </button>
                    </div>
                    {selectedRows.length ? (
                      <div className="grid gap-2 rounded-md border border-cyan-900 bg-cyan-950/20 p-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong>{selectedRows.length} rows selected</strong>
                          <span className="text-stone-300">
                            {selectedQuantity} deck-list cards /{" "}
                            {selectedCommittedQuantity} physically committed
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            className={cn(
                              filterPrimaryButtonClass,
                              "border-emerald-700 px-2 py-1 text-emerald-100 hover:bg-emerald-950/40",
                            )}
                            disabled={Boolean(pending)}
                            onClick={() => loadPreview("owned", [...selected])}
                          >
                            Switch selected to owned printings
                          </button>
                          <button
                            type="button"
                            className={cn(
                              filterButtonClass,
                              "px-2 py-1 text-cyan-100",
                            )}
                            disabled={Boolean(pending)}
                            onClick={() =>
                              loadPreview("cheapest", [...selected])
                            }
                          >
                            Switch selected to cheapest printings
                          </button>
                        </div>
                        <div className="space-y-3">
                          <label className={filterFieldClass}>Selected card action
                            <select value={bulkTask} onChange={event => setBulkTask(event.target.value)} className={cn(filterSelectClass, "block w-full")}>
                              <option value="move">Change deck section</option>
                              {showPrivateInventory && <option value="return">Return physical copies to storage</option>}
                              <option value="remove">Remove deck entries</option>
                            </select>
                          </label>
                          {bulkTask === "move" && <label className={filterFieldClass}>Destination deck section
                            <select aria-label="Move selected to section" value={moveSection}
                              onChange={event => setMoveSection(event.target.value as DeckSection)} className={cn(filterSelectClass,"block w-full")}>
                              {sections.map(section => <option key={section} value={section}>{deckSectionLabel(section)}</option>)}
                            </select></label>}
                          {bulkTask === "move" && moveSection === DeckSection.MAYBEBOARD && selectedCommittedQuantity > 0 &&
                            <label className={filterFieldClass}>Physical copies
                              <select value={bulkHandling} onChange={event => setBulkHandling(event.target.value)} className={cn(filterSelectClass,"block w-full")}>
                                <option value="keep">Keep in deck</option><option value="return">Return to storage</option>
                              </select></label>}
                          {selectedCommittedQuantity > 0 && (bulkTask !== "move" || (moveSection === DeckSection.MAYBEBOARD && bulkHandling === "return")) &&
                            <DeckStorageDestination locations={returnLocations} locationId={returnDestinationId} sectionName={returnSection}
                              onLocationChange={setReturnDestinationId} onSectionChange={setReturnSection} incomingQuantity={selectedCommittedQuantity} />}
                          <button type="button" className={filterPrimaryButtonClass} disabled={Boolean(pending) ||
                            (bulkTask === "return" && !selectedCommittedQuantity) ||
                            (selectedCommittedQuantity > 0 && !returnDestinationId && (bulkTask !== "move" || (moveSection === DeckSection.MAYBEBOARD && bulkHandling === "return")))}
                            onClick={bulkTask === "move" ? bulkMove : bulkTask === "return" ? returnSelectedCommitted : bulkRemove}>
                            {bulkTask === "move" ? "Move selected" : bulkTask === "return" ? "Return selected committed cards" : "Remove selected"}
                          </button>
                        </div>
                      </div>
                    ) : null}
                    <p className="text-sm text-stone-400" aria-live="polite">
                      {pending ||
                        message ||
                        "Select cards to move, remove, or preview printing optimization without changing inventory."}
                    </p>
                  </div>
                </DeckWorkspaceDialog>
              ) : null}
            </>
          ) : null}
          {canEdit && showPrivateInventory && !bulkCommitOpen && bulkCommitMoves.length > 0 && (
            <button type="button" className="deck-workspace-button" onClick={() => setBulkCommitOpen(true)}>Preview available copies for this deck</button>
          )}
          {canEdit && <button type="button" className="deck-workspace-button" onClick={() => setTextOpen(true)}>Edit as text</button>}
          {canEdit && <button type="button" className="deck-workspace-button" onClick={() => setHistoryOpen(true)}>History</button>}
          {canEdit && <button type="button" className="deck-workspace-button [@media(hover:none)]:hidden" aria-expanded={helpOpen}
            aria-controls="deck-shortcuts" onClick={() => setHelpOpen((open) => !open)}>Shortcuts</button>}
          <div className="text-sm text-stone-400">
            {totalQuantity} cards ·{" "}
            {rows.length} rows
          </div>
        </div>
      </div>

      {(filterOpen || filtersActive) && (
      <form
        aria-label="Filter deck cards"
        className="app-panel flex flex-wrap items-end gap-3 p-3"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className={filterFieldClass}>
          Group by
          <select
            value={groupMode}
            onChange={(event) =>
              setGroupMode(event.target.value as DeckGroupMode)
            }
            className={cn(filterSelectClass, "mt-1 block")}
          >
            {groupModes.map((mode) => (
              <option key={mode.value} value={mode.value}>
                {mode.label}
              </option>
            ))}
          </select>
        </label>
        <label className={filterFieldClass}>
          Sort by
          <select
            value={sortMode}
            onChange={(event) =>
              setSortMode(event.target.value as DeckSortMode)
            }
            className={cn(filterSelectClass, "mt-1 block")}
          >
            {sortModes.map((mode) => (
              <option key={mode.value} value={mode.value}>
                {mode.label}
              </option>
            ))}
          </select>
        </label>
        <label className="w-full min-w-0 text-sm sm:w-auto sm:flex-1">
          Search deck cards
          <input
            type="search"
            value={filters.query}
            maxLength={200}
            onChange={(event) => setCardFilter("cardQ", event.target.value)}
            className={cn(filterInputClass, "mt-1 w-full")}
            placeholder="Card name…"
          />
        </label>
        <label className="text-sm">
          Filter section
          <select
            value={filters.section}
            onChange={(event) =>
              setCardFilter("cardSection", event.target.value)
            }
            className={cn(filterSelectClass, "mt-1 block")}
          >
            <option value="">All sections</option>
            {sections.map((section) => (
              <option key={section} value={section}>
                {deckSectionLabel(section)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Filter card type
          <select
            value={filters.type}
            onChange={(event) => setCardFilter("cardType", event.target.value)}
            className={cn(filterSelectClass, "mt-1 block")}
          >
            <option value="">All types</option>
            {deckCardTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
        {showPrivateInventory || canFilterPool ? (
          <label className="text-sm">
            {showPrivateInventory
              ? "Filter inventory status"
              : "Filter League pool status"}
            <select
              value={filters.status}
              onChange={(event) =>
                setCardFilter("cardStatus", event.target.value)
              }
              className={cn(filterSelectClass, "mt-1 block")}
            >
              <option value="all">All entries</option>
              {showPrivateInventory ? (
                <>
                  <option value="missing">Missing copies</option>
                  <option value="exact">Enough exact copies</option>
                  <option value="other">Other printings owned</option>
                  <option value="committed">Committed copies</option>
                </>
              ) : null}
              {canFilterPool ? (
                <>
                  <option value="pool-exact">Exact printing in pool</option>
                  <option value="pool-other">Other printing in pool</option>
                  <option value="pool-outside">Outside pool</option>
                </>
              ) : null}
            </select>
          </label>
        ) : null}
        {filtersActive ? (
          <button
            type="button"
            onClick={clearCardFilters}
            className={filterButtonClass}
          >
            Clear card filters
          </button>
        ) : null}
        <p className="app-muted basis-full text-sm" role="status">
          Showing {filteredRows.length} of {rows.length} deck entries ·{" "}
          {filteredRows.reduce((total, row) => total + row.quantity, 0)}{" "}
          matching copies.
          {hiddenSelectedCount
            ? ` ${hiddenSelectedCount} selected entries are outside these filters; bulk actions still include them.`
            : ""}
        </p>
      </form>
      )}
      {canEdit && showPrivateInventory && bulkCommitOpen && (
        <BulkCommitPreview deckId={deckId} moves={bulkCommitMoves} cancel={() => setBulkCommitOpen(false)} />
      )}

      {!canEdit ? (
        <p className="app-panel p-3 text-sm text-stone-400">
          Read-only deck view. You can change view, grouping, sorting, and open
          card details; editing and inventory locations are hidden.
        </p>
      ) : null}

      {canEdit && preview ? (
        <OptimizationPreview
          preview={preview}
          included={included}
          setIncluded={setIncluded}
          applyPreview={applyPreview}
          cancel={() => setPreview(null)}
          pending={Boolean(pending)}
        />
      ) : null}

      {canEdit && helpOpen && (
        <p id="deck-shortcuts" className="app-panel p-3 text-sm">
          Right-click a card for its menu, or point at it and press: <kbd>+</kbd> one more · <kbd>−</kbd> one fewer ·{" "}
          <kbd>Del</kbd> remove · <kbd>.</kbd> menu · <kbd>C</kbd> commander · <kbd>D</kbd> mainboard · <kbd>S</kbd> sideboard ·{" "}
          <kbd>M</kbd> maybeboard · <kbd>T</kbd> tags. <kbd>Shift</kbd>+<kbd>T</kbd> repeats the last tags, <kbd>Shift</kbd>+click also opens tags,
          and <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes the last change. <kbd>/</kbd> jumps to Add a card, and <kbd>Esc</kbd> leaves it.
        </p>
      )}
      {canEdit && rows.length > 0 && (
        <p className="hidden px-1 text-xs text-[var(--app-muted)] [@media(hover:none)]:block">Press and hold a card for quick edits.</p>
      )}
      <div ref={cardArea} {...cardGestures}
        className={cn("grid gap-4 xl:grid-cols-[18rem_minmax(0,1fr)]", canEdit && "[&_[data-deck-row]]:select-none [&_[data-deck-row]]:[-webkit-touch-callout:none]")}>
        <DeckPreviewRail
          row={previewRow}
          onOpen={setExpanded}
          showLocations={showPrivateInventory}
          showOwnership={showOwnership}
        />
        {viewMode === "stacks" ? (
          <DeckStacks groups={groups} collapsed={collapsed} onCollapse={toggleGroup} showOwnership={showOwnership} onOpen={setExpanded} onPreview={setPreviewRowId}
            onEdit={canEdit ? stepRow : undefined} onMenu={openMenu} />
        ) : viewMode === "compact" ? (
          <CompactDeckView
            deckId={deckId}
            groups={groups}
            sections={sections}
            canEdit={canEdit}
            selected={selected}
            expanded={expanded}
            setExpanded={setExpanded}
            onEdit={stepRow}
            onMenu={openMenu}
            collapsed={collapsed}
            onCollapse={toggleGroup}
            onMove={setMoving}
            setPreviewRowId={setPreviewRowId}
            toggleSelected={toggleSelected}
            previewOwned={(rowId) => loadPreview("owned", [rowId])}
            previewCheapest={(rowId) => loadPreview("cheapest", [rowId])}
            showOwnership={showOwnership}
            showPrivateInventory={showPrivateInventory}
            returnLocations={returnLocations}
          />
        ) : viewMode === "text" ? (
          <TextDeckView
            deckId={deckId}
            groups={groups}
            sections={sections}
            canEdit={canEdit}
            selected={selected}
            expanded={expanded}
            setExpanded={setExpanded}
            onEdit={stepRow}
            onMenu={openMenu}
            collapsed={collapsed}
            onCollapse={toggleGroup}
            onMove={setMoving}
            setPreviewRowId={setPreviewRowId}
            toggleSelected={toggleSelected}
            previewOwned={(rowId) => loadPreview("owned", [rowId])}
            previewCheapest={(rowId) => loadPreview("cheapest", [rowId])}
            showOwnership={showOwnership}
            showPrivateInventory={showPrivateInventory}
            returnLocations={returnLocations}
          />
        ) : (
          <VisualDeckView
            deckId={deckId}
            groups={groups}
            sections={sections}
            canEdit={canEdit}
            selected={selected}
            expanded={expanded}
            setExpanded={setExpanded}
            onEdit={stepRow}
            onMenu={openMenu}
            collapsed={collapsed}
            onCollapse={toggleGroup}
            onMove={setMoving}
            setPreviewRowId={setPreviewRowId}
            toggleSelected={toggleSelected}
            previewOwned={(rowId) => loadPreview("owned", [rowId])}
            previewCheapest={(rowId) => loadPreview("cheapest", [rowId])}
            mode={viewMode}
            showOwnership={showOwnership}
            showPrivateInventory={showPrivateInventory}
            returnLocations={returnLocations}
          />
        )}
      </div>

      {canEdit && <DeckEditToast message={quickAdd.message} error={quickAdd.error}
        onUndo={quickAdd.undo ? () => void undoLast() : undefined} />}
      {canEdit && menu && menuRow && <DeckCardMenu key={`${menu.rowId}:${menu.x}:${menu.y}`} row={menuRow} x={menu.x} y={menu.y} sections={sections}
        onEdit={editRow} onOpen={() => setExpanded(menuRow.id)}
        onTags={() => setTagging(menuRow.id)}
        onMove={isPendingRow(menuRow.id) ? undefined : () => setMoving(menuRow.id)}
        onPrinting={isPendingRow(menuRow.id) ? undefined : () => setExpanded(menuRow.id, "commit")} onClose={() => setMenu(null)} />}
      {canEdit && textOpen && <DeckTextEditor deckId={deckId} rows={savedRows} onClose={() => setTextOpen(false)}
        onSaved={() => { setTextOpen(false); setQuickAdd({ message: "Saved the deck list.", error: "", undo: true }); }} />}
      {canEdit && historyOpen && <DeckHistoryDialog deckId={deckId} version={deckListRevision(savedRows) + JSON.stringify(savedRows.map((row) => row.tags))}
        onUndo={() => void undoLast()} onClose={() => setHistoryOpen(false)} />}
      {canEdit && tagRow && <DeckTagDialog key={tagRow.id} row={tagRow} known={knownTags} onClose={() => setTagging(null)}
        onSave={(tags) => { setTagging(null); setLastTags(tags); editRow(tagRow.id, { kind: "tags", tags }); }} />}
      {canEdit && dragging && (
        <div className="fixed inset-x-0 bottom-4 z-50 flex justify-center gap-2 px-4">
          {[...sections.filter((section) => section !== rows.find((row) => row.id === dragging)?.section), "REMOVE" as const].map((target) => (
            <div key={target} onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                editRow(dragging, target === "REMOVE" ? { kind: "remove" } : { kind: "section", section: target });
                setDragging(null);
              }}
              className="flex min-h-16 min-w-28 items-center justify-center rounded-lg border-2 border-dashed border-[var(--app-accent)] bg-[var(--app-surface)] px-4 text-sm font-semibold shadow-xl">
              {target === "REMOVE" ? "Remove" : deckSectionLabel(target)}
            </div>
          ))}
        </div>
      )}
      {canEdit && moveRow && <DeckMoveWorkspace key={moveRow.id} deckId={deckId} row={moveRow}
        sections={sections} locations={returnLocations} physical={showPrivateInventory}
        onClose={() => setMoving(null)} onSaved={notice => {
          setMoving(null); setMoveNotice(notice); router.refresh();
        }} />}
      <DeckEntryDrawer
        key={`${expanded}:${drawerTab}`}
        startTab={drawerTab}
        onMove={id => { setExpanded(null); setMoving(id); }}
        deckId={deckId}
        row={selectedDrawerRow}
        sections={sections}
        canEdit={canEdit}
        showPrivateInventory={showPrivateInventory}
        returnLocations={returnLocations}
        cardSearchEndpoint={cardSearchEndpoint}
        onClose={() => setExpanded(null)}
        previewOwned={(rowId) => loadPreview("owned", [rowId])}
        previewCheapest={(rowId) => loadPreview("cheapest", [rowId])}
      />

      {rows.length > 0 && filteredRows.length === 0 ? (
        <p className="app-panel p-4">
          No deck entries match these filters.{" "}
          <button
            type="button"
            onClick={clearCardFilters}
            className={filterButtonClass}
          >
            Clear card filters
          </button>
        </p>
      ) : null}
      {rows.length === 0 ? (
        <p className="rounded border border-zinc-800 p-4 text-zinc-400">
          No cards in this deck yet.
        </p>
      ) : null}
    </section>
  );
}

type DeckViewProps = {
  deckId: string;
  groups: Array<{ label: string; rows: DeckEditorRow[]; quantity: number; price: number }>;
  collapsed: Set<string>;
  onCollapse: (label: string) => void;
  onMenu: (rowId: string, x: number, y: number) => void;
  sections: DeckSection[];
  canEdit: boolean;
  selected: Set<string>;
  expanded: string | null;
  setExpanded: (id: string | null) => void;
  onEdit: (rowId: string, change: DeckRowChange) => void;
  onMove: (id: string) => void;
  setPreviewRowId: (id: string) => void;
  toggleSelected: (rowId: string, checked: boolean) => void;
  previewOwned: (rowId: string) => void;
  previewCheapest: (rowId: string) => void;
  showPrivateInventory: boolean;
  showOwnership: boolean;
  returnLocations: DeckReturnLocation[];
};

function DeckPreviewRail({
  row,
  showLocations,
  showOwnership,
  onOpen,
}: {
  row: DeckEditorRow | null;
  onOpen: (rowId: string) => void;
  showOwnership: boolean;
  showLocations: boolean;
}) {
  if (!row) {
    return (
      <aside className="hidden xl:block">
        <div className="sticky top-4 rounded-lg border border-[#2a332d] bg-[#101614] p-3 text-sm text-stone-500">
          Hover a card to preview it.
        </div>
      </aside>
    );
  }
  return (
    <aside className="hidden xl:block">
      <div className="sticky top-4 space-y-3 rounded-lg border border-[#2a332d] bg-[#101614] p-3 shadow-xl shadow-black/20">
        <DeckCardImageFlipper key={row.id} row={row} onOpen={() => onOpen(row.id)} />
        <div>
          <h2 className="text-base font-semibold text-cyan-100">
            <CardLink name={row.cardName} cardId={row.card?.id} />
          </h2>
          <p className="mt-1 text-xs text-stone-400">
            {row.quantity} in {deckSectionLabel(row.section)}
          </p>
          <div className="mt-1">
            <ManaCost value={row.card?.manaCost ?? null} />
          </div>
        </div>
        <div className="grid gap-2 text-xs">
          <PreviewDetail
            label="Type"
            value={row.card?.typeLine ?? row.matchType}
          />
          <PreviewDetail
            label="Printing"
            value={
              row.card
                ? `${row.card.setCode.toUpperCase()} #${row.card.collectorNumber} · ${row.card.rarity}`
                : "No selected printing"
            }
          />
          <PreviewDetail label="Price" value={priceLabel(row.card?.prices)} />
          {showLocations ? (
            <PreviewDetail
              label="Committed"
              value={`${row.committedToThisDeck}/${row.quantity}`}
            />
          ) : null}
          {showOwnership && <PreviewDetail
            label="Available"
            value={`${row.available} total · ${row.availableExact} exact · ${row.availableOther} other`}
          />}
          {showLocations && row.locationSummary ? (
            <PreviewDetail label="Locations" value={row.locationSummary} />
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1">
          {showOwnership && listStatusBadges(row, showLocations)}
        </div>
        {!!row.tags?.length && <p className="text-xs">Tags: {row.tags.join(", ")}</p>}
        {row.notes ? (
          <p className="rounded border border-[#2a332d] bg-[#0d1210] p-2 text-xs text-stone-400">
            {row.notes}
          </p>
        ) : null}
      </div>
    </aside>
  );
}

function PreviewDetail({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
      <span className="text-stone-500">{label}</span>
      <span className="min-w-0 text-stone-200">{value}</span>
    </div>
  );
}

function CompactDeckView(props: DeckViewProps) {
  return (
    <div className="columns-1 gap-6 sm:columns-2 2xl:columns-3">
      {props.groups.map((group) => (
        <section key={group.label} data-deck-group={group.label} className="mb-4 break-inside-avoid">
          <DeckGroupHeading group={group} collapsed={props.collapsed.has(group.label)} onCollapse={props.onCollapse} />
          {!props.collapsed.has(group.label) && <ul className="border-t border-[var(--app-border)]">
            {group.rows.map((row) => <CompactDeckRow key={row.id} row={row} {...props} />)}
          </ul>}
        </section>
      ))}
    </div>
  );
}

/** One line for each card: count, name, cost and price. The buttons appear when you point at it. */
function CompactDeckRow({ row, ...props }: { row: DeckEditorRow } & DeckViewProps) {
  const status = props.showOwnership ? ownershipStatus(row) : "";
  const dot = status === "Missing" ? "bg-red-500" : status === "Partial" ? "bg-amber-400" : "";
  return (
    <li
      data-deck-row={row.id}
      draggable={props.canEdit}
      onMouseEnter={() => props.setPreviewRowId(row.id)}
      className={cn("group/card relative flex min-h-7 items-center gap-2 px-1 text-sm hover:bg-[var(--app-surface-2)]",
        props.expanded === row.id && "bg-[var(--app-surface-2)]")}
    >
      {props.canEdit && (
        <input
          aria-label={`Select ${row.cardName}`}
          type="checkbox"
          checked={props.selected.has(row.id)}
          onChange={(event) => props.toggleSelected(row.id, event.target.checked)}
          className={cn("h-3.5 w-3.5 shrink-0", !props.selected.size && "opacity-40 group-hover/card:opacity-100 focus:opacity-100")}
        />
      )}
      <span className="w-5 shrink-0 text-right tabular-nums">{row.quantity}</span>
      <button type="button" className="min-w-0 truncate text-left hover:underline" title={row.cardName}
        aria-label={`Open details for ${row.cardName}`}
        onClick={() => props.setExpanded(row.id)} onFocus={() => props.setPreviewRowId(row.id)}>
        {row.cardName}
        {!!row.proxyQuantity && <span className="ml-2 text-xs text-amber-200">Proxy ×{row.proxyQuantity}</span>}
      </button>
      {dot && <span role="img" aria-label={`${row.missing} missing`} title={`${row.missing} missing`} className={cn("h-2 w-2 shrink-0 rounded-full", dot)} />}
      <span className="ml-auto shrink-0 [&_.mtg-symbol-group]:flex-nowrap">{row.card?.manaCost && <ManaCost value={row.card.manaCost} />}</span>
      <span className="w-14 shrink-0 text-right text-xs tabular-nums text-[var(--app-muted)]">{row.card ? priceLabel(row.card.prices) : ""}</span>
      {props.canEdit && <DeckRowStepper row={row} onEdit={props.onEdit} onMenu={props.onMenu}
        className="absolute right-0 top-0 hidden group-focus-within/card:flex group-hover/card:flex" />}
    </li>
  );
}

function TextDeckView(props: DeckViewProps) {
  return (
    <div className="space-y-3">
      {props.groups.map((group) => (
        <section key={group.label} data-deck-group={group.label} className="app-panel overflow-hidden">
          <GroupHeader
            label={group.label}
            rows={group.rows}
            quantity={group.quantity}
          />
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-stone-300">
                <tr>
                  {props.canEdit ? (
                    <th className="px-2 py-1.5">Select</th>
                  ) : null}
                  <th className="px-2 py-1.5">Qty</th>
                  <th className="px-2 py-1.5">Card</th>
                  <th className="px-2 py-1.5">Mana</th>
                  <th className="px-2 py-1.5">Type</th>
                  <th className="px-2 py-1.5">Section</th>
                  {props.showOwnership && <th className="px-2 py-1.5">Owned</th>}
                  {props.showPrivateInventory ? (
                    <th className="px-2 py-1.5">Commit</th>
                  ) : null}
                  <th className="px-2 py-1.5">Price</th>
                  <th className="px-2 py-1.5">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {group.rows.map((row) => (
                  <TextDeckRow key={row.id} row={row} {...props} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

function TextDeckRow({
  row,
  ...props
}: { row: DeckEditorRow } & DeckViewProps) {
  const expanded = props.expanded === row.id;
  return (
    <tr
      className={cn(
        "border-t border-[#252d28] align-middle hover:bg-emerald-950/20",
        expanded && "bg-cyan-950/20",
      )}
      data-deck-row={row.id}
      draggable={props.canEdit}
      onMouseEnter={() => props.setPreviewRowId(row.id)}
    >
      {props.canEdit ? (
        <td className="px-2 py-1.5">
          <input
            aria-label={`Select ${row.cardName}`}
            type="checkbox"
            checked={props.selected.has(row.id)}
            onChange={(event) =>
              props.toggleSelected(row.id, event.target.checked)
            }
          />
        </td>
      ) : null}
      <td className="whitespace-nowrap px-2 py-1.5 text-right font-semibold text-stone-100">
        {props.canEdit ? <DeckRowStepper row={row} onEdit={props.onEdit} className="inline-flex" /> : row.quantity}
      </td>
      <td className="min-w-[220px] px-2 py-1.5">
        <button
          type="button"
          className="text-left font-medium text-cyan-100 hover:text-amber-100 hover:underline"
          onClick={() => props.setExpanded(row.id)}
          onFocus={() => props.setPreviewRowId(row.id)}
        >
          {row.cardName}
          {!!row.proxyQuantity && <span className="ml-2 text-xs text-amber-200">Proxy ×{row.proxyQuantity}</span>}
        </button>
        {row.card ? (
          <div className="text-[11px] text-stone-500">
            {row.card.setCode.toUpperCase()} #{row.card.collectorNumber}
          </div>
        ) : null}
      </td>
      <td className="whitespace-nowrap px-2 py-1.5 text-xs text-stone-300">
        <ManaCost value={row.card?.manaCost ?? null} />
      </td>
      <td className="max-w-[20rem] px-2 py-1.5 text-xs text-stone-300">
        <span className="line-clamp-1">
          {row.card?.typeLine ?? row.matchType}
        </span>
      </td>
      <td className="whitespace-nowrap px-2 py-1.5 text-xs text-stone-300">
        {deckSectionLabel(row.section)}
      </td>
      {props.showOwnership && <td className="px-2 py-1.5">
        {listOwnershipBadge(row, props.showPrivateInventory)}
      </td>}
      {props.showPrivateInventory ? (
        <td className="px-2 py-1.5">{listCommitmentBadge(row)}</td>
      ) : null}
      <td className="whitespace-nowrap px-2 py-1.5 text-xs text-stone-300">
        {priceLabel(row.card?.prices)}
      </td>
      <td className="px-2 py-1.5 text-right">
        <CardActions
          move={props.canEdit ? () => props.onMove(row.id) : undefined}
          name={`${row.cardName} from ${deckSectionLabel(row.section)}`}
          expanded={expanded}
          toggleExpanded={() => props.setExpanded(row.id)}
        />
      </td>
    </tr>
  );
}

function VisualDeckView(props: DeckViewProps & { mode: "grid" | "spoiler" }) {
  const tileClass = props.mode === "spoiler" ? "w-56" : "w-40";
  return (
    <div className="space-y-4">
      {props.groups.map((group) => (
        <section key={group.label} data-deck-group={group.label} className="app-panel p-3">
          <GroupHeader
            label={group.label}
            rows={group.rows}
            quantity={group.quantity}
          />
          <div className="mt-3 flex flex-wrap gap-3">
            {group.rows.map((row) => {
              const expanded = props.expanded === row.id;
              return (
                <article
                  key={row.id}
                  className={cn(
                    tileClass,
                    "app-card p-2",
                    expanded && "ring-1 ring-cyan-600",
                  )}
                  data-deck-row={row.id}
                  draggable={props.canEdit}
                  onMouseEnter={() => props.setPreviewRowId(row.id)}
                >
                  {props.canEdit ? (
                    <input
                      aria-label={`Select ${row.cardName}`}
                      type="checkbox"
                      checked={props.selected.has(row.id)}
                      onChange={(event) =>
                        props.toggleSelected(row.id, event.target.checked)
                      }
                    />
                  ) : null}
                  <DeckCardImageFlipper row={row} className="mt-1" onOpen={() => props.setExpanded(row.id)} />
                  <button
                    type="button"
                    className="mt-1 block w-full text-left"
                    onClick={() => props.setExpanded(expanded ? null : row.id)}
                    onFocus={() => props.setPreviewRowId(row.id)}
                  >
                    <div className="mt-2 font-semibold text-cyan-100">
                      {row.quantity} {row.cardName}
                    </div>
                    <div className="text-xs text-stone-400">
                      {row.card?.setCode.toUpperCase() ?? "—"} ·{" "}
                      {priceLabel(row.card?.prices)}
                    </div>
                  </button>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {props.showOwnership && listStatusBadges(row, props.showPrivateInventory)}
                  </div>
                  <div className="mt-2 space-y-2">
                    {props.canEdit && <DeckRowStepper row={row} onEdit={props.onEdit} className="inline-flex" />}
                    <CardActions
          move={props.canEdit ? () => props.onMove(row.id) : undefined}
          name={`${row.cardName} from ${deckSectionLabel(row.section)}`}
                      expanded={expanded}
                      toggleExpanded={() => props.setExpanded(row.id)}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function GroupHeader({
  label,
  rows,
  quantity,
}: {
  label: string;
  rows: DeckEditorRow[];
  quantity: number;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2a332d] bg-[#121915] px-3 py-2">
      <h2 className="text-xl font-semibold">
        {label}{" "}
        <span className="text-sm text-stone-400">
          ({quantity} cards · {rows.length} rows)
        </span>
      </h2>
    </div>
  );
}

function CardActions({
  name, move, expanded,
  toggleExpanded,
}: {
  name: string;
  move?: () => void;
  expanded: boolean;
  toggleExpanded: () => void;
}) {
  return (
    <span className="inline-flex flex-wrap gap-2">
    {move && <button type="button" className={filterButtonClass} aria-label={`Move ${name}`} onClick={move}>Move</button>}
    <button
      type="button"
      className="rounded-md border border-[#364139] px-2 py-1 text-xs text-stone-200 hover:border-cyan-700 hover:text-cyan-100"
      onClick={toggleExpanded}
      aria-label={
        expanded ? "Deck entry details open" : "Open deck entry details"
      }
    >
      {expanded ? "Details open" : "Details"}
    </button></span>
  );
}

function DeckEntryDrawer({
  startTab,
  deckId,
  row,
  sections,
  canEdit,
  showPrivateInventory,
  returnLocations,
  cardSearchEndpoint,
  onMove,
  onClose,
  previewOwned,
  previewCheapest,
}: {
  startTab: "overview" | "commit";
  deckId: string;
  row: DeckEditorRow | null;
  sections: DeckSection[];
  canEdit: boolean;
  showPrivateInventory: boolean;
  returnLocations: DeckReturnLocation[];
  cardSearchEndpoint: string;
  onMove: (id: string) => void;
  onClose: () => void;
  previewOwned: (rowId: string) => void;
  previewCheapest: (rowId: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<
    "overview" | "inventory" | "commit"
  >(startTab);
  const editVersion = JSON.stringify([
    row?.id,
    row?.quantity,
    row?.section,
    row?.notes,
    row?.card?.id,
    row?.committedQuantity,
    row?.commitOptions,
    row?.returnOptions,
    activeTab,
  ]);
  const drawerRef = useRef<HTMLDivElement>(null);
  const { canDiscard, afterReset } = useFormDiscardGuard(
    drawerRef,
    editVersion,
  );
  function closeDrawer() {
    if (canDiscard()) onClose();
  }
  if (!row) return null;
  const tabs = [
    { id: "overview", label: "Overview" },
    ...(showPrivateInventory
      ? [{ id: "inventory" as const, label: "Inventory" }]
      : []),
    ...(canEdit
      ? [
          {
            id: "commit" as const,
            label: "Edit",
          },
        ]
      : []),
  ] as const;

  return (
    <CardDrawer target={{ name: row.cardName, cardId: row.card?.id }} onClose={closeDrawer}
      personal={showPrivateInventory && !row.leaguePoolStatus}
      below={<div ref={drawerRef} onResetCapture={afterReset} className="deck-task-dialog">
        <div className="border-b border-zinc-800 pb-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-zinc-500">
              Deck entry details
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-zinc-400">
              <span>
                {row.quantity} in {deckSectionLabel(row.section)}
              </span>
              <ManaCost value={row.card?.manaCost ?? null} />
              {showPrivateInventory ? commitmentBadge(row) : null}
            </div>
            <p className="hidden text-sm text-zinc-400">
              {row.quantity} × {deckSectionLabel(row.section)} ·{" "}
              {row.card?.typeLine ?? row.matchType}
            </p>
          </div>
        </div>
        <div className="border-b border-zinc-800 pt-3">
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Deck row details"
          >
            {canEdit && <button type="button" className={filterPrimaryButtonClass}
              onClick={() => { if (canDiscard()) onMove(row.id); }}>Move cards</button>}
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={cn(
                  "rounded-t border border-b-0 border-zinc-800 px-3 py-2 text-sm text-zinc-300",
                  activeTab === tab.id
                    ? "bg-zinc-900 text-sky-100"
                    : "bg-zinc-950 hover:bg-zinc-900",
                )}
                onClick={() => {
                  if (tab.id !== activeTab && canDiscard())
                    setActiveTab(tab.id);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-3 pt-4">
          <RowEditor
            deckId={deckId}
            row={row}
            sections={sections}
            canEdit={canEdit}
            showPrivateInventory={showPrivateInventory}
            returnLocations={returnLocations}
            cardSearchEndpoint={cardSearchEndpoint}
            activeTab={activeTab}
            previewOwned={previewOwned}
            previewCheapest={previewCheapest}
          />
        </div>
      </div>} />
  );
}

function RowEditor({
  deckId,
  row,
  sections,
  canEdit,
  showPrivateInventory,
  returnLocations,
  cardSearchEndpoint,
  activeTab,
  previewOwned,
  previewCheapest,
}: {
  deckId: string;
  row: DeckEditorRow;
  sections: DeckSection[];
  canEdit: boolean;
  showPrivateInventory: boolean;
  returnLocations: DeckReturnLocation[];
  cardSearchEndpoint: string;
  activeTab: "overview" | "inventory" | "commit";
  previewOwned: (rowId: string) => void;
  previewCheapest: (rowId: string) => void;
}) {
  return (
    <div className="min-w-0 space-y-4">
      {activeTab === "overview" && <div>
        <DeckCardImageFlipper key={row.id} row={row} className="max-w-36" />
      </div>}
      <div className="space-y-3">
        {activeTab === "overview" ? (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-sky-100">
              {row.cardName}
            </h3>
            <p className="text-sm text-zinc-300">
              {row.card?.typeLine ?? "No selected printing"}
            </p>
            <p className="text-sm text-zinc-400">
              {row.card
                ? `${row.card.setCode.toUpperCase()} #${row.card.collectorNumber} · ${row.card.rarity} · ${priceLabel(row.card.prices)}`
                : "Generic card row"}
            </p>
            {showPrivateInventory ? (
              <>
                <div className="mt-2">{commitmentBadge(row)}</div>

              </>
            ) : null}
          </div>
        ) : null}
        {activeTab === "inventory" ? (
          <div className="space-y-3">
            {row.proxyQuantity !== undefined && showPrivateInventory && canEdit && (
              <form action={setDeckProxyCount} className="space-y-2 rounded border border-zinc-700 p-3 text-sm">
                <input type="hidden" name="deckId" value={deckId} />
                <input type="hidden" name="deckCardId" value={row.id} />
                <input type="hidden" name="previous" value={row.proxyQuantity} />
                <input type="hidden" name="realNeeded" value={row.commitmentMissing} />
                <p>{row.quantity} planned · {row.committedQuantity} physical · {row.proxyQuantity} proxies · {row.commitmentMissing - row.proxyQuantity} empty</p>
                <label className="flex flex-wrap items-center gap-2">
                  Private proxy count
                  <input type="number" name="quantity" required min={0} max={row.commitmentMissing}
                    defaultValue={row.proxyQuantity} key={row.proxyQuantity} className="w-20 rounded border border-zinc-700 bg-zinc-900 px-2 py-1" />
                  <button className={filterPrimaryButtonClass}>Save proxies</button>
                </label>
                <p className="text-xs text-zinc-400">You still need {row.commitmentMissing} real copies. Pulling a real card replaces a proxy first.</p>
              </form>
            )}
            <InventoryBreakdown
              row={row}
              showPrivateInventory={showPrivateInventory}
            />
            {canEdit ? (
              <div className="flex flex-wrap gap-2 rounded border border-zinc-800 bg-zinc-900/40 p-2 text-sm">
                <button
                  type="button"
                  className={cn(
                    filterPrimaryButtonClass,
                    "px-2 py-1 border-emerald-700 text-emerald-100 hover:bg-emerald-950/40",
                  )}
                  onClick={() => previewOwned(row.id)}
                >
                  Use owned printing
                </button>
                <button
                  type="button"
                  className="rounded border border-sky-700 px-2 py-1 text-sky-100"
                  onClick={() => previewCheapest(row.id)}
                >
                  Use cheapest printing
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
        {canEdit ? (
          <div className="space-y-3">
            {activeTab === "overview" ? (
              <form
                action={updateDeckCard}
                className="grid gap-3 rounded border border-zinc-800 p-3 md:grid-cols-3"
              >
                <input type="hidden" name="deckId" value={deckId} />
                <input type="hidden" name="deckCardId" value={row.id} />
                <label className={filterFieldClass}>
                  Quantity
                  <input
                    name="quantity"
                    type="number"
                    min={Math.max(1, row.committedQuantity)}
                    defaultValue={row.quantity}
                    className={cn(filterInputClass, "mt-1 w-full")}
                  />
                  {row.committedQuantity > 0 && <span className="text-xs">Return committed copies before lowering the quantity below {row.committedQuantity}.</span>}
                </label>
                <input type="hidden" name="section" value={row.section} />
                <label className={cn(filterFieldClass, "md:col-span-3")}>
                  Notes
                  <textarea
                    name="notes"
                    defaultValue={row.notes ?? ""}
                    className={cn(filterTextareaClass, "mt-1 w-full")}
                    rows={3}
                  />
                </label>
                <SubmitButton
                  pendingLabel="Saving…"
                  className={cn(filterPrimaryButtonClass, "md:col-span-2")}
                >
                  Save changes
                </SubmitButton>
              </form>
            ) : null}
            {activeTab === "commit" ? (
              <div className="space-y-3 rounded border border-zinc-800 p-3">
                <PrintingPicker
                  deckId={deckId}
                  row={row}
                  cardSearchEndpoint={cardSearchEndpoint}
                />
                {showPrivateInventory ? (
                  <>
                    <AddRealCopyToDeck deckId={deckId} row={row} />

                  </>
                ) : null}
                <form action={removeDeckCard}>
                  <input type="hidden" name="deckId" value={deckId} />
                  <input type="hidden" name="deckCardId" value={row.id} />
                  {row.committedQuantity > 0 ? (
                    <div className="mb-2">
                      <DeckStorageDestination locations={returnLocations} />
                    </div>
                  ) : null}
                  <SubmitButton
                    pendingLabel="Removing…"
                    className="rounded border border-red-800 px-3 py-2 text-red-200"
                    confirmMessage={
                      row.committedQuantity > 0
                        ? `Return committed copies of ${row.cardName} to the selected location, then remove this deck-list row? Inventory will not be deleted.`
                        : `Remove ${row.cardName} from this deck list? Inventory will not be modified.`
                    }
                  >
                    Remove
                  </SubmitButton>
                </form>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function DeckMoveWorkspace({ deckId, row, sections, locations, physical, onClose, onSaved }: {
  deckId: string; row: DeckEditorRow; sections: DeckSection[]; locations: DeckReturnLocation[];
  physical: boolean; onClose: () => void; onSaved: (notice: string) => void;
}) {
  const [task, setTask] = useState<"section" | "pull" | "return">("section");
  const [section, setSection] = useState(sections.find(value => value !== row.section) ?? row.section);
  const [handling, setHandling] = useState("keep");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(String(row.quantity));
  const mayReturn = physical && section === DeckSection.MAYBEBOARD && row.committedQuantity > 0;
  async function submit(fd: FormData) {
    setPending(true);
    setError("");
    try {
      const count = Number(fd.get("quantity"));
      let notice: string;
      if (task === "section") {
        const response = await fetch(`/api/decks/${deckId}/bulk-move`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rowIds: [row.id], section, quantity: count,
            expectedSection: row.section, expectedQuantity: row.quantity,
            maybeboardCommittedMode: handling, destinationLocationId: fd.get("destinationLocationId"),
            destinationLocationSection: fd.get("destinationLocationSection") }),
        });
        if (!response.ok) throw new Error((await response.json()).error ?? "The deck section could not be changed.");
        notice = `Moved ${count} × ${row.cardName} to ${deckSectionLabel(section)}.`;
      } else {
        const result = await movePhysicalDeckCopy(task, fd);
        if (result.error) throw new Error(result.error);
        const destination = task === "pull" ? "this deck" :
          [locations.find(location => location.id === fd.get("destinationLocationId"))?.name, fd.get("destinationLocationSection")].filter(Boolean).join(" / ");
        notice = `Moved ${count} × ${row.cardName} to ${destination}.`;
      }
      onSaved(notice);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The move could not be saved.");
    } finally { setPending(false); }
  }
  return <DeckWorkspaceDialog workspace title={`Move ${row.cardName}`} onClose={onClose} dismissible={!pending}>
    <p className="mb-4 text-sm">{deckSectionLabel(row.section)} · {row.quantity} listed{physical && ` · ${row.committedQuantity} physically in deck`}</p>
    <fieldset disabled={pending} className="min-w-0 space-y-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Move type">
        {(["section", ...(physical ? ["pull", "return"] as const : [])] as const).map(value =>
          <button key={value} type="button" aria-pressed={value === task}
            className={cn(filterButtonClass, value === task && filterSelectedClass)}
            onClick={() => { setTask(value); setError(""); }}>
            {value === "section" ? "Change deck section" : value === "pull" ? "Pull from storage" : "Return to storage"}
          </button>)}
      </div>
      {task === "section" && <form action={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
          <label className={filterFieldClass}>Destination deck section
            <select className={cn(filterSelectClass,"block w-full")} value={section}
              onChange={event => setSection(event.target.value as DeckSection)}>
              {sections.filter(value => value !== row.section).map(value =>
                <option key={value} value={value}>{deckSectionLabel(value)}</option>)}
            </select>
          </label>
          <label className={filterFieldClass}>Quantity
            <input name="quantity" type="number" min={1} max={row.quantity} required value={quantity}
              onChange={event => setQuantity(event.target.value)} className={cn(filterInputClass,"block w-full")} />
          </label>
        </div>
        {mayReturn && <label className={filterFieldClass}>Physical copies
          <select className={cn(filterSelectClass,"block w-full")} value={handling} onChange={event => setHandling(event.target.value)}>
            <option value="keep">Keep in deck</option><option value="return">Return to storage</option>
          </select>
        </label>}
        {mayReturn && handling === "return" && <DeckStorageDestination locations={locations}
          incomingQuantity={Math.min(Number(quantity),row.committedQuantity)} />}
        <SubmitButton className={filterPrimaryButtonClass} pendingLabel="Moving…">Move to {deckSectionLabel(section)}</SubmitButton>
      </form>}
      {task === "pull" && <CommitInventoryToDeck deckId={deckId} row={row} onSubmit={submit} />}
      {task === "return" && (row.returnOptions.length
        ? <ReturnCommittedCopies deckId={deckId} row={row} returnLocations={locations} onSubmit={submit} />
        : <p>No physical copies of this entry are in the deck.</p>)}
    </fieldset>
    {error && <p role="alert" className="mt-3">{error}</p>}
  </DeckWorkspaceDialog>;
}

function sortedCommitOptions(row: DeckEditorRow) {
  return [...row.commitOptions]
    .filter((option) => option.quantity > 0)
    .sort((a, b) => {
      if (a.matchType !== b.matchType) {
        return a.matchType === "exact" ? -1 : 1;
      }
      return (
        a.locationName.localeCompare(b.locationName) ||
        a.setCode.localeCompare(b.setCode) ||
        a.collectorNumber.localeCompare(b.collectorNumber)
      );
    });
}

function CommitInventoryToDeck({
  onSubmit,
  deckId,
  row,
}: {
  onSubmit: (fd: FormData) => Promise<void>;
  deckId: string;
  row: DeckEditorRow;
}) {
  const options = useMemo(() => sortedCommitOptions(row), [row]);
  const [selectedInventoryItemId, setSelectedInventoryItemId] = useState(
    options[0]?.inventoryItemId ?? "",
  );
  const selectedOption =
    options.find(
      (option) => option.inventoryItemId === selectedInventoryItemId,
    ) ?? options[0];
  const remainingNeeded = Math.max(
    0,
    row.commitmentMissing ?? row.quantity - row.committedQuantity,
  );
  const fullyCommitted =
    row.committedQuantity >= row.quantity || remainingNeeded <= 0;
  const quantityMax = selectedOption
    ? Math.max(1, Math.min(selectedOption.quantity, remainingNeeded))
    : 1;

  return (
    <section className="space-y-2 rounded border border-emerald-900 bg-emerald-950/10 p-2">
      <h4 className="font-semibold text-emerald-100">
        Commit inventory to deck
      </h4>
      <p className="text-xs text-zinc-300">
        Move available inventory copies into this deck&apos;s system location
        for this specific deck-list row.
      </p>
      {fullyCommitted ? (
        <p className="rounded border border-emerald-800 bg-emerald-950/40 p-2 text-sm text-emerald-100">
          This deck row is fully committed.
        </p>
      ) : options.length ? (
        <form
          action={onSubmit}
          className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"
        >
          <input type="hidden" name="deckId" value={deckId} />
          <input type="hidden" name="deckCardId" value={row.id} />
          <input type="hidden" name="sourceRevision" value={selectedOption?.revision ?? ""} />
          <label className={cn(filterFieldClass, "min-w-0 sm:col-span-2")}>
            Source inventory
            <select
              name="inventoryItemId"
              value={selectedOption?.inventoryItemId ?? ""}
              onChange={(event) =>
                setSelectedInventoryItemId(event.target.value)
              }
              className={cn(filterSelectClass, "mt-1 w-full min-w-0")}
            >
              {options.map((option) => (
                <option
                  key={option.inventoryItemId}
                  value={option.inventoryItemId}
                >
                  {deckCommitSourceLabel(option)} — {option.cardName} —{" "}
                  {option.setCode.toUpperCase()} #{option.collectorNumber} —{" "}
                  {option.quantity} available
                  {option.matchType === "other" ? " — other printing" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className={filterFieldClass}>
            Quantity
            <input
              key={selectedOption?.inventoryItemId ?? "quantity"}
              name="quantity"
              type="number"
              min={1}
              max={quantityMax}
              defaultValue={quantityMax}
              className={cn(filterInputClass, "mt-1 w-full")}
            />
          </label>
          <SubmitButton
            pendingLabel="Committing…"
            className={cn(
              filterPrimaryButtonClass,
              "self-end border-emerald-700 text-emerald-100 hover:bg-emerald-950/40",
            )}
          >
            Commit to deck
          </SubmitButton>
          {selectedOption ? (
            <p
              className="break-words text-xs text-zinc-300 sm:col-span-2"
              aria-live="polite"
            >
              Selected source: {deckCommitSourceLabel(selectedOption)} —{" "}
              {selectedOption.cardName} — {selectedOption.setCode.toUpperCase()}{" "}
              #{selectedOption.collectorNumber} — {selectedOption.quantity}{" "}
              available
              {selectedOption.matchType === "other" ? " — other printing" : ""}
            </p>
          ) : null}
          <p className="text-xs text-zinc-400 sm:col-span-2">
            {selectedOption
              ? `${remainingNeeded} still needed for this row; selected source has ${selectedOption.quantity} available.`
              : `${remainingNeeded} still needed for this row.`}
          </p>
        </form>
      ) : (
        <p className="rounded border border-zinc-800 p-2 text-sm text-zinc-400">
          No available inventory copies to commit for this row.
        </p>
      )}
    </section>
  );
}

function AddRealCopyToDeck({
  deckId,
  row,
}: {
  deckId: string;
  row: DeckEditorRow;
}) {
  const [selected, setSelected] = useState<DeckCardSearchResult | null>(null);
  const defaultCardId = selected?.cardId ?? row.card?.id ?? "";
  const remainingNeeded = Math.max(0, row.commitmentMissing);
  const defaultQuantity = Math.max(1, Math.min(remainingNeeded || 1, 1));
  const selectedLabel = selected
    ? `${selected.name} — ${selected.setCode.toUpperCase()} #${selected.collectorNumber}`
    : row.card
      ? `${row.card.name} — ${row.card.setCode.toUpperCase()} #${row.card.collectorNumber}`
      : "Find and select a printing";

  return (
    <section className="space-y-2 rounded border border-sky-900 bg-sky-950/10 p-2">
      <h4 className="font-semibold text-sky-100">Add real copy</h4>
      <p className="text-xs text-zinc-300">
        Add a physical copy of this card and commit it directly to this deck.
      </p>
      <DeckPrintingChooser
        cardName={row.cardName}
        selectedCardId={selected?.cardId}
        onSelect={setSelected}
      />
      <form action={addRealCopyToDeck} className="grid gap-2 md:grid-cols-4">
        <input type="hidden" name="deckId" value={deckId} />
        <input type="hidden" name="deckCardId" value={row.id} />
        <input type="hidden" name="cardId" value={defaultCardId} />
        <p className="text-xs text-zinc-300 md:col-span-4">
          Printing: <span className="text-sky-100">{selectedLabel}</span>
        </p>
        <label className={filterFieldClass}>
          Quantity
          <input
            name="quantity"
            type="number"
            min={1}
            max={Math.max(1, remainingNeeded)}
            defaultValue={defaultQuantity}
            className={cn(filterInputClass, "mt-1 w-full")}
          />
        </label>
        <label className={filterFieldClass}>
          Finish
          <select
            name="foilStatus"
            defaultValue={FoilStatus.NONFOIL}
            className={cn(filterSelectClass, "mt-1 w-full")}
          >
            <option value={FoilStatus.NONFOIL}>Nonfoil</option>
            <option value={FoilStatus.FOIL}>Foil</option>
            <option value={FoilStatus.ETCHED}>Etched</option>
          </select>
        </label>
        <label className={filterFieldClass}>
          Condition
          <input
            name="condition"
            defaultValue="NM"
            className={cn(filterInputClass, "mt-1 w-full")}
          />
        </label>
        <label className={filterFieldClass}>
          Language
          <input
            name="language"
            defaultValue="EN"
            className={cn(filterInputClass, "mt-1 w-full")}
          />
        </label>
        {remainingNeeded <= 0 ? (
          <p className="rounded border border-emerald-800 bg-emerald-950/30 p-2 text-sm text-emerald-100 md:col-span-4">
            This deck row is already fully committed.
          </p>
        ) : null}
        <SubmitButton
          pendingLabel="Adding and committing…"
          disabled={!defaultCardId || remainingNeeded <= 0}
          className={cn(
            filterPrimaryButtonClass,
            "md:col-span-4 border-sky-700 text-sky-100 hover:bg-sky-950/40",
          )}
        >
          Add and commit real copy
        </SubmitButton>
      </form>
    </section>
  );
}

function ReturnCommittedCopies({
  onSubmit,
  deckId,
  row,
  returnLocations,
}: {
  onSubmit: (fd: FormData) => Promise<void>;
  deckId: string;
  row: DeckEditorRow;
  returnLocations: DeckReturnLocation[];
}) {
  const options = useMemo(
    () => [...row.returnOptions].filter((option) => option.quantity > 0),
    [row.returnOptions],
  );
  const [selectedInventoryItemId, setSelectedInventoryItemId] = useState(
    options[0]?.inventoryItemId ?? "",
  );
  const selectedOption =
    options.find(
      (option) => option.inventoryItemId === selectedInventoryItemId,
    ) ?? options[0];
  const quantityMax = selectedOption ? Math.max(1, selectedOption.quantity) : 1;

  if (!options.length) {
    return null;
  }

  return (
    <section className="space-y-2 rounded border border-amber-900 bg-amber-950/10 p-2">
      <h4 className="font-semibold text-amber-100">Return committed copies</h4>
      <p className="text-xs text-zinc-300">
        Return physical inventory from this deck&apos;s system location. The
        deck-list row stays intact.
      </p>
      <form
        action={onSubmit}
        className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"
      >
        <input type="hidden" name="deckId" value={deckId} />
        <input type="hidden" name="deckCardId" value={row.id} />
          <input type="hidden" name="sourceRevision" value={selectedOption?.revision ?? ""} />
        <label className={cn(filterFieldClass, "sm:col-span-2")}>
          Committed source
          <select
            name="inventoryItemId"
            value={selectedOption?.inventoryItemId ?? ""}
            onChange={(event) => setSelectedInventoryItemId(event.target.value)}
            className={cn(filterSelectClass, "mt-1 w-full")}
          >
            {options.map((option) => (
              <option
                key={option.inventoryItemId}
                value={option.inventoryItemId}
              >
                {option.locationName} — {option.cardName} —{" "}
                {option.setCode.toUpperCase()} #{option.collectorNumber} —{" "}
                {option.foilStatus} · {option.quantity} committed
              </option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-2"><DeckStorageDestination locations={returnLocations} /></div>
        <label className={filterFieldClass}>
          Quantity
          <input
            key={selectedOption?.inventoryItemId ?? "return-quantity"}
            name="quantity"
            type="number"
            min={1}
            max={quantityMax}
            defaultValue={1}
            className={cn(filterInputClass, "mt-1 w-full")}
          />
        </label>
        <SubmitButton
          pendingLabel="Returning…"
          className={cn(
            filterPrimaryButtonClass,
            "self-end border-amber-700 text-amber-100 hover:bg-amber-950/40",
          )}
        >
          Return to inventory
        </SubmitButton>
      </form>
    </section>
  );
}

function PrintingPicker({
  deckId,
  row,
  cardSearchEndpoint,
}: {
  deckId: string;
  row: DeckEditorRow;
  cardSearchEndpoint: string;
}) {
  const [selected, setSelected] = useState<DeckCardSearchResult | null>(null);
  const [changeStatus, setChangeStatus] = useState("");

  async function changePrinting() {
    if (!selected) return;
    setChangeStatus("Changing printing…");
    const res = await fetch(
      `/api/decks/${deckId}/cards/${row.id}/change-printing`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId: selected.cardId }),
      },
    );
    if (!res.ok) {
      setChangeStatus((await res.json()).error ?? "Change printing failed.");
      return;
    }
    window.location.reload();
  }

  return (
    <div className="space-y-2">
      <h4 className="font-semibold">Change printing</h4>
      <DeckPrintingChooser
        cardName={row.cardName}
        selectedCardId={selected?.cardId}
        onSelect={setSelected}
        showOwnership
        cardSearchEndpoint={cardSearchEndpoint}
      />
      {changeStatus ? (
        <p className="text-xs text-zinc-400" aria-live="polite">
          {changeStatus}
        </p>
      ) : null}
      <button
        type="button"
        disabled={!selected}
        className="rounded border border-sky-700 px-3 py-2 text-sky-100 disabled:opacity-60"
        onClick={changePrinting}
      >
        Change to selected printing
      </button>
    </div>
  );
}

function OptimizationPreview({
  preview,
  included,
  setIncluded,
  applyPreview,
  cancel,
  pending,
}: {
  preview: DeckOptimizationPreview;
  included: Set<string>;
  setIncluded: React.Dispatch<React.SetStateAction<Set<string>>>;
  applyPreview: () => void;
  cancel: () => void;
  pending: boolean;
}) {
  return (
    <section className="space-y-3 rounded border border-sky-900 bg-sky-950/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">
          Inline printing-change preview
        </h2>
        <p className="text-sm text-zinc-300">
          {preview.summary.changeRows} changes available ·{" "}
          {preview.summary.noChangeRows} unchanged/no suitable change
        </p>
      </div>
      <div className="overflow-x-auto rounded border border-zinc-800">
        <table className="min-w-full text-sm">
          <thead className="bg-zinc-900 text-left text-zinc-300">
            <tr>
              <th className="p-2">Apply</th>
              <th className="p-2">Current printing</th>
              <th className="p-2">Proposed printing</th>
              <th className="p-2">Current price</th>
              <th className="p-2">Proposed price</th>
              <th className="p-2">Owned status</th>
              <th className="p-2">Reason/status</th>
            </tr>
          </thead>
          <tbody>
            {preview.rows.map((row) => (
              <tr
                key={row.deckCardId}
                className="border-t border-zinc-800 align-top"
              >
                <td className="p-2">
                  <input
                    type="checkbox"
                    disabled={!row.willChange}
                    checked={included.has(row.deckCardId)}
                    onChange={(event) =>
                      setIncluded((current) => {
                        const next = new Set(current);
                        if (event.target.checked) next.add(row.deckCardId);
                        else next.delete(row.deckCardId);
                        return next;
                      })
                    }
                  />
                </td>
                <td className="p-2">
                  {row.current ? (
                    <PreviewPrinting printing={row.current} />
                  ) : (
                    "No printing"
                  )}
                </td>
                <td className="p-2">
                  {row.proposed ? (
                    <PreviewPrinting printing={row.proposed} />
                  ) : (
                    <span className="text-zinc-500">No proposed change</span>
                  )}
                </td>
                <td className="p-2">
                  {formatMoney(row.current?.priceUsd)}
                </td>
                <td className="p-2">
                  {formatMoney(row.proposed?.priceUsd)}
                </td>
                <td className="p-2">
                  Current owned {row.currentOwnedQuantity}/{row.quantity}
                  <br />
                  Proposed owned {row.proposedOwnedQuantity}/{row.quantity}
                </td>
                <td className="p-2">
                  <span
                    className={
                      row.willChange ? "text-emerald-300" : "text-zinc-400"
                    }
                  >
                    {row.statusLabel}
                  </span>
                  {row.warnings.map((warning) => (
                    <div key={warning} className="text-xs text-amber-200">
                      {warning}
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        disabled={
          pending ||
          !preview.rows.some(
            (row) => row.willChange && included.has(row.deckCardId),
          )
        }
        className="rounded border border-sky-700 px-3 py-2 text-sky-100 disabled:opacity-60"
        onClick={applyPreview}
      >
        Apply selected changes
      </button>
      <button
        type="button"
        className="ml-2 rounded border border-zinc-700 px-3 py-2"
        onClick={cancel}
      >
        Cancel preview
      </button>
    </section>
  );
}

function PreviewPrinting({
  printing,
}: {
  printing: {
    name: string;
    setCode: string;
    setName: string | null;
    collectorNumber: string;
    rarity: string;
    priceUsd: number | null;
  };
}) {
  return (
    <div>
      <div className="font-medium text-sky-100"><CardLink name={printing.name} setCode={printing.setCode} collectorNumber={printing.collectorNumber} /></div>
      <div className="flex items-center gap-2 text-xs text-zinc-400">
        <SetSymbol
          setCode={printing.setCode}
          setName={printing.setName}
          rarity={printing.rarity}
        />
        {printing.setCode.toUpperCase()} #{printing.collectorNumber}
      </div>
    </div>
  );
}

function BulkCommitPreview({
  deckId,
  moves,
  cancel,
}: {
  deckId: string;
  moves: Array<{
    deckCardId: string;
    inventoryItemId: string;
    sourceRevision: string;
    quantity: number;
    cardName: string;
    source: string;
    availableExact: number;
    availableOther: number;
    alreadyCommitted: number;
    needed: number;
    remainingMissing: number;
    warning: string;
  }>;
  cancel: () => void;
}) {
  return (
    <section className="rounded border border-emerald-800 bg-emerald-950/10 p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-emerald-100">
          Preview available copies for this deck
        </h3>
        <button
          type="button"
          className="rounded border border-zinc-700 px-2 py-1"
          onClick={cancel}
        >
          Cancel
        </button>
      </div>
      <p className="mt-1 text-zinc-400">
        Review proposed moves before applying. This preview only pulls from
        available inventory, never from other deck locations.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full text-left text-xs">
          <thead className="text-zinc-300">
            <tr>
              <th className="p-2">Deck card</th>
              <th className="p-2">Needed</th>
              <th className="p-2">Already committed</th>
              <th className="p-2">Available exact</th>
              <th className="p-2">Available other</th>
              <th className="p-2">Proposed source</th>
              <th className="p-2">Proposed quantity</th>
              <th className="p-2">Remaining missing</th>
              <th className="p-2">Warnings</th>
            </tr>
          </thead>
          <tbody>
            {moves.map((move) => (
              <tr key={move.deckCardId} className="border-t border-zinc-800">
                <td className="p-2"><CardLink name={move.cardName} /></td>
                <td className="p-2">{move.needed}</td>
                <td className="p-2">{move.alreadyCommitted}</td>
                <td className="p-2">{move.availableExact}</td>
                <td className="p-2">{move.availableOther}</td>
                <td className="p-2">{move.source}</td>
                <td className="p-2">{move.quantity}</td>
                <td className="p-2">{move.remainingMissing}</td>
                <td className="p-2 text-amber-200">{move.warning || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form
        action={async fd => { await bulkCommitDeckCardsToDeck(fd); cancel(); }}
        className="mt-3 flex flex-wrap items-center gap-3"
      >
        <input type="hidden" name="deckId" value={deckId} />
        <input
          type="hidden"
          name="movesJson"
          value={JSON.stringify(
            moves.map((move) => ({
              deckCardId: move.deckCardId,
              inventoryItemId: move.inventoryItemId,
              sourceRevision: move.sourceRevision,
              quantity: move.quantity,
            })),
          )}
        />
        <SubmitButton
          pendingLabel="Committing…"
          className={cn(
            filterPrimaryButtonClass,
            "border-emerald-700 text-emerald-100 hover:bg-emerald-950/40",
          )}
        >
          Apply commit preview
        </SubmitButton>
        <span className="text-zinc-400">
          {moves.reduce((total, move) => total + move.quantity, 0)} cards will
          move into this deck.
        </span>
      </form>
    </section>
  );
}
