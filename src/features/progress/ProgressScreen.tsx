import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  buildExerciseAllTimePR,
  buildExerciseProgressSeries,
  getAllTrackableExercises,
} from '../../domain/analyticsLogic';
import { ExerciseProgressChart } from './ExerciseProgressChart';
import { PrHistoryList } from './PrHistoryList';
import { SessionHistoryList } from './SessionHistoryList';

export function ProgressScreen() {
  const { routine, sessions, deleteWorkoutSession, showToast } = useApp();

  const exercises = useMemo(
    () => getAllTrackableExercises(routine, sessions),
    [routine, sessions]
  );

  // Default to the first exercise that has logged history, or the first routine exercise
  const defaultExerciseId = useMemo(() => {
    if (exercises.length === 0) return '';
    const loggedIds = new Set<string>();
    for (const session of sessions) {
      for (const entry of session.entries) {
        if (entry.sets.length > 0) loggedIds.add(entry.exerciseId);
      }
    }
    const firstLogged = exercises.find((ex) => loggedIds.has(ex.id));
    return firstLogged ? firstLogged.id : exercises[0].id;
  }, [exercises, sessions]);

  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(defaultExerciseId);

  useEffect(() => {
    if (
      exercises.length > 0 &&
      !exercises.some((ex) => ex.id === selectedExerciseId)
    ) {
      setSelectedExerciseId(defaultExerciseId);
    }
  }, [exercises, selectedExerciseId, defaultExerciseId]);

  const selectedExercise = useMemo(
    () => exercises.find((ex) => ex.id === selectedExerciseId) ?? exercises[0] ?? null,
    [exercises, selectedExerciseId]
  );

  const progressPoints = useMemo(() => {
    if (!selectedExercise) return [];
    return buildExerciseProgressSeries(selectedExercise.id, sessions);
  }, [selectedExercise, sessions]);

  const allTimePr = useMemo(() => {
    if (!selectedExercise) return null;
    return buildExerciseAllTimePR(selectedExercise.id, sessions, routine);
  }, [selectedExercise, sessions, routine]);

  const handleDeleteSession = async (sessionId: string) => {
    await deleteWorkoutSession(sessionId);
    showToast('Workout removed from history', { tone: 'neutral' });
  };

  return (
    <div className="space-y-4">
      {/* 1. Horizontal Scrollable Exercise Filter Strip */}
      {exercises.length > 0 && (
        <div
          role="tablist"
          aria-label="Filter progress by exercise"
          className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4"
        >
          {exercises.map((ex) => {
            const isActive = selectedExercise?.id === ex.id;
            return (
              <button
                key={ex.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedExerciseId(ex.id)}
                className={[
                  'min-h-[44px] shrink-0 rounded-full border px-3.5 text-[13px] whitespace-nowrap transition-all active:scale-[0.97] cursor-pointer',
                  isActive
                    ? 'bg-[var(--accent-primary-fill)] border-[var(--accent-primary-fill)] text-[var(--text-on-accent)] font-bold'
                    : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] font-semibold',
                ].join(' ')}
              >
                {ex.name}
                {ex.archived ? ' (Archived)' : ''}
              </button>
            );
          })}
        </div>
      )}

      {/* 2. Exercise Progress Chart */}
      {selectedExercise && (
        <ExerciseProgressChart
          exerciseName={selectedExercise.name}
          mode={selectedExercise.mode}
          points={progressPoints}
        />
      )}

      {/* 3. All-Time PR Highlights & PRs by Weight Table */}
      {selectedExercise && (
        <PrHistoryList pr={allTimePr} exerciseName={selectedExercise.name} />
      )}

      {/* 4. Recent Completed Workouts History */}
      <SessionHistoryList sessions={sessions} onDeleteSession={handleDeleteSession} />
    </div>
  );
}
