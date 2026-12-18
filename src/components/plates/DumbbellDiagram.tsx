import React from 'react';
import { Badge } from '../ui/Badge';
import type { AchievableWeight, DumbbellMode, PlateGroup } from '../../types/models';

export interface PlateVisualToken {
  fillVar: string;
  textVar: string;
  heroHeight: number;
  compactHeight: number;
  label: string;
}

/** Formats kg cleanly with tabular precision (e.g. 2.5, 2.0, 1.5, 1.25, 0.625). */
export function formatKg(kg: number): string {
  const grams = Math.round(kg * 1000);
  if (grams % 100 === 0) {
    return (grams / 1000).toFixed(1);
  }
  if (grams % 10 === 0) {
    return (grams / 1000).toFixed(2);
  }
  return (grams / 1000).toFixed(3);
}

/** Returns consistent color-coded & height-stepped visual tokens for any plate weight. */
export function getPlateVisual(weightKg: number): PlateVisualToken {
  const grams = Math.round(weightKg * 1000);

  if (grams === 2500) {
    return {
      fillVar: 'var(--plate-2500)',
      textVar: 'var(--plate-2500-text)',
      heroHeight: 72,
      compactHeight: 48,
      label: '2.5',
    };
  }
  if (grams === 2000) {
    return {
      fillVar: 'var(--plate-2000)',
      textVar: 'var(--plate-2000-text)',
      heroHeight: 61,
      compactHeight: 41,
      label: '2.0',
    };
  }
  if (grams === 1500) {
    return {
      fillVar: 'var(--plate-1500)',
      textVar: 'var(--plate-1500-text)',
      heroHeight: 50,
      compactHeight: 34,
      label: '1.5',
    };
  }
  if (grams === 1250) {
    return {
      fillVar: 'var(--plate-1250)',
      textVar: 'var(--plate-1250-text)',
      heroHeight: 42,
      compactHeight: 28,
      label: '1.25',
    };
  }

  // Fallback for custom plates added later in Settings: smooth height interpolation
  const clamped = Math.max(0.5, Math.min(5, weightKg));
  const ratio = (clamped - 0.5) / 4.5;
  return {
    fillVar: 'var(--plate-custom)',
    textVar: 'var(--plate-custom-text)',
    heroHeight: Math.round(38 + ratio * 34),
    compactHeight: Math.round(26 + ratio * 22),
    label: formatKg(weightKg),
  };
}

export interface DumbbellDiagramProps {
  /** Solved achievable weight to visualize (null renders bare-rod / empty placeholder). */
  solution: AchievableWeight | null;
  mode: DumbbellMode;
  variant?: 'compact' | 'hero';
  showModeBadge?: boolean;
  showRecipe?: boolean;
  maxPlatesPerSide?: number | null;
  totalOwnedPlates?: number;
  className?: string;
}

