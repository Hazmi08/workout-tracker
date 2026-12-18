import { getLocalDateIso } from '../domain/routineLogic';
import {
  BACKUP_APP_ID,
  CURRENT_SCHEMA_VERSION,
  type BackupData,
  type BackupPayload,
  type BackupValidationResult,
  type DumbbellMode,
  type EquipmentConfig,
  type ExerciseDefinition,
  type PlateStock,
  type RoutineConfig,
  type RoutineDay,
  type RoutineSlot,
  type UserSettings,
  type WorkoutExerciseEntry,
  type WorkoutSession,
  type WorkoutSet,
} from '../types/models';
import { replaceAllData } from './repository';

const DATE_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function isDumbbellMode(val: unknown): val is DumbbellMode {
  return val === 'single' || val === 'pair';
}

function isFinitePositive(val: unknown, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 && val <= max;
}

function isFiniteNonNegativeInt(val: unknown, max: number): val is number {
  return (
    typeof val === 'number' &&
    Number.isFinite(val) &&
    Number.isInteger(val) &&
    val >= 0 &&
    val <= max
  );
}

function validateEquipment(raw: unknown): EquipmentConfig | string {
  if (!isRecord(raw)) return 'Equipment configuration is missing or invalid.';
  if (!Array.isArray(raw.plates)) return 'Plate inventory must be a list.';

  const plates: PlateStock[] = [];
  for (let i = 0; i < raw.plates.length; i++) {
    const p = raw.plates[i];
    if (!isRecord(p)) return `Plate #${i + 1} is invalid.`;
    if (!isNonEmptyString(p.id)) return `Plate #${i + 1} is missing an ID.`;
    if (!isFinitePositive(p.weightKg, 200)) {
      return `Plate #${i + 1} has an invalid weight (must be > 0 and <= 200 kg).`;
    }
    if (!isFiniteNonNegativeInt(p.count, 1000)) {
      return `Plate #${i + 1} has an invalid quantity (must be a whole number >= 0).`;
    }
    plates.push({ id: p.id, weightKg: p.weightKg, count: p.count });
  }

  if (
    typeof raw.rodWeightKg !== 'number' ||
    !Number.isFinite(raw.rodWeightKg) ||
    raw.rodWeightKg < 0 ||
    raw.rodWeightKg > 50
  ) {
    return 'Rod weight must be between 0 and 50 kg.';
  }
  if (typeof raw.includeRodWeight !== 'boolean') {
    return 'Rod weight toggle must be true or false.';
  }
  if (
    raw.maxPlatesPerSide !== null &&
    !(
      typeof raw.maxPlatesPerSide === 'number' &&
      Number.isInteger(raw.maxPlatesPerSide) &&
      raw.maxPlatesPerSide >= 1 &&
      raw.maxPlatesPerSide <= 50
    )
  ) {
    return 'Max plates per side must be null (unlimited) or a whole number between 1 and 50.';
  }

  return {
    plates,
    rodWeightKg: raw.rodWeightKg,
    includeRodWeight: raw.includeRodWeight,
    maxPlatesPerSide: raw.maxPlatesPerSide,
  };
}

