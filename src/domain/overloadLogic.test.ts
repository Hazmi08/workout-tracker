import { describe, expect, it } from 'vitest';
import { createDefaultEquipment, createDefaultSettings } from './defaultData';
import {
  evaluateSetPR,
  getDefaultWeightForExercise,
  getLastTimeSummary,
  getOverloadSuggestion,
} from './overloadLogic';
import type { WorkoutSession } from '../types/models';

function makeSession(
  id: string,
  dateIso: string,
  exerciseId: string,
  sets: Array<{ weightKg: number; reps: number }>,
  opts: { mode?: 'single' | 'pair'; includeRod?: boolean; rodKg?: number } = {}
): WorkoutSession {
  return {
    id,
    dateIso,
    startedAt: `${dateIso}T09:00:00Z`,
    completedAt: `${dateIso}T09:45:00Z`,
    routineDayId: 'day-1',
    routineDayNameSnapshot: 'Day 1',
    entries: [
      {
        exerciseId,
        exerciseNameSnapshot: exerciseId,
        modeSnapshot: opts.mode ?? 'pair',
        includeRodWeightSnapshot: opts.includeRod ?? false,
        rodWeightKgSnapshot: opts.rodKg ?? 0,
        sets: sets.map((s, idx) => ({
          id: `${id}-set-${idx}`,
          weightKg: s.weightKg,
          reps: s.reps,
          completedAt: `${dateIso}T09:1${idx}:00Z`,
        })),
      },
    ],
  };
}

