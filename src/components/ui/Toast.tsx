import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastProps {
  open: boolean;
  message: string;
  tone?: 'neutral' | 'success' | 'danger';
  action?: ToastAction;
  durationMs?: number;
  onClose: () => void;
}

const toneBorders: Record<NonNullable<ToastProps['tone']>, string> = {
  neutral: 'border-[var(--border-strong)]',
  success: 'border-[var(--accent-primary-text)]/50',
  danger: 'border-[var(--semantic-danger)]/50',
};

export const Toast: React.FC<ToastProps> = ({
  open,
  message,
  tone = 'neutral',
  action,
  durationMs = 4000,
  onClose,
}) => {
  useEffect(() => {
    if (!open || durationMs <= 0) return;
    const timer = window.setTimeout(onClose, durationMs);
    return () => window.clearTimeout(timer);
  }, [open, durationMs, onClose, message]);

  if (!open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-[84px] z-40 flex justify-center px-4 pointer-events-none"
    >
      <div
        style={{ boxShadow: 'var(--shadow-sheet)' }}
        className={[
          'pointer-events-auto flex w-full max-w-[428px] items-center justify-between gap-2 rounded-[14px] bg-[var(--bg-surface-elevated)] border px-3.5 py-2 animate-sheet-up',
          toneBorders[tone],
        ].join(' ')}
      >
        <span className="text-[13px] font-medium text-[var(--text-primary)] leading-snug">
          {message}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {action && (
            <button
              type="button"
              onClick={() => {
                action.onClick();
                onClose();
              }}
              className="min-h-[44px] px-3 rounded-[10px] text-[13px] font-bold text-[var(--accent-primary-text)] hover:bg-[var(--accent-primary-soft)] cursor-pointer"
            >
              {action.label}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss notification"
            className="flex h-[44px] w-[44px] items-center justify-center rounded-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