function validateRoutine(raw: unknown): RoutineConfig | string {
  if (!isRecord(raw)) return 'Routine configuration is missing or invalid.';
  if (!isRecord(raw.exercises)) return 'Exercise catalog is missing or invalid.';
  if (!Array.isArray(raw.days)) return 'Routine days must be a list.';
  if (
    typeof raw.weekAnchorIndex !== 'number' ||
    !Number.isFinite(raw.weekAnchorIndex) ||
    !Number.isInteger(raw.weekAnchorIndex)
  ) {
    return 'Routine week anchor index is invalid.';
  }

  const exercises: Record<string, ExerciseDefinition> = {};
  for (const [key, val] of Object.entries(raw.exercises)) {
    if (!isRecord(val)) return `Exercise "${key}" is invalid.`;
    if (!isNonEmptyString(val.id) || !isNonEmptyString(val.name)) {
      return `Exercise "${key}" is missing an ID or name.`;
    }
    if (!isDumbbellMode(val.mode)) {
      return `Exercise "${val.name}" has an invalid dumbbell mode.`;
    }
    if (val.archived !== undefined && typeof val.archived !== 'boolean') {
      return `Exercise "${val.name}" has an invalid archived flag.`;
    }
    exercises[key] = {
      id: val.id,
      name: val.name,
      mode: val.mode,
      ...(val.archived !== undefined ? { archived: val.archived } : {}),
    };
  }

  const days: RoutineDay[] = [];
  for (let i = 0; i < raw.days.length; i++) {
    const d = raw.days[i];
    if (!isRecord(d) || !isNonEmptyString(d.id) || !isNonEmptyString(d.name)) {
      return `Routine day #${i + 1} is invalid.`;
    }
    if (!Array.isArray(d.slots)) {
      return `Routine day "${d.name}" slots must be a list.`;
    }

    const slots: RoutineSlot[] = [];
    for (let j = 0; j < d.slots.length; j++) {
      const s = d.slots[j];
      if (!isRecord(s) || !isNonEmptyString(s.id)) {
        return `Routine day "${d.name}" slot #${j + 1} is invalid.`;
      }
      if (s.type === 'fixed') {
        if (!isNonEmptyString(s.exerciseId)) {
          return `Routine day "${d.name}" slot #${j + 1} is missing exerciseId.`;
        }
        slots.push({ id: s.id, type: 'fixed', exerciseId: s.exerciseId });
      } else if (s.type === 'alternating') {
        if (
          !Array.isArray(s.exerciseIds) ||
          s.exerciseIds.length !== 2 ||
          !isNonEmptyString(s.exerciseIds[0]) ||
          !isNonEmptyString(s.exerciseIds[1])
        ) {
          return `Routine day "${d.name}" alternating slot #${j + 1} must have 2 exercise IDs.`;
        }
        if (s.parityOffset !== 0 && s.parityOffset !== 1) {
          return `Routine day "${d.name}" alternating slot #${j + 1} has an invalid parityOffset.`;
        }
        if (
          s.preferredNextId !== undefined &&
          (!isNonEmptyString(s.preferredNextId) || !s.exerciseIds.includes(s.preferredNextId))
        ) {
          return `Routine day "${d.name}" alternating slot #${j + 1} has an invalid preferredNextId.`;
        }
        slots.push({
          id: s.id,
          type: 'alternating',
          exerciseIds: [s.exerciseIds[0], s.exerciseIds[1]],
          parityOffset: s.parityOffset,
          ...(s.preferredNextId !== undefined ? { preferredNextId: s.preferredNextId } : {}),
        });
      } else {
        return `Routine day "${d.name}" slot #${j + 1} has an unknown slot type.`;
      }
    }

    days.push({ id: d.id, name: d.name, slots });
  }

  return {
    days,
    exercises,
    weekAnchorIndex: raw.weekAnchorIndex,
  };
}

