import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  evaluateSetPR,
  getDefaultWeightForExercise,
  getLastTimeSummary,
  getOverloadSuggestion,
} from '../domain/overloadLogic';
import {
  generateAchievableWeights,
  snapToNearestAchievable,
  solveWeight,
} from '../domain/plateSolver';
import {
  getLocalDateIso,
  getNextSuggestedDayId,
  resolveDaySlots,
  toggleSessionSlotOverride,
  type ResolvedRoutineSlot,
} from '../domain/routineLogic';
import type {
  AchievableWeight,
  ActiveWorkoutDraft,
  AlternatingRoutineSlot,
  DraftExerciseEntry,
  DraftWorkoutSet,
  LastTimeSummary,
  OverloadSuggestion,
  SetPRResult,
  WorkoutExerciseEntry,
  WorkoutSession,
} from '../types/models';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export interface CompletedPRHighlight {
  exerciseName: string;
  weightKg: number;
  reps: number;
  kind: 'weight' | 'reps';
}

export interface WorkoutCompleteSummary {
  session: WorkoutSession;
  dayName: string;
  totalSets: number;
  totalReps: number;
  exerciseCount: number;
  prs: CompletedPRHighlight[];
}

export interface EnrichedExerciseSlot {
  resolved: ResolvedRoutineSlot;
  achievableWeights: AchievableWeight[];
  selectedWeightKg: number | null;
  selectedSolution: AchievableWeight | null;
  lastTime: LastTimeSummary | null;
  overload: OverloadSuggestion;
  sets: DraftWorkoutSet[];
  setPRs: Record<string, SetPRResult>;
}

