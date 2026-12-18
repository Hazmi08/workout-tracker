import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Toast } from '../components/ui/Toast';
import {
  createDefaultEquipment,
  createDefaultRoutine,
  createDefaultSettings,
} from '../domain/defaultData';
import { clearPreferredNextForCompletedSession } from '../domain/routineLogic';
import { importBackupFromJson } from '../storage/backup';
import {
  deleteSession,
  loadInitialState,
  saveActiveDraft,
  saveEquipment,
  saveRoutine,
  saveSession,
  saveSettings,
  StorageError,
} from '../storage/repository';
import { getStoredTheme, persistAndApplyTheme } from '../storage/themeBoot';
import type {
  ActiveWorkoutDraft,
  BackupValidationResult,
  EquipmentConfig,
  RoutineConfig,
  ThemeMode,
  UserSettings,
  WorkoutSession,
} from '../types/models';

export interface ToastOptions {
  tone?: 'neutral' | 'success' | 'danger';
  action?: { label: string; onClick: () => void };
  durationMs?: number;
}

interface ToastState {
  open: boolean;
  id: number;
  message: string;
  tone: 'neutral' | 'success' | 'danger';
  action?: { label: string; onClick: () => void };
  durationMs: number;
}

export interface AppContextValue {
  equipment: EquipmentConfig;
  routine: RoutineConfig;
  sessions: WorkoutSession[];
  settings: UserSettings;
  activeDraft: ActiveWorkoutDraft | null;
  isLoading: boolean;
  storageError: string | null;
  clearStorageError: () => void;
  toggleTheme: () => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  updateEquipment: (next: EquipmentConfig) => Promise<void>;
  updateRoutine: (next: RoutineConfig) => Promise<void>;
  resetToDefaults: (scope?: 'all' | 'routine' | 'equipment') => Promise<void>;
  saveWorkoutSession: (session: WorkoutSession) => Promise<void>;
  deleteWorkoutSession: (sessionId: string) => Promise<void>;
  setActiveDraft: (draft: ActiveWorkoutDraft | null) => Promise<void>;
  restoreBackup: (json: string) => Promise<BackupValidationResult>;
  showToast: (message: string, opts?: ToastOptions) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [equipment, setEquipment] = useState<EquipmentConfig>(() => createDefaultEquipment());
  const [routine, setRoutine] = useState<RoutineConfig>(() => createDefaultRoutine());
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [settings, setSettings] = useState<UserSettings>(() => ({
    ...createDefaultSettings(),
    theme: getStoredTheme(),
  }));
  const [activeDraft, setActiveDraftState] = useState<ActiveWorkoutDraft | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>({
    open: false,
    id: 0,
    message: '',
    tone: 'neutral',
    durationMs: 4000,
  });

  const handleStorageFailure = useCallback((err: unknown, fallbackMessage: string) => {
    const msg = err instanceof StorageError ? err.message : fallbackMessage;
    setStorageError(msg);
  }, []);

  const showToast = useCallback((message: string, opts?: ToastOptions) => {
    setToast((prev) => ({
      open: true,
      id: prev.id + 1,
      message,
      tone: opts?.tone ?? 'neutral',
      action: opts?.action,
      durationMs: opts?.durationMs ?? 4000,
    }));
  }, []);

  const closeToast = useCallback(() => {
    setToast((prev) => (prev.open ? { ...prev, open: false } : prev));
  }, []);

  const clearStorageError = useCallback(() => {
    setStorageError(null);
  }, []);

