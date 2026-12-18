import {
  createDefaultEquipment,
  createDefaultRoutine,
  createDefaultSettings,
} from '../domain/defaultData';
import {
  CURRENT_SCHEMA_VERSION,
  type ActiveWorkoutDraft,
  type BackupData,
  type EquipmentConfig,
  type RoutineConfig,
  type UserSettings,
  type WorkoutSession,
} from '../types/models';
import { getAppDb } from './db';
import { getStoredTheme, persistAndApplyTheme } from './themeBoot';

const DRAFT_LS_KEY = 'wt_active_draft';

export class StorageError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'StorageError';
  }
}

export interface LoadedAppState {
  equipment: EquipmentConfig;
  routine: RoutineConfig;
  settings: UserSettings;
  sessions: WorkoutSession[];
  activeDraft: ActiveWorkoutDraft | null;
}

function wrapStorageError(action: string, err: unknown): StorageError {
  const errName = err instanceof Error ? err.name : '';
  if (errName === 'QuotaExceededError') {
    return new StorageError(
      `Your device storage is full, so we couldn't ${action}. Export a JSON backup and free up some space.`,
      err
    );
  }
  return new StorageError(
    `Could not ${action}. Your browser may be blocking local storage (e.g. strict Private Browsing).`,
    err
  );
}

function mirrorDraftToLocalStorage(draft: ActiveWorkoutDraft | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (draft === null) {
      window.localStorage.removeItem(DRAFT_LS_KEY);
    } else {
      window.localStorage.setItem(DRAFT_LS_KEY, JSON.stringify(draft));
    }
  } catch {
    // Best-effort secondary mirror; IndexedDB is primary
  }
}

function readDraftFromLocalStorage(): ActiveWorkoutDraft | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(DRAFT_LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveWorkoutDraft;
    if (parsed && typeof parsed.id === 'string' && Array.isArray(parsed.entries)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Loads full app state from IndexedDB, seeding default 30 kg equipment and 3-day routine
 * cleanly on first run.
 */
export async function loadInitialState(): Promise<LoadedAppState> {
  try {
    const db = await getAppDb();
    const tx = db.transaction(['kv', 'sessions'], 'readwrite');
    const kv = tx.objectStore('kv');
    const sessionsStore = tx.objectStore('sessions');

    let equipment = (await kv.get('equipment')) as EquipmentConfig | undefined;
    let routine = (await kv.get('routine')) as RoutineConfig | undefined;
    let settings = (await kv.get('settings')) as UserSettings | undefined;
    const activeDraftFromDb = (await kv.get('activeDraft')) as
      | ActiveWorkoutDraft
      | null
      | undefined;

    if (!equipment) {
      equipment = createDefaultEquipment();
      await kv.put(equipment, 'equipment');
    }
    if (!routine) {
      routine = createDefaultRoutine();
      await kv.put(routine, 'routine');
    } else {
      // Auto-migrate legacy default labels ('Day 1' / 'Day 2' / 'Day 3') -> 'Workout A' / 'Workout B' / 'Workout C'
      const LEGACY_DAY_LABELS: Record<string, { from: string; to: string }> = {
        'day-1': { from: 'Day 1', to: 'Workout A' },
        'day-2': { from: 'Day 2', to: 'Workout B' },
        'day-3': { from: 'Day 3', to: 'Workout C' },
      };
      let migrated = false;
      const upgradedDays = routine.days.map((day) => {
        const rule = LEGACY_DAY_LABELS[day.id];
        if (rule && day.name === rule.from) {
          migrated = true;
          return { ...day, name: rule.to };
        }
        return day;
      });
      if (migrated) {
        routine = { ...routine, days: upgradedDays };
        await kv.put(routine, 'routine');
      }
    }
    if (!settings) {
      settings = {
        ...createDefaultSettings(),
        theme: getStoredTheme(),
      };
      await kv.put(settings, 'settings');
    }
    await kv.put(CURRENT_SCHEMA_VERSION, 'schemaVersion');

    const sessions = await sessionsStore.getAll();
    await tx.done;

    sessions.sort((a, b) => {
      if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? -1 : 1;
      return a.completedAt < b.completedAt ? -1 : 1;
    });

    persistAndApplyTheme(settings.theme);

    const activeDraft = activeDraftFromDb ?? readDraftFromLocalStorage();

    return {
      equipment,
      routine,
      settings,
      sessions,
      activeDraft,
    };
  } catch (err) {
    throw wrapStorageError('load your workout data', err);
  }
}

export async function saveEquipment(equipment: EquipmentConfig): Promise<void> {
  try {
    const db = await getAppDb();
    await db.put('kv', equipment, 'equipment');
  } catch (err) {
    throw wrapStorageError('save your plate inventory', err);
  }
}

export async function saveRoutine(routine: RoutineConfig): Promise<void> {
  try {
    const db = await getAppDb();
    await db.put('kv', routine, 'routine');
  } catch (err) {
    throw wrapStorageError('save your workout routine', err);
  }
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  persistAndApplyTheme(settings.theme);
  try {
    const db = await getAppDb();
    await db.put('kv', settings, 'settings');
  } catch (err) {
    throw wrapStorageError('save your settings', err);
  }
}

export async function saveActiveDraft(draft: ActiveWorkoutDraft | null): Promise<void> {
  mirrorDraftToLocalStorage(draft);
  try {
    const db = await getAppDb();
    if (draft === null) {
      await db.delete('kv', 'activeDraft');
    } else {
      await db.put('kv', draft, 'activeDraft');
    }
  } catch (err) {
    throw wrapStorageError('auto-save your active workout', err);
  }
}

export async function saveSession(session: WorkoutSession): Promise<void> {
  try {
    const db = await getAppDb();
    await db.put('sessions', session);
  } catch (err) {
    throw wrapStorageError('save your workout session', err);
  }
}

export async function deleteSession(sessionId: string): Promise<void> {
  try {
    const db = await getAppDb();
    await db.delete('sessions', sessionId);
  } catch (err) {
    throw wrapStorageError('delete that workout session', err);
  }
}

export async function getAllSessions(): Promise<WorkoutSession[]> {
  try {
    const db = await getAppDb();
    const sessions = await db.getAll('sessions');
    sessions.sort((a, b) => {
      if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? -1 : 1;
      return a.completedAt < b.completedAt ? -1 : 1;
    });
    return sessions;
  } catch (err) {
    throw wrapStorageError('load workout history', err);
  }
}

/**
 * Atomically replaces all local data (equipment, routine, settings, sessions) in a single
 * IndexedDB readwrite transaction. Clears any stale active workout draft.
 */
export async function replaceAllData(data: BackupData): Promise<void> {
  try {
    const db = await getAppDb();
    const tx = db.transaction(['kv', 'sessions'], 'readwrite');
    const kv = tx.objectStore('kv');
    const sessionsStore = tx.objectStore('sessions');

    await kv.put(data.equipment, 'equipment');
    await kv.put(data.routine, 'routine');
    await kv.put(data.settings, 'settings');
    await kv.put(CURRENT_SCHEMA_VERSION, 'schemaVersion');
    await kv.delete('activeDraft');

    await sessionsStore.clear();
    for (const session of data.sessions) {
      await sessionsStore.put(session);
    }

    await tx.done;

    mirrorDraftToLocalStorage(null);
    persistAndApplyTheme(data.settings.theme);
  } catch (err) {
    throw wrapStorageError('restore your backup', err);
  }
}
