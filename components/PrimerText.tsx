"use client";

import { useMemo, type ReactNode } from "react";
import { normalizeCardName } from "@/lib/card-face-name";
import { parsePrimer, type PrimerSpan } from "@/lib/primer-text";
import { CardLink } from "./CardLink";

/** The printings the deck uses, so a card in the primer opens as the one on the list. */
export type PrimerCards = Record<string, string>;

export function PrimerText({ source, cards }: { source: string; cards: PrimerCards }) {
  const blocks = useMemo(() => parsePrimer(source), [source]);
  const show = (spans: PrimerSpan[]): ReactNode => spans.map((span, index) =>
    span.kind === "card" ? <CardLink key={index} name={span.name} cardId={cards[normalizeCardName(span.name)]} />
    : span.kind === "link" ? <a key={index} href={span.href} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all underline">{span.text}</a>
    : span.kind === "text" ? span.text
    : span.kind === "bold" ? <strong key={index}>{show(span.spans)}</strong>
    : <em key={index}>{show(span.spans)}</em>);
  const lines = (rows: PrimerSpan[][]) => rows.map((row, index) => <span key={index}>{index > 0 && <br />}{show(row)}</span>);
  const headings = blocks.filter((block) => block.kind === "heading");
  return (
    <div className="primer-text">
      {headings.length > 2 && (
        <nav aria-label="Primer contents" className="primer-contents">
          <ul>{headings.map((heading) => <li key={heading.id} data-level={heading.level}><a href={`#${heading.id}`}>{heading.text}</a></li>)}</ul>
        </nav>
      )}
      {blocks.map((block, index) => {
        if (block.kind === "rule") return <hr key={index} />;
        if (block.kind === "heading") {
          // The page already has its h1.
          const Heading = (["h2", "h3", "h4"] as const)[block.level - 1];
          return <Heading key={index} id={block.id}>{show(block.spans)}</Heading>;
        }
        if (block.kind === "list") {
          const List = block.ordered ? "ol" : "ul";
          return <List key={index}>{block.items.map((item, at) => <li key={at}>{show(item)}</li>)}</List>;
        }
        return block.kind === "quote" ? <blockquote key={index}>{lines(block.lines)}</blockquote> : <p key={index}>{lines(block.lines)}</p>;
      })}
    </div>
  );
}
