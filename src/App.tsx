import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Download, Lock, Minus, Plus, Trash2 } from 'lucide-react';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { CalendarCanvas, THEME_OPTIONS } from './components/CalendarCanvas';
import type {
  HostContext,
  HostTier,
  PageOrientation,
  PaperSize,
  SpecialDateCategory,
  SpecialDateEntry,
  ThemeId,
  ToastNotice,
  WeekStart,
} from './types/print';
import {
  DEFAULT_HOST_CONTEXT,
  PAPER_CONFIGS,
  exportSvgStream,
  formatBytes,
  isStandaloneWindow,
  subscribeHostInit,
} from './utils/printBridge';
import { buildStorageKey, usePersistedFormState } from './utils/formStorage';
import {
  MAX_CALENDAR_YEAR,
  MIN_CALENDAR_YEAR,
  MONTH_NAMES,
  MONTH_SHORT_NAMES,
  clampCalendarYear,
  getDaysInMonth,
  getDefaultCalendarYear,
  getMaxCalendarDayForMonth,
  getOrientedPaperConfig,
  isLeapYear,
} from './utils/calendar';

interface CalendarFormState extends Record<string, unknown> {
  year: number;
  title: string;
  subtitle: string;
  recipientName: string;
  senderName: string;
  dedicationNote: string;
  includeCoverPage: boolean;
  orientation: PageOrientation;
  paperSize: PaperSize;
  weekStart: WeekStart;
  showUsHolidays: boolean;
  showNotesSection: boolean;
  specialDates: SpecialDateEntry[];
  themeId: ThemeId;
}

const FORM_STORAGE_KEY = buildStorageKey('2027-gift-calendar', 1);
const MAX_SPECIAL_DATES = 24;
const DEFAULT_YEAR = getDefaultCalendarYear();

const DEFAULT_SPECIAL_DATES: SpecialDateEntry[] = [
  {
    id: 'sample-1',
    month: 3,
    day: 14,
    label: "Mom's Birthday",
    category: 'birthday',
  },
  {
    id: 'sample-2',
    month: 6,
    day: 20,
    label: 'Our Anniversary',
    category: 'anniversary',
  },
];

const DEFAULT_FORM_STATE: CalendarFormState = {
  year: DEFAULT_YEAR,
  title: `${DEFAULT_YEAR} Keepsake Calendar`,
  subtitle: 'A Year of Bright Days & Meaningful Moments',
  recipientName: 'Claire & Daniel',
  senderName: 'The Miller Family',
  dedicationNote:
    'Wishing you twelve months filled with warm mornings, good health, and memories worth keeping.',
  includeCoverPage: true,
  orientation: 'portrait',
  paperSize: 'letter',
  weekStart: 'sunday',
  showUsHolidays: true,
  showNotesSection: true,
  specialDates: DEFAULT_SPECIAL_DATES,
  themeId: 'ink-saver',
};

const VALID_THEME_IDS = new Set<ThemeId>(THEME_OPTIONS.map((option) => option.id));
const VALID_CATEGORIES = new Set<SpecialDateCategory>([
  'birthday',
  'anniversary',
  'special',
]);

const CATEGORY_LABELS: Record<SpecialDateCategory, string> = {
  birthday: 'Birthday',
  anniversary: 'Anniversary',
  special: 'Special',
};

