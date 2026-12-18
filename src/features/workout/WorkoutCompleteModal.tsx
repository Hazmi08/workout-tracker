import React from 'react';
import { CheckCircle2, Flame, Trophy } from 'lucide-react';
import { formatKg } from '../../components/plates/DumbbellDiagram';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import type { WorkoutCompleteSummary } from '../../hooks/useActiveWorkout';

export interface WorkoutCompleteModalProps {
  summary: WorkoutCompleteSummary | null;
  onClose: () => void;
}

export const WorkoutCompleteModal: React.FC<WorkoutCompleteModalProps> = ({
  summary,
  onClose,
}) => {
  if (!summary) return null;

  const hasPRs = summary.prs.length > 0;

  return (
    <Modal
      open={Boolean(summary)}
      onClose={onClose}
      celebrate={hasPRs}
      showCloseButton
      title={hasPRs ? 'Workout Saved — New PR!' : 'Workout Saved!'}
      description={`${summary.dayName} logged safely to this device.`}
    >
      <div className="space-y-4">
        {/* Highlight Icon */}
        <div className="flex justify-center pt-1">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] animate-pr-pop">
            {hasPRs ? (
              <Trophy className="h-7 w-7" />
            ) : (
              <CheckCircle2 className="h-7 w-7" />
            )}
          </div>
        </div>

        {/* Stat Tiles */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-2.5 text-center">
            <div className="text-[20px] font-extrabold text-[var(--text-primary)] tnum">
              {summary.exerciseCount}
            </div>
            <div className="text-[11px] font-medium text-[var(--text-muted)]">
              {summary.exerciseCount === 1 ? 'Exercise' : 'Exercises'}
            </div>
          </div>
          <div className="rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-2.5 text-center">
            <div className="text-[20px] font-extrabold text-[var(--accent-primary-text)] tnum">
              {summary.totalSets}
            </div>
            <div className="text-[11px] font-medium text-[var(--text-muted)]">
              {summary.totalSets === 1 ? 'Set' : 'Sets'}
            </div>
          </div>
          <div className="rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-2.5 text-center">
            <div className="text-[20px] font-extrabold text-[var(--text-primary)] tnum">
              {summary.totalReps}
            </div>
            <div className="text-[11px] font-medium text-[var(--text-muted)]">
              Total Reps
            </div>
          </div>
        </div>

        {/* PR Highlights */}
        {hasPRs && (
          <div className="rounded-[12px] border border-[var(--accent-primary-text)]/35 bg-[var(--accent-primary-soft)] p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--accent-primary-text)]">
              <Trophy className="h-3.5 w-3.5" />
              <span>Personal Records Hit</span>
            </div>
            <ul className="space-y-1.5">
              {summary.prs.map((pr, idx) => (
                <li
                  key={`${pr.exerciseName}-${idx}`}
                  className="flex items-center justify-between gap-2 text-[13px]"
                >
                  <span className="font-semibold text-[var(--text-primary)] truncate">
                    {pr.exerciseName}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-bold text-[var(--text-primary)] tnum">
                      {formatKg(pr.weightKg)} kg × {pr.reps}
                    </span>
                    <Badge variant="pr">
                      {pr.kind === 'weight' ? (
                        <Trophy className="h-3 w-3" />
                      ) : (
                        <Flame className="h-3 w-3" />
                      )}
                      {pr.kind === 'weight' ? 'Weight' : 'Reps'}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Button variant="primary" size="lg" fullWidth glow onClick={onClose}>
          Awesome
        </Button>
      </div>
    </Modal>
  );
};
