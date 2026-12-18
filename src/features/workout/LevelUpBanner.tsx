import React from 'react';
import { Award, TrendingUp } from 'lucide-react';
import { formatKg } from '../../components/plates/DumbbellDiagram';
import type { OverloadSuggestion } from '../../types/models';

export interface LevelUpBannerProps {
  suggestion: OverloadSuggestion;
  currentSelectedKg: number | null;
  onApplyWeight: (weightKg: number) => void;
}

export const LevelUpBanner: React.FC<LevelUpBannerProps> = ({
  suggestion,
  currentSelectedKg,
  onApplyWeight,
}) => {
  if (suggestion.status === 'none') return null;

  if (suggestion.status === 'maxed-out') {
    return (
      <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--accent-teal)]/30 bg-[var(--accent-teal-soft)] px-3 py-2.5">
        <Award className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-teal)]" />
        <p className="text-[12.5px] font-medium leading-snug text-[var(--text-primary)]">
          {suggestion.reason}
        </p>
      </div>
    );
  }

  const targetKg = suggestion.suggestedWeightKg;
  const alreadySelected =
    targetKg !== null &&
    currentSelectedKg !== null &&
    Math.round(targetKg * 1000) === Math.round(currentSelectedKg * 1000);

  return (
    <div className="rounded-[12px] border border-[var(--accent-primary-text)]/35 bg-[var(--accent-primary-soft)] p-3">
      <div className="flex items-start gap-2.5">
        <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary-text)]" />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--accent-primary-text)]">
            Ready to level up?
          </p>
          <p className="mt-0.5 text-[13px] leading-snug text-[var(--text-primary)]">
            {suggestion.reason}
          </p>
        </div>
      </div>

      {targetKg !== null && (
        <div className="mt-2.5 flex justify-end">
          <button
            type="button"
            disabled={alreadySelected}
            onClick={() => onApplyWeight(targetKg)}
            className={[
              'min-h-[44px] rounded-[10px] px-3.5 text-[13px] font-bold transition-all active:scale-[0.97] tnum cursor-pointer',
              alreadySelected
                ? 'bg-[var(--bg-surface)]/80 text-[var(--accent-primary-text)] border border-[var(--accent-primary-text)]/30 cursor-default'
                : 'bg-[var(--accent-primary-fill)] text-[var(--text-on-accent)] hover:bg-[var(--accent-primary-hover)]',
            ].join(' ')}
          >
            {alreadySelected
              ? `Using ${formatKg(targetKg)} kg ✓`
              : `Use ${formatKg(targetKg)} kg`}
          </button>
        </div>
      )}
    </div>
  );
};
