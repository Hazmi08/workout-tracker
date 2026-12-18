import type {
  DumbbellMode,
  ExerciseAllTimePR,
  ExerciseProgressPoint,
  RoutineConfig,
  WeightRepRecord,
  WorkoutSession,
} from '../types/models';
import { toGrams } from './plateSolver';

function sortSessionsAscending(sessions: WorkoutSession[]): WorkoutSession[] {
  return sessions.slice().sort((a, b) => {
    if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? -1 : 1;
    if (a.completedAt !== b.completedAt) return a.completedAt < b.completedAt ? -1 : 1;
    return a.id < b.id ? -1 : 1;
  });
}

/**
 * Builds chronological progress chart points for a single exercise.
 * Skips any session entries with 0 valid sets.
 */
export function buildExerciseProgressSeries(
  exerciseId: string,
  sessions: WorkoutSession[]
): ExerciseProgressPoint[] {
  const ordered = sortSessionsAscending(sessions);
  const points: ExerciseProgressPoint[] = [];

  for (const session of ordered) {
    const matchingEntries = session.entries.filter((e) => e.exerciseId === exerciseId);
    if (matchingEntries.length === 0) continue;

    let topWeightGrams = 0;
    let topWeightKg = 0;
    let bestRepsAtTopWeight = 0;
    let totalVolumeKg = 0;
    let totalSets = 0;
    let totalReps = 0;
    let includeRodWeightSnapshot = false;
    let rodWeightKgSnapshot = 0;

    for (const entry of matchingEntries) {
      includeRodWeightSnapshot = entry.includeRodWeightSnapshot;
      rodWeightKgSnapshot = entry.rodWeightKgSnapshot;
      for (const s of entry.sets) {
        if (!Number.isFinite(s.weightKg) || s.weightKg <= 0) continue;
        const reps = Math.floor(s.reps);
        if (!Number.isFinite(reps) || reps < 1) continue;

        totalSets += 1;
        totalReps += reps;
        totalVolumeKg += s.weightKg * reps;

        const wg = toGrams(s.weightKg);
        if (wg > topWeightGrams) {
          topWeightGrams = wg;
          topWeightKg = s.weightKg;
          bestRepsAtTopWeight = reps;
        } else if (wg === topWeightGrams && reps > bestRepsAtTopWeight) {
          bestRepsAtTopWeight = reps;
        }
      }
    }

    if (totalSets === 0) continue;

    points.push({
      sessionId: session.id,
      dateIso: session.dateIso,
      topWeightKg,
      bestRepsAtTopWeight,
      totalVolumeKg: Math.round(totalVolumeKg * 100) / 100,
      totalSets,
      totalReps,
      includeRodWeightSnapshot,
      rodWeightKgSnapshot,
    });
  }

  return points;
}

/**
 * Computes all-time Personal Records for a single exercise (heaviest weight, best set volume,
 * and best reps achieved at every distinct weight lifted).
 */
export function buildExerciseAllTimePR(
  exerciseId: string,
  sessions: WorkoutSession[],
  routine?: RoutineConfig
): ExerciseAllTimePR | null {
  const ordered = sortSessionsAscending(sessions);

  let exerciseName = routine?.exercises[exerciseId]?.name ?? exerciseId;
  let mode: DumbbellMode = routine?.exercises[exerciseId]?.mode ?? 'pair';
  let heaviestWeightGrams = -1;
  let heaviestWeightKg = 0;
  let heaviestWeightReps = 0;
  let heaviestWeightDateIso = '';
  let bestSetVolumeKg = 0;
  let totalSessions = 0;

  const repsByWeightGrams = new Map<number, WeightRepRecord>();

  for (const session of ordered) {
    let sessionHadValidSet = false;

    for (const entry of session.entries) {
      if (entry.exerciseId !== exerciseId) continue;
      if (!routine?.exercises[exerciseId]) {
        exerciseName = entry.exerciseNameSnapshot;
        mode = entry.modeSnapshot;
      }

      for (const s of entry.sets) {
        if (!Number.isFinite(s.weightKg) || s.weightKg <= 0) continue;
        const reps = Math.floor(s.reps);
        if (!Number.isFinite(reps) || reps < 1) continue;

        sessionHadValidSet = true;
        const wg = toGrams(s.weightKg);
        const setVol = Math.round(s.weightKg * reps * 100) / 100;
        if (setVol > bestSetVolumeKg) {
          bestSetVolumeKg = setVol;
        }

        if (
          wg > heaviestWeightGrams ||
          (wg === heaviestWeightGrams && reps > heaviestWeightReps)
        ) {
          heaviestWeightGrams = wg;
          heaviestWeightKg = s.weightKg;
          heaviestWeightReps = reps;
          heaviestWeightDateIso = session.dateIso;
        }

        const existing = repsByWeightGrams.get(wg);
        if (!existing || reps > existing.bestReps) {
          repsByWeightGrams.set(wg, {
            weightKg: s.weightKg,
            bestReps: reps,
            dateIso: session.dateIso,
            sessionId: session.id,
          });
        }
      }
    }

    if (sessionHadValidSet) {
      totalSessions += 1;
    }
  }

  if (totalSessions === 0) return null;

  const bestRepsByWeight = Array.from(repsByWeightGrams.values()).sort(
    (a, b) => toGrams(b.weightKg) - toGrams(a.weightKg)
  );

  return {
    exerciseId,
    exerciseName,
    mode,
    heaviestWeightKg,
    heaviestWeightReps,
    heaviestWeightDateIso,
    bestSetVolumeKg,
    bestRepsByWeight,
    totalSessions,
  };
}

/**
 * Returns all exercises that appear in either the active routine or historical sessions
 * (so archived/deleted routine exercises remain selectable in Progress charts).
 */
export function getAllTrackableExercises(
  routine: RoutineConfig,
  sessions: WorkoutSession[]
): Array<{ id: string; name: string; mode: DumbbellMode; archived: boolean }> {
  const map = new Map<string, { id: string; name: string; mode: DumbbellMode; archived: boolean }>();

  for (const ex of Object.values(routine.exercises)) {
    map.set(ex.id, {
      id: ex.id,
      name: ex.name,
      mode: ex.mode,
      archived: Boolean(ex.archived),
    });
  }

  for (const session of sessions) {
    for (const entry of session.entries) {
      if (!map.has(entry.exerciseId)) {
        map.set(entry.exerciseId, {
          id: entry.exerciseId,
          name: entry.exerciseNameSnapshot,
          mode: entry.modeSnapshot,
          archived: true,
        });
      }
    }
  }

  return Array.from(map.values());
}

/**
 * Returns all-time PR summaries across all exercises that have at least 1 logged session.
 */
export function buildAllExercisePRs(
  routine: RoutineConfig,
  sessions: WorkoutSession[]
): ExerciseAllTimePR[] {
  const exercises = getAllTrackableExercises(routine, sessions);
  const prs: ExerciseAllTimePR[] = [];

  for (const ex of exercises) {
    const pr = buildExerciseAllTimePR(ex.id, sessions, routine);
    if (pr) prs.push(pr);
  }

  return prs;
}
