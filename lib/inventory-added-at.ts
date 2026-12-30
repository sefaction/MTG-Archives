/**
 * "Date added" is when a stack's copies last joined their owner's collection:
 * an add, import, scan, trade or gift. Moving, splitting or committing copies
 * is not an addition, so those carry the date along instead of restarting it.
 */

/** Two stacks combined by a move keep the newer date, so recent cards stay easy to find. */
export function newestAddedAt(...dates: Date[]) {
  return new Date(Math.max(...dates.map(date => date.getTime())));
}

/** The date to put back when an addition is undone. Older audit records did not store one. */
export function addedAtBefore(before: unknown): Date | undefined {
  const value = before && typeof before === "object" ? (before as Record<string, unknown>).addedAt : undefined;
  const date = typeof value === "string" ? new Date(value) : undefined;
  return date && !Number.isNaN(date.getTime()) ? date : undefined;
}

export const ADDED_WITHIN_OPTIONS = [
  { value: "1", label: "Last 24 hours" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
] as const;

export type AddedFilter = { addedDays?: number; addedFrom?: string; addedTo?: string; addedZone?: string };

export function addedDay(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00Z`);
  // Reject dates that roll over, such as February 31.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : undefined;
}

export function addedTimeZone(value?: string) {
  if (!value) return undefined;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return value;
  } catch {
    return undefined;
  }
}

/** The moment a calendar day starts for someone in this time zone. */
function dayStart(day: string, zone: string, plusDays = 0) {
  const wanted = Date.parse(`${day}T00:00:00Z`) + plusDays * 86_400_000;
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric",
  });
  const shown = (time: number) => {
    const part = Object.fromEntries(clock.formatToParts(time).map(({ type, value }) => [type, Number(value)]));
    return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second);
  };
  // The second pass corrects a day whose clocks change near midnight.
  let time = wanted - (shown(wanted) - wanted);
  time -= shown(time) - wanted;
  return new Date(time);
}

/** The database condition for a date-added filter, or undefined when none is set. */
export function addedAtWhere(filters: AddedFilter, now = Date.now()) {
  if (filters.addedDays) {
    // Whole hours let repeated page reads reuse the same saved page.
    const hour = 3_600_000;
    return { gte: new Date(Math.floor(now / hour) * hour - filters.addedDays * 24 * hour) };
  }
  if (!filters.addedFrom && !filters.addedTo) return undefined;
  const zone = filters.addedZone ?? "UTC";
  return {
    ...(filters.addedFrom ? { gte: dayStart(filters.addedFrom, zone) } : {}),
    ...(filters.addedTo ? { lt: dayStart(filters.addedTo, zone, 1) } : {}),
  };
}
