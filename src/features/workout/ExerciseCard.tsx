import React from 'react';
import { ArrowLeftRight, History, Plus } from 'lucide-react';
import { DumbbellDiagram } from '../../components/plates/DumbbellDiagram';
import { WeightStepper } from '../../components/plates/WeightStepper';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { formatDaysAgo } from '../../domain/overloadLogic';
import type { EnrichedExerciseSlot } from '../../hooks/useActiveWorkout';
import type { EquipmentConfig } from '../../types/models';
import { LevelUpBanner } from './LevelUpBanner';
import { SetRow } from './SetRow';

export interface ExerciseCardProps {
  slot: EnrichedExerciseSlot;
  equipment: EquipmentConfig;
  onChangeWeight: (weightKg: number) => void;
  onAddSet: () => void;
  onChangeSetReps: (setId: string, reps: number) => void;
  onToggleSetCompleted: (setId: string) => void;
  onDeleteSet: (setId: string) => void;
  onSwapAlternating?: () => void;
}

export const ExerciseCard: React.FC<ExerciseCardProps> = ({
  slot,
  equipment,
  onChangeWeight,
  onAddSet,
  onChangeSetReps,
  onToggleSetCompleted,
  onDeleteSet,
  onSwapAlternating,
}) => {
  const {
    resolved,
    achievableWeights,
    selectedWeightKg,
    selectedSolution,
    lastTime,
    overload,
    sets,
    setPRs,
  } = slot;

  const { exercise, slotType, alternateExercise, isManuallyOverridden } = resolved;

  return (
    <Card padding="md" className="space-y-3.5">
      {/* Exercise Title + 1-DB / 2-DB Mode Badge */}
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold leading-snug text-[var(--text-primary)] break-words">
              {exercise.name}
            </h2>
          </div>

          <div className="shrink-0 pt-0.5">
            {exercise.mode === 'pair' ? (
              <Badge variant="sky">2 DBs</Badge>
            ) : (
              <Badge variant="teal">1 DB · Stacked</Badge>
            )}
          </div>
        </div>

        {/* Session-Based Alternating Exercise Swap Bar */}
        {slotType === 'alternating' && alternateExercise && onSwapAlternating && (
          <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-bold text-[var(--text-primary)] truncate">
                {isManuallyOverridden
                  ? `Swapped: ${exercise.name.replace(/^Dumbbell\s+/i, '')}`
                  : `Up next: ${exercise.name.replace(/^Dumbbell\s+/i, '')}`}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                Alternates after each completed session
              </p>
            </div>
            <button
              type="button"
              onClick={onSwapAlternating}
              aria-label={`Swap to ${alternateExercise.name}`}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[10px] border border-[var(--accent-primary-text)]/30 bg-[var(--accent-primary-soft)] px-3 text-[12px] font-bold text-[var(--accent-primary-text)] hover:border-[var(--accent-primary-text)]/60 active:scale-[0.97] transition-all cursor-pointer"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Swap</span>
            </button>
          </div>
        )}

        {/* "Last time you did..." Summary */}
        <div className="flex items-start gap-2 rounded-[10px] bg-[var(--bg-surface-elevated)]/70 px-2.5 py-2 text-[12.5px]">
          <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          {lastTime ? (
            <div className="min-w-0 flex-1 leading-snug">
              <span className="font-semibold text-[var(--text-secondary)]">
                Last time ({formatDaysAgo(lastTime.daysAgo)}):{' '}
              </span>
              <span className="font-bold text-[var(--text-primary)] tnum">
                {lastTime.compactText}
              </span>
            </div>
          ) : (
            <span className="text-[var(--text-muted)]">
              No previous sets yet — log your baseline today!
            </span>
          )}
        </div>
      </div>

      {/* Gentle "Ready to level up?" Nudge */}
      <LevelUpBanner
        suggestion={overload}
        currentSelectedKg={selectedWeightKg}
        onApplyWeight={onChangeWeight}
      />

      {/* Achievable Weight Stepper + Live Plate Breakdown Diagram */}
      <div className="space-y-2.5">
        <WeightStepper
          valueKg={selectedWeightKg ?? 0}
          achievableWeights={achievableWeights}
          mode={exercise.mode}
          onChange={onChangeWeight}
          label={`${exercise.name} weight`}
          includeRodWeight={equipment.includeRodWeight}
        />

        {achievableWeights.length > 0 && (
          <DumbbellDiagram
            solution={selectedSolution}
            mode={exercise.mode}
            variant="compact"
            showModeBadge={false}
            showRecipe
            maxPlatesPerSide={equipment.maxPlatesPerSide}
          />
        )}
      </div>

      {/* Sets List */}
      {sets.length > 0 && (
        <div className="space-y-2 pt-1">
          {sets.map((s, idx) => (
            <SetRow
              key={s.id}
              index={idx}
              set={s}
              prResult={setPRs[s.id]}
              onChangeReps={(reps) => onChangeSetReps(s.id, reps)}
              onToggleCompleted={() => onToggleSetCompleted(s.id)}
              onDelete={() => onDeleteSet(s.id)}
            />
          ))}
        </div>
      )}

      {/* Flexible "+ Add Set" Button */}
      <Button
        variant="outline"
        size="md"
        fullWidth
        disabled={achievableWeights.length === 0}
        onClick={onAddSet}
      >
        <Plus className="h-4 w-4 stroke-[2.5]" />
        <span>{sets.length === 0 ? 'Add Set' : `Add Set #${sets.length + 1}`}</span>
      </Button>
    </Card>
  );
};
