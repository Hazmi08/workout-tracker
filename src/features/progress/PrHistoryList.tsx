import React, { useMemo, useState } from 'react';
import { Award, ChevronDown, ChevronUp, Trophy } from 'lucide-react';
import { Badge, Card } from '../../components/ui';
import { formatKg } from '../../components/plates';
import type { ExerciseAllTimePR } from '../../types/models';

export interface PrHistoryListProps {
  pr: ExerciseAllTimePR | null;
  exerciseName: string;
}

function formatShortDate(dateIso: string): string {
  const parts = dateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateIso;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const PrHistoryList: React.FC<PrHistoryListProps> = ({ pr, exerciseName }) => {
  const [tableOpen, setTableOpen] = useState(false);

  const bestRepsRecord = useMemo(() => {
    if (!pr || pr.bestRepsByWeight.length === 0) return null;
    // bestRepsByWeight is already sorted by weightKg descending, so strict `>` prefers heavier weight on rep ties
    return pr.bestRepsByWeight.reduce((best, item) =>
      item.bestReps > best.bestReps ? item : best
    );
  }, [pr]);

  if (!pr || !bestRepsRecord) {
    return (
      <Card padding="md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-[15px] font-bold text-[var(--text-primary)]">
              Personal Records
            </h3>
            <p className="text-[12px] text-[var(--text-secondary)]">
              Finish a workout with {exerciseName} to establish your first PRs.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {/* 2 Side-by-Side Highlight Cards */}
      <div className="grid grid-cols-2 gap-3">
        <Card padding="md">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-secondary)]">
            <Trophy className="h-4 w-4 text-[var(--semantic-pr)] shrink-0" />
            <span className="truncate">Heaviest Lift</span>
          </div>
          <p className="mt-2 text-[24px] font-extrabold leading-none tracking-[-0.02em] text-[var(--text-primary)] tnum">
            {formatKg(pr.heaviestWeightKg)}{' '}
            <span className="text-[13px] font-semibold text-[var(--text-secondary)]">kg</span>
          </p>
          <p className="mt-1.5 text-[12px] text-[var(--text-muted)] tnum">
            {pr.heaviestWeightReps} {pr.heaviestWeightReps === 1 ? 'rep' : 'reps'} ·{' '}
            {formatShortDate(pr.heaviestWeightDateIso)}
          </p>
        </Card>

        <Card padding="md">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-secondary)]">
            <Award className="h-4 w-4 text-[var(--accent-primary-text)] shrink-0" />
            <span className="truncate">Best Reps</span>
          </div>
          <p className="mt-2 text-[24px] font-extrabold leading-none tracking-[-0.02em] text-[var(--text-primary)] tnum">
            {bestRepsRecord.bestReps}{' '}
            <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
              {bestRepsRecord.bestReps === 1 ? 'rep' : 'reps'}
            </span>
          </p>
          <p className="mt-1.5 text-[12px] text-[var(--text-muted)] tnum">
            @ {formatKg(bestRepsRecord.weightKg)} kg · {formatShortDate(bestRepsRecord.dateIso)}
          </p>
        </Card>
      </div>

      {/* Collapsible PRs by Weight Table */}
      <Card padding="none" className="overflow-hidden">
        <button
          type="button"
          onClick={() => setTableOpen((prev) => !prev)}
          aria-expanded={tableOpen}
          className="flex min-h-[48px] w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-[var(--bg-surface-elevated)]/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <span className="text-[14px] font-bold text-[var(--text-primary)]">
              All PRs by Weight
            </span>
            <Badge variant="neutral" className="tnum">
              {pr.bestRepsByWeight.length}
            </Badge>
          </div>
          {tableOpen ? (
            <ChevronUp className="h-4 w-4 text-[var(--text-secondary)]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--text-secondary)]" />
          )}
        </button>

        {tableOpen && (
          <div className="border-t border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
            {pr.bestRepsByWeight.map((record) => (
              <div
                key={record.weightKg}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]"
              >
                <span className="font-bold text-[var(--text-primary)] tnum">
                  {formatKg(record.weightKg)} kg
                </span>
                <div className="flex items-center gap-2.5">
                  <Badge variant="lime" className="tnum">
                    {record.bestReps} {record.bestReps === 1 ? 'rep' : 'reps'}
                  </Badge>
                  <span className="w-[54px] text-right text-[12px] text-[var(--text-muted)] tnum">
                    {formatShortDate(record.dateIso)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