describe('overloadLogic — Last Time, PRs, and Level-Up Nudge', () => {
  const equipment = createDefaultEquipment();
  const settings = createDefaultSettings();

  it('formats "Last time you did..." and skips 0-set empty sessions', () => {
    const s1 = makeSession('s1', '2026-01-01', 'flat-bench-press', [
      { weightKg: 9.5, reps: 11 },
      { weightKg: 9.5, reps: 10 },
      { weightKg: 9.5, reps: 9 },
    ]);
    const emptySession = makeSession('s2', '2026-01-03', 'flat-bench-press', []);

    const last = getLastTimeSummary('flat-bench-press', [s1, emptySession], '2026-01-04');
    expect(last).not.toBeNull();
    expect(last?.sessionId).toBe('s1');
    expect(last?.daysAgo).toBe(3);
    expect(last?.compactText).toBe('9.5 kg × 11, 10, 9');
  });

  it('avoids fake baseline PRs, ignores ties & 0 reps, and detects true Weight/Rep PRs', () => {
    // First-ever session -> baseline, no fake PR
    const baseline = evaluateSetPR('flat-bench-press', 9.5, 10, 0, []);
    expect(baseline.isBaseline).toBe(true);
    expect(baseline.isWeightPR).toBe(false);
    expect(baseline.isRepPR).toBe(false);

    const prior = [
      makeSession('s1', '2026-01-01', 'flat-bench-press', [
        { weightKg: 9.5, reps: 10 },
        { weightKg: 9.5, reps: 8 },
      ]),
    ];

    // Exact tie is NOT a PR
    const tie = evaluateSetPR('flat-bench-press', 9.5, 10, 0, prior);
    expect(tie.isWeightPR).toBe(false);
    expect(tie.isRepPR).toBe(false);

    // 0 reps is ignored
    const zeroReps = evaluateSetPR('flat-bench-press', 12, 0, 0, prior);
    expect(zeroReps.isWeightPR).toBe(false);
    expect(zeroReps.isRepPR).toBe(false);

    // More reps at same weight -> Rep PR
    const repPr = evaluateSetPR('flat-bench-press', 9.5, 11, 0, prior);
    expect(repPr.isWeightPR).toBe(false);
    expect(repPr.isRepPR).toBe(true);

    // Heavier weight -> Weight PR
    const weightPr = evaluateSetPR('flat-bench-press', 10.5, 6, 0, prior);
    expect(weightPr.isWeightPR).toBe(true);
    expect(weightPr.isRepPR).toBe(false);

    // Second set matching Set 1's new Weight PR doesn't double-fire Weight PR
    const set2 = evaluateSetPR('flat-bench-press', 10.5, 6, 0, prior, [
      { weightKg: 10.5, reps: 6 },
    ]);
    expect(set2.isWeightPR).toBe(false);
    expect(set2.isRepPR).toBe(false);
  });

  it('prevents fake Weight PRs when toggling rod weight ON (Fix 3 snapshot safety)', () => {
    // Prior session logged 9.5 kg plates-only (rod OFF -> rodKg = 0)
    const prior = [
      makeSession('s1', '2026-01-01', 'flat-bench-press', [{ weightKg: 9.5, reps: 10 }], {
        includeRod: false,
        rodKg: 0,
      }),
    ];

    // User toggles rod weight ON (0.5 kg) and lifts the exact same plates (now displayed as 10.0 kg)
    const samePlatesSameReps = evaluateSetPR('flat-bench-press', 10.0, 10, 0.5, prior);
    expect(samePlatesSameReps.isWeightPR).toBe(false);
    expect(samePlatesSameReps.isRepPR).toBe(false);

    // Lifting 11 reps with the same plates (10.0 kg w/ rod) IS a true Rep PR
    const samePlatesMoreReps = evaluateSetPR('flat-bench-press', 10.0, 11, 0.5, prior);
    expect(samePlatesMoreReps.isWeightPR).toBe(false);
    expect(samePlatesMoreReps.isRepPR).toBe(true);
  });

  it('suggests the next achievable weight across plate gaps when reps climb high', () => {
    // Top set >= 12 reps at 9.5 kg (pair) -> jumps over 10.0 kg gap to 10.5 kg
    const s1 = makeSession('s1', '2026-01-01', 'flat-bench-press', [
      { weightKg: 9.5, reps: 12 },
      { weightKg: 9.5, reps: 9 },
    ]);
    const nudge1 = getOverloadSuggestion('flat-bench-press', 'pair', [s1], equipment, settings);
    expect(nudge1.status).toBe('level-up');
    expect(nudge1.suggestedWeightKg).toBe(10.5);

    // 2+ sets averaging >= 10 reps at 12.0 kg (pair) -> jumps +2.5 kg to 14.5 kg
    const s2 = makeSession('s2', '2026-01-03', 'flat-bench-press', [
      { weightKg: 12, reps: 10 },
      { weightKg: 12, reps: 10 },
    ]);
    const nudge2 = getOverloadSuggestion('flat-bench-press', 'pair', [s2], equipment, settings);
    expect(nudge2.status).toBe('level-up');
    expect(nudge2.suggestedWeightKg).toBe(14.5);

    // Below threshold -> none
    const s3 = makeSession('s3', '2026-01-05', 'flat-bench-press', [
      { weightKg: 9.5, reps: 11 },
      { weightKg: 9.5, reps: 8 },
    ]);
    const nudge3 = getOverloadSuggestion('flat-bench-press', 'pair', [s3], equipment, settings);
    expect(nudge3.status).toBe('none');
  });

  it('returns maxed-out milestone cleanly at maximum achievable weight', () => {
    const maxPairSession = makeSession('s1', '2026-01-01', 'deadlift', [
      { weightKg: 14.5, reps: 15 },
    ]);
    const nudge = getOverloadSuggestion('deadlift', 'pair', [maxPairSession], equipment, settings);
    expect(nudge.status).toBe('maxed-out');
    expect(nudge.suggestedWeightKg).toBeNull();
    expect(nudge.reason).toContain('14.5 kg');

    // Also respects maxPlatesPerSide cap in 1-DB mode (18.0 kg max at cap 4)
    const maxCap4Row = makeSession(
      's2',
      '2026-01-02',
      'dumbbell-row',
      [{ weightKg: 18, reps: 12 }],
      { mode: 'single' }
    );
    const nudgeCap4 = getOverloadSuggestion(
      'dumbbell-row',
      'single',
      [maxCap4Row],
      { ...equipment, maxPlatesPerSide: 4 },
      settings
    );
    expect(nudgeCap4.status).toBe('maxed-out');
    expect(nudgeCap4.suggestedWeightKg).toBeNull();
  });

  it('snaps default weight cleanly when switching modes or when no history exists', () => {
    expect(getDefaultWeightForExercise('flat-bench-press', 'pair', [], equipment)).toBe(2.5);
    // Previously logged 10.0 kg in single mode, now switched to pair mode -> snaps to 9.5 kg
    const rowHistory = [
      makeSession('s1', '2026-01-01', 'dumbbell-row', [{ weightKg: 10, reps: 10 }], {
        mode: 'single',
      }),
    ];
    expect(getDefaultWeightForExercise('dumbbell-row', 'pair', rowHistory, equipment)).toBe(9.5);
  });
});