export const DumbbellDiagram: React.FC<DumbbellDiagramProps> = ({
  solution,
  mode,
  variant = 'compact',
  showModeBadge = true,
  showRecipe = true,
  maxPlatesPerSide = null,
  totalOwnedPlates,
  className = '',
}) => {
  const isHero = variant === 'hero';
  const platesPerSide = solution?.platesPerSide ?? [];
  const plateGroups: PlateGroup[] = solution?.plateGroupsPerSide ?? [];
  const countPerSide = platesPerSide.length;
  const isBareRod = solution?.isBareRod ?? countPerSide === 0;
  const includeRod = (solution?.rodWeightKg ?? 0) > 0;

  // Responsive SVG geometry (Fix 5: tightens plate width & gap when > 5 plates/side so 8-plate 29 kg fits 360px cleanly)
  const svgHeight = isHero ? 104 : 68;
  const cy = svgHeight / 2;
  const rodHeight = isHero ? 12 : 9;
  const handleWidth = isHero ? (countPerSide > 5 ? 68 : 80) : countPerSide > 5 ? 58 : 68;
  const innerCollarW = isHero ? 7 : 5;
  const innerCollarH = isHero ? 24 : 18;
  const outerCollarW = isHero ? 6 : 4.5;
  const outerCollarH = isHero ? 20 : 15;

  const plateW = isHero
    ? countPerSide > 5
      ? 13.5
      : countPerSide === 5
        ? 15.5
        : 18
    : countPerSide > 5
      ? 10
      : countPerSide === 5
        ? 11.5
        : 13;

  const plateGap = isHero
    ? countPerSide > 5
      ? 2
      : 3
    : countPerSide > 5
      ? 1.5
      : 2;

  const sidePlatesSpan =
    countPerSide > 0
      ? countPerSide * plateW + (countPerSide - 1) * plateGap
      : isHero
        ? 44
        : 34;

  const sleeveTipW = isHero ? 14 : 10;
  const padX = isHero ? 10 : 8;

  const naturalWidth =
    padX * 2 +
    sleeveTipW * 2 +
    outerCollarW * 2 +
    sidePlatesSpan * 2 +
    innerCollarW * 2 +
    handleWidth +
    (countPerSide > 0 ? plateGap * 4 : 16);

  const minWidth = isHero ? 320 : 280;
  const viewBoxW = Math.max(minWidth, Math.ceil(naturalWidth));
  const centerX = viewBoxW / 2;

  const handleLeft = centerX - handleWidth / 2;
  const handleRight = centerX + handleWidth / 2;
  const leftInnerCollarX = handleLeft - innerCollarW;
  const rightInnerCollarX = handleRight;

  const leftPlatesStartEdge = leftInnerCollarX - plateGap;
  const rightPlatesStartEdge = rightInnerCollarX + innerCollarW + plateGap;

  const leftOuterCollarX =
    countPerSide > 0
      ? leftPlatesStartEdge - sidePlatesSpan - plateGap - outerCollarW
      : leftInnerCollarX - sidePlatesSpan - outerCollarW;

  const rightOuterCollarX =
    countPerSide > 0
      ? rightPlatesStartEdge + sidePlatesSpan + plateGap
      : rightInnerCollarX + innerCollarW + sidePlatesSpan;

  const rodLeft = Math.max(padX, leftOuterCollarX - sleeveTipW);
  const rodRight = Math.min(viewBoxW - padX, rightOuterCollarX + outerCollarW + sleeveTipW);

  // Subtle knurl vertical tick lines along the handle
  const knurlTicks: number[] = [];
  const knurlStep = isHero ? 6 : 5;
  for (let x = handleLeft + 6; x <= handleRight - 6; x += knurlStep) {
    knurlTicks.push(x);
  }

  const ariaDescription = isBareRod
    ? `${mode === 'pair' ? 'Two dumbbells' : 'One dumbbell'}, bare rod only, no plates loaded.`
    : `${mode === 'pair' ? 'Two dumbbells' : 'One dumbbell'}, ${formatKg(solution?.totalWeightKg ?? 0)} kg ${
        mode === 'pair' ? 'per dumbbell' : 'stacked'
      }. Each side: ${plateGroups.map((g) => `${g.count} times ${formatKg(g.weightKg)} kg`).join(' plus ')}.`;

  return (
    <div className={['w-full', className].filter(Boolean).join(' ')}>
      {/* Top Mode & Sleeve Info Row */}
      {showModeBadge && (
        <div className="mb-2 flex items-center justify-between gap-2 flex-wrap">
          {mode === 'pair' ? (
            <Badge variant="sky">2 DBs · Per Dumbbell</Badge>
          ) : (
            <Badge variant="teal">1 DB · Stacked</Badge>
          )}

          <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--text-muted)] tnum">
            {mode === 'single' && maxPlatesPerSide !== null && (
              <span>
                {countPerSide}/{maxPlatesPerSide} per side
              </span>
            )}
            {isHero && solution && totalOwnedPlates !== undefined && (
              <span>
                Uses {solution.totalPlatesUsed}/{totalOwnedPlates} plates
              </span>
            )}
          </div>
        </div>
      )}

      {/* Responsive Proportional Color-Coded SVG Dumbbell */}
      <div
        className={[
          'w-full rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-center overflow-hidden',
          isHero ? 'px-2 py-3' : 'px-2 py-1.5',
        ].join(' ')}
      >
        <svg
          viewBox={`0 0 ${viewBoxW} ${svgHeight}`}
          width="100%"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={ariaDescription}
          className="block w-full h-auto max-h-[120px]"
        >
          {/* Main Metallic Rod Sleeve */}
          <rect
            x={rodLeft}
            y={cy - rodHeight / 2}
            width={rodRight - rodLeft}
            height={rodHeight}
            rx={rodHeight / 2}
            fill="var(--db-rod)"
          />
          {/* Subtle top specular highlight on bar */}
          <rect
            x={rodLeft + 4}
            y={cy - rodHeight / 2 + 1.5}
            width={Math.max(0, rodRight - rodLeft - 8)}
            height={Math.max(1.5, rodHeight * 0.24)}
            rx={1}
            fill="var(--db-rod-highlight)"
            opacity="0.55"
          />

          {/* Center Knurled Handle */}
          <rect
            x={handleLeft}
            y={cy - (rodHeight + 3) / 2}
            width={handleWidth}
            height={rodHeight + 3}
            rx={3}
            fill="var(--db-knurl)"
          />
          {knurlTicks.map((tx) => (
            <line
              key={tx}
              x1={tx}
              y1={cy - (rodHeight + 1) / 2}
              x2={tx}
              y2={cy + (rodHeight + 1) / 2}
              stroke="var(--db-rod-highlight)"
              strokeWidth="1"
              opacity="0.35"
            />
          ))}

          {/* Inner Collars */}
          <rect
            x={leftInnerCollarX}
            y={cy - innerCollarH / 2}
            width={innerCollarW}
            height={innerCollarH}
            rx={2}
            fill="var(--db-collar)"
            stroke="var(--db-collar-stroke)"
            strokeWidth="0.75"
          />
          <rect
            x={rightInnerCollarX}
            y={cy - innerCollarH / 2}
            width={innerCollarW}
            height={innerCollarH}
            rx={2}
            fill="var(--db-collar)"
            stroke="var(--db-collar-stroke)"
            strokeWidth="0.75"
          />

          {/* Symmetrical Color-Coded Plates (Heaviest closest to handle -> lightest outside) */}
          {platesPerSide.map((plateKg, idx) => {
            const visual = getPlateVisual(plateKg);
            const h = isHero ? visual.heroHeight : visual.compactHeight;
            const y = cy - h / 2;
            const offset = idx * (plateW + plateGap);

            const leftX = leftPlatesStartEdge - offset - plateW;
            const rightX = rightPlatesStartEdge + offset;
            const plateRadius = isHero ? 3 : 2.2;

            return (
              <g
                key={`${idx}-${plateKg}`}
                className="animate-plate-in"
                style={{ animationDelay: `${idx * 22}ms` }}
              >
                {/* Left Side Plate */}
                <rect
                  x={leftX}
                  y={y}
                  width={plateW}
                  height={h}
                  rx={plateRadius}
                  fill={visual.fillVar}
                />
                {isHero && (
                  <text
                    x={leftX + plateW / 2}
                    y={cy}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={visual.textVar}
                    fontSize={countPerSide > 5 ? '8' : '9'}
                    fontWeight="800"
                    transform={`rotate(-90 ${leftX + plateW / 2} ${cy})`}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {visual.label}
                  </text>
                )}

                {/* Right Side Plate */}
                <rect
                  x={rightX}
                  y={y}
                  width={plateW}
                  height={h}
                  rx={plateRadius}
                  fill={visual.fillVar}
                />
                {isHero && (
                  <text
                    x={rightX + plateW / 2}
                    y={cy}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={visual.textVar}
                    fontSize={countPerSide > 5 ? '8' : '9'}
                    fontWeight="800"
                    transform={`rotate(-90 ${rightX + plateW / 2} ${cy})`}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {visual.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Outer Spinlock Collars */}
          <rect
            x={leftOuterCollarX}
            y={cy - outerCollarH / 2}
            width={outerCollarW}
            height={outerCollarH}
            rx={1.5}
            fill="var(--db-collar)"
            stroke="var(--db-collar-stroke)"
            strokeWidth="0.75"
          />
          <rect
            x={rightOuterCollarX}
            y={cy - outerCollarH / 2}
            width={outerCollarW}
            height={outerCollarH}
            rx={1.5}
            fill="var(--db-collar)"
            stroke="var(--db-collar-stroke)"
            strokeWidth="0.75"
          />
        </svg>
      </div>

      {/* Plain-English Per-Side Loading Recipe */}
      {showRecipe && (
        <div className="mt-2 space-y-1">
          {isBareRod ? (
            <div className="flex items-center justify-between gap-2 text-[13px] text-[var(--text-secondary)]">
              <span className="font-medium">
                0 plates · Bare rod only
                {solution && includeRod ? ` (${formatKg(solution.rodWeightKg)} kg)` : ''}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
              <span className="text-[var(--text-secondary)] font-medium mr-0.5">
                Each side:
              </span>
              {plateGroups.map((group) => {
                const visual = getPlateVisual(group.weightKg);
                return (
                  <span
                    key={group.weightKg}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-2 py-0.5 text-[12px] font-semibold text-[var(--text-primary)] tnum"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: visual.fillVar }}
                    />
                    {group.count}× {formatKg(group.weightKg)} kg
                  </span>
                );
              })}
            </div>
          )}

          {/* Secondary clarity caption */}
          <p className="text-[11px] text-[var(--text-muted)] tnum">
            {includeRod && solution
              ? `+ ${formatKg(solution.rodWeightKg)} kg rod included`
              : 'Plates only'}
            {' · '}
            {mode === 'pair'
              ? 'Load both dumbbells identically'
              : 'Stack on one dumbbell'}
          </p>
        </div>
      )}
    </div>
  );
};
