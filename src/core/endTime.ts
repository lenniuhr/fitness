/** A workout past midnight is fine; a longer one than this is a typing mistake. */
const LONGEST_MS = 12 * 3600_000;

/**
 * The end of a workout from its start and a typed time of day ("19:15"). The
 * day follows from the start, so only the time has to be entered.
 */
export function endAt(startIso: string, time: string): string | undefined {
  const [, h, m] = /^(\d{1,2}):(\d{2})/.exec(time) ?? [];
  if (h === undefined) return undefined;
  const start = new Date(startIso);
  const end = new Date(start);
  end.setHours(Number(h), Number(m), 0, 0);
  if (end < start) end.setDate(end.getDate() + 1);
  return end.getTime() - start.getTime() <= LONGEST_MS ? end.toISOString() : undefined;
}
