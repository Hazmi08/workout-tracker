import React from 'react';

export type BadgeVariant = 'lime' | 'sky' | 'teal' | 'pr' | 'neutral' | 'danger';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  animatePop?: boolean;
}

const variantClasses: Record<BadgeVariant, string> = {
  lime: 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] border-[var(--accent-primary-text)]/25',
  sky: 'bg-[var(--accent-secondary-soft)] text-[var(--accent-secondary)] border-[var(--accent-secondary)]/25',
  teal: 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]/25',
  pr: 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] border-[var(--accent-primary-text)]/40',
  neutral: 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
  danger: 'bg-[var(--semantic-danger-soft)] text-[var(--semantic-danger)] border-[var(--semantic-danger)]/30',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  animatePop = false,
  className = '',
  children,
  ...rest
}) => {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold tracking-[0.02em] leading-5 whitespace-nowrap',
        variantClasses[variant],
        animatePop ? 'animate-pr-pop' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </span>
  );
};
