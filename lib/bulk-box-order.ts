type BoxLocation = {
  id: string;
  name: string;
  type?: string | null;
  parentLocationId?: string | null;
};

export function bulkBoxNumber(name: string): string | null {
  const digits = name.trim().match(/(\d+)$/)?.[1];
  return digits ? digits.replace(/^0+(?=\d)/, "") : null;
}

// Ascending numeric order, without rounding long identifiers or comparing color
// prefixes. Reversing this puts numbered boxes ahead of unnamed/unnumbered stock.
export function compareBulkBoxNumbers(a?: string | null, b?: string | null) {
  if (a === b) return 0;
  if (a == null) return b == null ? 0 : -1;
  if (b == null) return 1;
  return a.length - b.length || a.localeCompare(b);
}

// Resolve once per location, not for each comparison of physical inventory lots.
// A Vault defines the physical box: a child/section number or a parent room's
// year must not replace its number. Other location types use the nearest number.
export function bulkBoxNumbers(locations: BoxLocation[]) {
  const byId = new Map(locations.map(location => [location.id, location]));
  return new Map(locations.map(location => {
    let current: BoxLocation | undefined = location;
    let nearest: string | null = null;
    const seen = new Set<string>();
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      const number = bulkBoxNumber(current.name);
      nearest ??= number;
      if (current.type?.trim().toLowerCase() === "vault") return [location.id, number] as const;
      current = current.parentLocationId ? byId.get(current.parentLocationId) : undefined;
    }
    return [location.id, nearest] as const;
  }));
}
