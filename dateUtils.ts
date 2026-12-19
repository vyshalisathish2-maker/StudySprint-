const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatDateToLocalISO(date: Date): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

export function getLocalTodayISO(referenceDate: Date = new Date()): string {
  return formatDateToLocalISO(referenceDate);
}

export function parseLocalISODate(iso: string): Date | null {
  if (typeof iso !== 'string') return null;
  const trimmed = iso.trim();
  const match = ISO_DATE_PATTERN.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return parsed;
}

export function isValidISODate(iso: string): boolean {
  return parseLocalISODate(iso) !== null;
}

export function isFutureDate(iso: string, todayISO: string = getLocalTodayISO()): boolean {
  if (!isValidISODate(iso) || !isValidISODate(todayISO)) return false;
  return iso > todayISO;
}

export function addDaysToISO(iso: string, deltaDays: number): string {
  const parsed = parseLocalISODate(iso);
  if (!parsed) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  const shifted = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate() + deltaDays
  );
  return formatDateToLocalISO(shifted);
}

/**
 * Exact calendar day difference (laterISO - earlierISO) using UTC midnight
 * of the calendar Y/M/D components to avoid DST drift.
 */
export function diffDaysISO(laterISO: string, earlierISO: string): number {
  const later = parseLocalISODate(laterISO);
  const earlier = parseLocalISODate(earlierISO);
  if (!later || !earlier) return 0;

  const utcLater = Date.UTC(later.getFullYear(), later.getMonth(), later.getDate());
  const utcEarlier = Date.UTC(earlier.getFullYear(), earlier.getMonth(), earlier.getDate());
  return Math.round((utcLater - utcEarlier) / 86_400_000);
}

/**
 * Returns the last 7 calendar days including today, ordered oldest -> today.
 */
export function getLast7CalendarDaysISO(todayISO: string = getLocalTodayISO()): string[] {
  const days: string[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    days.push(addDaysToISO(todayISO, offset));
  }
  return days;
}

export function formatDisplayDate(iso: string): string {
  const parsed = parseLocalISODate(iso);
  if (!parsed) return iso;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortWeekdayDate(iso: string): string {
  const parsed = parseLocalISODate(iso);
  if (!parsed) return iso;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
  });
}

export function formatMinutesAsDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}
