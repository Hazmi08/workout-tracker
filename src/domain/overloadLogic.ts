import type {
  DumbbellMode,
  EquipmentConfig,
  LastTimeSummary,
  OverloadSuggestion,
  SetPRResult,
  UserSettings,
  WorkoutExerciseEntry,
  WorkoutSession,
  WorkoutSet,
} from '../types/models';
import {
  formatWeightKg,
  fromGrams,
  generateAchievableWeights,
  getNextAchievableWeight,
  snapToNearestAchievable,
  toGrams,
} from './plateSolver';
import { diffCalendarDays, getLocalDateIso } from './routineLogic';

function isValidSet(set: { weightKg: number; reps: number }): boolean {
  return (
    Number.isFinite(set.weightKg) &&
    set.weightKg > 0 &&
    Number.isFinite(set.reps) &&
    Math.floor(set.reps) >= 1
  );
}

function getValidSets(entry: WorkoutExerciseEntry): WorkoutSet[] {
  return entry.sets.filter(isValidSet);
}

function sortSessionsAscending(sessions: WorkoutSession[]): WorkoutSession[] {
  return sessions.slice().sort((a, b) => {
    if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? -1 : 1;
    if (a.completedAt !== b.completedAt) return a.completedAt < b.completedAt ? -1 : 1;
    return a.id < b.id ? -1 : 1;
  });
}

function findLastEntryForExercise(
  exerciseId: string,
  sessions: WorkoutSession[],
  excludeSessionId?: string
): { session: WorkoutSession; entry: WorkoutExerciseEntry; validSets: WorkoutSet[] } | null {
  const ordered = sortSessionsAscending(sessions);
  for (let i = ordered.length - 1; i >= 0; i--) {
    const session = ordered[i];
    if (excludeSessionId && session.id === excludeSessionId) continue;
    for (const entry of session.entries) {
      if (entry.exerciseId !== exerciseId) continue;
      const validSets = getValidSets(entry);
      if (validSets.length > 0) {
        return { session, entry, validSets };
      }
    }
  }
  return null;
}

/** Formats sets concisely: "9.5 kg × 11, 10, 9" or "9.5 kg × 10 · 8 kg × 12". */
export function formatSetsCompact(sets: Array<{ weightKg: number; reps: number }>): string {
  if (sets.length === 0) return '';
  const groups: Array<{ weightGrams: number; weightKg: number; repsList: number[] }> = [];

  for (const s of sets) {
    const wg = toGrams(s.weightKg);
    const last = groups[groups.length - 1];
    if (last && last.weightGrams === wg) {
      last.repsList.push(Math.floor(s.reps));
    } else {
      groups.push({ weightGrams: wg, weightKg: s.weightKg, repsList: [Math.floor(s.reps)] });
    }
  }

  return groups
    .map((g) => `${formatWeightKg(g.weightKg)} kg × ${g.repsList.join(', ')}`)
    .join(' · ');
}

/** Formats days ago cleanly for mobile cards: "Today", "Yesterday", "3d ago". */
export function formatDaysAgo(daysAgo: number): string {
  if (daysAgo <= 0) return 'Today';
  if (daysAgo === 1) return 'Yesterday';
  return `${daysAgo}d ago`;
}

/**
 * Returns the "Last time you did..." summary from the most recent completed session
 * containing at least 1 valid set for this exercise.
 */
export function getLastTimeSummary(
  exerciseId: string,
  sessions: WorkoutSession[],
  referenceDateIso: string = getLocalDateIso(),
  excludeSessionId?: string
): LastTimeSummary | null {
  const found = findLastEntryForExercise(exerciseId, sessions, excludeSessionId);
  if (!found) return null;

  const { session, entry, validSets } = found;
  const topWeightKg = validSets.reduce(
    (max, s) => (toGrams(s.weightKg) > toGrams(max) ? s.weightKg : max),
    validSets[0].weightKg
  );
  const daysAgo = Math.max(0, diffCalendarDays(session.dateIso, referenceDateIso));
  const simplifiedSets = validSets.map((s) => ({
    weightKg: s.weightKg,
    reps: Math.floor(s.reps),
  }));

  return {
    sessionId: session.id,
    dateIso: session.dateIso,
    daysAgo,
    topWeightKg,
    sets: simplifiedSets,
    compactText: formatSetsCompact(simplifiedSets),
    includeRodWeightSnapshot: entry.includeRodWeightSnapshot,
    rodWeightKgSnapshot: entry.rodWeightKgSnapshot,
  };
}

/**
 * Normalizes a logged weight to plate-only grams using its rodWeightKgSnapshot so toggling
 * "Include rod weight" later never causes fake PRs on identical plate loads.
 */
