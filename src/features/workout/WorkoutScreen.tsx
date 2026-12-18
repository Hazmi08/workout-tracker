import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { useApp } from '../../context/AppContext';
import { useActiveWorkout } from '../../hooks/useActiveWorkout';
import { DaySelector } from './DaySelector';
import { ExerciseCard } from './ExerciseCard';
import { WorkoutCompleteModal } from './WorkoutCompleteModal';

export function WorkoutScreen() {
  const { activeDraft, storageError, clearStorageError } = useApp();
  const workout = useActiveWorkout();

  const pendingTargetDay = workout.pendingDaySwitchId
    ? workout.routine.days.find((d) => d.id === workout.pendingDaySwitchId)
    : null;

  return (
    <div
      className={[
        'space-y-4',
        workout.completedSetsCount > 0 ? 'pb-[76px]' : '',
      ].join(' ')}
    >
      {/* Storage Warning Banner (e.g. quota full or strict private mode) */}
      {storageError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[12px] border border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger-soft)] p-3 text-[13px] text-[var(--semantic-danger)]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1 leading-snug">{storageError}</div>
          <button
            type="button"
            onClick={clearStorageError}
            className="text-[12px] font-bold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Workout A / Workout B / Workout C Selector */}
      <DaySelector
        days={workout.routine.days}
        routine={workout.routine}
        activeDayId={workout.effectiveDayId}
        suggestedDayId={workout.suggestedDayId}
        draftDayId={activeDraft?.routineDayId ?? null}
        draftSetCount={workout.totalDraftSetsCount}
        onSelectDay={workout.requestDaySwitch}
      />

      {/* Exercise Cards */}
      {workout.enrichedSlots.length === 0 ? (
        <Card padding="lg" className="text-center space-y-2">
          <p className="text-[15px] font-bold text-[var(--text-primary)]">
            No exercises in {workout.activeDay?.name ?? 'this workout'}
          </p>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Open the Settings tab to add exercises or reset your workout routine.
          </p>
        </Card>
      ) : (
        <div className="space-y-3.5">
          {workout.enrichedSlots.map((slot) => (
            <ExerciseCard
              key={`${slot.resolved.slotId}-${slot.resolved.exercise.id}`}
              slot={slot}
              equipment={workout.equipment}
              onChangeWeight={(w) =>
                workout.setExerciseWeight(slot.resolved.slotId, slot.resolved.exercise.id, w)
              }
              onAddSet={() =>
                workout.addSet(slot.resolved.slotId, slot.resolved.exercise.id)
              }
              onChangeSetReps={(setId, reps) =>
                workout.updateSetReps(
                  slot.resolved.slotId,
                  slot.resolved.exercise.id,
                  setId,
                  reps
                )
              }
              onToggleSetCompleted={(setId) =>
                workout.toggleSetCompleted(
                  slot.resolved.slotId,
                  slot.resolved.exercise.id,
                  setId
                )
              }
              onDeleteSet={(setId) =>
                workout.deleteSet(slot.resolved.slotId, slot.resolved.exercise.id, setId)
              }
              onSwapAlternating={
                slot.resolved.slotType === 'alternating'
                  ? () => workout.requestSlotSwap(slot.resolved.slotId)
                  : undefined
              }
            />
          ))}
        </div>
      )}

      {/* Sticky Finish Workout Bar (appears once >= 1 set is marked Done) */}
      {workout.completedSetsCount > 0 && (
        <div className="fixed bottom-[68px] left-1/2 z-30 w-full max-w-[460px] -translate-x-1/2 px-3 pb-2 safe-bottom pointer-events-none">
          <div className="pointer-events-auto rounded-[16px] bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] p-2 shadow-lg">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              glow
              onClick={() => void workout.finishWorkout()}
            >
              <CheckCircle2 className="h-5 w-5 stroke-[2.5]" />
              <span>
                Finish Workout · {workout.completedSetsCount}{' '}
                {workout.completedSetsCount === 1 ? 'set' : 'sets'}
              </span>
            </Button>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Switching Workouts with Active Draft Sets */}
      <Modal
        open={Boolean(workout.pendingDaySwitchId)}
        onClose={workout.cancelDaySwitch}
        title={`Switch to ${pendingTargetDay?.name ?? 'another workout'}?`}
        description="You have unsaved sets in progress on this workout. Switching will clear those unfinished sets."
      >
        <div className="flex gap-2.5 pt-2">
          <Button variant="secondary" fullWidth onClick={workout.cancelDaySwitch}>
            Stay Here
          </Button>
          <Button variant="danger" fullWidth onClick={workout.confirmDaySwitch}>
            Switch & Clear
          </Button>
        </div>
      </Modal>

      {/* Confirmation Modal: Swapping Day 3 Alternating Exercise Mid-Workout */}
      <Modal
        open={Boolean(workout.pendingSlotSwap)}
        onClose={workout.cancelSlotSwap}
        title={`Switch to ${workout.pendingSlotSwap?.toName ?? ''}?`}
        description={`You already have sets entered for ${workout.pendingSlotSwap?.fromName ?? 'this exercise'}. Switching for today will clear those unfinished sets.`}
      >
        <div className="flex gap-2.5 pt-2">
          <Button variant="secondary" fullWidth onClick={workout.cancelSlotSwap}>
            Keep {workout.pendingSlotSwap?.fromName?.replace(/^Dumbbell\s+/i, '') ?? 'Current'}
          </Button>
          <Button variant="danger" fullWidth onClick={workout.confirmSlotSwap}>
            Switch Exercise
          </Button>
        </div>
      </Modal>

      {/* Workout Saved + PR Celebration Modal */}
      <WorkoutCompleteModal
        summary={workout.completedSummary}
        onClose={workout.dismissCompletedSummary}
      />
    </div>
  );
}
