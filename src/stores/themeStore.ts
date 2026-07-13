import { create } from 'zustand';
import { themes, type ThemeColors } from '../lib/themes';

interface ThemeState {
  themeIndex: number;
  theme: ThemeColors;
  setTheme: (index: number) => void;
}

function applyTheme(theme: ThemeColors) {
  const root = document.documentElement;
  root.style.setProperty('--color-primary', theme.primary);
  root.style.setProperty('--color-primary-light', theme.primaryLight);
  root.style.setProperty('--color-bg', theme.bg);
  root.style.setProperty('--color-surface', theme.surface);
  root.style.setProperty('--color-surface-hover', theme.surfaceHover);
  root.style.setProperty('--color-border', theme.border);
  root.style.setProperty('--color-text', theme.text);
  root.style.setProperty('--color-text-muted', theme.textMuted);
  root.style.setProperty('--color-ring-bg', theme.ringBg);
  root.style.setProperty('--color-shadow', theme.shadow);
  root.style.setProperty('--color-surface-rgb', hexToRgb(theme.surface));
  document.body.style.backgroundColor = theme.bg;
}

function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r},${g},${b}`;
}

const savedIndex = Number(localStorage.getItem('themeIndex') || 0);
const initial = themes[savedIndex] || themes[0];
if (typeof document !== 'undefined') applyTheme(initial);

export const useThemeStore = create<ThemeState>((set) => ({
  themeIndex: savedIndex,
  theme: initial,
  setTheme: (index) => {
    const theme = themes[index];
    applyTheme(theme);
    localStorage.setItem('themeIndex', String(index));
    set({ themeIndex: index, theme });
  },
}));
