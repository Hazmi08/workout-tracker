import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  ActiveWorkoutDraft,
  EquipmentConfig,
  RoutineConfig,
  UserSettings,
  WorkoutSession,
} from '../types/models';

export const DB_NAME = 'workout-tracker-db';
export const DB_VERSION = 1;

export type KvKey = 'equipment' | 'routine' | 'settings' | 'activeDraft' | 'schemaVersion';

export interface WorkoutTrackerDBSchema extends DBSchema {
  kv: {
    key: KvKey;
    value: EquipmentConfig | RoutineConfig | UserSettings | ActiveWorkoutDraft | number | null;
  };
  sessions: {
    key: string;
    value: WorkoutSession;
    indexes: {
      'by-date': string;
      'by-day': string;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<WorkoutTrackerDBSchema>> | null = null;

export function getAppDb(): Promise<IDBPDatabase<WorkoutTrackerDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<WorkoutTrackerDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          if (!db.objectStoreNames.contains('kv')) {
            db.createObjectStore('kv');
          }
          if (!db.objectStoreNames.contains('sessions')) {
            const sessionStore = db.createObjectStore('sessions', { keyPath: 'id' });
            sessionStore.createIndex('by-date', 'dateIso');
            sessionStore.createIndex('by-day', 'routineDayId');
          }
        }
      },
    });
  }
  return dbPromise;
}

export async function closeAppDb(): Promise<void> {
  if (!dbPromise) return;
  try {
    const db = await dbPromise;
    db.close();
  } finally {
    dbPromise = null;
  }
}
