import React from 'react';
import { Card } from '../../components/ui';
import { formatKg, getPlateVisual } from '../../components/plates';
import { toGrams } from '../../domain/plateSolver';
import type { AchievableWeight, DumbbellMode } from '../../types/models';

export interface AchievableWeightsListProps {
  weights: AchievableWeight[];
  selectedWeightKg: number | null;
  mode: DumbbellMode;
  includeRodWeight: boolean;
  onSelect: (weight: AchievableWeight) => void;
}

export const AchievableWeightsList: React.FC<AchievableWeightsListProps> = ({
  weights,
  selectedWeightKg,
  mode,
  includeRodWeight,
  onSelect,
}) => {
  const selectedGrams = selectedWeightKg !== null ? toGrams(selectedWeightKg) : null;

  if (weights.length === 0) {
    return (
      <Card>
        <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
          All Achievable Weights
        </h2>
        <p className="mt-1.5 text-[13px] text-[var(--text-secondary)] leading-relaxed">
          No valid combinations found with your current plate inventory. Add plates or turn on
          &ldquo;Include Rod Weight&rdquo; in the Settings tab.
        </p>
      </Card>
    );
  }

  const minKg = weights[0].totalWeightKg;
  const maxKg = weights[weights.length - 1].totalWeightKg;

  return (
    <Card padding="md">
      <div className="mb-3 flex items-baseline justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
            All Achievable Weights
          </h2>
          <p className="text-[12px] text-[var(--text-muted)] tnum">
            {mode === 'pair' ? 'Per dumbbell' : '1 DB stacked'} ·{' '}
            {includeRodWeight ? 'Rod included' : 'Plates only'} · {formatKg(minKg)}–
            {formatKg(maxKg)} kg
          </p>
        </div>
        <span className="rounded-full bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] tnum">
          {weights.length} {weights.length === 1 ? 'weight' : 'weights'}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {weights.map((option) => {
          const isSelected =
            selectedGrams !== null && toGrams(option.totalWeightKg) === selectedGrams;

          return (
            <button
              key={option.totalWeightKg}
              type="button"
              onClick={() => onSelect(option)}
              aria-pressed={isSelected}
              className={[
                'flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[12px] border px-2 py-2 transition-all active:scale-[0.97] cursor-pointer',
                isSelected
                  ? 'bg-[var(--accent-primary-fill)] border-[var(--accent-primary-fill)] text-[var(--text-on-accent)] font-bold'
                  : 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]',
              ].join(' ')}
            >
              <span className="text-[15px] font-bold leading-none tnum">
                {formatKg(option.totalWeightKg)} kg
              </span>

              {/* Mini color dots representing plates on one side */}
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
                  option.platesPerSide.slice(0, 6).map((plateKg, idx) => (
                    <span
                      key={`${idx}-${plateKg}`}
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full ring-1 ring-black/35"
                      style={{ backgroundColor: getPlateVisual(plateKg).fillVar }}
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
    </Card>
  );
};
