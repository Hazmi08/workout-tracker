import type { ThemeMode } from '../types/models';

export const THEME_STORAGE_KEY = 'wt_theme';

export function getStoredTheme(): ThemeMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'dark';
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return raw === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');

  // Keep mobile browser address bar color synced with Sleek Dark / Light surface
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', theme === 'dark' ? '#0D0F14' : '#F8FAFC');
  }
}

export function persistAndApplyTheme(theme: ThemeMode): void {
  applyThemeToDocument(theme);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  } catch {
    // Ignore storage write errors in restricted private browsing modes
  }
}
