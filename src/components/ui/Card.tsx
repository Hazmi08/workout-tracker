import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingClasses: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5',
};

export const Card: React.FC<CardProps> = ({
  elevated = false,
  padding = 'md',
  className = '',
  style,
  children,
  ...rest
}) => {
  return (
    <div
      style={{
        boxShadow: elevated ? undefined : 'var(--shadow-card)',
        ...style,
      }}
      className={[
        'rounded-[16px] border border-[var(--border-subtle)] transition-colors duration-150',
        elevated ? 'bg-[var(--bg-surface-elevated)]' : 'bg-[var(--bg-surface)]',
        paddingClasses[padding],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
};
