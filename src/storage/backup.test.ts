import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createDefaultEquipment,
  createDefaultRoutine,
  createDefaultSettings,
} from '../domain/defaultData';
import type { WorkoutSession } from '../types/models';
import {
  getBackupFilename,
  importBackupFromJson,
  serializeBackup,
  validateBackupJson,
} from './backup';
import { closeAppDb, DB_NAME } from './db';
import { loadInitialState, saveEquipment, saveRoutine, saveSession } from './repository';

afterEach(async () => {
  await closeAppDb();
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
});

describe('storage & JSON backup/restore', () => {
  it('formats standardized backup filename workout-tracker-backup-YYYY-MM-DD.json', () => {
    const date = new Date(2026, 2, 15); // local 2026-03-15
    expect(getBackupFilename(date)).toBe('workout-tracker-backup-2026-03-15.json');
  });

  it('round-trips full app state through export -> modify -> atomic import', async () => {
    const initial = await loadInitialState();
    const session: WorkoutSession = {
      id: 'sess-1',
      dateIso: '2026-03-15',
      startedAt: '2026-03-15T08:00:00Z',
      completedAt: '2026-03-15T08:30:00Z',
      routineDayId: 'day-1',
      routineDayNameSnapshot: 'Day 1',
      entries: [
        {
          exerciseId: 'flat-bench-press',
          exerciseNameSnapshot: 'Flat Bench Press',
          modeSnapshot: 'pair',
          includeRodWeightSnapshot: false,
          rodWeightKgSnapshot: 0,
          sets: [
            {
              id: 'set-1',
              weightKg: 9.5,
              reps: 11,
              completedAt: '2026-03-15T08:10:00Z',
            },
          ],
        },
      ],
    };
    await saveSession(session);

    const exportedJson = serializeBackup({
      equipment: initial.equipment,
      routine: initial.routine,
      settings: initial.settings,
      sessions: [session],
    });

    // Mutate live DB to simulate changes before restore
    await saveEquipment({
      ...initial.equipment,
      plates: [{ id: 'plate-5', weightKg: 5, count: 2 }],
    });

    const imported = await importBackupFromJson(exportedJson);
    expect(imported.valid).toBe(true);
    if (imported.valid) {
      expect(imported.summary.sessionCount).toBe(1);
      expect(imported.summary.totalPlatesCount).toBe(16);
    }

    const reloaded = await loadInitialState();
    expect(reloaded.equipment.plates).toHaveLength(4);
    expect(reloaded.sessions).toHaveLength(1);
    expect(reloaded.sessions[0].entries[0].sets[0].weightKg).toBe(9.5);
  });

  it('atomically rejects corrupt, wrong-app, wrong-version, and out-of-bounds JSON without touching live DB', async () => {
    const initial = await loadInitialState();
    const originalSession: WorkoutSession = {
      id: 'keep-me',
      dateIso: '2026-03-10',
      startedAt: '2026-03-10T08:00:00Z',
      completedAt: '2026-03-10T08:30:00Z',
      routineDayId: 'day-1',
      routineDayNameSnapshot: 'Day 1',
      entries: [],
    };
    await saveSession(originalSession);

    const badPayloads = [
      '',
      '{not valid json',
      JSON.stringify({ app: 'other-app', schemaVersion: 1, exportedAt: '2026-01-01', data: {} }),
      JSON.stringify({
        app: 'dumbbell-workout-tracker',
        schemaVersion: 99,
        exportedAt: '2026-01-01',
        data: {},
      }),
      // Negative plate count
      JSON.stringify({
        app: 'dumbbell-workout-tracker',
        schemaVersion: 1,
        exportedAt: '2026-01-01T00:00:00Z',
        data: {
          equipment: {
            ...createDefaultEquipment(),
            plates: [{ id: 'bad', weightKg: 2.5, count: -2 }],
          },
          routine: createDefaultRoutine('2026-01-05'),
          sessions: [],
          settings: createDefaultSettings(),
        },
      }),
      // Zero reps in logged set
      JSON.stringify({
        app: 'dumbbell-workout-tracker',
        schemaVersion: 1,
        exportedAt: '2026-01-01T00:00:00Z',
        data: {
          equipment: createDefaultEquipment(),
          routine: createDefaultRoutine('2026-01-05'),
          settings: createDefaultSettings(),
          sessions: [
            {
              ...originalSession,
              entries: [
                {
                  exerciseId: 'squat',
                  exerciseNameSnapshot: 'Squat',
                  modeSnapshot: 'pair',
                  includeRodWeightSnapshot: false,
                  rodWeightKgSnapshot: 0,
                  sets: [{ id: 'bad-set', weightKg: 9.5, reps: 0, completedAt: '2026-01-01T00:00:00Z' }],
                },
              ],
            },
          ],
        },
      }),
    ];

    for (const bad of badPayloads) {
      expect(validateBackupJson(bad).valid).toBe(false);
      const res = await importBackupFromJson(bad);
      expect(res.valid).toBe(false);
    }

    // Live DB must remain 100% untouched!
    const after = await loadInitialState();
    expect(after.sessions).toHaveLength(1);
    expect(after.sessions[0].id).toBe('keep-me');
    expect(after.equipment.plates).toEqual(initial.equipment.plates);
  });

  it('auto-migrates legacy Day 1/2/3 default labels to Workout A/B/C while preserving custom names', async () => {
    const initial = await loadInitialState();
    const legacyRoutine = {
      ...initial.routine,
      days: initial.routine.days.map((d) => {
        if (d.id === 'day-1') return { ...d, name: 'Day 1' };
        if (d.id === 'day-2') return { ...d, name: 'My Custom Pull' };
        if (d.id === 'day-3') return { ...d, name: 'Day 3' };
        return d;
      }),
    };
    await saveRoutine(legacyRoutine);

    const migrated = await loadInitialState();
    expect(migrated.routine.days.map((d) => d.name)).toEqual([
      'Workout A',
      'My Custom Pull',
      'Workout C',
    ]);
  });
});
