import React, { useMemo, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { Badge } from './components/ui/Badge';
import { AppProvider, useApp } from './context/AppContext';
import { PlateCalculatorScreen } from './features/plates/PlateCalculatorScreen';
import { ProgressScreen } from './features/progress/ProgressScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { WorkoutScreen } from './features/workout/WorkoutScreen';
import type { AppTab } from './types/models';

const TAB_TITLES: Record<AppTab, string> = {
  workout: 'Workout',
  plates: 'Plate Calculator',
  progress: 'Progress',
  settings: 'Settings',
};

const AppContent: React.FC = () => {
  const { settings, toggleTheme, isLoading } = useApp();
  const [activeTab, setActiveTab] = useState<AppTab>('workout');

  const todayLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).format(new Date());
    } catch {
      return '';
    }
  }, []);

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      theme={settings.theme}
      onToggleTheme={() => void toggleTheme()}
      title={TAB_TITLES[activeTab]}
      headerExtra={
        activeTab === 'workout' && todayLabel ? (
          <Badge variant="neutral">{todayLabel}</Badge>
        ) : undefined
      }
    >
      {isLoading ? (
        <div className="space-y-3.5 py-2" aria-busy="true" aria-label="Loading workouts">
          <div className="h-11 w-full rounded-[12px] bg-[var(--bg-surface)] animate-pulse" />
          <div className="h-56 w-full rounded-[16px] bg-[var(--bg-surface)] animate-pulse" />
          <div className="h-56 w-full rounded-[16px] bg-[var(--bg-surface)] animate-pulse" />
        </div>
      ) : (
        <>
          {activeTab === 'workout' && <WorkoutScreen />}
          {activeTab === 'plates' && <PlateCalculatorScreen />}
          {activeTab === 'progress' && <ProgressScreen />}
          {activeTab === 'settings' && <SettingsScreen />}
        </>
      )}
    </AppShell>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
