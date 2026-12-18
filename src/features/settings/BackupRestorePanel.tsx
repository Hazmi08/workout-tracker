import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDrive,
  Upload,
} from 'lucide-react';
import { Badge, Button, Card, Modal } from '../../components/ui';
import {
  triggerBackupDownload,
  validateBackupJson,
} from '../../storage/backup';
import type {
  BackupSummary,
  BackupValidationResult,
  EquipmentConfig,
  RoutineConfig,
  UserSettings,
  WorkoutSession,
} from '../../types/models';

export interface BackupRestorePanelProps {
  equipment: EquipmentConfig;
  routine: RoutineConfig;
  sessions: WorkoutSession[];
  settings: UserSettings;
  onRestoreBackup: (json: string) => Promise<BackupValidationResult>;
  onNotify?: (message: string, tone?: 'neutral' | 'success' | 'danger') => void;
}

interface PendingRestore {
  rawJson: string;
  filename: string;
  summary: BackupSummary;
}

function formatExportDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const BackupRestorePanel: React.FC<BackupRestorePanelProps> = ({
  equipment,
  routine,
  sessions,
  settings,
  onRestoreBackup,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const handleExport = () => {
    try {
      const filename = triggerBackupDownload({
        equipment,
        routine,
        sessions,
        settings,
      });
      onNotify?.(`Backup downloaded: ${filename}`, 'success');
    } catch {
      onNotify?.('Could not export backup file. Please try again.', 'danger');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input immediately so picking the same file again triggers onChange
    e.target.value = '';
    if (!file) return;

    setImportError(null);

    try {
      const rawText = await file.text();
      const validation = validateBackupJson(rawText);
      if (!validation.valid) {
        setImportError(validation.error);
        return;
      }

      setPendingRestore({
        rawJson: rawText,
        filename: file.name,
        summary: validation.summary,
      });
    } catch {
      setImportError('Could not read the selected file. Please choose a valid JSON backup.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setIsRestoring(true);
    try {
      const result = await onRestoreBackup(pendingRestore.rawJson);
      if (!result.valid) {
        setPendingRestore(null);
        setImportError(result.error);
        return;
      }
      const count = result.summary.sessionCount;
      setPendingRestore(null);
      setImportError(null);
      onNotify?.(
        `Backup restored (${count} ${count === 1 ? 'workout' : 'workouts'})`,
        'success'
      );
    } catch {
      setPendingRestore(null);
      setImportError('Something went wrong while restoring the backup. Your current data is safe.');
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <Card padding="md" className="space-y-3.5">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-[17px] font-bold text-[var(--text-primary)] flex items-center gap-2">
            <HardDrive className="h-4.5 w-4.5 text-[var(--accent-primary-text)]" aria-hidden="true" />
            Backup & Data
          </h2>
          <Badge variant="lime" className="tnum">
            Saved on this device · {sessions.length}{' '}
            {sessions.length === 1 ? 'workout' : 'workouts'}
          </Badge>
        </div>
        <p className="text-[13px] text-[var(--text-secondary)]">
          Your data stays private and offline right on this device. Export a backup copy anytime.
        </p>
      </div>

      {/* Inline Validation Error Alert */}
      {importError && (
        <div
          role="alert"
          className="rounded-[12px] border border-[var(--semantic-danger)]/35 bg-[var(--semantic-danger-soft)] p-3 flex items-start gap-2.5"
        >
          <AlertTriangle
            className="h-4.5 w-4.5 shrink-0 text-[var(--semantic-danger)] mt-0.5"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-bold text-[var(--semantic-danger)]">
              Backup file not restored
            </div>
            <p className="mt-0.5 text-[12px] text-[var(--text-primary)] leading-relaxed">
              {importError}
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
              Your existing workouts and settings were not changed.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setImportError(null)}
            className="min-h-[36px] px-2 text-[12px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1-Tap Export & Restore Buttons */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Button variant="primary" size="md" fullWidth onClick={handleExport}>
          <Download className="h-4.5 w-4.5" />
          Export Backup (JSON)
        </Button>

        <Button
          variant="secondary"
          size="md"
          fullWidth
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-4.5 w-4.5" />
          Restore Backup (JSON)
        </Button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          aria-label="Choose JSON backup file to restore"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Restore Preview Confirmation Modal */}
      <Modal
        open={pendingRestore !== null}
        onClose={() => {
          if (!isRestoring) setPendingRestore(null);
        }}
        title="Restore Backup?"
        description="Review the backup summary below before replacing the data on this device."
      >
        {pendingRestore && (
          <div className="space-y-4">
            <div className="rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3 space-y-2 text-[13px]">
              <div className="flex items-center gap-2 text-[var(--accent-primary-text)] font-bold">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Valid backup: {pendingRestore.filename}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 tnum">
                <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                  <div className="text-[11px] text-[var(--text-muted)]">Workouts</div>
                  <div className="text-[18px] font-extrabold text-[var(--text-primary)]">
                    {pendingRestore.summary.sessionCount}
                  </div>
                </div>
                <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                  <div className="text-[11px] text-[var(--text-muted)]">Plate Types</div>
                  <div className="text-[18px] font-extrabold text-[var(--text-primary)]">
                    {pendingRestore.summary.plateTypesCount}{' '}
                    <span className="text-[12px] font-semibold text-[var(--text-secondary)]">
                      ({pendingRestore.summary.totalPlatesCount} pcs)
                    </span>
                  </div>
                </div>
                <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                  <div className="text-[11px] text-[var(--text-muted)]">Routine</div>
                  <div className="text-[14px] font-bold text-[var(--text-primary)]">
                    {pendingRestore.summary.routineDayCount} workouts ·{' '}
                    {pendingRestore.summary.exerciseCount} exercises
                  </div>
                </div>
                <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                  <div className="text-[11px] text-[var(--text-muted)]">Exported On</div>
                  <div className="text-[12px] font-semibold text-[var(--text-primary)] leading-snug">
                    {formatExportDate(pendingRestore.summary.exportedAt)}
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
              This will replace your current workouts, plate inventory, and routine on this device.
            </p>

            <div className="flex items-center gap-2.5">
              <Button
                variant="secondary"
                size="md"
                className="flex-1"
                disabled={isRestoring}
                onClick={() => setPendingRestore(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                className="flex-1"
                disabled={isRestoring}
                onClick={handleConfirmRestore}
              >
                {isRestoring ? 'Restoring...' : 'Restore Now'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
};
