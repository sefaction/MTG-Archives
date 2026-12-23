import type { DeckFormat } from "@prisma/client";
import { normalizeCardName } from "./card-face-name";
import { isBasicLandCard } from "./card-types";
import { playablePaper } from "./connector-availability-stock";
import { type Card, type Row, commander, faces, key, played, quantity, record } from "./connector-strategy-data";

export function legality(card: Card, format: DeckFormat) {
  const status = record(card.legalities)[format.toLowerCase()];
  return typeof status === "string" && ["legal", "banned", "not_legal", "restricted"].includes(status)
    ? status : null;
}

function identity(card: Card) {
  const colors = card.colorIdentity;
  return Array.isArray(colors) && colors.every(color => typeof color === "string" && /^[WUBRG]$/.test(color))
    ? colors as string[] : null;
}

export function commandColors(rows: Row[]) {
  const commanders = rows.filter(row => played(row) && commander(row));
  const colors = commanders.map(row => row.card && identity(row.card));
  return !commanders.length || colors.includes(null) ? null : new Set(colors.flatMap(value => value ?? []));
}

export function colorCheck(card: Card, allowed: ReturnType<typeof commandColors>) {
  const colors = identity(card);
  if (!colors || !allowed) return null;
  return colors.every(color => allowed.has(color));
}

function front(card: Card) {
  const face = faces(card)[0];
  return { text: face?.oracleText ?? card.oracleText, type: face?.typeLine || card.typeLine.split("//")[0] };
}
function background(card: Card) {
  return /\blegendary\b.*\benchantment\b.*\bbackground\b/i.test(front(card).type);
}

function commanderEligible(card: Card) {
  const { text, type } = front(card);
  if (/\blegendary\b.*\bcreature\b/i.test(type) || /\bcan be your commander\b/i.test(text ?? "")) return true;
  if (/\blegendary\b.*\b(?:vehicle|spacecraft)\b/i.test(type)) return card.power && card.toughness ? true : null;
  return text == null || !type ? null : false;
}