function sanitizeSpecialDates(
  raw: unknown,
  fallback: SpecialDateEntry[]
): SpecialDateEntry[] {
  if (!Array.isArray(raw)) {
    return fallback;
  }

  const sanitized: SpecialDateEntry[] = [];
  for (let i = 0; i < raw.length && sanitized.length < MAX_SPECIAL_DATES; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') {
      continue;
    }
    const rec = item as Record<string, unknown>;
    const month =
      typeof rec.month === 'number' && Number.isInteger(rec.month)
        ? Math.min(12, Math.max(1, rec.month))
        : null;
    if (month === null) {
      continue;
    }
    const maxDay = getMaxCalendarDayForMonth(month);
    const day =
      typeof rec.day === 'number' && Number.isInteger(rec.day)
        ? Math.min(maxDay, Math.max(1, rec.day))
        : null;
    const label =
      typeof rec.label === 'string' ? rec.label.trim().slice(0, 26) : '';
    if (day === null || !label) {
      continue;
    }
    const category: SpecialDateCategory =
      typeof rec.category === 'string' &&
      VALID_CATEGORIES.has(rec.category as SpecialDateCategory)
        ? (rec.category as SpecialDateCategory)
        : 'special';
    const id =
      typeof rec.id === 'string' && rec.id.trim().length > 0
        ? rec.id.slice(0, 40)
        : `date-${i}-${month}-${day}`;

    sanitized.push({ id, month, day, label, category });
  }

  return sanitized;
}

function sanitizeFormState(
  raw: Record<string, unknown>,
  defaults: CalendarFormState
): CalendarFormState {
  const year =
    typeof raw.year === 'number' && Number.isInteger(raw.year)
      ? clampCalendarYear(raw.year)
      : defaults.year;
  const title =
    typeof raw.title === 'string' ? raw.title.slice(0, 60) : defaults.title;
  const subtitle =
    typeof raw.subtitle === 'string' ? raw.subtitle.slice(0, 90) : defaults.subtitle;
  const recipientName =
    typeof raw.recipientName === 'string'
      ? raw.recipientName.slice(0, 48)
      : defaults.recipientName;
  const senderName =
    typeof raw.senderName === 'string'
      ? raw.senderName.slice(0, 48)
      : defaults.senderName;
  const dedicationNote =
    typeof raw.dedicationNote === 'string'
      ? raw.dedicationNote.slice(0, 160)
      : defaults.dedicationNote;
  const includeCoverPage =
    typeof raw.includeCoverPage === 'boolean'
      ? raw.includeCoverPage
      : defaults.includeCoverPage;
  const orientation: PageOrientation =
    raw.orientation === 'portrait' || raw.orientation === 'landscape'
      ? raw.orientation
      : defaults.orientation;
  const paperSize: PaperSize =
    raw.paperSize === 'letter' || raw.paperSize === 'a4'
      ? raw.paperSize
      : defaults.paperSize;
  const weekStart: WeekStart =
    raw.weekStart === 'sunday' || raw.weekStart === 'monday'
      ? raw.weekStart
      : defaults.weekStart;
  const showUsHolidays =
    typeof raw.showUsHolidays === 'boolean'
      ? raw.showUsHolidays
      : defaults.showUsHolidays;
  const showNotesSection =
    typeof raw.showNotesSection === 'boolean'
      ? raw.showNotesSection
      : defaults.showNotesSection;
  const specialDates = sanitizeSpecialDates(
    raw.specialDates,
    defaults.specialDates
  );
  const themeId: ThemeId =
    typeof raw.themeId === 'string' && VALID_THEME_IDS.has(raw.themeId as ThemeId)
      ? (raw.themeId as ThemeId)
      : defaults.themeId;

  return {
    year,
    title,
    subtitle,
    recipientName,
    senderName,
    dedicationNote,
    includeCoverPage,
    orientation,
    paperSize,
    weekStart,
    showUsHolidays,
    showNotesSection,
    specialDates,
    themeId,
  };
}

