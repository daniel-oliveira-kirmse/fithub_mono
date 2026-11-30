import type React from 'react';

export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'fithub_mono_theme_v1';

export const THEME_CSS_VARS: Record<ThemeMode, Record<string, string>> = {
  dark: {
    '--background': '#000000',
    '--foreground': '#ffffff',
    '--color-black': '#000000',
    '--color-white': '#ffffff',
    '--color-zinc-950': '#09090b',
    '--color-zinc-900': '#18181b',
    '--color-zinc-800': '#27272a',
    '--color-zinc-700': '#3f3f46',
    '--color-zinc-600': '#52525b',
    '--color-zinc-500': '#71717a',
    '--color-zinc-400': '#a1a1aa',
    '--color-zinc-300': '#d4d4d8',
    '--color-zinc-200': '#e4e4e7',
  },
  light: {
    '--background': '#ffffff',
    '--foreground': '#09090b',
    '--color-black': '#ffffff',
    '--color-white': '#09090b',
    '--color-zinc-950': '#fafafa',
    '--color-zinc-900': '#f4f4f5',
    '--color-zinc-800': '#e4e4e7',
    '--color-zinc-700': '#d4d4d8',
    '--color-zinc-600': '#a1a1aa',
    '--color-zinc-500': '#71717a',
    '--color-zinc-400': '#52525b',
    '--color-zinc-300': '#3f3f46',
    '--color-zinc-200': '#27272a',
  },
};

export function readStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyDocumentTheme(next: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('dark', 'light');
  root.classList.add(next);
  root.setAttribute('data-theme', next);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignora bloqueio de storage privado
  }
}

export function getThemeStyle(theme: ThemeMode): React.CSSProperties {
  return THEME_CSS_VARS[theme] as React.CSSProperties;
}