function validateSessions(raw: unknown): WorkoutSession[] | string {
  if (!Array.isArray(raw)) return 'Workout sessions must be a list.';

  const sessions: WorkoutSession[] = [];
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i];
    if (!isRecord(s)) return `Workout session #${i + 1} is invalid.`;
    if (!isNonEmptyString(s.id)) return `Workout session #${i + 1} is missing an ID.`;
    if (typeof s.dateIso !== 'string' || !DATE_ISO_RE.test(s.dateIso)) {
      return `Workout session #${i + 1} has an invalid date (expected YYYY-MM-DD).`;
    }
    if (!isNonEmptyString(s.startedAt) || !isNonEmptyString(s.completedAt)) {
      return `Workout session #${i + 1} is missing timestamps.`;
    }
    if (!isNonEmptyString(s.routineDayId) || !isNonEmptyString(s.routineDayNameSnapshot)) {
      return `Workout session #${i + 1} is missing routine day details.`;
    }
    if (!Array.isArray(s.entries)) {
      return `Workout session #${i + 1} entries must be a list.`;
    }

    const entries: WorkoutExerciseEntry[] = [];
    for (let j = 0; j < s.entries.length; j++) {
      const e = s.entries[j];
      if (!isRecord(e)) return `Session #${i + 1} entry #${j + 1} is invalid.`;
      if (!isNonEmptyString(e.exerciseId) || !isNonEmptyString(e.exerciseNameSnapshot)) {
        return `Session #${i + 1} entry #${j + 1} is missing exercise identity.`;
      }
      if (!isDumbbellMode(e.modeSnapshot)) {
        return `Session #${i + 1} entry #${j + 1} has an invalid dumbbell mode.`;
      }
      if (typeof e.includeRodWeightSnapshot !== 'boolean') {
        return `Session #${i + 1} entry #${j + 1} is missing rod weight snapshot flag.`;
      }
      if (
        typeof e.rodWeightKgSnapshot !== 'number' ||
        !Number.isFinite(e.rodWeightKgSnapshot) ||
        e.rodWeightKgSnapshot < 0 ||
        e.rodWeightKgSnapshot > 50
      ) {
        return `Session #${i + 1} entry #${j + 1} has an invalid rodWeightKgSnapshot.`;
      }
      if (!Array.isArray(e.sets)) {
        return `Session #${i + 1} entry #${j + 1} sets must be a list.`;
      }

      const sets: WorkoutSet[] = [];
      for (let k = 0; k < e.sets.length; k++) {
        const set = e.sets[k];
        if (!isRecord(set) || !isNonEmptyString(set.id)) {
          return `Session #${i + 1} entry #${j + 1} set #${k + 1} is invalid.`;
        }
        if (!isFinitePositive(set.weightKg, 500)) {
          return `Session #${i + 1} entry #${j + 1} set #${k + 1} has an invalid weight.`;
        }
        if (
          typeof set.reps !== 'number' ||
          !Number.isFinite(set.reps) ||
          !Number.isInteger(set.reps) ||
          set.reps < 1 ||
          set.reps > 10000
        ) {
          return `Session #${i + 1} entry #${j + 1} set #${k + 1} has an invalid rep count.`;
        }
        if (!isNonEmptyString(set.completedAt)) {
          return `Session #${i + 1} entry #${j + 1} set #${k + 1} is missing completedAt.`;
        }
        sets.push({
          id: set.id,
          weightKg: set.weightKg,
          reps: set.reps,
          completedAt: set.completedAt,
        });
      }

      entries.push({
        exerciseId: e.exerciseId,
        exerciseNameSnapshot: e.exerciseNameSnapshot,
        modeSnapshot: e.modeSnapshot,
        includeRodWeightSnapshot: e.includeRodWeightSnapshot,
        rodWeightKgSnapshot: e.rodWeightKgSnapshot,
        sets,
      });
    }

    sessions.push({
      id: s.id,
      dateIso: s.dateIso,
      startedAt: s.startedAt,
      completedAt: s.completedAt,
      routineDayId: s.routineDayId,
      routineDayNameSnapshot: s.routineDayNameSnapshot,
      entries,
    });
  }

  return sessions;
}

function validateSettings(raw: unknown): UserSettings | string {
  if (!isRecord(raw)) return 'User settings are missing or invalid.';
  if (raw.theme !== 'dark' && raw.theme !== 'light') {
    return 'Settings theme must be "dark" or "light".';
  }
  if (
    typeof raw.overloadTopSetReps !== 'number' ||
    !Number.isInteger(raw.overloadTopSetReps) ||
    raw.overloadTopSetReps < 1 ||
    raw.overloadTopSetReps > 100
  ) {
    return 'Invalid overloadTopSetReps setting.';
  }
  if (
    typeof raw.overloadAvgReps !== 'number' ||
    !Number.isFinite(raw.overloadAvgReps) ||
    raw.overloadAvgReps < 1 ||
    raw.overloadAvgReps > 100
  ) {
    return 'Invalid overloadAvgReps setting.';
  }
  if (
    typeof raw.overloadMinSetsForAvg !== 'number' ||
    !Number.isInteger(raw.overloadMinSetsForAvg) ||
    raw.overloadMinSetsForAvg < 1 ||
    raw.overloadMinSetsForAvg > 50
  ) {
    return 'Invalid overloadMinSetsForAvg setting.';
  }

  return {
    theme: raw.theme,
    overloadTopSetReps: raw.overloadTopSetReps,
    overloadAvgReps: raw.overloadAvgReps,
    overloadMinSetsForAvg: raw.overloadMinSetsForAvg,
  };
}