function toNormalizedPlateGrams(weightKg: number, rodWeightKgSnapshot: number): number {
  const totalGrams = toGrams(weightKg);
  const rodGrams =
    Number.isFinite(rodWeightKgSnapshot) && rodWeightKgSnapshot > 0
      ? toGrams(rodWeightKgSnapshot)
      : 0;
  return Math.max(0, totalGrams - rodGrams);
}

/**
 * Evaluates whether a set achieves a Weight PR or Rep-at-Weight PR relative to all prior
 * completed sessions (and optional earlier sets in the current workout).
 * First-ever session for an exercise returns isBaseline=true and no fake PRs.
 */
export function evaluateSetPR(
  exerciseId: string,
  setWeightKg: number,
  setReps: number,
  currentRodWeightKg: number,
  priorSessions: WorkoutSession[],
  earlierSetsInCurrentSession: Array<{ weightKg: number; reps: number }> = [],
  excludeSessionId?: string
): SetPRResult {
  const cleanReps = Math.floor(setReps);
  if (!isValidSet({ weightKg: setWeightKg, reps: cleanReps })) {
    return {
      isWeightPR: false,
      isRepPR: false,
      isBaseline: false,
      previousBestWeightKg: null,
      previousBestRepsAtWeight: null,
    };
  }

  let hasAnyPriorSessionSet = false;
  let maxPriorPlateGrams = -1;
  let maxPriorDisplayWeightKg: number | null = null;
  const bestRepsByPlateGrams = new Map<number, number>();

  for (const session of priorSessions) {
    if (excludeSessionId && session.id === excludeSessionId) continue;
    for (const entry of session.entries) {
      if (entry.exerciseId !== exerciseId) continue;
      for (const s of getValidSets(entry)) {
        hasAnyPriorSessionSet = true;
        const plateGrams = toNormalizedPlateGrams(s.weightKg, entry.rodWeightKgSnapshot);
        const reps = Math.floor(s.reps);
        if (plateGrams > maxPriorPlateGrams) {
          maxPriorPlateGrams = plateGrams;
          maxPriorDisplayWeightKg = s.weightKg;
        }
        const prevReps = bestRepsByPlateGrams.get(plateGrams) ?? 0;
        if (reps > prevReps) {
          bestRepsByPlateGrams.set(plateGrams, reps);
        }
      }
    }
  }

  if (!hasAnyPriorSessionSet) {
    return {
      isWeightPR: false,
      isRepPR: false,
      isBaseline: true,
      previousBestWeightKg: null,
      previousBestRepsAtWeight: null,
    };
  }

  // Fold in earlier sets from the active session so identical later sets don't double-fire PRs.
  for (const earlier of earlierSetsInCurrentSession) {
    if (!isValidSet(earlier)) continue;
    const plateGrams = toNormalizedPlateGrams(earlier.weightKg, currentRodWeightKg);
    const reps = Math.floor(earlier.reps);
    if (plateGrams > maxPriorPlateGrams) {
      maxPriorPlateGrams = plateGrams;
      maxPriorDisplayWeightKg = earlier.weightKg;
    }
    const prevReps = bestRepsByPlateGrams.get(plateGrams) ?? 0;
    if (reps > prevReps) {
      bestRepsByPlateGrams.set(plateGrams, reps);
    }
  }

  const currentPlateGrams = toNormalizedPlateGrams(setWeightKg, currentRodWeightKg);
  const previousBestRepsAtWeight = bestRepsByPlateGrams.get(currentPlateGrams) ?? null;

  const isWeightPR = currentPlateGrams > maxPriorPlateGrams;
  const isRepPR =
    !isWeightPR &&
    previousBestRepsAtWeight !== null &&
    cleanReps > previousBestRepsAtWeight;

  return {
    isWeightPR,
    isRepPR,
    isBaseline: false,
    previousBestWeightKg: maxPriorDisplayWeightKg,
    previousBestRepsAtWeight,
  };
}

/**
 * Evaluates the "Ready to level up?" progressive overload nudge for an exercise
 * based on its most recent completed session and the user's actual plate inventory.
 *
 * Trigger: topReps >= settings.overloadTopSetReps (default 12)
 *       OR (setCount >= settings.overloadMinSetsForAvg (default 2) && avgReps >= settings.overloadAvgReps (default 10))
 */
