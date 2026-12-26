export const MAX_CARD_TAGS = 12;
/** One spelling for each tag. "#" separates tags in the text editor, so a tag cannot hold one. */
export function cleanCardTags(tags: readonly string[]) {
  const found = new Map<string, string>();
  for (const tag of tags) {
    const name = tag.replace(/[#\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 32).trim();
    if (name && !/^\d/.test(name) && !found.has(name.toLowerCase())) found.set(name.toLowerCase(), name);
  }
  return [...found.values()].slice(0, MAX_CARD_TAGS);
}
/** Split "1 Sol Ring #Ramp #Mana rock" into the card and its tags. "#12" stays: it is a collector number. */
export function splitTags(line: string) {
  const at = line.search(/\s#(?=[^\s#\d])/);
  return at < 0 ? { line, tags: [] } : { line: line.slice(0, at), tags: cleanCardTags(line.slice(at).split("#")) };
}
