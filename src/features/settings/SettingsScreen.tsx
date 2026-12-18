import { Moon, Palette, Sun } from 'lucide-react';
import { Card } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { BackupRestorePanel } from './BackupRestorePanel';
import { PlateInventoryEditor } from './PlateInventoryEditor';
import { RoutineEditor } from './RoutineEditor';

export function SettingsScreen() {
  const {
    equipment,
    routine,
    sessions,
    settings,
    setTheme,
    updateEquipment,
    updateRoutine,
    resetToDefaults,
    restoreBackup,
    showToast,
  } = useApp();

  const notify = (message: string, tone: 'neutral' | 'success' | 'danger' = 'neutral') => {
    showToast(message, { tone });
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Appearance Card */}
      <Card padding="md" className="space-y-3">
        <div>
          <h2 className="text-[17px] font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Palette className="h-4.5 w-4.5 text-[var(--accent-primary-text)]" aria-hidden="true" />
            Appearance
          </h2>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Switch anytime — also available from the top bar on every screen.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="App theme"
          className="grid grid-cols-2 gap-2"
        >
          <button
            type="button"
            role="radio"
            aria-checked={settings.theme === 'dark'}
            onClick={() => setTheme('dark')}
            className={[
              'flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border px-3 text-[14px] font-bold transition-colors cursor-pointer',
              settings.theme === 'dark'
                ? 'bg-[var(--accent-primary-fill)] text-[var(--text-on-accent)] border-[var(--accent-primary-fill)]'
                : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]',
            ].join(' ')}
          >
            <Moon className="h-4 w-4" aria-hidden="true" />
            Dark Athletic
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={settings.theme === 'light'}
            onClick={() => setTheme('light')}
            className={[
              'flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border px-3 text-[14px] font-bold transition-colors cursor-pointer',
              settings.theme === 'light'
                ? 'bg-[var(--accent-primary-fill)] text-[var(--text-on-accent)] border-[var(--accent-primary-fill)]'
                : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]',
            ].join(' ')}
          >
            <Sun className="h-4 w-4" aria-hidden="true" />
            Light Mode
          </button>
        </div>
      </Card>

      {/* Plate Inventory & Bar Rules */}
      <PlateInventoryEditor
        equipment={equipment}
        onChange={updateEquipment}
        onNotify={notify}
      />

      {/* Routine Editor */}
      <RoutineEditor
        routine={routine}
        sessions={sessions}
        onChange={updateRoutine}
        onResetDefaults={resetToDefaults}
        onNotify={notify}
      />

      {/* Backup & Restore */}
      <BackupRestorePanel
        equipment={equipment}
        routine={routine}
        sessions={sessions}
        settings={settings}
        onRestoreBackup={restoreBackup}
        onNotify={notify}
      />
    </div>
  );
}
