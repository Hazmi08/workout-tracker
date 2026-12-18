import React from 'react';
import {
  Dumbbell,
  Moon,
  Settings,
  SlidersHorizontal,
  Sun,
  TrendingUp,
} from 'lucide-react';
import type { AppTab, ThemeMode } from '../../types/models';

export interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  title: string;
  headerExtra?: React.ReactNode;
  stickyFooter?: React.ReactNode;
  children: React.ReactNode;
}

interface NavItem {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'workout', label: 'Workout', icon: Dumbbell },
  { id: 'plates', label: 'Plates', icon: SlidersHorizontal },
  { id: 'progress', label: 'Progress', icon: TrendingUp },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  title,
  headerExtra,
  stickyFooter,
  children,
}) => {
  return (
    <div className="min-h-[100dvh] w-full bg-[var(--bg-outer-desktop)] flex justify-center">
      {/* Centered phone-proportioned app shell (460px max on desktop, 100% on phones) */}
      <div className="relative flex min-h-[100dvh] w-full max-w-[460px] flex-col bg-[var(--bg-canvas)] sm:border-x sm:border-[var(--border-subtle)]">
        {/* Top Header Bar (56px + safe-area top) */}
        <header className="sticky top-0 z-30 safe-top bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-subtle)]">
          <div className="flex h-[56px] items-center justify-between gap-3 px-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <h1 className="text-[21px] font-bold tracking-[-0.015em] text-[var(--text-primary)] truncate">
                {title}
              </h1>
              {headerExtra && <div className="shrink-0">{headerExtra}</div>}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
              }
              title={
                theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
              }
              className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.96] transition-all cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-[19px] w-[19px] text-[var(--accent-primary-text)]" />
              ) : (
                <Moon className="h-[19px] w-[19px] text-[var(--text-primary)]" />
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Main Content */}
        <main
          className={[
            'flex-1 px-4 pt-4',
            stickyFooter ? 'pb-[168px]' : 'pb-[96px]',
          ].join(' ')}
        >
          {children}
        </main>

        {/* Optional Sticky Action Bar (e.g., Finish Workout CTA above bottom tabs) */}
        {stickyFooter && (
          <div className="fixed bottom-[68px] left-1/2 z-30 w-full max-w-[460px] -translate-x-1/2 px-3 pb-2 safe-bottom pointer-events-none">
            <div className="pointer-events-auto">{stickyFooter}</div>
          </div>
        )}

        {/* Persistent 4-Tab Bottom Navigation Bar */}
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 left-1/2 z-30 w-full max-w-[460px] -translate-x-1/2 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] safe-bottom"
        >
          <div className="grid h-[68px] grid-cols-4 px-2">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={[
                    'relative flex flex-col items-center justify-center gap-1 min-h-[52px] rounded-[12px] transition-colors cursor-pointer select-none',
                    isActive
                      ? 'text-[var(--accent-primary-text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]',
                  ].join(' ')}
                >
                  {/* Top active indicator line */}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 h-[2.5px] w-8 rounded-full bg-[var(--accent-primary-fill)]"
                    />
                  )}
                  <span
                    className={[
                      'flex h-[30px] w-[44px] items-center justify-center rounded-full transition-colors',
                      isActive ? 'bg-[var(--accent-primary-soft)]' : 'bg-transparent',
                    ].join(' ')}
                  >
                    <Icon className="h-[20px] w-[20px]" />
                  </span>
                  <span className="text-[11px] font-semibold tracking-[0.02em] leading-none">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
};