export function useActiveWorkout() {
  const {
    equipment,
    routine,
    sessions,
    settings,
    activeDraft,
    isLoading,
    saveWorkoutSession,
    setActiveDraft,
    showToast,
  } = useApp();

  const todayIso = getLocalDateIso();

  // Active routine day: resume draft day if present, otherwise smart-rotate after last session
  const [selectedDayId, setSelectedDayId] = useState<string>(() => {
    if (activeDraft && routine.days.some((d) => d.id === activeDraft.routineDayId)) {
      return activeDraft.routineDayId;
    }
    return getNextSuggestedDayId(routine, sessions);
  });

  // Track whether we've synced initial loaded state from IndexedDB once
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (isLoading || hydratedRef.current) return;
    hydratedRef.current = true;
    if (activeDraft && routine.days.some((d) => d.id === activeDraft.routineDayId)) {
      setSelectedDayId(activeDraft.routineDayId);
    } else {
      setSelectedDayId(getNextSuggestedDayId(routine, sessions));
    }
  }, [isLoading, activeDraft, routine, sessions]);

  // Guard against currently selected day being removed in Settings
  const activeDay = useMemo(() => {
    return routine.days.find((d) => d.id === selectedDayId) ?? routine.days[0] ?? null;
  }, [routine.days, selectedDayId]);

  const effectiveDayId = activeDay?.id ?? '';

  const suggestedDayId = useMemo(
    () => getNextSuggestedDayId(routine, sessions),
    [routine, sessions]
  );

  // Local map of chosen working weight per exerciseId
  const [selectedWeights, setSelectedWeights] = useState<Record<string, number>>({});

  // Pending confirmation modals
  const [pendingDaySwitchId, setPendingDaySwitchId] = useState<string | null>(null);
  const [pendingSlotSwap, setPendingSlotSwap] = useState<{
    slot: AlternatingRoutineSlot;
    fromName: string;
    toName: string;
  } | null>(null);
  const [completedSummary, setCompletedSummary] = useState<WorkoutCompleteSummary | null>(null);

  // Memoize achievable tables for both modes
  const pairWeights = useMemo(
    () => generateAchievableWeights(equipment, 'pair'),
    [equipment]
  );
  const singleWeights = useMemo(
    () => generateAchievableWeights(equipment, 'single'),
    [equipment]
  );

  const activeSlotOverrides = useMemo(() => {
    if (activeDraft && activeDraft.routineDayId === effectiveDayId) {
      return activeDraft.slotOverrides ?? {};
    }
    return {};
  }, [activeDraft, effectiveDayId]);

  const resolvedSlots = useMemo(() => {
    if (!activeDay) return [];
    return resolveDaySlots(activeDay, routine, sessions, activeSlotOverrides);
  }, [activeDay, routine, sessions, activeSlotOverrides]);

  const currentRodWeightKg = equipment.includeRodWeight ? equipment.rodWeightKg : 0;

  // Build enriched slot data for rendering ExerciseCards
  const enrichedSlots: EnrichedExerciseSlot[] = useMemo(() => {
    return resolvedSlots.map((resolved) => {
      const ex = resolved.exercise;
      const achievableWeights = ex.mode === 'pair' ? pairWeights : singleWeights;

      const draftEntry =
        activeDraft && activeDraft.routineDayId === effectiveDayId
          ? activeDraft.entries.find(
              (e) => e.slotId === resolved.slotId && e.exerciseId === ex.id
            )
          : undefined;
      const sets = draftEntry?.sets ?? [];

      const lastTime = getLastTimeSummary(ex.id, sessions, todayIso);
      const overload = getOverloadSuggestion(ex.id, ex.mode, sessions, equipment, settings);

      // Pick selected weight: user's active selection -> last draft set -> default from history -> lowest achievable
      let desiredWeight: number | null =
        selectedWeights[ex.id] ??
        (sets.length > 0 ? sets[sets.length - 1].weightKg : null) ??
        getDefaultWeightForExercise(ex.id, ex.mode, sessions, equipment);

      let selectedSolution: AchievableWeight | null = null;
      if (desiredWeight !== null && achievableWeights.length > 0) {
        const snapped = snapToNearestAchievable(
          desiredWeight,
          equipment,
          ex.mode,
          achievableWeights
        );
        if (snapped) {
          desiredWeight = snapped.totalWeightKg;
          selectedSolution = snapped;
        }
      } else if (achievableWeights.length > 0) {
        desiredWeight = achievableWeights[0].totalWeightKg;
        selectedSolution = achievableWeights[0];
      } else {
        desiredWeight = null;
        selectedSolution = null;
      }

      // Compute live PR status for each completed set in order
      const setPRs: Record<string, SetPRResult> = {};
      const earlierCompleted: Array<{ weightKg: number; reps: number }> = [];
      for (const s of sets) {
        if (s.completed && s.reps >= 1 && s.weightKg > 0) {
          const pr = evaluateSetPR(
            ex.id,
            s.weightKg,
            s.reps,
            currentRodWeightKg,
            sessions,
            earlierCompleted
          );
          setPRs[s.id] = pr;
          earlierCompleted.push({ weightKg: s.weightKg, reps: s.reps });
        }
      }

      return {
        resolved,
        achievableWeights,
        selectedWeightKg: desiredWeight,
        selectedSolution,
        lastTime,
        overload,
        sets,
        setPRs,
      };
    });
  }, [
    resolvedSlots,
    pairWeights,
    singleWeights,
    activeDraft,
    effectiveDayId,
    sessions,
    todayIso,
    equipment,
    settings,
    selectedWeights,
    currentRodWeightKg,
  ]);

  const totalDraftSetsCount = useMemo(
    () => enrichedSlots.reduce((sum, s) => sum + s.sets.length, 0),
    [enrichedSlots]
  );

  const completedSetsCount = useMemo(
    () =>
      enrichedSlots.reduce(
        (sum, s) =>
          sum + s.sets.filter((set) => set.completed && set.reps >= 1 && set.weightKg > 0).length,
        0
      ),
    [enrichedSlots]
  );

  // Helper to ensure an ActiveWorkoutDraft exists for the current day and update it atomically
  const updateDraft = useCallback(
    (updater: (draft: ActiveWorkoutDraft) => ActiveWorkoutDraft) => {
      const base: ActiveWorkoutDraft =
        activeDraft && activeDraft.routineDayId === effectiveDayId
          ? activeDraft
          : {
              id: createId('draft'),
              dateIso: getLocalDateIso(),
              startedAt: new Date().toISOString(),
              routineDayId: effectiveDayId,
              slotOverrides: {},
              entries: [],
            };
      const next = updater(base);
      const hasAnyContent =
        Object.keys(next.slotOverrides).length > 0 ||
        next.entries.some((e) => e.sets.length > 0);
      void setActiveDraft(hasAnyContent ? next : null);
    },
    [activeDraft, effectiveDayId, setActiveDraft]
  );

  const updateSlotEntry = useCallback(
    (
      slotId: string,
      exerciseId: string,
      updater: (sets: DraftWorkoutSet[]) => DraftWorkoutSet[]
    ) => {
      updateDraft((draft) => {
        const idx = draft.entries.findIndex(
          (e) => e.slotId === slotId && e.exerciseId === exerciseId
        );
        const existingSets = idx >= 0 ? draft.entries[idx].sets : [];
        const nextSets = updater(existingSets);
        const nextEntries: DraftExerciseEntry[] = draft.entries.slice();
        if (idx >= 0) {
          nextEntries[idx] = { ...nextEntries[idx], sets: nextSets };
        } else {
          nextEntries.push({ slotId, exerciseId, sets: nextSets });
        }
        return { ...draft, entries: nextEntries };
      });
    },
    [updateDraft]
  );

  // Day switcher with guard when in-progress sets exist
  const requestDaySwitch = useCallback(
    (nextDayId: string) => {
      if (nextDayId === effectiveDayId) return;
      if (totalDraftSetsCount > 0) {
        setPendingDaySwitchId(nextDayId);
      } else {
        setSelectedDayId(nextDayId);
        if (activeDraft) {
          void setActiveDraft(null);
        }
      }
    },
    [effectiveDayId, totalDraftSetsCount, activeDraft, setActiveDraft]
  );

  const confirmDaySwitch = useCallback(() => {
    if (!pendingDaySwitchId) return;
    setSelectedDayId(pendingDaySwitchId);
    setPendingDaySwitchId(null);
    void setActiveDraft(null);
  }, [pendingDaySwitchId, setActiveDraft]);

  const cancelDaySwitch = useCallback(() => {
    setPendingDaySwitchId(null);
  }, []);

  // Alternating slot manual switch (for today's session only)
  const applySlotSwap = useCallback(
    (slot: AlternatingRoutineSlot) => {
      updateDraft((draft) => {
        const nextOverrides = toggleSessionSlotOverride(
          slot,
          sessions,
          draft.slotOverrides
        );
        // Remove any draft sets belonging to this slot when switching exercises
        const nextEntries = draft.entries.filter((e) => e.slotId !== slot.id);
        return {
          ...draft,
          slotOverrides: nextOverrides,
          entries: nextEntries,
        };
      });
    },
    [updateDraft, sessions]
  );

  const requestSlotSwap = useCallback(
    (slotId: string) => {
      if (!activeDay) return;
      const slot = activeDay.slots.find(
        (s): s is AlternatingRoutineSlot => s.id === slotId && s.type === 'alternating'
      );
      if (!slot) return;

      const enriched = enrichedSlots.find((e) => e.resolved.slotId === slotId);
      if (!enriched) return;

      if (enriched.sets.length === 0) {
        applySlotSwap(slot);
        if (enriched.resolved.alternateExercise) {
          showToast(`Switched to ${enriched.resolved.alternateExercise.name} for today`, {
            tone: 'neutral',
          });
        }
      } else {
        setPendingSlotSwap({
          slot,
          fromName: enriched.resolved.exercise.name,
          toName: enriched.resolved.alternateExercise?.name ?? 'alternate exercise',
        });
      }
    },
    [activeDay, enrichedSlots, applySlotSwap, showToast]
  );

  const confirmSlotSwap = useCallback(() => {
    if (!pendingSlotSwap) return;
    const { slot, toName } = pendingSlotSwap;
    setPendingSlotSwap(null);
    applySlotSwap(slot);
    showToast(`Switched to ${toName} for today`, { tone: 'neutral' });
  }, [pendingSlotSwap, applySlotSwap, showToast]);

  const cancelSlotSwap = useCallback(() => {
    setPendingSlotSwap(null);
  }, []);

  // Select working weight for an exercise (also syncs trailing unchecked set so flow feels effortless)
  const setExerciseWeight = useCallback(
    (slotId: string, exerciseId: string, weightKg: number) => {
      setSelectedWeights((prev) => ({ ...prev, [exerciseId]: weightKg }));
      const enriched = enrichedSlots.find(
        (e) => e.resolved.slotId === slotId && e.resolved.exercise.id === exerciseId
      );
      if (enriched && enriched.sets.length > 0) {
        const lastSet = enriched.sets[enriched.sets.length - 1];
        if (!lastSet.completed) {
          updateSlotEntry(slotId, exerciseId, (sets) =>
            sets.map((s, idx) => (idx === sets.length - 1 ? { ...s, weightKg } : s))
          );
        }
      }
    },
    [enrichedSlots, updateSlotEntry]
  );

  // Add Set (pre-fills current weight and sensible reps from previous set or last session)
  const addSet = useCallback(
    (slotId: string, exerciseId: string) => {
      const enriched = enrichedSlots.find(
        (e) => e.resolved.slotId === slotId && e.resolved.exercise.id === exerciseId
      );
      if (!enriched || enriched.selectedWeightKg === null) {
        showToast('Add plates or enable Rod Weight in Settings first.', { tone: 'danger' });
        return;
      }

      const weightKg = enriched.selectedWeightKg;
      const prevSet = enriched.sets[enriched.sets.length - 1];
      const defaultReps =
        prevSet?.reps ??
        enriched.lastTime?.sets[enriched.sets.length]?.reps ??
        enriched.lastTime?.sets[0]?.reps ??
        10;

      const newSet: DraftWorkoutSet = {
        id: createId('set'),
        weightKg,
        reps: Math.max(1, defaultReps),
        completed: false,
        completedAt: null,
      };

      updateSlotEntry(slotId, exerciseId, (sets) => [...sets, newSet]);
    },
    [enrichedSlots, updateSlotEntry, showToast]
  );

  const updateSetReps = useCallback(
    (slotId: string, exerciseId: string, setId: string, reps: number) => {
      const safeReps = Number.isFinite(reps) ? Math.max(0, Math.min(999, Math.floor(reps))) : 0;
      updateSlotEntry(slotId, exerciseId, (sets) =>
        sets.map((s) =>
          s.id === setId
            ? {
                ...s,
                reps: safeReps,
                // If user clears reps to 0, automatically uncheck so 0-rep sets can never save
                completed: safeReps < 1 ? false : s.completed,
              }
            : s
        )
      );
    },
    [updateSlotEntry]
  );

  const updateSetWeight = useCallback(
    (slotId: string, exerciseId: string, setId: string, weightKg: number) => {
      setSelectedWeights((prev) => ({ ...prev, [exerciseId]: weightKg }));
      updateSlotEntry(slotId, exerciseId, (sets) =>
        sets.map((s) => (s.id === setId ? { ...s, weightKg } : s))
      );
    },
    [updateSlotEntry]
  );

  const toggleSetCompleted = useCallback(
    (slotId: string, exerciseId: string, setId: string) => {
      const enriched = enrichedSlots.find(
        (e) => e.resolved.slotId === slotId && e.resolved.exercise.id === exerciseId
      );
      const target = enriched?.sets.find((s) => s.id === setId);
      if (!target) return;

      if (!target.completed && target.reps < 1) {
        showToast('Enter at least 1 rep before marking a set complete.', { tone: 'danger' });
        return;
      }

      const nextCompleted = !target.completed;
      updateSlotEntry(slotId, exerciseId, (sets) =>
        sets.map((s) =>
          s.id === setId
            ? {
                ...s,
                completed: nextCompleted,
                completedAt: nextCompleted ? new Date().toISOString() : null,
              }
            : s
        )
      );
    },
    [enrichedSlots, updateSlotEntry, showToast]
  );

  // Delete set with 4-second Undo toast
  const deleteSet = useCallback(
    (slotId: string, exerciseId: string, setId: string) => {
      const enriched = enrichedSlots.find(
        (e) => e.resolved.slotId === slotId && e.resolved.exercise.id === exerciseId
      );
      if (!enriched) return;
      const removedIndex = enriched.sets.findIndex((s) => s.id === setId);
      if (removedIndex === -1) return;
      const removedSet = enriched.sets[removedIndex];

      updateSlotEntry(slotId, exerciseId, (sets) => sets.filter((s) => s.id !== setId));

      showToast(`Set ${removedIndex + 1} removed`, {
        tone: 'neutral',
        durationMs: 4000,
        action: {
          label: 'Undo',
          onClick: () => {
            updateSlotEntry(slotId, exerciseId, (sets) => {
              if (sets.some((s) => s.id === removedSet.id)) return sets;
              const copy = sets.slice();
              copy.splice(Math.min(removedIndex, copy.length), 0, removedSet);
              return copy;
            });
          },
        },
      });
    },
    [enrichedSlots, updateSlotEntry, showToast]
  );

  // Finish Workout: saves ONLY completed sets (reps >= 1) and opens celebration summary modal
  const finishWorkout = useCallback(async () => {
    if (!activeDay || completedSetsCount === 0) return;

    const nowIso = new Date().toISOString();
    const entries: WorkoutExerciseEntry[] = [];
    const prs: CompletedPRHighlight[] = [];
    let totalSets = 0;
    let totalReps = 0;

    for (const slot of enrichedSlots) {
      const ex = slot.resolved.exercise;
      const completedDraftSets = slot.sets.filter(
        (s) => s.completed && s.reps >= 1 && s.weightKg > 0
      );
      if (completedDraftSets.length === 0) continue;

      const earlier: Array<{ weightKg: number; reps: number }> = [];
      for (const s of completedDraftSets) {
        totalSets += 1;
        totalReps += s.reps;
        const pr = evaluateSetPR(
          ex.id,
          s.weightKg,
          s.reps,
          currentRodWeightKg,
          sessions,
          earlier
        );
        if (pr.isWeightPR) {
          prs.push({
            exerciseName: ex.name,
            weightKg: s.weightKg,
            reps: s.reps,
            kind: 'weight',
          });
        } else if (pr.isRepPR) {
          prs.push({
            exerciseName: ex.name,
            weightKg: s.weightKg,
            reps: s.reps,
            kind: 'reps',
          });
        }
        earlier.push({ weightKg: s.weightKg, reps: s.reps });
      }

      entries.push({
        exerciseId: ex.id,
        exerciseNameSnapshot: ex.name,
        modeSnapshot: ex.mode,
        includeRodWeightSnapshot: equipment.includeRodWeight,
        rodWeightKgSnapshot: currentRodWeightKg,
        sets: completedDraftSets.map((s) => ({
          id: s.id,
          weightKg: s.weightKg,
          reps: Math.floor(s.reps),
          completedAt: s.completedAt ?? nowIso,
        })),
      });
    }

    if (entries.length === 0) return;

    const session: WorkoutSession = {
      id: createId('session'),
      dateIso: getLocalDateIso(),
      startedAt: activeDraft?.startedAt ?? nowIso,
      completedAt: nowIso,
      routineDayId: activeDay.id,
      routineDayNameSnapshot: activeDay.name,
      entries,
    };

    await saveWorkoutSession(session);
    await setActiveDraft(null);

    // Advance default day smoothly to the next day in rotation
    const nextDay = getNextSuggestedDayId(routine, [...sessions, session]);
    setSelectedDayId(nextDay);
    setSelectedWeights({});

    setCompletedSummary({
      session,
      dayName: activeDay.name,
      totalSets,
      totalReps,
      exerciseCount: entries.length,
      prs,
    });
  }, [
    activeDay,
    completedSetsCount,
    enrichedSlots,
    currentRodWeightKg,
    sessions,
    equipment.includeRodWeight,
    activeDraft?.startedAt,
    saveWorkoutSession,
    setActiveDraft,
    routine,
  ]);

  const dismissCompletedSummary = useCallback(() => {
    setCompletedSummary(null);
  }, []);

  // Solve helper for any individual set weight if user logged mixed weights
  const solveSetPlateSolution = useCallback(
    (weightKg: number, mode: 'single' | 'pair') => {
      const list = mode === 'pair' ? pairWeights : singleWeights;
      return solveWeight(weightKg, equipment, mode, list).match;
    },
    [pairWeights, singleWeights, equipment]
  );

  return {
    routine,
    equipment,
    activeDay,
    effectiveDayId,
    suggestedDayId,
    enrichedSlots,
    totalDraftSetsCount,
    completedSetsCount,
    pendingDaySwitchId,
    pendingSlotSwap,
    completedSummary,
    requestDaySwitch,
    confirmDaySwitch,
    cancelDaySwitch,
    requestSlotSwap,
    confirmSlotSwap,
    cancelSlotSwap,
    setExerciseWeight,
    addSet,
    updateSetReps,
    updateSetWeight,
    toggleSetCompleted,
    deleteSet,
    finishWorkout,
    dismissCompletedSummary,
    solveSetPlateSolution,
  };
}
