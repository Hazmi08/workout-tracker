import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  showCloseButton?: boolean;
  celebrate?: boolean;
  children: React.ReactNode;
}

const CONFETTI_PIECES = [
  { left: '12%', delay: '0ms', color: 'var(--accent-primary-fill)' },
  { left: '26%', delay: '80ms', color: 'var(--semantic-pr)' },
  { left: '42%', delay: '40ms', color: 'var(--accent-secondary)' },
  { left: '58%', delay: '120ms', color: 'var(--accent-primary-fill)' },
  { left: '74%', delay: '60ms', color: 'var(--semantic-pr)' },
  { left: '86%', delay: '100ms', color: 'var(--accent-teal)' },
];

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  description,
  showCloseButton = true,
  celebrate = false,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Dialog'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[var(--bg-overlay)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Dialog panel */}
      <div
        style={{ boxShadow: 'var(--shadow-sheet)' }}
        className="relative z-10 w-full max-w-[400px] max-h-[85dvh] overflow-y-auto rounded-[20px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 animate-sheet-up"
      >
        {celebrate && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 overflow-hidden rounded-t-[20px]" aria-hidden="true">
            {CONFETTI_PIECES.map((piece, idx) => (
              <span
                key={idx}
                style={{
                  left: piece.left,
                  animationDelay: piece.delay,
                  backgroundColor: piece.color,
                }}
                className="absolute top-2 h-2 w-2 rounded-[2px] animate-confetti"
              />
            ))}
          </div>
        )}

        {(title || showCloseButton) && (
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="min-w-0">
              {title && (
                <h2 className="text-[18px] font-bold leading-6 text-[var(--text-primary)]">
                  {title}
                </h2>
              )}
              {description && (
                <p className="mt-1 text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  {description}
                </p>
              )}
            </div>
            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] -mr-2 -mt-2 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        )}

        <div>{children}</div>
      </div>
    </div>
  );
};
