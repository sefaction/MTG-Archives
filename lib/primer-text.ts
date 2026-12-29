/** A small, safe subset of Markdown for deck primers. Anything else stays as plain text; HTML is never read. */
export const MAX_PRIMER_LENGTH = 50_000;

export type PrimerSpan =
  | { kind: "text"; text: string }
  | { kind: "card"; name: string }
  | { kind: "link"; href: string; text: string }
  | { kind: "bold" | "italic"; spans: PrimerSpan[] };
export type PrimerBlock =
  | { kind: "heading"; level: 1 | 2 | 3; id: string; text: string; spans: PrimerSpan[] }
  | { kind: "paragraph" | "quote"; lines: PrimerSpan[][] }
  | { kind: "list"; ordered: boolean; items: PrimerSpan[][] }
  | { kind: "rule" };

export const PRIMER_OUTLINE = `# Game plan
What the deck is trying to do.

# Key cards
- [[Sol Ring]]: why it matters

# Opening hands
What to keep, and what to send back.

# How it wins

# Tricky matchups

# Possible changes
`;

const inline = /\[\[([^[\]\n]{1,150})\]\]|\[([^[\]\n]{1,300})\]\((https?:\/\/[^\s()]{1,1000})\)|\*\*(?=\S)([^\n]+?)\*\*|\*(?=[^\s*])([^*\n]+?)\*|(https?:\/\/[^\s<>()]{1,1000})/g;

export function primerSpans(text: string, depth = 0): PrimerSpan[] {
  const spans: PrimerSpan[] = [];
  let at = 0;
  for (const match of text.matchAll(inline)) {
    const [whole, card, label, href, bold, italic, bare] = match;
    // Emphasis inside emphasis only needs to go a couple of levels deep.
    if ((bold || italic) && depth > 2) continue;
    if (match.index > at) spans.push({ kind: "text", text: text.slice(at, match.index) });
    at = match.index + whole.length;
    if (card) spans.push(card.trim() ? { kind: "card", name: card.trim() } : { kind: "text", text: whole });
    else if (href) spans.push({ kind: "link", href, text: label });
    else if (bold) spans.push({ kind: "bold", spans: primerSpans(bold, depth + 1) });
    else if (italic) spans.push({ kind: "italic", spans: primerSpans(italic, depth + 1) });
    else {
      // A full stop after an address ends the sentence, not the address.
      const address = bare.replace(/[.,;:!?'"]+$/, "");
      spans.push({ kind: "link", href: address, text: address });
      at -= bare.length - address.length;
    }
  }
  if (at < text.length) spans.push({ kind: "text", text: text.slice(at) });
  return spans;
}

function plain(spans: PrimerSpan[]): string {
  return spans.map((span) => span.kind === "card" ? span.name : "spans" in span ? plain(span.spans) : span.text).join("");
}

export function parsePrimer(source: string): PrimerBlock[] {
  const blocks: PrimerBlock[] = [];
  let headings = 0, open = false;
  for (const raw of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    const last = open ? blocks.at(-1) : undefined;
    const heading = /^(#{1,3})\s+(\S.*)$/.exec(line);
    const item = /^(?:([-*+])|\d{1,3}[.)])\s+(\S.*)$/.exec(line);
    open = true;
    if (!line) open = false;
    else if (heading) {
      const spans = primerSpans(heading[2]);
      blocks.push({ kind: "heading", level: heading[1].length as 1 | 2 | 3, id: `primer-${++headings}`, text: plain(spans), spans });
      open = false;
    } else if (/^([-*_])(?:\s*\1){2,}$/.test(line)) {
      blocks.push({ kind: "rule" });
      open = false;
    } else if (item) {
      const ordered = !item[1];
      if (last?.kind === "list" && last.ordered === ordered) last.items.push(primerSpans(item[2]));
      else blocks.push({ kind: "list", ordered, items: [primerSpans(item[2])] });
    } else {
      const kind = line.startsWith(">") ? "quote" : "paragraph";
      const spans = primerSpans(kind === "quote" ? line.slice(1).trim() : line);
      if (last?.kind === kind) last.lines.push(spans);
      else blocks.push({ kind, lines: [spans] });
    }
  }
  return blocks;
}
