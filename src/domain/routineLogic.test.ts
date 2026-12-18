import { describe, expect, it } from 'vitest';
import { createDefaultRoutine } from './defaultData';
import {
  clearPreferredNextForCompletedSession,
  getNextSuggestedDayId,
  getScheduledAlternatingExerciseId,
  resolveDaySlots,
  toggleAlternatingNextExercise,
  toggleSessionSlotOverride,
} from './routineLogic';
import type { AlternatingRoutineSlot, WorkoutSession } from '../types/models';

function makeCompletedSession(
  id: string,
  dayId: string,
  completedAt: string,
  exerciseId?: string,
  sets: Array<{ weightKg: number; reps: number }> = [{ weightKg: 7.5, reps: 10 }]
): WorkoutSession {
  return {
    id,
    dateIso: completedAt.slice(0, 10),
    startedAt: completedAt,
    completedAt,
    routineDayId: dayId,
    routineDayNameSnapshot: dayId,
    entries: exerciseId
      ? [
          {
            exerciseId,
            exerciseNameSnapshot: exerciseId,
            modeSnapshot: 'pair',
            includeRodWeightSnapshot: false,
            rodWeightKgSnapshot: 0,
            sets: sets.map((s, idx) => ({
              id: `${id}-set-${idx}`,
              weightKg: s.weightKg,
              reps: s.reps,
              completedAt,
            })),
          },
        ]
      : [],
  };
}

describe('routineLogic — Workout A/B/C & session-based alternation', () => {
  it('uses Workout A / Workout B / Workout C labels by default', () => {
    const routine = createDefaultRoutine('2026-01-05');
    expect(routine.days.map((d) => d.name)).toEqual(['Workout A', 'Workout B', 'Workout C']);
    expect(routine.days.map((d) => d.id)).toEqual(['day-1', 'day-2', 'day-3']);
  });

  it('alternates Workout C strictly by completed sessions — never resets across skipped weeks', () => {
    const routine = createDefaultRoutine('2026-01-05');
    const workoutC = routine.days.find((d) => d.id === 'day-3')!;
    const altSlot = workoutC.slots[1] as AlternatingRoutineSlot;

    // First time ever -> Twisting Curl (parityOffset 0)
    expect(getScheduledAlternatingExerciseId(altSlot, [])).toBe('twisting-curl');

    // Empty / 0-set session does NOT flip alternation
    const emptySession = makeCompletedSession(
      's0',
      'day-3',
      '2026-01-07T10:00:00Z',
      'twisting-curl',
      []
    );
    expect(getScheduledAlternatingExerciseId(altSlot, [emptySession])).toBe('twisting-curl');

    // Complete Twisting Curl on Jan 7 -> next up is Split Squat even 3+ weeks later!
    const s1 = makeCompletedSession('s1', 'day-3', '2026-01-07T10:00:00Z', 'twisting-curl');
    expect(getScheduledAlternatingExerciseId(altSlot, [s1])).toBe('split-squat');
    expect(resolveDaySlots(workoutC, routine, [s1])[1].exercise.id).toBe('split-squat');

    // Complete Split Squat 5 weeks later on Feb 12 -> next up switches back to Twisting Curl!
    const s2 = makeCompletedSession('s2', 'day-3', '2026-02-12T10:00:00Z', 'split-squat');
    expect(getScheduledAlternatingExerciseId(altSlot, [s1, s2])).toBe('twisting-curl');
    expect(resolveDaySlots(workoutC, routine, [s1, s2])[1].exercise.id).toBe('twisting-curl');
  });

  it('supports manual per-session swap without mutating routine state', () => {
    const routine = createDefaultRoutine('2026-01-05');
    const workoutC = routine.days.find((d) => d.id === 'day-3')!;
    const altSlot = workoutC.slots[1] as AlternatingRoutineSlot;

    const overrides = toggleSessionSlotOverride(altSlot, [], {});
    const overridden = resolveDaySlots(workoutC, routine, [], overrides);
    expect(overridden[1].exercise.id).toBe('split-squat');
    expect(overridden[1].isManuallyOverridden).toBe(true);

    // Toggling back clears the override key cleanly
    const reverted = toggleSessionSlotOverride(altSlot, [], overrides);
    expect(reverted).toEqual({});
  });

  it('supports Settings "Switch Next Up" via preferredNextId and auto-clears after completing a session', () => {
    const routine = createDefaultRoutine('2026-01-05');
    const s1 = makeCompletedSession('s1', 'day-3', '2026-01-07T10:00:00Z', 'twisting-curl');

    // Normally Split Squat is up next; user flips preferredNextId back to Twisting Curl
    const toggled = toggleAlternatingNextExercise(routine, 'day-3', 'slot-d3-2', [s1]);
    const toggledSlot = toggled.days[2].slots[1] as AlternatingRoutineSlot;
    expect(toggledSlot.preferredNextId).toBe('twisting-curl');
    expect(getScheduledAlternatingExerciseId(toggledSlot, [s1])).toBe('twisting-curl');

    // Once user completes Twisting Curl, clearPreferredNextForCompletedSession clears preferredNextId
    const s2 = makeCompletedSession('s2', 'day-3', '2026-01-20T10:00:00Z', 'twisting-curl');
    const cleared = clearPreferredNextForCompletedSession(toggled, s2);
    expect(cleared).not.toBeNull();
    const clearedSlot = cleared!.days[2].slots[1] as AlternatingRoutineSlot;
    expect(clearedSlot.preferredNextId).toBeUndefined();
    // Next session now naturally alternates to Split Squat
    expect(getScheduledAlternatingExerciseId(clearedSlot, [s1, s2])).toBe('split-squat');
  });

  it('continues Workout A -> B -> C -> A suggestion smoothly across skipped weeks', () => {
    const routine = createDefaultRoutine('2026-01-05');
    expect(getNextSuggestedDayId(routine, [])).toBe('day-1');

    const s1 = makeCompletedSession('s1', 'day-1', '2026-01-05T10:00:00Z');
    const s2 = makeCompletedSession('s2', 'day-2', '2026-01-25T10:00:00Z'); // 3 weeks later
    const s3 = makeCompletedSession('s3', 'day-3', '2026-02-18T10:00:00Z'); // 3+ weeks later

    expect(getNextSuggestedDayId(routine, [s1])).toBe('day-2');
    expect(getNextSuggestedDayId(routine, [s1, s2])).toBe('day-3');
    expect(getNextSuggestedDayId(routine, [s1, s2, s3])).toBe('day-1');
  });
});
