import type { AcquisitionReviewEvidence } from "./acquisition-review-evidence";

export type TokenReverse = "MARKETING" | "CARD_BACK" | "OTHER_NON_TOKEN";
export type TokenSide = "FRONT" | "BACK";

// Positive advertising/back evidence is a review suggestion, never a substitute
// for a missing scan or an automatic Inventory confirmation.
export function classifyTokenSide(
  evidence: AcquisitionReviewEvidence,
  status: string,
  hasTokenMatch: boolean,
): "TOKEN" | "MARKETING" | "CARD_BACK" | "UNKNOWN" {
  if (!evidence || ["PENDING", "RUNNING", "WAITING", "FAILED"].includes(status))
    return "UNKNOWN";
  if (hasTokenMatch) return "TOKEN";
  const readings = [
    ...evidence.observations.map((o) =>
      [
        ...o.text.title,
        ...o.text.footer,
        ...o.lines.map((line) => line.text),
        ...(o.footerLines?.map((line) => line.text) ?? []),
      ].join(" "),
    ),
    ...(evidence.photoText?.readings.map((r) => r.text.join(" ")) ?? []),
  ];
  // Do not combine unrelated orientations to manufacture a complete slogan.
  for (const raw of readings) {
    const text = raw.normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
    // Weak title/collector matches can occur on ads. A visible token type line
    // still vetoes classification, even when the catalog is unavailable.
    if (
      /\btoken\s+(?:(?:legendary|snow)\s+)?(?:creature|artifact|enchantment|land)\b/.test(
        text,
      )
    )
      return "UNKNOWN";
  }
  for (const raw of readings) {
    const text = raw.normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
    if (
      /\bdeckmaster\b/.test(text) &&
      /\bmagic\b/.test(text) &&
      /\bthe gathering\b/.test(text)
    )
      return "CARD_BACK";
    const arena =
      /\b(?:mtg\s*arena|magic(?:\s*[:\u2014-])?\s*(?:the gathering\s*)?arena|mtgarena\.(?:com|wizards\.com))\b/.test(
        text,
      );
    const invitation =
      /\b(?:play (?:for )?free|download(?: now)?|learn (?:how )?to play|join (?:the|us)|start playing|play now)\b/.test(
        text,
      );
    const official =
      /\b(?:magic\.wizards\.com|mtgarena\.com|locator\.wizards\.com|magic(?:thegathering)?\.com)\b/.test(
        text,
      );
    const store =
      /\b(?:find (?:a |your )?(?:local )?(?:game )?store|store locator|friday night magic|wizards play network)\b/.test(
        text,
      );
    if ((arena && invitation) || (official && (invitation || store)))
      return "MARKETING";
  }
  return "UNKNOWN";
}

export function suggestedTokenReverse(
  sides: {
    side: string;
    classification: ReturnType<typeof classifyTokenSide>;
  }[],
): { tokenSide: TokenSide; reverse: TokenReverse } | null {
  const front = sides.find((s) => s.side === "FRONT")?.classification;
  const back = sides.find((s) => s.side === "BACK")?.classification;
  if (
    (front === "TOKEN" || front === "UNKNOWN") &&
    (back === "MARKETING" || back === "CARD_BACK")
  )
    return { tokenSide: "FRONT", reverse: back };
  if (
    (back === "TOKEN" || back === "UNKNOWN") &&
    (front === "MARKETING" || front === "CARD_BACK")
  )
    return { tokenSide: "BACK", reverse: front };
  return null;
}
