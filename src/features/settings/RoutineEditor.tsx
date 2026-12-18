import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, Modal } from '../../components/ui';
import {
  getScheduledAlternatingExerciseId,
  toggleAlternatingNextExercise,
} from '../../domain/routineLogic';
import type {
  DumbbellMode,
  ExerciseDefinition,
  RoutineConfig,
  RoutineDay,
  RoutineSlot,
  WorkoutSession,
} from '../../types/models';

export interface RoutineEditorProps {
  routine: RoutineConfig;
  sessions: WorkoutSession[];
  onChange: (next: RoutineConfig) => void;
  onResetDefaults: () => void | Promise<void>;
  onNotify?: (message: string, tone?: 'neutral' | 'success' | 'danger') => void;
}

function isExerciseReferenced(days: RoutineDay[], exerciseId: string): boolean {
  for (const day of days) {
    for (const slot of day.slots) {
      if (slot.type === 'fixed' && slot.exerciseId === exerciseId) return true;
      if (slot.type === 'alternating' && slot.exerciseIds.includes(exerciseId)) return true;
    }
  }
  return false;
}

export const RoutineEditor: React.FC<RoutineEditorProps> = ({
  routine,
  sessions,
  onChange,
  onResetDefaults,
  onNotify,
}) => {
  const [expandedDayId, setExpandedDayId] = useState<string | null>(
    routine.days[0]?.id ?? null
  );
  const [addingDayId, setAddingDayId] = useState<string | null>(null);
  const [newExName, setNewExName] = useState('');
  const [newExMode, setNewExMode] = useState<DumbbellMode>('pair');
  const [addError, setAddError] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const updateExercise = (
    exerciseId: string,
    patch: Partial<Pick<ExerciseDefinition, 'name' | 'mode'>>
  ) => {
    const existing = routine.exercises[exerciseId];
    if (!existing) return;
    onChange({
      ...routine,
      exercises: {
        ...routine.exercises,
        [exerciseId]: { ...existing, ...patch },
      },
    });
  };

  const handleRenameDay = (dayId: string, name: string) => {
    onChange({
      ...routine,
      days: routine.days.map((d) => (d.id === dayId ? { ...d, name } : d)),
    });
  };

  const handleMoveSlot = (dayId: string, slotIndex: number, direction: -1 | 1) => {
    const nextDays = routine.days.map((day) => {
      if (day.id !== dayId) return day;
      const targetIndex = slotIndex + direction;
      if (targetIndex < 0 || targetIndex >= day.slots.length) return day;
      const slots = [...day.slots];
      const [moved] = slots.splice(slotIndex, 1);
      slots.splice(targetIndex, 0, moved);
      return { ...day, slots };
    });
    onChange({ ...routine, days: nextDays });
  };

  const handleDeleteSlot = (dayId: string, slot: RoutineSlot) => {
    const nextDays = routine.days.map((day) => {
      if (day.id !== dayId) return day;
      return {
        ...day,
        slots: day.slots.filter((s) => s.id !== slot.id),
      };
    });

    const nextExercises = { ...routine.exercises };
    const candidateIds =
      slot.type === 'fixed' ? [slot.exerciseId] : [...slot.exerciseIds];

    for (const exId of candidateIds) {
      if (!isExerciseReferenced(nextDays, exId) && nextExercises[exId]) {
        // Archive rather than hard-delete so historical sessions & charts stay intact
        nextExercises[exId] = { ...nextExercises[exId], archived: true };
      }
    }

    onChange({
      ...routine,
      days: nextDays,
      exercises: nextExercises,
    });
    onNotify?.('Removed from routine (past workout history kept)', 'neutral');
  };

  const handleAddExercise = (e: React.FormEvent, dayId: string) => {
    e.preventDefault();
    const trimmed = newExName.trim();
    if (!trimmed) {
      setAddError('Enter an exercise name first.');
      return;
    }

    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 24);
    const id = `ex-${slug || 'custom'}-${Date.now()}`;
    const slotId = `slot-${Date.now()}`;

    const newExercise: ExerciseDefinition = {
      id,
      name: trimmed,
      mode: newExMode,
    };

    onChange({
      ...routine,
      exercises: {
        ...routine.exercises,
        [id]: newExercise,
      },
      days: routine.days.map((day) =>
        day.id === dayId
          ? {
              ...day,
              slots: [...day.slots, { id: slotId, type: 'fixed', exerciseId: id }],
            }
          : day
      ),
    });

    setNewExName('');
    setNewExMode('pair');
    setAddError(null);
    setAddingDayId(null);
    onNotify?.(`Added "${trimmed}"`, 'success');
  };

  const handleSwitchNextUp = (dayId: string, slotId: string) => {
    const updated = toggleAlternatingNextExercise(routine, dayId, slotId, sessions);
    onChange(updated);
    onNotify?.('Switched next alternating exercise', 'success');
  };

  const handleConfirmReset = async () => {
    await onResetDefaults();
    setResetModalOpen(false);
    onNotify?.('Routine & plates reset to defaults', 'success');
  };

  return (
    <Card padding="md" className="space-y-3.5">
      {/* Header */}
      <div>
        <h2 className="text-[17px] font-bold text-[var(--text-primary)] flex items-center gap-2">
          <CalendarDays className="h-4.5 w-4.5 text-[var(--accent-primary-text)]" aria-hidden="true" />
          My Routine
        </h2>
        <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
          Edit Workout A, B, or C — rename exercises, switch 2-DB vs 1-DB stacked mode, reorder, or add new lifts.
        </p>
      </div>

      {/* Collapsible Day Sections */}
      <div className="space-y-2.5">
        {routine.days.map((day) => {
          const isOpen = expandedDayId === day.id;
          const exerciseLabels = day.slots
            .map((slot) => {
              if (slot.type === 'fixed') {
                return routine.exercises[slot.exerciseId]?.name;
              }
              const a = routine.exercises[slot.exerciseIds[0]]?.name;
              const b = routine.exercises[slot.exerciseIds[1]]?.name;
              return a && b ? `${a} / ${b}` : a || b;
            })
            .filter(Boolean)
            .join(' · ');

          return (
            <div
              key={day.id}
              className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] overflow-hidden"
            >
              {/* Collapsible Header */}
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setExpandedDayId(isOpen ? null : day.id)}
                className="flex w-full min-h-[52px] items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[15px] font-bold text-[var(--text-primary)]">
                    {day.name}
                  </div>
                  <div className="truncate text-[12px] text-[var(--text-secondary)]">
                    {exerciseLabels || 'No exercises yet'}
                  </div>
                </div>
                {isOpen ? (
                  <ChevronUp className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
                ) : (
                  <ChevronDown className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
                )}
              </button>

              {/* Expanded Body */}
              {isOpen && (
                <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-3">
                  {/* Workout Name Input */}
                  <div>
                    <label
                      htmlFor={`day-name-${day.id}`}
                      className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1"
                    >
                      Workout Label
                    </label>
                    <input
                      id={`day-name-${day.id}`}
                      type="text"
                      value={day.name}
                      onChange={(e) => handleRenameDay(day.id, e.target.value)}
                      onBlur={(e) => {
                        if (!e.target.value.trim()) {
                          handleRenameDay(day.id, 'Workout');
                        }
                      }}
                      className="w-full min-h-[44px] rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-3 text-[14px] font-semibold text-[var(--text-primary)]"
                    />
                  </div>

                  {/* Slots List */}
                  <div className="space-y-2.5">
                    {day.slots.map((slot, slotIdx) => {
                      const canMoveUp = slotIdx > 0;
                      const canMoveDown = slotIdx < day.slots.length - 1;

                      if (slot.type === 'fixed') {
                        const ex = routine.exercises[slot.exerciseId];
                        if (!ex) return null;

                        return (
                          <div
                            key={slot.id}
                            className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-2.5 space-y-2"
                          >
                            {/* Name input */}
                            <input
                              type="text"
                              aria-label={`Exercise name for ${ex.name}`}
                              value={ex.name}
                              onChange={(e) => updateExercise(ex.id, { name: e.target.value })}
                              onBlur={(e) => {
                                if (!e.target.value.trim()) {
                                  updateExercise(ex.id, { name: 'Unnamed Exercise' });
                                }
                              }}
                              className="w-full min-h-[44px] rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 text-[14px] font-bold text-[var(--text-primary)]"
                            />

                            {/* Mode toggle + Reorder + Delete */}
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() =>
                                  updateExercise(ex.id, {
                                    mode: ex.mode === 'pair' ? 'single' : 'pair',
                                  })
                                }
                                aria-label={`Switch dumbbell mode for ${ex.name}`}
                                className={[
                                  'min-h-[44px] rounded-[10px] px-3 text-[12px] font-bold border transition-colors cursor-pointer',
                                  ex.mode === 'pair'
                                    ? 'bg-[var(--accent-secondary-soft)] text-[var(--accent-secondary)] border-[var(--accent-secondary)]/30'
                                    : 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]/30',
                                ].join(' ')}
                              >
                                {ex.mode === 'pair' ? '2 DBs · Pair' : '1 DB · Stacked'}
                              </button>

                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  disabled={!canMoveUp}
                                  onClick={() => handleMoveSlot(day.id, slotIdx, -1)}
                                  aria-label={`Move ${ex.name} up`}
                                >
                                  <ArrowUp className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  disabled={!canMoveDown}
                                  onClick={() => handleMoveSlot(day.id, slotIdx, 1)}
                                  aria-label={`Move ${ex.name} down`}
                                >
                                  <ArrowDown className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDeleteSlot(day.id, slot)}
                                  aria-label={`Remove ${ex.name} from ${day.name}`}
                                  className="text-[var(--text-muted)] hover:text-[var(--semantic-danger)] hover:bg-[var(--semantic-danger-soft)]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      // Session-based Alternating Slot (Workout C A/B)
                      const nextUpId = getScheduledAlternatingExerciseId(slot, sessions);
                      const nextUpName = routine.exercises[nextUpId]?.name ?? 'Option A';

                      return (
                        <div
                          key={slot.id}
                          className="rounded-[12px] border border-[var(--accent-primary-text)]/35 bg-[var(--bg-surface-elevated)] p-3 space-y-2.5"
                        >
                          {/* Session-based Alternation Header & Switch Button */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Badge variant="lime">Alternating</Badge>
                                <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                                  Next up: {nextUpName}
                                </span>
                              </div>
                              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                                Switches automatically after each completed session (never resets if you skip a week).
                              </p>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={!canMoveUp}
                                onClick={() => handleMoveSlot(day.id, slotIdx, -1)}
                                aria-label="Move alternating slot up"
                              >
                                <ArrowUp className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={!canMoveDown}
                                onClick={() => handleMoveSlot(day.id, slotIdx, 1)}
                                aria-label="Move alternating slot down"
                              >
                                <ArrowDown className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>

                          <Button
                            variant="outline"
                            size="sm"
                            fullWidth
                            onClick={() => handleSwitchNextUp(day.id, slot.id)}
                          >
                            <ArrowLeftRight className="h-4 w-4" />
                            Switch Next Up
                          </Button>

                          {/* Both exercises in the alternating pair */}
                          <div className="space-y-2 pt-1">
                            {slot.exerciseIds.map((exId, idx) => {
                              const ex = routine.exercises[exId];
                              if (!ex) return null;
                              const isNextUp = exId === nextUpId;

                              return (
                                <div
                                  key={exId}
                                  className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2 space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                                      Option {idx === 0 ? 'A' : 'B'}
                                    </span>
                                    <Badge variant={isNextUp ? 'lime' : 'neutral'}>
                                      {isNextUp ? 'Next Up' : 'After That'}
                                    </Badge>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      aria-label={`Alternating exercise ${idx === 0 ? 'A' : 'B'} name`}
                                      value={ex.name}
                                      onChange={(e) =>
                                        updateExercise(ex.id, { name: e.target.value })
                                      }
                                      onBlur={(e) => {
                                        if (!e.target.value.trim()) {
                                          updateExercise(ex.id, { name: 'Unnamed Exercise' });
                                        }
                                      }}
                                      className="flex-1 min-w-0 min-h-[44px] rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-2.5 text-[14px] font-bold text-[var(--text-primary)]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateExercise(ex.id, {
                                          mode: ex.mode === 'pair' ? 'single' : 'pair',
                                        })
                                      }
                                      aria-label={`Switch dumbbell mode for ${ex.name}`}
                                      className={[
                                        'min-h-[44px] shrink-0 rounded-[10px] px-2.5 text-[12px] font-bold border transition-colors cursor-pointer',
                                        ex.mode === 'pair'
                                          ? 'bg-[var(--accent-secondary-soft)] text-[var(--accent-secondary)] border-[var(--accent-secondary)]/30'
                                          : 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]/30',
                                      ].join(' ')}
                                    >
                                      {ex.mode === 'pair' ? '2 DBs' : '1 DB'}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Exercise Inline Form */}
                  {addingDayId !== day.id ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      fullWidth
                      onClick={() => {
                        setAddingDayId(day.id);
                        setNewExName('');
                        setNewExMode('pair');
                        setAddError(null);
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      Add Exercise to {day.name}
                    </Button>
                  ) : (
                    <form
                      onSubmit={(e) => handleAddExercise(e, day.id)}
                      className="rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-strong)] p-3 space-y-2.5"
                    >
                      <div className="text-[13px] font-bold text-[var(--text-primary)]">
                        New Exercise
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. Lateral Raise"
                        value={newExName}
                        onChange={(e) => {
                          setNewExName(e.target.value);
                          setAddError(null);
                        }}
                        className="w-full min-h-[44px] rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-strong)] px-3 text-[14px] text-[var(--text-primary)]"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setNewExMode('pair')}
                          className={[
                            'min-h-[44px] rounded-[10px] text-[13px] font-bold border cursor-pointer transition-colors',
                            newExMode === 'pair'
                              ? 'bg-[var(--accent-secondary-soft)] text-[var(--accent-secondary)] border-[var(--accent-secondary)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
                          ].join(' ')}
                        >
                          2 DBs · Pair
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewExMode('single')}
                          className={[
                            'min-h-[44px] rounded-[10px] text-[13px] font-bold border cursor-pointer transition-colors',
                            newExMode === 'single'
                              ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
                          ].join(' ')}
                        >
                          1 DB · Stacked
                        </button>
                      </div>

                      {addError && (
                        <p
                          role="alert"
                          className="text-[12px] font-medium text-[var(--semantic-danger)]"
                        >
                          {addError}
                        </p>
                      )}

                      <div className="flex items-center gap-2">
                        <Button type="submit" variant="primary" size="sm" className="flex-1">
                          Add Exercise
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setAddingDayId(null);
                            setAddError(null);
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Reset to Defaults */}
      <div className="border-t border-[var(--border-subtle)] pt-3">
        <Button
          variant="danger"
          size="sm"
          fullWidth
          onClick={() => setResetModalOpen(true)}
        >
          <RotateCcw className="h-4 w-4" />
          Reset Routine & Plates to Defaults
        </Button>
      </div>

      {/* Confirmation Modal */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset to Defaults?"
        description="This restores your original Workout A / B / C routine and 30 kg adjustable dumbbell plate set. Your saved workout history will not be deleted."
      >
        <div className="flex items-center gap-2.5 pt-2">
          <Button
            variant="secondary"
            size="md"
            className="flex-1"
            onClick={() => setResetModalOpen(false)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            size="md"
            className="flex-1"
            onClick={handleConfirmReset}
          >
            Reset Defaults
          </Button>
        </div>
      </Modal>
    </Card>
  );
};
