import React, { useMemo, useState } from 'react';
import { ChevronDown, Minus, Plus } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { formatKg, getPlateVisual } from './DumbbellDiagram';
import type { AchievableWeight, DumbbellMode } from '../../types/models';

export interface WeightStepperProps {
  valueKg: number;
  achievableWeights: AchievableWeight[];
  mode: DumbbellMode;
  onChange: (weightKg: number) => void;
  disabled?: boolean;
  label?: string;
  includeRodWeight?: boolean;
  className?: string;
}

function toGrams(kg: number): number {
  return Math.round(kg * 1000);
}

export const WeightStepper: React.FC<WeightStepperProps> = ({
  valueKg,
  achievableWeights,
  mode,
  onChange,
  disabled = false,
  label = 'Weight',
  includeRodWeight = false,
  className = '',
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);

  const { currentIndex, prevWeight, nextWeight } = useMemo(() => {
    if (achievableWeights.length === 0) {
      return { currentIndex: -1, prevWeight: null, nextWeight: null };
    }
    const targetG = toGrams(valueKg);
    const exactIdx = achievableWeights.findIndex(
      (item) => toGrams(item.totalWeightKg) === targetG
    );

    if (exactIdx !== -1) {
      return {
        currentIndex: exactIdx,
        prevWeight: exactIdx > 0 ? achievableWeights[exactIdx - 1].totalWeightKg : null,
        nextWeight:
          exactIdx < achievableWeights.length - 1
            ? achievableWeights[exactIdx + 1].totalWeightKg
            : null,
      };
    }

    // If current value sits in a gap (e.g. after editing inventory), step cleanly to nearest lower/higher
    let lower: number | null = null;
    let higher: number | null = null;
    for (const item of achievableWeights) {
      const g = toGrams(item.totalWeightKg);
      if (g < targetG) lower = item.totalWeightKg;
      if (g > targetG && higher === null) higher = item.totalWeightKg;
    }
    return { currentIndex: -1, prevWeight: lower, nextWeight: higher };
  }, [achievableWeights, valueKg]);

  if (achievableWeights.length === 0) {
    return (
      <div
        className={[
          'rounded-[12px] border border-[var(--semantic-danger)]/35 bg-[var(--semantic-danger-soft)] px-3.5 py-3 text-[13px] text-[var(--semantic-danger)]',
          className,
        ].join(' ')}
      >
        No achievable weights available. Add plates or enable Rod Weight in Settings.
      </div>
    );
  }

  return (
    <>
      <div
        className={[
          'flex items-center gap-2',
          className,
        ].join(' ')}
      >
        {/* Decrease Button (52x52px thumb target) */}
        <button
          type="button"
          onClick={() => prevWeight !== null && onChange(prevWeight)}
          disabled={disabled || prevWeight === null}
          aria-label={`Decrease ${label}`}
          className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.96] disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          <Minus className="h-5 w-5" />
        </button>

        {/* Center Tappable Weight Readout (Opens Quick-Pick Sheet) */}
        <button
          type="button"
          onClick={() => !disabled && setSheetOpen(true)}
          disabled={disabled}
          aria-label={`${label}: ${formatKg(valueKg)} kg. Tap to choose from all achievable weights`}
          className="flex min-h-[52px] flex-1 flex-col items-center justify-center rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-3 py-1 hover:border-[var(--border-strong)] active:scale-[0.99] disabled:opacity-50 transition-all cursor-pointer"
        >
          <div className="flex items-baseline gap-1">
            <span className="text-[26px] font-extrabold leading-none tracking-[-0.02em] text-[var(--text-primary)] tnum">
              {formatKg(valueKg)}
            </span>
            <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
              kg
            </span>
          </div>
          <span className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--text-muted)]">
            {mode === 'pair' ? 'per dumbbell' : '1 DB stacked'}
            <ChevronDown className="h-3 w-3" />
          </span>
        </button>

        {/* Increase Button (52x52px thumb target) */}
        <button
          type="button"
          onClick={() => nextWeight !== null && onChange(nextWeight)}
          disabled={disabled || nextWeight === null}
          aria-label={`Increase ${label}`}
          className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.96] disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      {/* Quick-Pick Achievable Weights Bottom Sheet */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Pick Achievable Weight"
        subtitle={
          mode === 'pair'
            ? `${achievableWeights.length} weights per dumbbell (${includeRodWeight ? 'rod included' : 'plates only'})`
            : `${achievableWeights.length} stacked 1-DB weights (${includeRodWeight ? 'rod included' : 'plates only'})`
        }
      >
        <div className="grid grid-cols-3 gap-2">
          {achievableWeights.map((option, idx) => {
            const isSelected = idx === currentIndex;
            return (
              <button
                key={option.totalWeightKg}
                type="button"
                onClick={() => {
                  onChange(option.totalWeightKg);
                  setSheetOpen(false);
                }}
                className={[
                  'flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[12px] border px-2 py-2 transition-all active:scale-[0.97] cursor-pointer',
                  isSelected
                    ? 'bg-[var(--accent-primary-fill)] border-[var(--accent-primary-fill)] text-[var(--text-on-accent)] font-bold'
                    : 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]',
                ].join(' ')}
              >
                <span className="text-[16px] font-bold leading-none tnum">
                  {formatKg(option.totalWeightKg)} kg
                </span>
                {/* Mini color dots showing plates per side */}
                <span
                  className={[
                    'flex items-center justify-center gap-1 min-h-[12px] rounded-full px-1.5 py-0.5',
                    isSelected && !option.isBareRod ? 'bg-black/20' : '',
                  ].join(' ')}
                >
                  {option.isBareRod ? (
                    <span
                      className={[
                        'text-[10px] font-medium leading-none',
                        isSelected
                          ? 'text-[var(--text-on-accent)]/80'
                          : 'text-[var(--text-muted)]',
                      ].join(' ')}
                    >
                      Rod only
                    </span>
                  ) : (
                    option.platesPerSide.slice(0, 6).map((pKg, pIdx) => (
                      <span
                        key={`${pIdx}-${pKg}`}
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full ring-1 ring-black/35"
                        style={{ backgroundColor: getPlateVisual(pKg).fillVar }}
                      />
                    ))
                  )}
                  {option.platesPerSide.length > 6 && (
                    <span className="text-[9px] font-bold opacity-85">
                      +{option.platesPerSide.length - 6}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </BottomSheet>
    </>
  );
};
