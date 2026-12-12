import React, { useMemo } from 'react';
import type {
  HostTier,
  PageOrientation,
  PaperConfig,
  SpecialDateCategory,
  SpecialDateEntry,
  ThemeId,
  ThemeOption,
  WeekStart,
} from '../types/print';
import {
  MONTH_SHORT_NAMES,
  WEEKDAY_LABELS_MON,
  WEEKDAY_LABELS_SUN,
  buildMonthGrid,
  clampSvgLabel,
  getDaysInMonth,
  getUsFederalHolidays,
  wrapSvgLines,
} from '../utils/calendar';

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'ink-saver',
    name: 'Ink Saver',
    description: 'Crisp black & white minimalist hairline grid',
    isPro: false,
    swatchClasses: ['bg-[#FFFFFF]', 'bg-[#111111]', 'bg-[#71717A]'],
  },
  {
    id: 'classic-editorial',
    name: 'Classic Editorial',
    description: 'Heritage navy, warm brass & timeless serif typography',
    isPro: true,
    swatchClasses: ['bg-[#FFFFFF]', 'bg-[#1B365D]', 'bg-[#9E7E42]'],
  },
  {
    id: 'warm-terracotta',
    name: 'Warm Terracotta',
    description: 'Soft linen paper with terracotta & espresso flat accents',
    isPro: true,
    swatchClasses: ['bg-[#FAF5EE]', 'bg-[#B85D43]', 'bg-[#362822]'],
  },
  {
    id: 'botanical-line',
    name: 'Botanical Line',
    description: 'Sage-tinted paper with forest ink & delicate leaf line art',
    isPro: true,
    swatchClasses: ['bg-[#F6F8F4]', 'bg-[#243F32]', 'bg-[#5B856D]'],
  },
];

interface CalendarVectorPalette {
  pageFill: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  accent: string;
  accentSoft: string;
  gridLine: string;
  ruleLine: string;
  weekendTint: string;
  specialHighlightFill: string;
  holidayFill: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
}

const THEME_PALETTES: Record<ThemeId, CalendarVectorPalette> = {
  'ink-saver': {
    pageFill: '#FFFFFF',
    inkPrimary: '#111111',
    inkSecondary: '#4B5563',
    inkMuted: '#6B7280',
    accent: '#111111',
    accentSoft: '#F4F4F5',
    gridLine: '#D4D4D8',
    ruleLine: '#18181B',
    weekendTint: '#FAFAFA',
    specialHighlightFill: '#F4F4F5',
    holidayFill: '#52525B',
    displayFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
    monoFont: '"Courier", monospace',
  },
  'classic-editorial': {
    pageFill: '#FFFFFF',
    inkPrimary: '#1B365D',
    inkSecondary: '#4A5F7D',
    inkMuted: '#64748B',
    accent: '#9E7E42',
    accentSoft: '#F8F3E8',
    gridLine: '#CBD5E1',
    ruleLine: '#1B365D',
    weekendTint: '#F8FAFC',
    specialHighlightFill: '#FAF5E8',
    holidayFill: '#8B6D34',
    displayFont: '"Times", Georgia, serif',
    bodyFont: '"Times", Georgia, serif',
    monoFont: '"Times", Georgia, serif',
  },
  'warm-terracotta': {
    pageFill: '#FAF5EE',
    inkPrimary: '#362822',
    inkSecondary: '#6B5347',
    inkMuted: '#8B7062',
    accent: '#B85D43',
    accentSoft: '#F2E3D7',
    gridLine: '#DFD1C4',
    ruleLine: '#B85D43',
    weekendTint: '#F4ECE2',
    specialHighlightFill: '#F2E0D4',
    holidayFill: '#9B4A33',
    displayFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
    monoFont: '"Courier", monospace',
  },
  'botanical-line': {
    pageFill: '#F6F8F4',
    inkPrimary: '#243F32',
    inkSecondary: '#4E6A5B',
    inkMuted: '#6C8477',
    accent: '#4E7A61',
    accentSoft: '#E7F0E8',
    gridLine: '#CFDCD2',
    ruleLine: '#243F32',
    weekendTint: '#EDF3EC',
    specialHighlightFill: '#E5EFE7',
    holidayFill: '#49725B',
    displayFont: '"Times", Georgia, serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
    monoFont: '"Courier", monospace',
  },
};

function MilestoneMarker({
  x,
  y,
  category,
  color,
}: {
  x: number;
  y: number;
  category: SpecialDateCategory;
  color: string;
}) {
  if (category === 'birthday') {
    // 4-point crisp vector star centered around (x, y)
    const points = [
      `${x},${y - 3.2}`,
      `${x + 1},${y - 1}`,
      `${x + 3.2},${y}`,
      `${x + 1},${y + 1}`,
      `${x},${y + 3.2}`,
      `${x - 1},${y + 1}`,
      `${x - 3.2},${y}`,
      `${x - 1},${y - 1}`,
    ].join(' ');
    return <polygon points={points} fill={color} />;
  }

  if (category === 'anniversary') {
    // Minimal flat vector heart centered around (x, y)
    const d = `M ${x} ${y + 2.8} C ${x - 3.5} ${y + 0.6} ${x - 3.6} ${y - 2.4} ${x - 1.5} ${y - 2.4} C ${x - 0.5} ${y - 2.4} ${x} ${y - 1.6} ${x} ${y - 1.2} C ${x} ${y - 1.6} ${x + 0.5} ${y - 2.4} ${x + 1.5} ${y - 2.4} C ${x + 3.6} ${y - 2.4} ${x + 3.5} ${y + 0.6} ${x} ${y + 2.8} Z`;
    return <path d={d} fill={color} />;
  }

  // Default: crisp diamond
  const points = [
    `${x},${y - 2.8}`,
    `${x + 2.6},${y}`,
    `${x},${y + 2.8}`,
    `${x - 2.6},${y}`,
  ].join(' ');
  return <polygon points={points} fill={color} />;
}

