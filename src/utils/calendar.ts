import type {
  PageOrientation,
  PaperConfig,
  SpecialDateEntry,
  WeekStart,
} from '../types/print';

export const MIN_CALENDAR_YEAR = 1900;
export const MAX_CALENDAR_YEAR = 2100;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const COMMON_YEAR_MONTH_DAYS = [
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
] as const;

export const WEEKDAY_LABELS_SUN = [
  'SUN',
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
] as const;

export const WEEKDAY_LABELS_MON = [
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
  'SUN',
] as const;

export function clampCalendarYear(year: number): number {
  if (!Number.isFinite(year)) {
    return getDefaultCalendarYear();
  }
  return Math.min(
    MAX_CALENDAR_YEAR,
    Math.max(MIN_CALENDAR_YEAR, Math.round(year))
  );
}

/**
 * Smart seasonal default year for gift calendars:
 * October–December defaults to the upcoming year; January–September defaults to the current year.
 */
export function getDefaultCalendarYear(now: Date = new Date()): number {
  const monthIndex = now.getMonth(); // 0 = Jan ... 9 = Oct, 11 = Dec
  const targetYear = monthIndex >= 9 ? now.getFullYear() + 1 : now.getFullYear();
  return Math.min(MAX_CALENDAR_YEAR, Math.max(MIN_CALENDAR_YEAR, targetYear));
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
  const safeMonth = Math.min(12, Math.max(1, Math.floor(month)));
  if (safeMonth === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return COMMON_YEAR_MONTH_DAYS[safeMonth - 1];
}

/**
 * Maximum possible day for a calendar month across leap and common years
 * (used when validating stored custom dates so Feb 29 entries are never lost).
 */
export function getMaxCalendarDayForMonth(month: number): number {
  const safeMonth = Math.min(12, Math.max(1, Math.floor(month)));
  return safeMonth === 2 ? 29 : COMMON_YEAR_MONTH_DAYS[safeMonth - 1];
}

export function getOrientedPaperConfig(
  basePaper: PaperConfig,
  orientation: PageOrientation
): PaperConfig {
  if (orientation === 'portrait') {
    return basePaper;
  }
  return {
    ...basePaper,
    label:
      basePaper.id === 'a4'
        ? 'A4 Landscape (297 × 210 mm)'
        : 'US Letter Landscape (11 × 8.5 in)',
    widthPt: basePaper.heightPt,
    heightPt: basePaper.widthPt,
  };
}

/**
 * Returns 0 = Sunday ... 6 = Saturday for any valid Gregorian date using UTC math
 * so local device timezones never shift calendar grid placement.
 */
export function getUtcWeekday(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function getNthWeekdayOfMonth(
  year: number,
  month: number,
  targetWeekday: number, // 0 = Sun ... 6 = Sat
  nth: number
): number {
  const firstWeekday = getUtcWeekday(year, month, 1);
  const offset = (targetWeekday - firstWeekday + 7) % 7;
  return 1 + offset + (nth - 1) * 7;
}

function getLastWeekdayOfMonth(
  year: number,
  month: number,
  targetWeekday: number // 0 = Sun ... 6 = Sat
): number {
  const days = getDaysInMonth(year, month);
  const lastWeekday = getUtcWeekday(year, month, days);
  const offset = (lastWeekday - targetWeekday + 7) % 7;
  return days - offset;
}

/**
 * Dynamically computes the 11 standard US Federal Holidays for any year (1900–2100).
 * Keyed by `${month}-${day}`.
 */
export function getUsFederalHolidays(year: number): Record<string, string> {
  const mlkDay = getNthWeekdayOfMonth(year, 1, 1, 3);
  const presidentsDay = getNthWeekdayOfMonth(year, 2, 1, 3);
  const memorialDay = getLastWeekdayOfMonth(year, 5, 1);
  const laborDay = getNthWeekdayOfMonth(year, 9, 1, 1);
  const columbusDay = getNthWeekdayOfMonth(year, 10, 1, 2);
  const thanksgivingDay = getNthWeekdayOfMonth(year, 11, 4, 4);

  return {
    '1-1': "New Year's Day",
    [`1-${mlkDay}`]: 'MLK Jr. Day',
    [`2-${presidentsDay}`]: "Presidents' Day",
    [`5-${memorialDay}`]: 'Memorial Day',
    '6-19': 'Juneteenth',
    '7-4': 'Independence Day',
    [`9-${laborDay}`]: 'Labor Day',
    [`10-${columbusDay}`]: 'Columbus Day',
    '11-11': 'Veterans Day',
    [`11-${thanksgivingDay}`]: 'Thanksgiving',
    '12-25': 'Christmas Day',
  };
}

export interface CalendarCellData {
  day: number | null;
  columnIndex: number; // 0–6 within the displayed week
  isWeekend: boolean;
  holiday: string | null;
  specialDates: SpecialDateEntry[];
}

export interface MonthGridData {
  month: number; // 1–12
  monthName: string;
  monthShortName: string;
  monthNumberPadded: string; // "01" – "12"
  daysInMonth: number;
  weeks: CalendarCellData[][];
  monthSpecialDates: SpecialDateEntry[];
}

export function buildMonthGrid(
  year: number,
  month: number,
  weekStart: WeekStart,
  showUsHolidays: boolean,
  allSpecialDates: SpecialDateEntry[],
  holidaysMap?: Record<string, string>
): MonthGridData {
  const daysInMonth = getDaysInMonth(year, month);
  const firstDaySunIndex = getUtcWeekday(year, month, 1); // 0=Sun..6=Sat
  const leadingBlanks =
    weekStart === 'sunday' ? firstDaySunIndex : (firstDaySunIndex + 6) % 7;

  const activeHolidays = showUsHolidays
    ? holidaysMap ?? getUsFederalHolidays(year)
    : null;

  const monthSpecialDates = allSpecialDates
    .filter((entry) => entry.month === month && entry.day >= 1 && entry.day <= daysInMonth)
    .sort((a, b) => a.day - b.day);

  const specialByDay = new Map<number, SpecialDateEntry[]>();
  for (const entry of monthSpecialDates) {
    const existing = specialByDay.get(entry.day);
    if (existing) {
      existing.push(entry);
    } else {
      specialByDay.set(entry.day, [entry]);
    }
  }

  const totalSlots = leadingBlanks + daysInMonth;
  const rowCount = Math.ceil(totalSlots / 7);
  const weeks: CalendarCellData[][] = [];

  for (let row = 0; row < rowCount; row++) {
    const week: CalendarCellData[] = [];
    for (let col = 0; col < 7; col++) {
      const slotIndex = row * 7 + col;
      const dayNumber = slotIndex - leadingBlanks + 1;
      const isWeekend =
        weekStart === 'sunday' ? col === 0 || col === 6 : col === 5 || col === 6;

      if (dayNumber < 1 || dayNumber > daysInMonth) {
        week.push({
          day: null,
          columnIndex: col,
          isWeekend,
          holiday: null,
          specialDates: [],
        });
      } else {
        const key = `${month}-${dayNumber}`;
        week.push({
          day: dayNumber,
          columnIndex: col,
          isWeekend,
          holiday: activeHolidays ? activeHolidays[key] ?? null : null,
          specialDates: specialByDay.get(dayNumber) ?? [],
        });
      }
    }
    weeks.push(week);
  }

  return {
    month,
    monthName: MONTH_NAMES[month - 1],
    monthShortName: MONTH_SHORT_NAMES[month - 1],
    monthNumberPadded: String(month).padStart(2, '0'),
    daysInMonth,
    weeks,
    monthSpecialDates,
  };
}

/**
 * Simple deterministic word-wrapping helper for pure SVG <text> lines.
 * Packs all words onto every allowed line up to maxCharsPerLine before truncating overflow.
 */
export function wrapSvgLines(
  text: string,
  maxCharsPerLine: number,
  maxLines: number
): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return [];
  }

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';
  let truncated = false;

  for (const word of words) {
    const safeWord =
      word.length > maxCharsPerLine ? `${word.slice(0, maxCharsPerLine - 1)}…` : word;
    if (safeWord !== word) {
      truncated = true;
    }

    if (!current) {
      current = safeWord;
    } else if (current.length + 1 + safeWord.length <= maxCharsPerLine) {
      current = `${current} ${safeWord}`;
    } else if (lines.length < maxLines - 1) {
      lines.push(current);
      current = safeWord;
    } else {
      truncated = true;
      break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    const lastLine = lines[lastIdx];
    if (!lastLine.endsWith('…')) {
      lines[lastIdx] =
        lastLine.length >= maxCharsPerLine
          ? `${lastLine.slice(0, maxCharsPerLine - 1).trimEnd()}…`
          : `${lastLine}…`;
    }
  }

  return lines;
}

export function clampSvgLabel(text: string, maxChars: number): string {
  const cleaned = text.trim();
  if (cleaned.length <= maxChars) {
    return cleaned;
  }
  return `${cleaned.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}
