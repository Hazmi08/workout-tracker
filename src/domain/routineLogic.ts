import type {
  AlternatingRoutineSlot,
  ExerciseDefinition,
  RoutineConfig,
  RoutineDay,
  RoutineSlot,
  WorkoutSession,
} from '../types/models';

const MS_PER_DAY = 86_400_000;

/**
 * Returns local calendar date as YYYY-MM-DD (avoids UTC midnight timezone shifts).
 */
export function getLocalDateIso(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses a YYYY-MM-DD local date string into integer epoch days (UTC midnight of that calendar date).
 */
export function parseDateIsoToEpochDays(dateIso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) {
    const now = new Date();
    return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / MS_PER_DAY);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

/**
 * Continuous Monday-based week index (retained for schema compatibility).
 */
export function getMondayWeekIndex(dateOrIso: Date | string = new Date()): number {
  const dateIso = typeof dateOrIso === 'string' ? dateOrIso : getLocalDateIso(dateOrIso);
  const epochDays = parseDateIsoToEpochDays(dateIso);
  return Math.floor((epochDays - 4) / 7);
}

/**
 * Computes the calendar day difference `toDateIso - fromDateIso`.
 */
export function diffCalendarDays(fromDateIso: string, toDateIso: string): number {
  return parseDateIsoToEpochDays(toDateIso) - parseDateIsoToEpochDays(fromDateIso);
}

function sortSessionsMostRecentFirst(sessions: WorkoutSession[]): WorkoutSession[] {
  return sessions.slice().sort((a, b) => {
    if (a.completedAt !== b.completedAt) return a.completedAt > b.completedAt ? -1 : 1;
    if (a.dateIso !== b.dateIso) return a.dateIso > b.dateIso ? -1 : 1;
    return a.id > b.id ? -1 : 1;
  });
}

function hasValidLoggedSets(sets: Array<{ weightKg: number; reps: number }>): boolean {
  return sets.some(
    (s) => Number.isFinite(s.weightKg) && s.weightKg > 0 && Number.isFinite(s.reps) && s.reps >= 1
  );
}

/**
 * Resolves the next scheduled exercise ID for an alternating slot strictly based on
 * COMPLETED workout sessions (never resets on calendar weeks when weeks are skipped):
 * 1. If `slot.preferredNextId` is set and valid, return it.
 * 2. Otherwise scan `sessions` (most recent `completedAt` first) for the latest completed
 *    entry with >= 1 valid set matching either exercise in `slot.exerciseIds` and return the OTHER one.
 * 3. Otherwise (first time ever), return `slot.exerciseIds[slot.parityOffset]`.
 */
export function getScheduledAlternatingExerciseId(
  slot: AlternatingRoutineSlot,
  sessions: WorkoutSession[]
): string {
  if (slot.preferredNextId && slot.exerciseIds.includes(slot.preferredNextId)) {
    return slot.preferredNextId;
  }

  const ordered = sortSessionsMostRecentFirst(sessions);
  for (const session of ordered) {
    // Scan entries in reverse so if a user somehow logged both in one session, the latest entry wins
    for (let i = session.entries.length - 1; i >= 0; i--) {
      const entry = session.entries[i];
      if (!slot.exerciseIds.includes(entry.exerciseId)) continue;
      if (!hasValidLoggedSets(entry.sets)) continue;
      return slot.exerciseIds[0] === entry.exerciseId
        ? slot.exerciseIds[1]
        : slot.exerciseIds[0];
    }
  }

  return slot.exerciseIds[slot.parityOffset];
}

export interface ResolvedRoutineSlot {
  slotId: string;
  slotType: 'fixed' | 'alternating';
  exercise: ExerciseDefinition;
  /** For alternating slots: the scheduled exercise ID before any manual per-session override. */
  scheduledExerciseId?: string;
  /** For alternating slots: the other exercise available to swap to. */
  alternateExercise?: ExerciseDefinition;
  /** True when the user manually swapped this slot for the current session. */
  isManuallyOverridden: boolean;
}

/**
 * Resolves all slots for a RoutineDay into concrete exercises, applying session-based
 * alternation and optional per-session manual overrides cleanly without mutating the routine.
 */
export function resolveDaySlots(
  day: RoutineDay,
  routine: RoutineConfig,
  sessions: WorkoutSession[],
  slotOverrides: Record<string, string> = {}
): ResolvedRoutineSlot[] {
  const resolved: ResolvedRoutineSlot[] = [];

  for (const slot of day.slots) {
    if (slot.type === 'fixed') {
      const exercise = routine.exercises[slot.exerciseId];
      if (!exercise) continue;
      resolved.push({
        slotId: slot.id,
        slotType: 'fixed',
        exercise,
        isManuallyOverridden: false,
      });
    } else {
      const scheduledId = getScheduledAlternatingExerciseId(slot, sessions);
      const overrideId = slotOverrides[slot.id];
      const validOverride =
        overrideId && slot.exerciseIds.includes(overrideId) ? overrideId : null;
      const activeId = validOverride ?? scheduledId;
      const alternateId =
        slot.exerciseIds[0] === activeId ? slot.exerciseIds[1] : slot.exerciseIds[0];

      const exercise = routine.exercises[activeId];
      const alternateExercise = routine.exercises[alternateId];
      if (!exercise) continue;

      resolved.push({
        slotId: slot.id,
        slotType: 'alternating',
        exercise,
        scheduledExerciseId: scheduledId,
        alternateExercise,
        isManuallyOverridden: activeId !== scheduledId,
      });
    }
  }

  return resolved;
}

/**
 * Returns a new slotOverrides map toggling an alternating slot between its two exercises
 * for the current session only (clears the override key if toggled back to the scheduled exercise).
 */
export function toggleSessionSlotOverride(
  slot: AlternatingRoutineSlot,
  sessions: WorkoutSession[],
  currentOverrides: Record<string, string>
): Record<string, string> {
  const scheduledId = getScheduledAlternatingExerciseId(slot, sessions);
  const currentId = currentOverrides[slot.id] ?? scheduledId;
  const nextId = slot.exerciseIds[0] === currentId ? slot.exerciseIds[1] : slot.exerciseIds[0];

  const updated = { ...currentOverrides };
  if (nextId === scheduledId) {
    delete updated[slot.id];
  } else {
    updated[slot.id] = nextId;
  }
  return updated;
}

/**
 * Sets `preferredNextId` on an alternating slot to switch which exercise comes up next.
 * Automatically clears once the user completes a session containing either exercise.
 */
export function toggleAlternatingNextExercise(
  routine: RoutineConfig,
  dayId: string,
  slotId: string,
  sessions: WorkoutSession[]
): RoutineConfig {
  return {
    ...routine,
    days: routine.days.map((day) => {
      if (day.id !== dayId) return day;
      return {
        ...day,
        slots: day.slots.map((slot): RoutineSlot => {
          if (slot.id !== slotId || slot.type !== 'alternating') return slot;
          const currentNext = getScheduledAlternatingExerciseId(slot, sessions);
          const otherId =
            slot.exerciseIds[0] === currentNext ? slot.exerciseIds[1] : slot.exerciseIds[0];
          return {
            ...slot,
            preferredNextId: otherId,
          };
        }),
      };
    }),
  };
}

/**
 * Clears `preferredNextId` on any alternating slot whose exercises were completed in `session`,
 * so future sessions automatically continue alternating from whatever was just completed.
 * Returns null if no routine update is needed.
 */
export function clearPreferredNextForCompletedSession(
  routine: RoutineConfig,
  session: WorkoutSession
): RoutineConfig | null {
  const completedExerciseIds = new Set(
    session.entries.filter((e) => hasValidLoggedSets(e.sets)).map((e) => e.exerciseId)
  );
  if (completedExerciseIds.size === 0) return null;

  let changed = false;
  const nextDays = routine.days.map((day) => ({
    ...day,
    slots: day.slots.map((slot): RoutineSlot => {
      if (slot.type !== 'alternating' || !slot.preferredNextId) return slot;
      const completedFromSlot = slot.exerciseIds.some((id) => completedExerciseIds.has(id));
      if (!completedFromSlot) return slot;
      changed = true;
      const { preferredNextId: _removed, ...rest } = slot;
      return rest;
    }),
  }));

  if (!changed) return null;
  return { ...routine, days: nextDays };
}

/**
 * Smart default workout selector: suggests the next workout in rotation after the user's
 * most recent completed session (Workout A -> Workout B -> Workout C -> Workout A),
 * continuing seamlessly even across skipped weeks.
 */
export function getNextSuggestedDayId(
  routine: RoutineConfig,
  sessions: WorkoutSession[]
): string {
  if (routine.days.length === 0) return '';
  if (sessions.length === 0) return routine.days[0].id;

  const [latest] = sortSessionsMostRecentFirst(sessions);
  const lastIdx = routine.days.findIndex((d) => d.id === latest.routineDayId);
  if (lastIdx === -1) return routine.days[0].id;
  return routine.days[(lastIdx + 1) % routine.days.length].id;
}