function toSafeFilename(rawTitle: string, year: number): string {
  const slug = rawTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || `${year}-gift-calendar`}.pdf`;
}

function syncYearInTitle(
  currentTitle: string,
  previousYear: number,
  nextYear: number
): string {
  if (previousYear === nextYear) {
    return currentTitle;
  }
  const pattern = new RegExp(`\\b${previousYear}\\b`, 'g');
  if (!pattern.test(currentTitle)) {
    return currentTitle;
  }
  return currentTitle.replace(pattern, String(nextYear)).slice(0, 60);
}

export default function App() {
  const [formState, setFormState] = usePersistedFormState(
    FORM_STORAGE_KEY,
    DEFAULT_FORM_STATE,
    sanitizeFormState
  );
  const {
    year,
    title,
    subtitle,
    recipientName,
    senderName,
    dedicationNote,
    includeCoverPage,
    orientation,
    paperSize,
    weekStart,
    showUsHolidays,
    showNotesSection,
    specialDates,
    themeId,
  } = formState;

  const pageCount = includeCoverPage ? 13 : 12;

  // Local text draft for smooth numeric year editing (commits on valid 4-digit year or blur)
  const [yearInputText, setYearInputText] = useState<string>(() => String(year));

  // Local draft inputs for adding a new custom milestone
  const [draftMonth, setDraftMonth] = useState<number>(1);
  const [draftDay, setDraftDay] = useState<number>(15);
  const [draftCategory, setDraftCategory] = useState<SpecialDateCategory>('birthday');
  const [draftLabel, setDraftLabel] = useState<string>('');

  const updateFormField = useCallback(
    <K extends keyof CalendarFormState>(field: K, value: CalendarFormState[K]) => {
      setFormState((prev) =>
        prev[field] === value ? prev : { ...prev, [field]: value }
      );
    },
    [setFormState]
  );

  const applyYearChange = useCallback(
    (targetYear: number) => {
      const clamped = clampCalendarYear(targetYear);
      setYearInputText(String(clamped));
      setFormState((prev) => {
        if (prev.year === clamped) {
          return prev;
        }
        return {
          ...prev,
          year: clamped,
          title: syncYearInTitle(prev.title, prev.year, clamped),
        };
      });
      setDraftDay((prevDay) => {
        const maxDays = getDaysInMonth(clamped, draftMonth);
        return prevDay > maxDays ? maxDays : prevDay;
      });
    },
    [draftMonth, setFormState]
  );

  const handleYearInputChange = (rawValue: string) => {
    const digitsOnly = rawValue.replace(/[^0-9]/g, '').slice(0, 4);
    setYearInputText(digitsOnly);

    if (digitsOnly.length === 4) {
      const parsed = Number(digitsOnly);
      if (parsed >= MIN_CALENDAR_YEAR && parsed <= MAX_CALENDAR_YEAR) {
        applyYearChange(parsed);
      }
    }
  };

  const commitYearInput = () => {
    if (!yearInputText.trim()) {
      setYearInputText(String(year));
      return;
    }
    const parsed = Number(yearInputText);
    if (!Number.isFinite(parsed)) {
      setYearInputText(String(year));
      return;
    }
    applyYearChange(parsed);
  };

  const [hostContext, setHostContext] = useState<HostContext>(DEFAULT_HOST_CONTEXT);
  const showDevTierToggle = useMemo(
    () => import.meta.env.DEV && isStandaloneWindow(),
    []
  );
  const [devTierOverride, setDevTierOverride] = useState<HostTier | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const svgRefs = useRef<(SVGSVGElement | null)[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return subscribeHostInit((incoming) => {
      setHostContext(incoming);
    });
  }, []);

  // Keep ref array trimmed cleanly whenever pageCount toggles between 12 and 13
  useEffect(() => {
    svgRefs.current.length = pageCount;
  }, [pageCount]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), ...notice });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const handleRegisterSvg = useCallback(
    (pageIndex: number, el: SVGSVGElement | null) => {
      svgRefs.current[pageIndex] = el;
    },
    []
  );

  const handleReset = useCallback(() => {
    setFormState(DEFAULT_FORM_STATE);
    setYearInputText(String(DEFAULT_FORM_STATE.year));
    setDraftLabel('');
    showToast({
      tone: 'info',
      title: 'Workspace reset',
      detail: `Restored ${DEFAULT_FORM_STATE.year} default gift copy, sample dates, Portrait layout, and Ink Saver theme.`,
    });
  }, [setFormState, showToast]);

  const handleDraftMonthChange = (nextMonth: number) => {
    setDraftMonth(nextMonth);
    const maxDays = getDaysInMonth(year, nextMonth);
    if (draftDay > maxDays) {
      setDraftDay(maxDays);
    }
  };

  const handleAddSpecialDate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedLabel = draftLabel.trim().slice(0, 26);
    if (!cleanedLabel) {
      showToast({
        tone: 'error',
        title: 'Enter a date label',
        detail: 'Add a short label such as "Dad\'s Birthday" or "Lake Trip".',
      });
      return;
    }
    if (specialDates.length >= MAX_SPECIAL_DATES) {
      showToast({
        tone: 'error',
        title: `Limit of ${MAX_SPECIAL_DATES} custom dates reached`,
        detail: 'Remove an existing milestone before adding another.',
      });
      return;
    }

    const safeDay = Math.min(getDaysInMonth(year, draftMonth), Math.max(1, draftDay));
    const newEntry: SpecialDateEntry = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      month: draftMonth,
      day: safeDay,
      label: cleanedLabel,
      category: draftCategory,
    };

    updateFormField('specialDates', [...specialDates, newEntry]);
    setDraftLabel('');
  };

  const handleRemoveSpecialDate = (id: string) => {
    updateFormField(
      'specialDates',
      specialDates.filter((item) => item.id !== id)
    );
  };

  const handleClearSpecialDates = () => {
    updateFormField('specialDates', []);
  };

  const sortedSpecialDates = useMemo(() => {
    return [...specialDates].sort((a, b) =>
      a.month !== b.month ? a.month - b.month : a.day - b.day
    );
  }, [specialDates]);

  const basePaper = PAPER_CONFIGS[paperSize];
  const orientedPaper = useMemo(
    () => getOrientedPaperConfig(basePaper, orientation),
    [basePaper, orientation]
  );

  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const effectiveTier: HostTier =
    showDevTierToggle && devTierOverride !== null ? devTierOverride : hostContext.tier;
  const showProLock = activeTheme.isPro && effectiveTier === 'free';

  const handleExport = () => {
    const activeRefs = svgRefs.current.slice(0, pageCount);
    const result = exportSvgStream(activeRefs, {
      pageSize: orientedPaper.id,
      widthPt: orientedPaper.widthPt,
      heightPt: orientedPaper.heightPt,
      filename: toSafeFilename(title, year),
      isProTheme: activeTheme.isPro,
    });

    if (result.pageCount === 0) {
      showToast({
        tone: 'error',
        title: 'No printable vector sheets found',
        detail: 'Unable to serialize SVG stream from the preview stage.',
      });
      return;
    }

    const sizeLabel = formatBytes(result.totalBytes);
    const proFlag = activeTheme.isPro ? 'Pro theme' : 'Free theme';
    const orientLabel = orientation === 'landscape' ? 'Landscape' : 'Portrait';

    if (result.mode === 'standalone') {
      showToast({
        tone: 'success',
        title: 'Vector SVG stream generated',
        detail: `${year} · ${result.pageCount} pages · ${orientedPaper.shortLabel} ${orientLabel} · ${proFlag} · ${sizeLabel}`,
      });
    } else if (result.mode === 'iframe') {
      showToast({
        tone: 'info',
        title: 'Sent to PrintReady host',
        detail: `${year} · ${result.pageCount} pages · ${orientedPaper.shortLabel} ${orientLabel} · ${sizeLabel}`,
      });
    } else if (result.mode === 'android') {
      showToast({
        tone: 'info',
        title: 'Sent to Android print bridge',
        detail: `${year} · ${result.pageCount} pages · ${orientedPaper.shortLabel} ${orientLabel} · ${sizeLabel}`,
      });
    } else {
      showToast({
        tone: 'info',
        title: 'Sent to iOS print bridge',
        detail: `${year} · ${result.pageCount} pages · ${orientedPaper.shortLabel} ${orientLabel} · ${sizeLabel}`,
      });
    }
  };

  const draftMonthDays = getDaysInMonth(year, draftMonth);
  const currentYearIsLeap = isLeapYear(year);

  const headerActions = (
    <>
      <span className="text-xs font-medium text-slate-500 sm:hidden">Paper Size</span>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {showDevTierToggle ? (
          <div
            role="group"
            aria-label="Simulate host tier"
            className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
          >
            {(['free', 'pro'] as const).map((tierValue) => {
              const active = effectiveTier === tierValue;
              return (
                <button
                  key={tierValue}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDevTierOverride(tierValue)}
                  className={`min-h-[28px] sm:min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tierValue}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Paper Size Selector (top bar across desktop & mobile) */}
        <div
          role="group"
          aria-label="Paper size"
          className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
        >
          {(['letter', 'a4'] as PaperSize[]).map((sizeKey) => {
            const cfg = PAPER_CONFIGS[sizeKey];
            const isSelected = paperSize === sizeKey;
            return (
              <button
                key={sizeKey}
                type="button"
                aria-pressed={isSelected}
                onClick={() => updateFormField('paperSize', sizeKey)}
                className={`min-h-[28px] sm:min-h-[30px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cfg.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  const primaryAction = (
    <button
      type="button"
      onClick={handleExport}
      className="w-full lg:w-auto min-h-[42px] lg:min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 active:bg-slate-950 shadow-xs transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap touch-manipulation cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
    >
      {showProLock ? (
        <Lock className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
      ) : (
        <Download className="w-4 h-4 text-slate-200 shrink-0" aria-hidden="true" />
      )}
      <span className="truncate">Download Vector PDF</span>
    </button>
  );

  const controls = (
    <>
      {/* 1. Calendar Layout */}
      <section aria-labelledby="section-layout" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-layout" className="text-xs font-semibold text-slate-900">
            1. Calendar Layout
          </h2>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-medium text-slate-400 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 rounded px-1 py-0.5"
          >
            Reset
          </button>
        </div>

        {/* Calendar Year Stepper & Direct Input (1900–2100) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="calendar-year" className="text-xs font-medium text-slate-700">
              Calendar Year
            </label>
            <span className="text-[11px] text-slate-400 font-tabular whitespace-nowrap">
              {currentYearIsLeap ? 'Leap year · Feb 29' : '1900–2100'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyYearChange(year - 1)}
              disabled={year <= MIN_CALENDAR_YEAR}
              aria-label="Previous year"
              className="h-[40px] w-[40px] shrink-0 rounded-xl bg-slate-50/70 border border-slate-300 text-slate-700 hover:bg-white hover:border-slate-400 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900"
            >
              <Minus className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              id="calendar-year"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              value={yearInputText}
              onChange={(e) => handleYearInputChange(e.target.value)}
              onBlur={commitYearInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitYearInput();
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  applyYearChange(year + 1);
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  applyYearChange(year - 1);
                }
              }}
              aria-label="Calendar year (1900 to 2100)"
              className="flex-1 min-w-0 h-[40px] px-3 py-0 text-center text-base lg:text-sm font-mono font-semibold font-tabular text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
            <button
              type="button"
              onClick={() => applyYearChange(year + 1)}
              disabled={year >= MAX_CALENDAR_YEAR}
              aria-label="Next year"
              className="h-[40px] w-[40px] shrink-0 rounded-xl bg-slate-50/70 border border-slate-300 text-slate-700 hover:bg-white hover:border-slate-400 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Orientation Toggle */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-700">
            Page Orientation
          </span>
          <div
            role="group"
            aria-label="Page orientation"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
          >
            {(
              [
                { id: 'portrait', label: 'Portrait (Wall)' },
                { id: 'landscape', label: 'Landscape (Desk)' },
              ] as const
            ).map((opt) => {
              const isSelected = orientation === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateFormField('orientation', opt.id)}
                  className={`min-h-[34px] min-w-0 px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap truncate transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Week Start Toggle */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-700">
            Week Starts On
          </span>
          <div
            role="group"
            aria-label="Week start day"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
          >
            {(
              [
                { id: 'sunday', label: 'Sunday' },
                { id: 'monday', label: 'Monday' },
              ] as const
            ).map((opt) => {
              const isSelected = weekStart === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateFormField('weekStart', opt.id)}
                  className={`min-h-[34px] min-w-0 px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap truncate transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Grid Checkboxes */}
        <div className="space-y-2 pt-0.5">
          <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
            <span className="text-xs font-medium text-slate-700">
              Show {year} US Federal Holidays
            </span>
            <input
              type="checkbox"
              checked={showUsHolidays}
              onChange={(e) => updateFormField('showUsHolidays', e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-slate-900 cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
            <span className="text-xs font-medium text-slate-700">
              Include Monthly Notes &amp; Highlights Area
            </span>
            <input
              type="checkbox"
              checked={showNotesSection}
              onChange={(e) => updateFormField('showNotesSection', e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-slate-900 cursor-pointer shrink-0"
            />
          </label>
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 2. Gift Cover & Copy */}
      <section aria-labelledby="section-gift-copy" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-gift-copy" className="text-xs font-semibold text-slate-900">
            2. Gift Cover &amp; Copy
          </h2>
          <span className="text-[11px] text-slate-500 font-tabular whitespace-nowrap">
            {pageCount} pages
          </span>
        </div>

        <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
          <span className="min-w-0">
            <span className="block text-xs font-medium text-slate-800">
              Include Gift Cover Page
            </span>
            <span className="block text-[11px] text-slate-500">
              {includeCoverPage
                ? `13 pages total (Cover + Jan–Dec ${year})`
                : `12 monthly pages only (Jan–Dec ${year})`}
            </span>
          </span>
          <input
            type="checkbox"
            checked={includeCoverPage}
            onChange={(e) => updateFormField('includeCoverPage', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-slate-900 cursor-pointer shrink-0"
          />
        </label>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="calendar-title" className="text-xs font-medium text-slate-700">
              Calendar Title
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {title.length}/60
            </span>
          </div>
          <input
            id="calendar-title"
            type="text"
            value={title}
            maxLength={60}
            onChange={(e) => updateFormField('title', e.target.value)}
            placeholder={`${year} Keepsake Calendar`}
            className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="calendar-subtitle" className="text-xs font-medium text-slate-700">
              Cover Subtitle
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {subtitle.length}/90
            </span>
          </div>
          <input
            id="calendar-subtitle"
            type="text"
            value={subtitle}
            maxLength={90}
            onChange={(e) => updateFormField('subtitle', e.target.value)}
            placeholder="A Year of Bright Days & Meaningful Moments"
            className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="gift-recipient" className="text-xs font-medium text-slate-700">
                For (Recipient)
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {recipientName.length}/48
              </span>
            </div>
            <input
              id="gift-recipient"
              type="text"
              value={recipientName}
              maxLength={48}
              onChange={(e) => updateFormField('recipientName', e.target.value)}
              placeholder="e.g. Claire & Daniel"
              className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="gift-sender" className="text-xs font-medium text-slate-700">
                From (Sender)
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {senderName.length}/48
              </span>
            </div>
            <input
              id="gift-sender"
              type="text"
              value={senderName}
              maxLength={48}
              onChange={(e) => updateFormField('senderName', e.target.value)}
              placeholder="e.g. The Miller Family"
              className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="gift-dedication" className="text-xs font-medium text-slate-700">
              Personal Dedication Note
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {dedicationNote.length}/160
            </span>
          </div>
          <textarea
            id="gift-dedication"
            rows={2}
            value={dedicationNote}
            maxLength={160}
            onChange={(e) => updateFormField('dedicationNote', e.target.value)}
            placeholder="Write a warm note for the gift cover page..."
            className="w-full px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors resize-none leading-relaxed"
          />
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 3. Important Dates */}
      <section aria-labelledby="section-dates" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-dates" className="text-xs font-semibold text-slate-900">
            3. Important Dates
          </h2>
          <div className="flex items-center gap-2 text-[11px] font-tabular">
            <span className="text-slate-500">
              {specialDates.length}/{MAX_SPECIAL_DATES}
            </span>
            {specialDates.length > 0 ? (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <button
                  type="button"
                  onClick={handleClearSpecialDates}
                  className="font-medium text-slate-400 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  Clear all
                </button>
              </>
            ) : null}
          </div>
        </div>

        <form onSubmit={handleAddSpecialDate} className="space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,0.95fr)_minmax(0,1.25fr)] gap-2">
            <div className="relative min-w-0">
              <select
                aria-label="Event month"
                value={draftMonth}
                onChange={(e) => handleDraftMonthChange(Number(e.target.value))}
                className="appearance-none w-full min-w-0 h-[40px] pl-3 pr-8 py-0 text-base lg:text-sm leading-normal text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors cursor-pointer"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {MONTH_SHORT_NAMES[idx]}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                aria-hidden="true"
              />
            </div>

            <div className="relative min-w-0">
              <select
                aria-label="Event day"
                value={draftDay}
                onChange={(e) => setDraftDay(Number(e.target.value))}
                className="appearance-none w-full min-w-0 h-[40px] pl-3 pr-8 py-0 text-base lg:text-sm leading-normal text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors font-tabular cursor-pointer"
              >
                {Array.from({ length: draftMonthDays }, (_, idx) => idx + 1).map(
                  (dayNum) => (
                    <option key={dayNum} value={dayNum}>
                      Day {dayNum}
                    </option>
                  )
                )}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                aria-hidden="true"
              />
            </div>

            <div className="relative min-w-0 col-span-2 sm:col-span-1">
              <select
                aria-label="Event category"
                value={draftCategory}
                onChange={(e) =>
                  setDraftCategory(e.target.value as SpecialDateCategory)
                }
                className="appearance-none w-full min-w-0 h-[40px] pl-3 pr-8 py-0 text-base lg:text-sm leading-normal text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors cursor-pointer"
              >
                <option value="birthday">Birthday</option>
                <option value="anniversary">Anniversary</option>
                <option value="special">Special</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Event label"
              value={draftLabel}
              maxLength={26}
              onChange={(e) => setDraftLabel(e.target.value)}
              placeholder="e.g. Mom's Birthday"
              className="flex-1 min-w-0 h-[40px] px-3 py-0 text-base lg:text-sm leading-normal text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={specialDates.length >= MAX_SPECIAL_DATES}
              className="h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
        </form>

        {sortedSpecialDates.length > 0 ? (
          <ul
            aria-label="Highlighted custom dates"
            className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white overflow-hidden"
          >
            {sortedSpecialDates.map((entry) => {
              const isLeapDayHidden =
                entry.month === 2 && entry.day === 29 && !currentYearIsLeap;
              return (
                <li
                  key={entry.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${
                    isLeapDayHidden ? 'opacity-65' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1 flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-900 font-tabular whitespace-nowrap shrink-0 w-[46px]">
                      {MONTH_SHORT_NAMES[entry.month - 1]} {entry.day}
                    </span>
                    <span className="text-slate-700 truncate font-medium">
                      {entry.label}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 shrink-0">
                      ·
                    </span>
                    <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                      {isLeapDayHidden
                        ? 'Leap years only'
                        : CATEGORY_LABELS[entry.category]}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveSpecialDate(entry.id)}
                    aria-label={`Remove ${entry.label}`}
                    className="p-1 -mr-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-slate-900"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-slate-500 leading-relaxed py-1">
            No custom dates yet. Add birthdays, anniversaries, or trips above to
            highlight them directly on the {year} calendar grid and gift cover.
          </p>
        )}
      </section>

      <div className="border-t border-slate-100" />

      {/* 4. Print Themes */}
      <section aria-labelledby="section-theme" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-theme" className="text-xs font-semibold text-slate-900">
            4. Print Themes
          </h2>
          <span className="text-[11px] text-slate-500 whitespace-nowrap">
            Live preview
          </span>
        </div>

        <div role="radiogroup" aria-label="Print theme" className="space-y-2.5">
          {THEME_OPTIONS.map((option) => {
            const isSelected = themeId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => updateFormField('themeId', option.id)}
                className={`w-full p-3 rounded-xl border-2 text-left transition-colors flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'border-slate-900 bg-slate-50/90 shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                {/* Left Swatch Preview Tile */}
                <div
                  className="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <div className="flex items-center gap-1">
                    {option.swatchClasses.map((bgClass, idx) => (
                      <span
                        key={idx}
                        className={`w-2 h-5 rounded-xs border border-slate-900/10 block ${bgClass}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {option.name}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        option.isPro ? 'text-slate-700' : 'text-slate-500'
                      }`}
                    >
                      {option.isPro ? 'Pro' : 'Free'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                    {option.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );

  const proNotice = showProLock ? (
    <div className="bg-amber-50/90 border-b border-amber-200/90 px-4 sm:px-6 py-2 flex items-center gap-2 text-xs text-amber-950">
      <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
      <p className="leading-snug min-w-0">
        <span className="font-semibold">Pro Theme</span>
        <span aria-hidden="true" className="mx-1.5 text-amber-400">
          ·
        </span>
        <span>Free to preview, Pro required to download.</span>
      </p>
    </div>
  ) : undefined;

  const printGuide = (
    <section
      aria-labelledby="print-guide-heading"
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 text-xs text-slate-600"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
        <h2 id="print-guide-heading" className="text-sm font-semibold text-slate-900">
          Gift Printing &amp; Finishing Guide
        </h2>
        <span className="text-[11px] text-slate-500 font-tabular">
          Recommended · 32–80 lb (120–220 gsm) matte cardstock
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 leading-relaxed">
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            1. Print at 100% / Actual Size
          </strong>
          Disable &ldquo;Fit to Page&rdquo; and match your printer orientation to{' '}
          {orientation === 'landscape' ? 'Landscape' : 'Portrait'} so every grid
          rule and 36 pt safe margin aligns cleanly.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            2. Gift-Ready Binding Ideas
          </strong>
          Pair Landscape sheets with a wooden desk easel or brass binder clip, or
          spiral-bind Portrait sheets on thick matte stock with the Gift Cover Page
          on top.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            3. Crisp Vector Typography
          </strong>
          All {pageCount} sheets export as pure scalable vector paths and standard
          fonts so day numbers, botanical accents, and custom milestones print
          razor-sharp at any DPI.
        </div>
      </div>
    </section>
  );

  return (
    <WorkspaceLayout
      toolTitle="Printable Gift Calendar Maker"
      toolSubtitle="Personalized 12-month vector calendar for US Letter & A4"
      paper={orientedPaper}
      pageCount={pageCount}
      controls={controls}
      headerActions={headerActions}
      primaryAction={primaryAction}
      proNotice={proNotice}
      printGuide={printGuide}
      toast={toast}
      onDismissToast={dismissToast}
      renderPreview={(sheetWidthClass) => (
        <CalendarCanvas
          year={year}
          title={title}
          subtitle={subtitle}
          recipientName={recipientName}
          senderName={senderName}
          dedicationNote={dedicationNote}
          includeCoverPage={includeCoverPage}
          orientation={orientation}
          paper={orientedPaper}
          weekStart={weekStart}
          showUsHolidays={showUsHolidays}
          showNotesSection={showNotesSection}
          specialDates={specialDates}
          themeId={themeId}
          hostTier={effectiveTier}
          sheetWidthClass={sheetWidthClass}
          onRegisterSvg={handleRegisterSvg}
        />
      )}
    />
  );
}
