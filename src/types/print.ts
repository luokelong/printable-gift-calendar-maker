export type PaperSize = 'letter' | 'a4';

export type PageOrientation = 'portrait' | 'landscape';

export type WeekStart = 'sunday' | 'monday';

export type SpecialDateCategory = 'birthday' | 'anniversary' | 'special';

export interface SpecialDateEntry {
  id: string;
  month: number; // 1–12
  day: number; // 1–31 (validated against 2027 month length)
  label: string;
  category: SpecialDateCategory;
}

export interface PaperConfig {
  id: PaperSize;
  shortLabel: string;
  label: string;
  widthPt: number;
  heightPt: number;
  marginPt: number;
}

export type ThemeId =
  | 'ink-saver'
  | 'classic-editorial'
  | 'warm-terracotta'
  | 'botanical-line';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  description: string;
  isPro: boolean;
  swatchClasses: [string, string, string];
}

export type HostTier = 'free' | 'pro';

export interface HostContext {
  tier: HostTier;
  remainingQuota: number;
}

export interface ExportMeta {
  pageSize: PaperSize;
  widthPt: number;
  heightPt: number;
  filename: string;
  isProTheme: boolean;
}

export interface ExportPayload extends ExportMeta {
  svgs: string[];
}

export type ExportMode = 'ios' | 'android' | 'iframe' | 'standalone';

export interface ExportResult {
  mode: ExportMode;
  pageCount: number;
  totalBytes: number;
  payload: ExportPayload;
}

export interface ToastNotice {
  id: number;
  title: string;
  detail: string;
  tone: 'success' | 'info' | 'error';
}