  const hydrateFromStorage = useCallback(async () => {
    try {
      const loaded = await loadInitialState();
      setEquipment(loaded.equipment);
      setRoutine(loaded.routine);
      setSettings(loaded.settings);
      setSessions(loaded.sessions);
      setActiveDraftState(loaded.activeDraft);
      setStorageError(null);
    } catch (err) {
      handleStorageFailure(
        err,
        'Could not load saved workouts. Your changes may not persist in this browser session.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [handleStorageFailure]);

  useEffect(() => {
    void hydrateFromStorage();
  }, [hydrateFromStorage]);

  const setTheme = useCallback(
    async (theme: ThemeMode) => {
      persistAndApplyTheme(theme);
      let nextSettings: UserSettings | null = null;
      setSettings((prev) => {
        nextSettings = { ...prev, theme };
        return nextSettings;
      });
      if (nextSettings) {
        try {
          await saveSettings(nextSettings);
        } catch (err) {
          handleStorageFailure(err, 'Could not save theme preference.');
        }
      }
    },
    [handleStorageFailure]
  );

  const toggleTheme = useCallback(async () => {
    const next: ThemeMode = settings.theme === 'dark' ? 'light' : 'dark';
    await setTheme(next);
  }, [settings.theme, setTheme]);

  const updateEquipment = useCallback(
    async (next: EquipmentConfig) => {
      setEquipment(next);
      try {
        await saveEquipment(next);
      } catch (err) {
        handleStorageFailure(err, 'Could not save plate inventory.');
      }
    },
    [handleStorageFailure]
  );

  const updateRoutine = useCallback(
    async (next: RoutineConfig) => {
      setRoutine(next);
      try {
        await saveRoutine(next);
      } catch (err) {
        handleStorageFailure(err, 'Could not save workout routine.');
      }
    },
    [handleStorageFailure]
  );

  const resetToDefaults = useCallback(
    async (scope: 'all' | 'routine' | 'equipment' = 'all') => {
      if (scope === 'all' || scope === 'equipment') {
        const defaultEq = createDefaultEquipment();
        setEquipment(defaultEq);
        try {
          await saveEquipment(defaultEq);
        } catch (err) {
          handleStorageFailure(err, 'Could not reset plate inventory.');
        }
      }
      if (scope === 'all' || scope === 'routine') {
        const defaultRoutine = createDefaultRoutine();
        setRoutine(defaultRoutine);
        try {
          await saveRoutine(defaultRoutine);
        } catch (err) {
          handleStorageFailure(err, 'Could not reset workout routine.');
        }
      }
    },
    [handleStorageFailure]
  );

  const saveWorkoutSession = useCallback(
    async (session: WorkoutSession) => {
      setSessions((prev) => {
        const filtered = prev.filter((s) => s.id !== session.id);
        const next = [...filtered, session];
        next.sort((a, b) => {
          if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? -1 : 1;
          return a.completedAt < b.completedAt ? -1 : 1;
        });
        return next;
      });
      try {
        await saveSession(session);
      } catch (err) {
        handleStorageFailure(err, 'Could not save workout session.');
      }

      // Clear any manual preferredNextId on alternating slots completed in this session
      // so future sessions continue alternating automatically from what was just completed.
      const updatedRoutine = clearPreferredNextForCompletedSession(routine, session);
      if (updatedRoutine) {
        setRoutine(updatedRoutine);
        try {
          await saveRoutine(updatedRoutine);
        } catch (err) {
          handleStorageFailure(err, 'Could not update alternating exercise state.');
        }
      }
    },
    [handleStorageFailure, routine]
  );

  const deleteWorkoutSession = useCallback(
    async (sessionId: string) => {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      try {
        await deleteSession(sessionId);
      } catch (err) {
        handleStorageFailure(err, 'Could not delete workout session.');
      }
    },
    [handleStorageFailure]
  );

  const setActiveDraft = useCallback(
    async (draft: ActiveWorkoutDraft | null) => {
      setActiveDraftState(draft);
      try {
        await saveActiveDraft(draft);
      } catch (err) {
        handleStorageFailure(err, 'Could not auto-save your active workout.');
      }
    },
    [handleStorageFailure]
  );

  const restoreBackup = useCallback(
    async (json: string): Promise<BackupValidationResult> => {
      try {
        const result = await importBackupFromJson(json);
        if (result.valid) {
          await hydrateFromStorage();
        }
        return result;
      } catch (err) {
        const msg =
          err instanceof StorageError
            ? err.message
            : 'Could not restore backup into local storage.';
        setStorageError(msg);
        return { valid: false, error: msg };
      }
    },
    [hydrateFromStorage]
  );

  const value: AppContextValue = {
    equipment,
    routine,
    sessions,
    settings,
    activeDraft,
    isLoading,
    storageError,
    clearStorageError,
    toggleTheme,
    setTheme,
    updateEquipment,
    updateRoutine,
    resetToDefaults,
    saveWorkoutSession,
    deleteWorkoutSession,
    setActiveDraft,
    restoreBackup,
    showToast,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      <Toast
        key={toast.id}
        open={toast.open}
        message={toast.message}
        tone={toast.tone}
        action={toast.action}
        durationMs={toast.durationMs}
        onClose={closeToast}
      />
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside <AppProvider>');
  }
  return ctx;
}
