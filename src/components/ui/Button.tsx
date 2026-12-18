import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  glow?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent-primary-fill)] text-[var(--text-on-accent)] hover:bg-[var(--accent-primary-hover)] font-bold active:scale-[0.98]',
  secondary:
    'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)] font-semibold active:scale-[0.98]',
  outline:
    'bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] border border-[var(--accent-primary-text)]/35 hover:border-[var(--accent-primary-text)]/60 font-semibold active:scale-[0.98]',
  ghost:
    'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] font-medium active:scale-[0.98]',
  danger:
    'bg-[var(--semantic-danger-soft)] text-[var(--semantic-danger)] border border-[var(--semantic-danger)]/35 hover:bg-[var(--semantic-danger)]/20 font-semibold active:scale-[0.98]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3.5 text-sm rounded-[12px]',
  md: 'min-h-[48px] px-4 text-[15px] rounded-[12px]',
  lg: 'min-h-[52px] px-5 text-base rounded-[12px]',
  icon: 'min-h-[44px] min-w-[44px] h-[44px] w-[44px] p-0 rounded-[12px]',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      fullWidth = false,
      glow = false,
      className = '',
      type = 'button',
      disabled,
      style,
      children,
      ...rest
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        style={
          glow && !disabled
            ? { boxShadow: 'var(--glow-primary)', ...style }
            : style
        }
        className={[
          'inline-flex items-center justify-center gap-2 select-none transition-all duration-150 cursor-pointer',
          'disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100',
          variantClasses[variant],
          sizeClasses[size],
          fullWidth ? 'w-full' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