export function pairing(a: Card, b: Card) {
  const left = front(a);
  const right = front(b);
  if (/^choose a background\b/im.test(left.text ?? "") && background(b) ||
      /^choose a background\b/im.test(right.text ?? "") && background(a)) return true;
  if (!left.text?.trim() || !right.text?.trim()) return null;
  const doctor = /^legendary creature\s*[—-]\s*time lord doctor\s*$/i;
  if (/^doctor['’]s companion\b/im.test(left.text) && doctor.test(right.type) ||
      /^doctor['’]s companion\b/im.test(right.text) && doctor.test(left.type)) return true;
  const ability = (text: string) => normalizeCardName(
    text.split("\n").map(line => line.split("(")[0].trim()).find(line => /^(partner\b|friends forever$)/i.test(line)) ?? "",
  ).replace(/^partner\s*-\s*/, "partner-").replace(/^friends forever$/, "partner-friends forever");
  const x = ability(left.text);
  const y = ability(right.text);
  if (x.startsWith("partner with ") || y.startsWith("partner with "))
    return x === "partner with " + normalizeCardName(b.name) && y === "partner with " + normalizeCardName(a.name);
  return (x === "partner" || x.startsWith("partner-")) && x === y;
}

export function copyLimit(card: Card, format: DeckFormat) {
  if (legality(card, format) === "restricted") return 1;
  if (isBasicLandCard(card)) return Infinity;
  const text = front(card).text ?? "";
  const exception = /a deck can have (any number of|up to (\w+)) cards? named ([^.\n]+)/i.exec(text);
  if (exception && normalizeCardName(exception[3]) === normalizeCardName(card.name)) {
    if (!exception[2]) return Infinity;
    const number = exception[2].toLowerCase();
    const limit = Number(number) || ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"].indexOf(number);
    if (limit > 0) return limit;
  }
  return format === "COMMANDER" ? 1 : 4;
}

export function formatCheck(rows: Row[], format: DeckFormat) {
  const edh = format === "COMMANDER";
  const main = rows.filter(played);
  const side = rows.filter(row => row.section === "SIDEBOARD");
  const included = edh ? main : [...main, ...side];
  const size = quantity(main);
  const commanders = main.filter(commander);
  const colors = commandColors(main);
  const findings: { rule: string; severity: "unknown" | "violation"; message: string; rowId?: string; card?: string }[] = [];
  function flag(rule: string, message: string, row?: Row, unknown = false) {
    findings.push({ rule, message, severity: unknown ? "unknown" : "violation", rowId: row?.id, card: row?.cardName });
  }
  if (format === "CASUAL" || format === "OTHER") {
    flag("format", "No construction or legality rules are installed for this format.", undefined, true);
  } else {
    if (edh) {
      if (size !== 100) flag("CR 903.5a", "Commander requires 100 cards including commanders.");
      if (![1, 2].includes(quantity(commanders)) || commanders.some(row => row.quantity !== 1))
        flag("CR 903.3", "Choose one commander or a permitted pair of distinct commanders.");
      const [a, b] = commanders;
      const pair = commanders.length === 2 && a.card && b.card ? pairing(a.card, b.card) : null;
      if (commanders.length === 2 && !pair)
        flag("CR 702.124", pair === null ? "Missing pairing evidence." : "No compatible partner abilities found.", undefined, pair === null);
      for (const row of commanders) {
        if (!row.card || (pair && background(row.card))) continue;
        const ok = commanderEligible(row.card);
        if (!ok) flag("CR 903.3", ok === null ? "Commander eligibility is uncertain." : "No commander eligibility found.", row, ok === null);
      }
      if (side.length) flag("CR 903.5", "Sideboard excluded. Review companion or house rules separately.", undefined, true);
    } else {
      if (size < 60) flag("CR 100.2a", "Constructed requires at least 60 main-deck cards.");
      if (quantity(side) > 15) flag("CR 100.4a", "Sideboard exceeds 15 cards.");
      if (commanders.length) flag("format", "This format has no command zone.");
    }
    const copies = new Map<string, Row[]>();
    for (const row of included) {
      const card = row.card;
      if (!card) {
        flag("catalog", "Unresolved printing. Legality and copy exceptions unknown.", row, true);
        continue;
      }
      const group = copies.get(key(row)) ?? [];
      group.push(row);
      copies.set(key(row), group);
      const status = legality(card, format);
      if (!status) flag("Card.legalities", "No recognized local format status.", row, true);
      if (status === "banned" || status === "not_legal") flag("Card.legalities", status, row);
      if (!card.typeLine.trim()) flag("Card.typeLine", "Missing type information.", row, true);
      if (!playablePaper(card)) flag("Card.games/layout", "This printing is not playable on paper.", row);
      else if (!Array.isArray(card.games)) flag("Card.games", "Paper printing eligibility is uncertain.", row, true);
      if (edh) {
        const allowed = colorCheck(card, colors);
        if (!allowed) flag("CR 903.5c", allowed === null ? "Missing color identity." : "Outside commander color identity.", row, allowed === null);
      }
    }
    for (const group of copies.values()) {
      const restricted = group.some(row => legality(row.card!, format) === "restricted");
      const limit = Math.min(...group.map(row => copyLimit(row.card!, format)));
      if (quantity(group) > limit)
        flag(restricted ? "Card.legalities restricted" : edh ? "CR 903.5b" : "CR 100.2a",
          `${quantity(group)} copies by name across printings, limit ${limit}.`, group[0]);
    }
  }
  return {
    format, size, sideboard: quantity(side), colors: edh && colors ? [...colors] : null,
    status: findings.some(f => f.severity === "violation") ? "violations" : findings.length ? "unknown" : "noViolationsFound",
    findings, basis: "Local Card.legalities and Oracle data at catalogRevision. Constructed CR 100, Commander CR 903 and partner CR 702.124. No live ban-list check.",
  };
}