export function getOverloadSuggestion(
  exerciseId: string,
  mode: DumbbellMode,
  sessions: WorkoutSession[],
  equipment: EquipmentConfig,
  settings: UserSettings,
  excludeSessionId?: string
): OverloadSuggestion {
  const found = findLastEntryForExercise(exerciseId, sessions, excludeSessionId);
  if (!found) {
    return {
      status: 'none',
      currentTopWeightKg: 0,
      suggestedWeightKg: null,
      suggestedSolution: null,
      reason: '',
      topReps: 0,
      avgReps: 0,
      setCount: 0,
    };
  }

  const { entry, validSets } = found;
  const lastTopWeightGrams = validSets.reduce(
    (max, s) => Math.max(max, toGrams(s.weightKg)),
    0
  );
  const setsAtTopWeight = validSets.filter((s) => toGrams(s.weightKg) === lastTopWeightGrams);
  const setCount = setsAtTopWeight.length;
  const topReps = Math.max(...setsAtTopWeight.map((s) => Math.floor(s.reps)));
  const avgReps =
    setsAtTopWeight.reduce((acc, s) => acc + Math.floor(s.reps), 0) / setCount;

  // Map last session's top weight onto the user's CURRENT rod-weight display scale
  const lastPlateOnlyGrams = toNormalizedPlateGrams(
    fromGrams(lastTopWeightGrams),
    entry.rodWeightKgSnapshot
  );
  const currentRodGrams =
    equipment.includeRodWeight && equipment.rodWeightKg > 0
      ? toGrams(equipment.rodWeightKg)
      : 0;
  const comparableCurrentWeightKg = fromGrams(lastPlateOnlyGrams + currentRodGrams);

  const hitTopReps = topReps >= settings.overloadTopSetReps;
  const hitAvgReps =
    setCount >= settings.overloadMinSetsForAvg && avgReps >= settings.overloadAvgReps;

  if (!hitTopReps && !hitAvgReps) {
    return {
      status: 'none',
      currentTopWeightKg: comparableCurrentWeightKg,
      suggestedWeightKg: null,
      suggestedSolution: null,
      reason: '',
      topReps,
      avgReps,
      setCount,
    };
  }

  const nextAchievable = getNextAchievableWeight(comparableCurrentWeightKg, equipment, mode);

  if (nextAchievable) {
    const roundedAvg = Math.round(avgReps * 10) / 10;
    const reason = hitTopReps
      ? `You hit ${topReps} reps at ${formatWeightKg(comparableCurrentWeightKg)} kg last time — try ${formatWeightKg(nextAchievable.totalWeightKg)} kg today!`
      : `You averaged ${roundedAvg} reps across ${setCount} sets at ${formatWeightKg(comparableCurrentWeightKg)} kg — try ${formatWeightKg(nextAchievable.totalWeightKg)} kg today!`;

    return {
      status: 'level-up',
      currentTopWeightKg: comparableCurrentWeightKg,
      suggestedWeightKg: nextAchievable.totalWeightKg,
      suggestedSolution: nextAchievable,
      reason,
      topReps,
      avgReps,
      setCount,
    };
  }

  return {
    status: 'maxed-out',
    currentTopWeightKg: comparableCurrentWeightKg,
    suggestedWeightKg: null,
    suggestedSolution: null,
    reason: `Maxed out your plates at ${formatWeightKg(comparableCurrentWeightKg)} kg! Push reps or add plates in Settings.`,
    topReps,
    avgReps,
    setCount,
  };
}

/**
 * Picks a sensible default starting weight for Set 1 of an exercise:
 * - Uses the last completed session's top weight (adjusted for current rod-weight setting and snapped to achievable).
 * - Falls back to the lowest achievable weight if never logged before.
 * - Returns null if no weights are achievable (e.g. all plates set to 0 with rod weight OFF).
 */
export function getDefaultWeightForExercise(
  exerciseId: string,
  mode: DumbbellMode,
  sessions: WorkoutSession[],
  equipment: EquipmentConfig
): number | null {
  const achievable = generateAchievableWeights(equipment, mode);
  if (achievable.length === 0) return null;

  const found = findLastEntryForExercise(exerciseId, sessions);
  if (!found) {
    return achievable[0].totalWeightKg;
  }

  const { entry, validSets } = found;
  const lastTopWeightGrams = validSets.reduce(
    (max, s) => Math.max(max, toGrams(s.weightKg)),
    0
  );
  const lastPlateOnlyGrams = toNormalizedPlateGrams(
    fromGrams(lastTopWeightGrams),
    entry.rodWeightKgSnapshot
  );
  const currentRodGrams =
    equipment.includeRodWeight && equipment.rodWeightKg > 0
      ? toGrams(equipment.rodWeightKg)
      : 0;
  const targetKg = fromGrams(lastPlateOnlyGrams + currentRodGrams);

  const snapped = snapToNearestAchievable(targetKg, equipment, mode, achievable);
  return snapped ? snapped.totalWeightKg : achievable[0].totalWeightKg;
}
