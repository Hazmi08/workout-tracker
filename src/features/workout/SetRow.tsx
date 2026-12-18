import React from 'react';
import { Check, Flame, Minus, Plus, Trash2, Trophy } from 'lucide-react';
import { formatKg } from '../../components/plates/DumbbellDiagram';
import { Badge } from '../../components/ui/Badge';
import type { DraftWorkoutSet, SetPRResult } from '../../types/models';

export interface SetRowProps {
  index: number;
  set: DraftWorkoutSet;
  prResult?: SetPRResult;
  onChangeReps: (reps: number) => void;
  onToggleCompleted: () => void;
  onDelete: () => void;
}

export const SetRow: React.FC<SetRowProps> = ({
  index,
  set,
  prResult,
  onChangeReps,
  onToggleCompleted,
  onDelete,
}) => {
  const isPR = Boolean(set.completed && (prResult?.isWeightPR || prResult?.isRepPR));

  const handleDirectInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/[^0-9]/g, '');
    if (cleaned === '') {
      onChangeReps(0);
      return;
    }
    const parsed = parseInt(cleaned, 10);
    if (!Number.isNaN(parsed)) {
      onChangeReps(Math.min(999, parsed));
    }
  };

  return (
    <div
      className={[
        'rounded-[12px] border p-2.5 transition-colors',
        set.completed
          ? 'bg-[var(--accent-primary-soft)]/60 border-[var(--accent-primary-text)]/35'
          : 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)]',
      ].join(' ')}
    >
      {/* Top Meta Row: Set #, Weight, PR Badge, Delete */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <span className="inline-flex h-6 min-w-[26px] items-center justify-center rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-1.5 text-[12px] font-bold text-[var(--text-secondary)] tnum">
            #{index + 1}
          </span>
          <span className="text-[14px] font-bold text-[var(--text-primary)] tnum">
            {formatKg(set.weightKg)} kg
          </span>

          {set.completed && prResult?.isWeightPR && (
            <Badge variant="pr" animatePop>
              <Trophy className="h-3 w-3" />
              Weight PR
            </Badge>
          )}
          {set.completed && !prResult?.isWeightPR && prResult?.isRepPR && (
            <Badge variant="pr" animatePop>
              <Flame className="h-3 w-3" />
              Rep PR
            </Badge>
          )}
        </div>

        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete set ${index + 1}`}
          className="flex h-[44px] w-[44px] -my-2 -mr-1.5 shrink-0 items-center justify-center rounded-[10px] text-[var(--text-muted)] hover:text-[var(--semantic-danger)] hover:bg-[var(--semantic-danger-soft)] transition-colors cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom Interactive Row: Reps Stepper + Complete Checkmark (all >= 44px, fits 360px cleanly) */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChangeReps(Math.max(0, set.reps - 1))}
          disabled={set.reps <= 0}
          aria-label={`Decrease reps for set ${index + 1}`}
          className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.95] disabled:opacity-35 transition-all cursor-pointer"
        >
          <Minus className="h-4 w-4" />
        </button>

        <div className="relative flex flex-1 items-center min-w-[78px]">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            aria-label={`Reps for set ${index + 1}`}
            value={set.reps === 0 ? '' : String(set.reps)}
            placeholder="0"
            onChange={handleDirectInput}
            className="h-[44px] w-full rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] pl-2.5 pr-10 text-center text-[17px] font-bold text-[var(--text-primary)] tnum focus:outline-none focus:border-[var(--accent-primary-text)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 text-[11px] font-semibold text-[var(--text-muted)]"
          >
            reps
          </span>
        </div>

        <button
          type="button"
          onClick={() => onChangeReps(set.reps + 1)}
          aria-label={`Increase reps for set ${index + 1}`}
          className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.95] transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleCompleted}
          aria-pressed={set.completed}
          aria-label={
            set.completed
              ? `Mark set ${index + 1} incomplete`
              : `Mark set ${index + 1} complete`
          }
          className={[
            'flex h-[44px] min-w-[78px] shrink-0 items-center justify-center gap-1 rounded-[10px] border px-2.5 text-[13px] font-bold transition-all active:scale-[0.96] cursor-pointer',
            set.completed
              ? 'bg-[var(--accent-primary-fill)] border-[var(--accent-primary-fill)] text-[var(--text-on-accent)] animate-check-bounce'
              : 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            isPR ? 'ring-2 ring-[var(--accent-primary-text)]/40' : '',
          ].join(' ')}
        >
          <Check className="h-4 w-4 stroke-[2.75]" />
          <span>{set.completed ? 'Done' : 'Log'}</span>
        </button>
      </div>
    </div>
  );
};
