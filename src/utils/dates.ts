const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Formats a Date object as local YYYY-MM-DD without UTC timezone drift.
 */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's local calendar date as YYYY-MM-DD.
 */
export function getTodayDateString(now: Date = new Date()): string {
  return formatLocalDate(now);
}

/**
 * Strictly validates a YYYY-MM-DD calendar date string, rejecting impossible
 * dates such as 2026-02-30, 2025-02-29, or 2026-13-01.
 */
export function isValidCalendarDate(dateStr: string): boolean {
  if (typeof dateStr !== 'string') return false;
  const trimmed = dateStr.trim();
  const match = ISO_DATE_REGEX.exec(trimmed);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;

  const constructed = new Date(year, month - 1, day);
  return (
    constructed.getFullYear() === year &&
    constructed.getMonth() === month - 1 &&
    constructed.getDate() === day
  );
}

/**
 * Parses a validated YYYY-MM-DD string into a local midnight Date.
 * Returns null if the string is invalid or an impossible calendar date.
 */
export function parseLocalDate(dateStr: string): Date | null {
  if (!isValidCalendarDate(dateStr)) return null;
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Adds (or subtracts) whole calendar days from a YYYY-MM-DD string safely across DST boundaries.
 */
export function addCalendarDays(dateStr: string, deltaDays: number): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) {
    throw new Error(`Invalid calendar date: ${dateStr}`);
  }
  const shifted = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + deltaDays);
  return formatLocalDate(shifted);
}

/**
 * Computes whole calendar days elapsed from `earlierDateStr` to `laterDateStr`.
 * Positive when laterDateStr > earlierDateStr, 0 when same day, negative if earlierDateStr is in the future.
 */
export function diffCalendarDays(earlierDateStr: string, laterDateStr: string): number {
  const a = parseLocalDate(earlierDateStr);
  const b = parseLocalDate(laterDateStr);
  if (!a || !b) return NaN;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / (24 * 60 * 60 * 1000));
}

/**
 * Formats YYYY-MM-DD into a clean human-readable date like "10 Dec 2026".
 */
export function formatDisplayDate(dateStr: string): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return dateStr;
  return parsed.toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats YYYY-MM-DD into a long editorial header date like "Thursday, 10 December 2026".
 */
export function formatEditorialDate(dateStr: string): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return dateStr;
  return parsed.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Returns short weekday name ("Mon", "Tue", ...) for a local YYYY-MM-DD date.
 */
export function getShortWeekday(dateStr: string): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return '';
  return parsed.toLocaleDateString(undefined, { weekday: 'short' });
}

/**
 * Returns a rolling 7-calendar-day array ending on `todayStr` (inclusive):
 * [today - 6, today - 5, ..., today].
 */
export function getRollingSevenDayDates(todayStr: string): string[] {
  const dates: string[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    dates.push(addCalendarDays(todayStr, offset));
  }
  return dates;
}

/**
 * Returns true if `dateStr` falls within today and the preceding 6 calendar days (inclusive),
 * and strictly excludes future dates (> todayStr).
 */
export function isWithinLastSevenDays(dateStr: string, todayStr: string): boolean {
  if (!isValidCalendarDate(dateStr) || !isValidCalendarDate(todayStr)) return false;
  const diff = diffCalendarDays(dateStr, todayStr);
  return diff >= 0 && diff <= 6;
}

/**
 * Returns true if `dateStr` falls within the previous rolling 7-calendar-day window
 * immediately before the current week: [today - 13 .. today - 7] (inclusive).
 */
export function isWithinPreviousSevenDays(dateStr: string, todayStr: string): boolean {
  if (!isValidCalendarDate(dateStr) || !isValidCalendarDate(todayStr)) return false;
  const diff = diffCalendarDays(dateStr, todayStr);
  return diff >= 7 && diff <= 13;
}