export function createBackupPayload(data: BackupData, exportedAt: Date = new Date()): BackupPayload {
  return {
    app: BACKUP_APP_ID,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: exportedAt.toISOString(),
    data,
  };
}

export function serializeBackup(data: BackupData, exportedAt: Date = new Date()): string {
  return JSON.stringify(createBackupPayload(data, exportedAt), null, 2);
}

export function getBackupFilename(date: Date = new Date()): string {
  return `workout-tracker-backup-${getLocalDateIso(date)}.json`;
}

export function triggerBackupDownload(data: BackupData): string {
  const json = serializeBackup(data);
  const filename = getBackupFilename();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return filename;
}

/**
 * Strictly validates a backup JSON string WITHOUT mutating live storage.
 * Returns a human-readable summary on success or a plain-English error on failure.
 */
export function validateBackupJson(rawText: string): BackupValidationResult {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return { valid: false, error: 'This file is empty. Please choose a valid JSON backup file.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      valid: false,
      error: 'Could not read this file — it is not valid JSON (it may be damaged or incomplete).',
    };
  }

  if (!isRecord(parsed)) {
    return { valid: false, error: 'Backup file structure is invalid.' };
  }

  if (parsed.app !== BACKUP_APP_ID) {
    return {
      valid: false,
      error: 'This file is not a backup from this Dumbbell Workout Tracker app.',
    };
  }

  if (parsed.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    return {
      valid: false,
      error: `Unsupported backup version (${String(parsed.schemaVersion)}). Expected version ${CURRENT_SCHEMA_VERSION}.`,
    };
  }

  if (!isNonEmptyString(parsed.exportedAt)) {
    return { valid: false, error: 'Backup file is missing its export date.' };
  }

  if (!isRecord(parsed.data)) {
    return { valid: false, error: 'Backup file is missing its data section.' };
  }

  const equipment = validateEquipment(parsed.data.equipment);
  if (typeof equipment === 'string') return { valid: false, error: equipment };

  const routine = validateRoutine(parsed.data.routine);
  if (typeof routine === 'string') return { valid: false, error: routine };

  const sessions = validateSessions(parsed.data.sessions);
  if (typeof sessions === 'string') return { valid: false, error: sessions };

  const settings = validateSettings(parsed.data.settings);
  if (typeof settings === 'string') return { valid: false, error: settings };

  const payload: BackupPayload = {
    app: BACKUP_APP_ID,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: parsed.exportedAt,
    data: { equipment, routine, sessions, settings },
  };

  const totalPlatesCount = equipment.plates.reduce((sum, p) => sum + p.count, 0);

  return {
    valid: true,
    payload,
    summary: {
      exportedAt: payload.exportedAt,
      sessionCount: sessions.length,
      exerciseCount: Object.keys(routine.exercises).length,
      plateTypesCount: equipment.plates.length,
      totalPlatesCount,
      routineDayCount: routine.days.length,
    },
  };
}

/**
 * Validates and atomically restores a JSON backup into IndexedDB.
 * If validation fails, live storage is completely untouched.
 */
export async function importBackupFromJson(rawText: string): Promise<BackupValidationResult> {
  const result = validateBackupJson(rawText);
  if (!result.valid) return result;
  await replaceAllData(result.payload.data);
  return result;
}
