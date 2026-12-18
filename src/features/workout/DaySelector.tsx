import React from 'react';
import type { RoutineConfig, RoutineDay } from '../../types/models';

export interface DaySelectorProps {
  days: RoutineDay[];
  routine: RoutineConfig;
  activeDayId: string;
  suggestedDayId: string;
  draftDayId: string | null;
  draftSetCount: number;
  onSelectDay: (dayId: string) => void;
}

function shortenExerciseLabel(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('bench')) return 'Bench';
  if (lower.includes('squat') && !lower.includes('split')) return 'Squat';
  if (lower.includes('row')) return 'Row';
  if (lower.includes('deadlift')) return 'Deadlift';
  if (lower.includes('shoulder') || lower.includes('press')) return 'Press';
  if (lower.includes('curl')) return 'Curl';
  if (lower.includes('split')) return 'Split';
  const cleaned = name.replace(/^dumbbell\s+/i, '').trim();
  const firstWord = cleaned.split(/\s+/)[0] ?? cleaned;
  return firstWord.length > 9 ? `${firstWord.slice(0, 8)}…` : firstWord;
}

function getWorkoutSubtitle(day: RoutineDay, routine: RoutineConfig): string {
  const parts: string[] = [];
  for (const slot of day.slots) {
    if (slot.type === 'alternating') {
      parts.push('Alt');
    } else {
      const ex = routine.exercises[slot.exerciseId];
      if (ex) parts.push(shortenExerciseLabel(ex.name));
    }
    if (parts.length >= 2) break;
  }
  return parts.join(' · ');
}

export const DaySelector: React.FC<DaySelectorProps> = ({
  days,
  routine,
  activeDayId,
  suggestedDayId,
  draftDayId,
  draftSetCount,
  onSelectDay,
}) => {
  if (days.length === 0) return null;

  return (
    <div
      role="tablist"
      aria-label="Workout routines"
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${Math.min(days.length, 3)}, minmax(0, 1fr))` }}
    >
      {days.map((day) => {
        const isActive = day.id === activeDayId;
        const isUpNext = day.id === suggestedDayId;
        const hasDraftSets = draftDayId === day.id && draftSetCount > 0;
        const subtitle = getWorkoutSubtitle(day, routine);

        return (
          <button
            key={day.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectDay(day.id)}
            className={[
              'relative flex min-h-[58px] min-w-0 flex-col items-center justify-center rounded-[12px] border px-2 py-2 transition-all active:scale-[0.97] cursor-pointer',
              isActive
                ? 'bg-[var(--accent-primary-fill)] border-[var(--accent-primary-fill)] text-[var(--text-on-accent)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]',
            ].join(' ')}
          >
            {/* Top Row: Name + Up Next dot or active draft count */}
            <div className="flex w-full items-center justify-center gap-1 min-w-0">
              {isUpNext && !hasDraftSets && (
                <span
                  title="Up Next"
                  aria-label="Up Next"
                  className={[
                    'h-2 w-2 shrink-0 rounded-full',
                    isActive
                      ? 'bg-[var(--text-on-accent)]'
                      : 'bg-[var(--accent-primary-fill)]',
                  ].join(' ')}
                />
              )}
              <span className="truncate text-[13.5px] font-bold leading-tight">
                {day.name}
              </span>
              {hasDraftSets && (
                <span
                  aria-label={`${draftSetCount} sets in progress`}
                  className={[
                    'inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full px-1 text-[10px] font-extrabold tnum',
                    isActive
                      ? 'bg-black/20 text-[var(--text-on-accent)]'
                      : 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]',
                  ].join(' ')}
                >
                  {draftSetCount}
                </span>
              )}
            </div>

            {/* Scannable Exercise Subtitle + subtle Up Next tag */}
            <div className="mt-0.5 flex w-full items-center justify-center gap-1 min-w-0">
              <span
                className={[
                  'truncate text-[11px] font-medium leading-tight',
                  isActive
                    ? 'text-[var(--text-on-accent)]/80'
                    : 'text-[var(--text-muted)]',
                ].join(' ')}
              >
                {subtitle || (isUpNext ? 'Up Next' : 'Custom')}
              </span>
            </div>

            {isUpNext && (
              <span
                className={[
                  'mt-0.5 text-[9.5px] font-bold uppercase tracking-[0.04em] leading-none',
                  isActive
                    ? 'text-[var(--text-on-accent)]/85'
                    : 'text-[var(--accent-primary-text)]',
                ].join(' ')}
              >
                Up Next
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