function BotanicalSprig({
  x,
  y,
  scale = 1,
  strokeColor,
  leafFill,
}: {
  x: number;
  y: number;
  scale?: number;
  strokeColor: string;
  leafFill: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        d="M -32 4 Q 0 -6 32 4"
        fill="none"
        stroke={strokeColor}
        strokeWidth={0.9}
        strokeLinecap="round"
      />
      {/* Left leaves */}
      <path
        d="M -18 0 C -22 -7 -13 -11 -8 -4 C -12 -1 -15 0 -18 0 Z"
        fill={leafFill}
        stroke={strokeColor}
        strokeWidth={0.75}
      />
      <path
        d="M -16 1 C -19 8 -10 10 -6 3 C -10 2 -13 1 -16 1 Z"
        fill="none"
        stroke={strokeColor}
        strokeWidth={0.75}
      />
      {/* Center bud */}
      <path
        d="M 0 -2 C -4 -9 0 -15 0 -15 C 0 -15 4 -9 0 -2 Z"
        fill={leafFill}
        stroke={strokeColor}
        strokeWidth={0.75}
      />
      {/* Right leaves */}
      <path
        d="M 18 0 C 22 -7 13 -11 8 -4 C 12 -1 15 0 18 0 Z"
        fill={leafFill}
        stroke={strokeColor}
        strokeWidth={0.75}
      />
      <path
        d="M 16 1 C 19 8 10 10 6 3 C 10 2 13 1 16 1 Z"
        fill="none"
        stroke={strokeColor}
        strokeWidth={0.75}
      />
    </g>
  );
}

function BotanicalHeaderSprig({
  x,
  y,
  strokeColor,
  leafFill,
}: {
  x: number;
  y: number;
  strokeColor: string;
  leafFill: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M 0 0 Q 12 -4 26 -2"
        fill="none"
        stroke={strokeColor}
        strokeWidth={0.8}
        strokeLinecap="round"
      />
      <path
        d="M 9 -2 C 10 -8 17 -9 18 -3 C 15 -2 12 -2 9 -2 Z"
        fill={leafFill}
        stroke={strokeColor}
        strokeWidth={0.65}
      />
      <path
        d="M 17 -2 C 21 -6 26 -5 27 -2 C 24 1 20 1 17 -2 Z"
        fill="none"
        stroke={strokeColor}
        strokeWidth={0.65}
      />
    </g>
  );
}

export interface CalendarCanvasProps {
  year: number;
  title: string;
  subtitle: string;
  recipientName: string;
  senderName: string;
  dedicationNote: string;
  includeCoverPage: boolean;
  orientation: PageOrientation;
  paper: PaperConfig;
  weekStart: WeekStart;
  showUsHolidays: boolean;
  showNotesSection: boolean;
  specialDates: SpecialDateEntry[];
  themeId: ThemeId;
  hostTier?: HostTier;
  sheetWidthClass?: string;
  onRegisterSvg: (pageIndex: number, el: SVGSVGElement | null) => void;
}

export function CalendarCanvas({
  year,
  title,
  subtitle,
  recipientName,
  senderName,
  dedicationNote,
  includeCoverPage,
  orientation,
  paper,
  weekStart,
  showUsHolidays,
  showNotesSection,
  specialDates,
  themeId,
  hostTier = 'free',
  sheetWidthClass = 'sheet-fit-letter',
  onRegisterSvg,
}: CalendarCanvasProps) {
  const palette = THEME_PALETTES[themeId];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const showFreeWatermark = hostTier !== 'pro' && !activeTheme.isPro;

  const { widthPt, heightPt, marginPt } = paper;
  const isLandscape = orientation === 'landscape';
  const innerX = marginPt;
  const innerY = marginPt;
  const innerW = widthPt - marginPt * 2;
  const innerH = heightPt - marginPt * 2;
  const centerX = widthPt / 2;
  const footerY = innerY + innerH - 6;
  const footerTopY = innerY + innerH - 22;

  const displayTitle = clampSvgLabel(title || `${year} Keepsake Calendar`, 46);
  const displaySubtitle = clampSvgLabel(
    subtitle || 'A Year of Bright Days & Meaningful Moments',
    68
  );
  const cleanRecipient = clampSvgLabel(recipientName, 36);
  const cleanSender = clampSvgLabel(senderName, 36);
  const hasGiftAttribution = Boolean(cleanRecipient || cleanSender);

  const weekdayLabels =
    weekStart === 'sunday' ? WEEKDAY_LABELS_SUN : WEEKDAY_LABELS_MON;

  const yearHolidays = useMemo(
    () => (showUsHolidays ? getUsFederalHolidays(year) : undefined),
    [year, showUsHolidays]
  );

  const months = useMemo(
    () =>
      Array.from({ length: 12 }, (_, idx) =>
        buildMonthGrid(
          year,
          idx + 1,
          weekStart,
          showUsHolidays,
          specialDates,
          yearHolidays
        )
      ),
    [year, weekStart, showUsHolidays, specialDates, yearHolidays]
  );

  const sortedAllSpecialDates = useMemo(() => {
    return specialDates
      .filter((entry) => entry.day >= 1 && entry.day <= getDaysInMonth(year, entry.month))
      .sort((a, b) => (a.month !== b.month ? a.month - b.month : a.day - b.day));
  }, [specialDates, year]);

  const totalPages = includeCoverPage ? 13 : 12;

  const aspectClass =
    paper.id === 'a4'
      ? isLandscape
        ? 'aspect-[841.89/595.28]'
        : 'aspect-[595.28/841.89]'
      : isLandscape
        ? 'aspect-[792/612]'
        : 'aspect-[612/792]';

  const renderFooter = (pageNumber: number, leftLabel: string) => (
    <g>
      <text
        x={innerX}
        y={footerY}
        fill={palette.inkMuted}
        fontFamily={palette.monoFont}
        fontSize={7.5}
        fontWeight={400}
        textAnchor="start"
        dominantBaseline="alphabetic"
      >
        {leftLabel}
      </text>

      {showFreeWatermark ? (
        <text
          x={centerX}
          y={footerY}
          fill="#999999"
          fontFamily={palette.bodyFont}
          fontSize={7.5}
          fontWeight={400}
          letterSpacing={0.4}
          textAnchor="middle"
          dominantBaseline="alphabetic"
        >
          PrintReadyTool.com
        </text>
      ) : null}

      <text
        x={innerX + innerW}
        y={footerY}
        fill={palette.inkSecondary}
        fontFamily={palette.monoFont}
        fontSize={7.5}
        fontWeight={700}
        textAnchor="end"
        dominantBaseline="alphabetic"
      >
        {`Page ${pageNumber} of ${totalPages}`}
      </text>
    </g>
  );

  const renderCoverPage = () => {
    const coverDatesPreview = sortedAllSpecialDates.slice(0, 6);
    const hasCoverDates = coverDatesPreview.length > 0;
    const coverLeftFooter = `${paper.shortLabel} · ${isLandscape ? 'Landscape' : 'Portrait'}`;

    const portraitDedicationLines = wrapSvgLines(dedicationNote, 54, 3);
    const landscapeDedicationLines = wrapSvgLines(dedicationNote, 36, 4);

    return (
      <div
        key={`${paper.id}-${orientation}-cover`}
        className={`print-sheet-frame mx-auto shrink-0 overflow-hidden ${aspectClass} ${sheetWidthClass} bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/8`}
      >
        <svg
          ref={(el) => onRegisterSvg(0, el)}
          xmlns="http://www.w3.org/2000/svg"
          width={widthPt}
          height={heightPt}
          viewBox={`0 0 ${widthPt} ${heightPt}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full max-w-full h-auto block"
          role="img"
          aria-label={`${displayTitle} - Gift Cover Page`}
        >
          {/* Full-bleed flat paper background */}
          <rect x={0} y={0} width={widthPt} height={heightPt} fill={palette.pageFill} />

          {/* Theme-specific restrained framing */}
          {themeId === 'classic-editorial' ? (
            <g>
              <rect
                x={innerX}
                y={innerY}
                width={innerW}
                height={innerH - 22}
                fill="none"
                stroke={palette.ruleLine}
                strokeWidth={1.1}
              />
              <rect
                x={innerX + 4.5}
                y={innerY + 4.5}
                width={innerW - 9}
                height={innerH - 31}
                fill="none"
                stroke={palette.accent}
                strokeWidth={0.5}
              />
            </g>
          ) : themeId === 'warm-terracotta' ? (
            <g>
              <rect
                x={innerX}
                y={innerY}
                width={innerW}
                height={4}
                fill={palette.accent}
              />
              <line
                x1={innerX}
                y1={footerTopY - 4}
                x2={innerX + innerW}
                y2={footerTopY - 4}
                stroke={palette.gridLine}
                strokeWidth={0.75}
              />
            </g>
          ) : themeId === 'botanical-line' ? (
            <rect
              x={innerX}
              y={innerY}
              width={innerW}
              height={innerH - 22}
              fill="none"
              stroke={palette.gridLine}
              strokeWidth={0.85}
            />
          ) : (
            <g>
              <line
                x1={innerX}
                y1={innerY}
                x2={innerX + innerW}
                y2={innerY}
                stroke={palette.ruleLine}
                strokeWidth={1}
              />
              <line
                x1={innerX}
                y1={footerTopY - 4}
                x2={innerX + innerW}
                y2={footerTopY - 4}
                stroke={palette.gridLine}
                strokeWidth={0.75}
              />
            </g>
          )}

          {isLandscape ? (
            /* LANDSCAPE COVER: Balanced 2-column gift stationery spread */
            <g>
              {(() => {
                const padX = 28;
                const leftColX = innerX + padX;
                const leftColW = Math.round(innerW * 0.54) - padX;
                const leftCenterX = leftColX + leftColW / 2;
                const dividerX = innerX + Math.round(innerW * 0.56);
                const rightColX = dividerX + 26;
                const rightColW = innerX + innerW - rightColX - padX;
                const rightCenterX = rightColX + rightColW / 2;
                const midY = innerY + (innerH - 24) / 2;

                return (
                  <g>
                    {/* Left Hero Column */}
                    {themeId === 'botanical-line' ? (
                      <BotanicalSprig
                        x={leftCenterX}
                        y={midY - 122}
                        scale={1.15}
                        strokeColor={palette.accent}
                        leafFill={palette.accentSoft}
                      />
                    ) : (
                      <text
                        x={leftCenterX}
                        y={midY - 114}
                        fill={palette.accent}
                        fontFamily={palette.bodyFont}
                        fontSize={8.5}
                        fontWeight={700}
                        letterSpacing={2.8}
                        textAnchor="middle"
                        dominantBaseline="alphabetic"
                      >
                        TWELVE-MONTH EDITION
                      </text>
                    )}

                    <text
                      x={leftCenterX}
                      y={midY - 22}
                      fill={palette.inkPrimary}
                      fontFamily={palette.displayFont}
                      fontSize={92}
                      fontWeight={700}
                      letterSpacing={5}
                      textAnchor="middle"
                      dominantBaseline="alphabetic"
                    >
                      {String(year)}
                    </text>

                    <line
                      x1={leftCenterX - 36}
                      y1={midY + 6}
                      x2={leftCenterX + 36}
                      y2={midY + 6}
                      stroke={palette.accent}
                      strokeWidth={1.25}
                    />

                    <text
                      x={leftCenterX}
                      y={midY + 38}
                      fill={palette.inkPrimary}
                      fontFamily={palette.displayFont}
                      fontSize={20}
                      fontWeight={700}
                      textAnchor="middle"
                      dominantBaseline="alphabetic"
                    >
                      {clampSvgLabel(displayTitle, 34)}
                    </text>

                    <text
                      x={leftCenterX}
                      y={midY + 60}
                      fill={palette.inkSecondary}
                      fontFamily={palette.bodyFont}
                      fontSize={10.5}
                      fontWeight={400}
                      textAnchor="middle"
                      dominantBaseline="alphabetic"
                    >
                      {clampSvgLabel(displaySubtitle, 52)}
                    </text>

                    <text
                      x={leftCenterX}
                      y={midY + 106}
                      fill={palette.inkMuted}
                      fontFamily={palette.monoFont}
                      fontSize={8}
                      letterSpacing={1.4}
                      textAnchor="middle"
                      dominantBaseline="alphabetic"
                    >
                      {`JANUARY — DECEMBER ${year}`}
                    </text>

                    {/* Subtle vertical divider */}
                    <line
                      x1={dividerX}
                      y1={innerY + 46}
                      x2={dividerX}
                      y2={footerTopY - 36}
                      stroke={palette.gridLine}
                      strokeWidth={0.75}
                    />

                    {/* Right Dedication & Dates Column */}
                    <g>
                      <text
                        x={rightCenterX}
                        y={innerY + 76}
                        fill={palette.accent}
                        fontFamily={palette.bodyFont}
                        fontSize={8}
                        fontWeight={700}
                        letterSpacing={2.2}
                        textAnchor="middle"
                        dominantBaseline="alphabetic"
                      >
                        PERSONAL GIFT EDITION
                      </text>

                      {cleanRecipient ? (
                        <g>
                          <text
                            x={rightCenterX}
                            y={innerY + 110}
                            fill={palette.inkMuted}
                            fontFamily={palette.bodyFont}
                            fontSize={7.5}
                            fontWeight={700}
                            letterSpacing={1.6}
                            textAnchor="middle"
                          >
                            PREPARED FOR
                          </text>
                          <text
                            x={rightCenterX}
                            y={innerY + 132}
                            fill={palette.inkPrimary}
                            fontFamily={palette.displayFont}
                            fontSize={17}
                            fontWeight={700}
                            textAnchor="middle"
                          >
                            {clampSvgLabel(cleanRecipient, 26)}
                          </text>
                        </g>
                      ) : null}

                      {cleanSender ? (
                        <g>
                          <text
                            x={rightCenterX}
                            y={innerY + (cleanRecipient ? 162 : 114)}
                            fill={palette.inkMuted}
                            fontFamily={palette.bodyFont}
                            fontSize={7.5}
                            fontWeight={700}
                            letterSpacing={1.6}
                            textAnchor="middle"
                          >
                            WITH LOVE FROM
                          </text>
                          <text
                            x={rightCenterX}
                            y={innerY + (cleanRecipient ? 182 : 136)}
                            fill={palette.inkSecondary}
                            fontFamily={palette.displayFont}
                            fontSize={13.5}
                            fontWeight={400}
                            textAnchor="middle"
                          >
                            {clampSvgLabel(cleanSender, 28)}
                          </text>
                        </g>
                      ) : null}

                      {landscapeDedicationLines.length > 0 ? (
                        <g>
                          <line
                            x1={rightCenterX - 24}
                            y1={innerY + (hasGiftAttribution ? 204 : 110)}
                            x2={rightCenterX + 24}
                            y2={innerY + (hasGiftAttribution ? 204 : 110)}
                            stroke={palette.gridLine}
                            strokeWidth={0.75}
                          />
                          {landscapeDedicationLines.map((line, lineIdx) => (
                            <text
                              key={lineIdx}
                              x={rightCenterX}
                              y={
                                innerY +
                                (hasGiftAttribution ? 228 : 136) +
                                lineIdx * 16
                              }
                              fill={palette.inkSecondary}
                              fontFamily={palette.displayFont}
                              fontSize={10.5}
                              fontStyle="italic"
                              textAnchor="middle"
                            >
                              {line}
                            </text>
                          ))}
                        </g>
                      ) : null}

                      {hasCoverDates ? (
                        <g>
                          <line
                            x1={rightColX + 8}
                            y1={footerTopY - 146}
                            x2={rightColX + rightColW - 8}
                            y2={footerTopY - 146}
                            stroke={palette.gridLine}
                            strokeWidth={0.65}
                          />
                          <text
                            x={rightCenterX}
                            y={footerTopY - 126}
                            fill={palette.accent}
                            fontFamily={palette.bodyFont}
                            fontSize={7.5}
                            fontWeight={700}
                            letterSpacing={1.8}
                            textAnchor="middle"
                          >
                            DATES TO CELEBRATE
                          </text>
                          {coverDatesPreview.map((item, idx) => {
                            const rowY = footerTopY - 106 + idx * 14.5;
                            const dateStr = `${MONTH_SHORT_NAMES[item.month - 1]} ${item.day}`;
                            return (
                              <g key={item.id}>
                                <MilestoneMarker
                                  x={rightColX + 16}
                                  y={rowY - 3}
                                  category={item.category}
                                  color={palette.accent}
                                />
                                <text
                                  x={rightColX + 26}
                                  y={rowY}
                                  fill={palette.inkPrimary}
                                  fontFamily={palette.bodyFont}
                                  fontSize={8.5}
                                  fontWeight={700}
                                >
                                  {dateStr}
                                </text>
                                <text
                                  x={rightColX + 68}
                                  y={rowY}
                                  fill={palette.inkSecondary}
                                  fontFamily={palette.bodyFont}
                                  fontSize={8.5}
                                >
                                  {clampSvgLabel(item.label, 24)}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      ) : null}
                    </g>
                  </g>
                );
              })()}
            </g>
          ) : (
            /* PORTRAIT COVER: Editorial centered keepsake typography */
            <g>
              {themeId === 'botanical-line' ? (
                <BotanicalSprig
                  x={centerX}
                  y={innerY + 86}
                  scale={1.35}
                  strokeColor={palette.accent}
                  leafFill={palette.accentSoft}
                />
              ) : (
                <text
                  x={centerX}
                  y={innerY + 92}
                  fill={palette.accent}
                  fontFamily={palette.bodyFont}
                  fontSize={9}
                  fontWeight={700}
                  letterSpacing={3.2}
                  textAnchor="middle"
                >
                  PERSONALIZED GIFT EDITION
                </text>
              )}

              {/* Monumental Year */}
              <text
                x={centerX}
                y={innerY + 216}
                fill={palette.inkPrimary}
                fontFamily={palette.displayFont}
                fontSize={106}
                fontWeight={700}
                letterSpacing={7}
                textAnchor="middle"
              >
                {String(year)}
              </text>

              <line
                x1={centerX - 48}
                y1={innerY + 244}
                x2={centerX + 48}
                y2={innerY + 244}
                stroke={palette.accent}
                strokeWidth={1.3}
              />

              {/* Title & Subtitle */}
              <text
                x={centerX}
                y={innerY + 286}
                fill={palette.inkPrimary}
                fontFamily={palette.displayFont}
                fontSize={24}
                fontWeight={700}
                textAnchor="middle"
              >
                {displayTitle}
              </text>

              <text
                x={centerX}
                y={innerY + 312}
                fill={palette.inkSecondary}
                fontFamily={palette.bodyFont}
                fontSize={11.5}
                fontWeight={400}
                textAnchor="middle"
              >
                {displaySubtitle}
              </text>

              {/* Gift Attribution & Personal Dedication */}
              {hasGiftAttribution || portraitDedicationLines.length > 0 ? (
                <g>
                  <line
                    x1={innerX + 80}
                    y1={innerY + 356}
                    x2={innerX + innerW - 80}
                    y2={innerY + 356}
                    stroke={palette.gridLine}
                    strokeWidth={0.7}
                  />

                  {cleanRecipient && cleanSender ? (
                    <g>
                      <text
                        x={centerX - 96}
                        y={innerY + 388}
                        fill={palette.inkMuted}
                        fontFamily={palette.bodyFont}
                        fontSize={7.5}
                        fontWeight={700}
                        letterSpacing={1.8}
                        textAnchor="middle"
                      >
                        FOR
                      </text>
                      <text
                        x={centerX - 96}
                        y={innerY + 408}
                        fill={palette.inkPrimary}
                        fontFamily={palette.displayFont}
                        fontSize={15}
                        fontWeight={700}
                        textAnchor="middle"
                      >
                        {clampSvgLabel(cleanRecipient, 22)}
                      </text>

                      <line
                        x1={centerX}
                        y1={innerY + 378}
                        x2={centerX}
                        y2={innerY + 414}
                        stroke={palette.gridLine}
                        strokeWidth={0.7}
                      />

                      <text
                        x={centerX + 96}
                        y={innerY + 388}
                        fill={palette.inkMuted}
                        fontFamily={palette.bodyFont}
                        fontSize={7.5}
                        fontWeight={700}
                        letterSpacing={1.8}
                        textAnchor="middle"
                      >
                        FROM
                      </text>
                      <text
                        x={centerX + 96}
                        y={innerY + 408}
                        fill={palette.inkPrimary}
                        fontFamily={palette.displayFont}
                        fontSize={15}
                        fontWeight={700}
                        textAnchor="middle"
                      >
                        {clampSvgLabel(cleanSender, 22)}
                      </text>
                    </g>
                  ) : cleanRecipient ? (
                    <g>
                      <text
                        x={centerX}
                        y={innerY + 388}
                        fill={palette.inkMuted}
                        fontFamily={palette.bodyFont}
                        fontSize={7.5}
                        fontWeight={700}
                        letterSpacing={1.8}
                        textAnchor="middle"
                      >
                        PREPARED FOR
                      </text>
                      <text
                        x={centerX}
                        y={innerY + 409}
                        fill={palette.inkPrimary}
                        fontFamily={palette.displayFont}
                        fontSize={16}
                        fontWeight={700}
                        textAnchor="middle"
                      >
                        {cleanRecipient}
                      </text>
                    </g>
                  ) : cleanSender ? (
                    <g>
                      <text
                        x={centerX}
                        y={innerY + 388}
                        fill={palette.inkMuted}
                        fontFamily={palette.bodyFont}
                        fontSize={7.5}
                        fontWeight={700}
                        letterSpacing={1.8}
                        textAnchor="middle"
                      >
                        WITH LOVE FROM
                      </text>
                      <text
                        x={centerX}
                        y={innerY + 409}
                        fill={palette.inkPrimary}
                        fontFamily={palette.displayFont}
                        fontSize={16}
                        fontWeight={700}
                        textAnchor="middle"
                      >
                        {cleanSender}
                      </text>
                    </g>
                  ) : null}

                  {portraitDedicationLines.map((line, lineIdx) => (
                    <text
                      key={lineIdx}
                      x={centerX}
                      y={
                        innerY +
                        (hasGiftAttribution ? 444 : 396) +
                        lineIdx * 17.5
                      }
                      fill={palette.inkSecondary}
                      fontFamily={palette.displayFont}
                      fontSize={11.5}
                      fontStyle="italic"
                      textAnchor="middle"
                    >
                      {line}
                    </text>
                  ))}

                  <line
                    x1={innerX + 80}
                    y1={
                      innerY +
                      (hasGiftAttribution ? 444 : 396) +
                      Math.max(1, portraitDedicationLines.length) * 17.5 +
                      16
                    }
                    x2={innerX + innerW - 80}
                    y2={
                      innerY +
                      (hasGiftAttribution ? 444 : 396) +
                      Math.max(1, portraitDedicationLines.length) * 17.5 +
                      16
                    }
                    stroke={palette.gridLine}
                    strokeWidth={0.7}
                  />
                </g>
              ) : null}

              {/* Lower Keepsake Section: Highlighted Dates to Celebrate or 12-Month Colophon */}
              {hasCoverDates ? (
                <g>
                  <text
                    x={centerX}
                    y={footerTopY - 122}
                    fill={palette.accent}
                    fontFamily={palette.bodyFont}
                    fontSize={8}
                    fontWeight={700}
                    letterSpacing={2.2}
                    textAnchor="middle"
                  >
                    {`DATES TO CELEBRATE IN ${year}`}
                  </text>

                  {coverDatesPreview.map((item, idx) => {
                    const col = idx % 2;
                    const row = Math.floor(idx / 2);
                    const colStartX =
                      col === 0 ? innerX + 64 : centerX + 18;
                    const rowY = footerTopY - 96 + row * 19;
                    const dateStr = `${MONTH_SHORT_NAMES[item.month - 1]} ${item.day}`;

                    return (
                      <g key={item.id}>
                        <MilestoneMarker
                          x={colStartX}
                          y={rowY - 3}
                          category={item.category}
                          color={palette.accent}
                        />
                        <text
                          x={colStartX + 10}
                          y={rowY}
                          fill={palette.inkPrimary}
                          fontFamily={palette.bodyFont}
                          fontSize={9}
                          fontWeight={700}
                        >
                          {dateStr}
                        </text>
                        <text
                          x={colStartX + 54}
                          y={rowY}
                          fill={palette.inkSecondary}
                          fontFamily={palette.bodyFont}
                          fontSize={9}
                        >
                          {clampSvgLabel(item.label, 22)}
                        </text>
                      </g>
                    );
                  })}

                  {sortedAllSpecialDates.length > 6 ? (
                    <text
                      x={centerX}
                      y={footerTopY - 34}
                      fill={palette.inkMuted}
                      fontFamily={palette.bodyFont}
                      fontSize={8}
                      textAnchor="middle"
                    >
                      {`+ ${sortedAllSpecialDates.length - 6} more highlighted dates inside`}
                    </text>
                  ) : null}
                </g>
              ) : (
                <g>
                  <text
                    x={centerX}
                    y={footerTopY - 58}
                    fill={palette.inkMuted}
                    fontFamily={palette.monoFont}
                    fontSize={7.8}
                    letterSpacing={1.4}
                    textAnchor="middle"
                  >
                    JANUARY · FEBRUARY · MARCH · APRIL · MAY · JUNE
                  </text>
                  <text
                    x={centerX}
                    y={footerTopY - 42}
                    fill={palette.inkMuted}
                    fontFamily={palette.monoFont}
                    fontSize={7.8}
                    letterSpacing={1.4}
                    textAnchor="middle"
                  >
                    JULY · AUGUST · SEPTEMBER · OCTOBER · NOVEMBER · DECEMBER
                  </text>
                </g>
              )}
            </g>
          )}

          {renderFooter(1, coverLeftFooter)}
        </svg>
      </div>
    );
  };

  const renderMonthPage = (monthIndex: number) => {
    const monthData = months[monthIndex];
    const pageIndex = includeCoverPage ? monthIndex + 1 : monthIndex;
    const pageNumber = pageIndex + 1;
    const monthFooterLeft = cleanRecipient
      ? `For ${clampSvgLabel(cleanRecipient, 26)}`
      : clampSvgLabel(displayTitle, 30);

    // Compute layout coordinates for Portrait vs Landscape
    const headerH = isLandscape ? 50 : 68;
    const headerRuleY = innerY + headerH;
    const gridTopY = headerRuleY + (isLandscape ? 10 : 12);

    const landscapeSidebarW = isLandscape && showNotesSection ? 156 : 0;
    const landscapeSidebarGap = isLandscape && showNotesSection ? 18 : 0;
    const gridX = innerX;
    const gridW = innerW - landscapeSidebarW - landscapeSidebarGap;

    const portraitNotesH = !isLandscape && showNotesSection ? 110 : 0;
    const portraitNotesGap = !isLandscape && showNotesSection ? 16 : 0;

    const weekdayH = isLandscape ? 20 : 22;
    const gridBodyTopY = gridTopY + weekdayH;
    const gridBodyBottomY =
      footerTopY - 10 - portraitNotesH - portraitNotesGap;
    const gridBodyH = gridBodyBottomY - gridBodyTopY;

    const rowCount = monthData.weeks.length;
    const colW = gridW / 7;
    const rowH = gridBodyH / rowCount;
    const maxHolidayChars = Math.max(16, Math.floor((colW - 10) / 3.45));
    const maxEventLineChars = Math.max(12, Math.floor((colW - 18.5) / 3.95));

    const headerSubtext = cleanRecipient
      ? `For ${clampSvgLabel(cleanRecipient, 28)}`
      : clampSvgLabel(displayTitle, 34);

    return (
      <div
        key={`${paper.id}-${orientation}-m${monthData.month}`}
        className={`print-sheet-frame mx-auto shrink-0 overflow-hidden ${aspectClass} ${sheetWidthClass} bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/8`}
      >
        <svg
          ref={(el) => onRegisterSvg(pageIndex, el)}
          xmlns="http://www.w3.org/2000/svg"
          width={widthPt}
          height={heightPt}
          viewBox={`0 0 ${widthPt} ${heightPt}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full max-w-full h-auto block"
          role="img"
          aria-label={`${monthData.monthName} ${year} - Page ${pageNumber} of ${totalPages}`}
        >
          {/* Full-bleed flat paper background */}
          <rect x={0} y={0} width={widthPt} height={heightPt} fill={palette.pageFill} />

          {/* Subtle top accent bar for Warm Terracotta */}
          {themeId === 'warm-terracotta' ? (
            <rect x={innerX} y={innerY} width={innerW} height={3} fill={palette.accent} />
          ) : null}

          {/* Monthly Header */}
          <g>
            <text
              x={innerX}
              y={innerY + (isLandscape ? 32 : 38)}
              fill={palette.inkPrimary}
              fontFamily={palette.displayFont}
              fontSize={isLandscape ? 25 : 29}
              fontWeight={700}
              letterSpacing={themeId === 'classic-editorial' ? 0.6 : 0.2}
              dominantBaseline="alphabetic"
            >
              {monthData.monthName}
            </text>

            {/* Month index + subtle botanical sprig on Botanical Line theme */}
            <text
              x={innerX}
              y={innerY + (isLandscape ? 43 : 54)}
              fill={palette.accent}
              fontFamily={palette.monoFont}
              fontSize={8}
              fontWeight={700}
              letterSpacing={1.4}
              dominantBaseline="alphabetic"
            >
              {`${monthData.monthNumberPadded} / 12`}
            </text>
            {themeId === 'botanical-line' ? (
              <BotanicalHeaderSprig
                x={innerX + 46}
                y={innerY + (isLandscape ? 41 : 52)}
                strokeColor={palette.accent}
                leafFill={palette.accentSoft}
              />
            ) : null}

            {/* Right Year & Gift Attribution */}
            <text
              x={innerX + innerW}
              y={innerY + (isLandscape ? 28 : 34)}
              fill={palette.accent}
              fontFamily={palette.displayFont}
              fontSize={isLandscape ? 18 : 20}
              fontWeight={700}
              letterSpacing={1.5}
              textAnchor="end"
              dominantBaseline="alphabetic"
            >
              {String(year)}
            </text>
            <text
              x={innerX + innerW}
              y={innerY + (isLandscape ? 41 : 51)}
              fill={palette.inkMuted}
              fontFamily={palette.bodyFont}
              fontSize={8.5}
              fontWeight={400}
              textAnchor="end"
              dominantBaseline="alphabetic"
            >
              {headerSubtext}
            </text>

            {/* Header bottom hairline */}
            <line
              x1={innerX}
              y1={headerRuleY}
              x2={innerX + innerW}
              y2={headerRuleY}
              stroke={palette.ruleLine}
              strokeWidth={themeId === 'classic-editorial' ? 1 : 0.85}
            />
            {themeId === 'classic-editorial' ? (
              <line
                x1={innerX}
                y1={headerRuleY + 2.5}
                x2={innerX + innerW}
                y2={headerRuleY + 2.5}
                stroke={palette.accent}
                strokeWidth={0.45}
              />
            ) : null}
          </g>

          {/* Weekday Header Row */}
          <g>
            {weekdayLabels.map((dayLabel, colIdx) => {
              const colX = gridX + colIdx * colW;
              const isWeekendCol =
                weekStart === 'sunday'
                  ? colIdx === 0 || colIdx === 6
                  : colIdx === 5 || colIdx === 6;
              return (
                <text
                  key={dayLabel}
                  x={colX + 6}
                  y={gridTopY + weekdayH - 6}
                  fill={isWeekendCol ? palette.accent : palette.inkSecondary}
                  fontFamily={palette.bodyFont}
                  fontSize={7.8}
                  fontWeight={700}
                  letterSpacing={1.1}
                  textAnchor="start"
                  dominantBaseline="alphabetic"
                >
                  {dayLabel}
                </text>
              );
            })}
            <line
              x1={gridX}
              y1={gridBodyTopY}
              x2={gridX + gridW}
              y2={gridBodyTopY}
              stroke={palette.ruleLine}
              strokeWidth={0.75}
            />
          </g>

          {/* Calendar Day Cells */}
          <g>
            {monthData.weeks.map((week, rowIdx) =>
              week.map((cell, colIdx) => {
                const cellX = gridX + colIdx * colW;
                const cellY = gridBodyTopY + rowIdx * rowH;
                const hasSpecial = cell.specialDates.length > 0;
                const cellFill = hasSpecial
                  ? palette.specialHighlightFill
                  : cell.isWeekend && cell.day !== null
                    ? palette.weekendTint
                    : 'none';

                return (
                  <g key={`${rowIdx}-${colIdx}`}>
                    {cellFill !== 'none' ? (
                      <rect
                        x={cellX}
                        y={cellY}
                        width={colW}
                        height={rowH}
                        fill={cellFill}
                      />
                    ) : null}

                    {/* Refined top accent bar inside highlighted gift date cells */}
                    {hasSpecial ? (
                      <rect
                        x={cellX + 0.5}
                        y={cellY + 0.5}
                        width={colW - 1}
                        height={2}
                        fill={palette.accent}
                      />
                    ) : null}

                    {cell.day !== null ? (
                      <g>
                        {/* Day Number */}
                        <text
                          x={cellX + 6}
                          y={cellY + 15.5}
                          fill={
                            hasSpecial
                              ? palette.accent
                              : cell.isWeekend
                                ? palette.inkSecondary
                                : palette.inkPrimary
                          }
                          fontFamily={palette.bodyFont}
                          fontSize={10.5}
                          fontWeight={hasSpecial ? 700 : 600}
                          dominantBaseline="alphabetic"
                        >
                          {String(cell.day)}
                        </text>

                        {/* Optional US Federal Holiday Label */}
                        {cell.holiday ? (
                          <text
                            x={cellX + 6}
                            y={cellY + 26}
                            fill={palette.holidayFill}
                            fontFamily={palette.bodyFont}
                            fontSize={6.2}
                            fontWeight={600}
                            dominantBaseline="alphabetic"
                          >
                            {clampSvgLabel(cell.holiday, maxHolidayChars)}
                          </text>
                        ) : null}

                        {/* Highlighted Custom Important Dates (up to 2 inside cell, wrapped up to 2 lines each) */}
                        {(() => {
                          let cursorY = cellY + (cell.holiday ? 37 : 27.5);
                          const lineStep = 8.6;
                          const eventGap = 3.2;

                          return cell.specialDates.slice(0, 2).map((entry) => {
                            const maxLines =
                              cell.specialDates.length > 1 && rowH < 78 ? 1 : 2;
                            const wrappedLines = wrapSvgLines(
                              entry.label,
                              maxEventLineChars,
                              maxLines
                            );
                            const startY = cursorY;
                            if (startY > cellY + rowH - 4) {
                              return null;
                            }

                            const visibleLines = wrappedLines.filter(
                              (_, idx) => startY + idx * lineStep <= cellY + rowH - 4
                            );
                            cursorY =
                              startY + visibleLines.length * lineStep + eventGap;

                            return (
                              <g key={entry.id}>
                                <MilestoneMarker
                                  x={cellX + 8.5}
                                  y={startY - 2.3}
                                  category={entry.category}
                                  color={palette.accent}
                                />
                                {visibleLines.map((line, lineIdx) => (
                                  <text
                                    key={lineIdx}
                                    x={cellX + 14}
                                    y={startY + lineIdx * lineStep}
                                    fill={palette.inkPrimary}
                                    fontFamily={palette.bodyFont}
                                    fontSize={6.8}
                                    fontWeight={600}
                                    dominantBaseline="alphabetic"
                                  >
                                    {line}
                                  </text>
                                ))}
                              </g>
                            );
                          });
                        })()}
                      </g>
                    ) : null}
                  </g>
                );
              })
            )}

            {/* Minimalist Hairline Grid Dividers */}
            {Array.from({ length: rowCount }, (_, rowIdx) => {
              const y = gridBodyTopY + (rowIdx + 1) * rowH;
              return (
                <line
                  key={`h-${rowIdx}`}
                  x1={gridX}
                  y1={y}
                  x2={gridX + gridW}
                  y2={y}
                  stroke={rowIdx === rowCount - 1 ? palette.ruleLine : palette.gridLine}
                  strokeWidth={rowIdx === rowCount - 1 ? 0.7 : 0.5}
                />
              );
            })}

            {Array.from({ length: 6 }, (_, colIdx) => {
              const x = gridX + (colIdx + 1) * colW;
              return (
                <line
                  key={`v-${colIdx}`}
                  x1={x}
                  y1={gridBodyTopY}
                  x2={x}
                  y2={gridBodyBottomY}
                  stroke={palette.gridLine}
                  strokeWidth={0.5}
                />
              );
            })}
          </g>

          {/* Optional Notes & Monthly Highlights Area */}
          {showNotesSection ? (
            isLandscape ? (
              /* LANDSCAPE RIGHT NOTES SIDEBAR */
              <g>
                {(() => {
                  const sideX = gridX + gridW + landscapeSidebarGap;
                  const sideW = landscapeSidebarW;
                  const monthEvents = monthData.monthSpecialDates.slice(0, 4);
                  const hasMonthEvents = monthEvents.length > 0;
                  const eventsBlockH = hasMonthEvents ? 24 + monthEvents.length * 16 + 14 : 0;
                  const notesTopY = gridBodyTopY + eventsBlockH;

                  const lineStep = 22;
                  const availableNotesH = gridBodyBottomY - (notesTopY + 14);
                  const noteLineCount = Math.max(
                    3,
                    Math.floor(availableNotesH / lineStep)
                  );

                  return (
                    <g>
                      {hasMonthEvents ? (
                        <g>
                          <text
                            x={sideX}
                            y={gridTopY + weekdayH - 6}
                            fill={palette.accent}
                            fontFamily={palette.bodyFont}
                            fontSize={7.8}
                            fontWeight={700}
                            letterSpacing={1.2}
                          >
                            CELEBRATIONS
                          </text>
                          <line
                            x1={sideX}
                            y1={gridBodyTopY}
                            x2={sideX + sideW}
                            y2={gridBodyTopY}
                            stroke={palette.ruleLine}
                            strokeWidth={0.75}
                          />

                          {monthEvents.map((ev, idx) => {
                            const evY = gridBodyTopY + 17 + idx * 16;
                            return (
                              <g key={ev.id}>
                                <MilestoneMarker
                                  x={sideX + 4}
                                  y={evY - 2.6}
                                  category={ev.category}
                                  color={palette.accent}
                                />
                                <text
                                  x={sideX + 12}
                                  y={evY}
                                  fill={palette.inkPrimary}
                                  fontFamily={palette.bodyFont}
                                  fontSize={7.8}
                                  fontWeight={700}
                                >
                                  {`${monthData.monthShortName} ${ev.day}`}
                                </text>
                                <text
                                  x={sideX + 46}
                                  y={evY}
                                  fill={palette.inkSecondary}
                                  fontFamily={palette.bodyFont}
                                  fontSize={7.8}
                                >
                                  {clampSvgLabel(ev.label, 18)}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      ) : null}

                      <text
                        x={sideX}
                        y={hasMonthEvents ? notesTopY + 2 : gridTopY + weekdayH - 6}
                        fill={palette.inkSecondary}
                        fontFamily={palette.bodyFont}
                        fontSize={7.8}
                        fontWeight={700}
                        letterSpacing={1.2}
                      >
                        NOTES
                      </text>
                      <line
                        x1={sideX}
                        y1={hasMonthEvents ? notesTopY + 8 : gridBodyTopY}
                        x2={sideX + sideW}
                        y2={hasMonthEvents ? notesTopY + 8 : gridBodyTopY}
                        stroke={palette.ruleLine}
                        strokeWidth={0.75}
                      />

                      {Array.from({ length: noteLineCount }, (_, lineIdx) => {
                        const lineY =
                          (hasMonthEvents ? notesTopY + 8 : gridBodyTopY) +
                          (lineIdx + 1) * lineStep;
                        if (lineY > gridBodyBottomY) {
                          return null;
                        }
                        return (
                          <line
                            key={lineIdx}
                            x1={sideX}
                            y1={lineY}
                            x2={sideX + sideW}
                            y2={lineY}
                            stroke={palette.gridLine}
                            strokeWidth={0.5}
                          />
                        );
                      })}
                    </g>
                  );
                })()}
              </g>
            ) : (
              /* PORTRAIT BOTTOM NOTES & HIGHLIGHTS BAND */
              <g>
                {(() => {
                  const notesTopY = gridBodyBottomY + portraitNotesGap;
                  const monthEvents = monthData.monthSpecialDates.slice(0, 4);
                  const hasMonthEvents = monthEvents.length > 0;
                  const notesW = hasMonthEvents ? Math.round(innerW * 0.6) : innerW;
                  const eventsX = innerX + notesW + 20;
                  const eventsW = innerW - notesW - 20;

                  return (
                    <g>
                      <text
                        x={innerX}
                        y={notesTopY + 9}
                        fill={palette.inkSecondary}
                        fontFamily={palette.bodyFont}
                        fontSize={7.8}
                        fontWeight={700}
                        letterSpacing={1.2}
                      >
                        NOTES &amp; PLANS
                      </text>
                      <line
                        x1={innerX}
                        y1={notesTopY + 15}
                        x2={innerX + notesW}
                        y2={notesTopY + 15}
                        stroke={palette.ruleLine}
                        strokeWidth={0.65}
                      />

                      {[1, 2, 3, 4].map((lineIdx) => {
                        const lineY = notesTopY + 15 + lineIdx * 21;
                        return (
                          <line
                            key={lineIdx}
                            x1={innerX}
                            y1={lineY}
                            x2={innerX + notesW}
                            y2={lineY}
                            stroke={palette.gridLine}
                            strokeWidth={0.5}
                          />
                        );
                      })}

                      {hasMonthEvents ? (
                        <g>
                          <text
                            x={eventsX}
                            y={notesTopY + 9}
                            fill={palette.accent}
                            fontFamily={palette.bodyFont}
                            fontSize={7.8}
                            fontWeight={700}
                            letterSpacing={1.2}
                          >
                            THIS MONTH&apos;S DATES
                          </text>
                          <line
                            x1={eventsX}
                            y1={notesTopY + 15}
                            x2={eventsX + eventsW}
                            y2={notesTopY + 15}
                            stroke={palette.ruleLine}
                            strokeWidth={0.65}
                          />

                          {monthEvents.map((ev, idx) => {
                            const evY = notesTopY + 33 + idx * 19;
                            return (
                              <g key={ev.id}>
                                <MilestoneMarker
                                  x={eventsX + 4}
                                  y={evY - 2.6}
                                  category={ev.category}
                                  color={palette.accent}
                                />
                                <text
                                  x={eventsX + 13}
                                  y={evY}
                                  fill={palette.inkPrimary}
                                  fontFamily={palette.bodyFont}
                                  fontSize={8.2}
                                  fontWeight={700}
                                >
                                  {`${monthData.monthShortName} ${ev.day}`}
                                </text>
                                <text
                                  x={eventsX + 52}
                                  y={evY}
                                  fill={palette.inkSecondary}
                                  fontFamily={palette.bodyFont}
                                  fontSize={8.2}
                                >
                                  {clampSvgLabel(ev.label, 22)}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      ) : null}
                    </g>
                  );
                })()}
              </g>
            )
          ) : null}

          {renderFooter(pageNumber, monthFooterLeft)}
        </svg>
      </div>
    );
  };

  return (
    <>
      {includeCoverPage ? renderCoverPage() : null}
      {months.map((_, monthIndex) => renderMonthPage(monthIndex))}
    </>
  );
}
