import { ThemeMode } from '../types/graph';
import { LIGHT_PAPER_INK_PALETTE } from './lightTheme';

export interface ThemeMeta {
  id: ThemeMode;
  label: string;
  hex: string;
  desc: string;
  swatchBorder: string;
  isLight: boolean;
  exportBg: string;
  noteFill: string;
  noteStroke: string;
  spotlightBorder: string;
  scrimRgba: string;
  spotlightGlowRgba: string;
}

export const DEFAULT_THEME: ThemeMode = 'dark';

export const THEME_ORDER: readonly ThemeMode[] = [
  'dark',
  'black',
  'matt_black',
  'jet_black',
  'pure_black',
  'onyx',
  'charcoal',
  'light',
] as const;

export const THEME_CONFIGS: Record<ThemeMode, ThemeMeta> = {
  dark: {
    id: 'dark',
    label: 'Dark',
    hex: '#1e1e1d',
    desc: 'Default dark studio',
    swatchBorder: '#57534e',
    isLight: false,
    exportBg: '#1e1e1d',
    noteFill: 'rgba(37, 37, 35, 0.92)',
    noteStroke: '#3f3f39',
    spotlightBorder: '#c79d63',
    scrimRgba: 'rgba(8, 8, 7, 0.68)',
    spotlightGlowRgba: 'rgba(199, 157, 99, 0.28)',
  },
  black: {
    id: 'black',
    label: 'Dark Black',
    hex: '#000000',
    desc: '#000000 OLED dark',
    swatchBorder: '#38bdf8',
    isLight: false,
    exportBg: '#000000',
    noteFill: 'rgba(10, 10, 12, 0.88)',
    noteStroke: '#27272a',
    spotlightBorder: '#38bdf8',
    scrimRgba: 'rgba(0, 0, 0, 0.78)',
    spotlightGlowRgba: 'rgba(56, 189, 248, 0.28)',
  },
  matt_black: {
    id: 'matt_black',
    label: 'Matt Black',
    hex: '#28282B',
    desc: '#28282B matte black',
    swatchBorder: '#52525b',
    isLight: false,
    exportBg: '#28282B',
    noteFill: 'rgba(32, 32, 35, 0.92)',
    noteStroke: '#424248',
    spotlightBorder: '#fbbf24',
    scrimRgba: 'rgba(12, 12, 14, 0.72)',
    spotlightGlowRgba: 'rgba(251, 191, 36, 0.24)',
  },
  jet_black: {
    id: 'jet_black',
    label: 'Jet Black',
    hex: '#343434',
    desc: '#343434 neutral black',
    swatchBorder: '#71717a',
    isLight: false,
    exportBg: '#343434',
    noteFill: 'rgba(42, 42, 42, 0.92)',
    noteStroke: '#4f4f4f',
    spotlightBorder: '#fbbf24',
    scrimRgba: 'rgba(14, 14, 14, 0.72)',
    spotlightGlowRgba: 'rgba(251, 191, 36, 0.24)',
  },
  pure_black: {
    id: 'pure_black',
    label: 'Black',
    hex: '#000000',
    desc: '#000000 monochrome',
    swatchBorder: '#ffffff',
    isLight: false,
    exportBg: '#000000',
    noteFill: 'rgba(12, 12, 12, 0.92)',
    noteStroke: '#2a2a2a',
    spotlightBorder: '#fbbf24',
    scrimRgba: 'rgba(0, 0, 0, 0.8)',
    spotlightGlowRgba: 'rgba(251, 191, 36, 0.24)',
  },
  onyx: {
    id: 'onyx',
    label: 'Onyx',
    hex: '#353935',
    desc: '#353935 onyx black',
    swatchBorder: '#6b726b',
    isLight: false,
    exportBg: '#353935',
    noteFill: 'rgba(43, 47, 43, 0.92)',
    noteStroke: '#525852',
    spotlightBorder: '#fbbf24',
    scrimRgba: 'rgba(14, 16, 14, 0.72)',
    spotlightGlowRgba: 'rgba(251, 191, 36, 0.24)',
  },
  charcoal: {
    id: 'charcoal',
    label: 'Charcoal',
    hex: '#36454F',
    desc: '#36454F charcoal slate',
    swatchBorder: '#64748b',
    isLight: false,
    exportBg: '#36454F',
    noteFill: 'rgba(44, 57, 66, 0.92)',
    noteStroke: '#526675',
    spotlightBorder: '#fbbf24',
    scrimRgba: 'rgba(15, 20, 24, 0.72)',
    spotlightGlowRgba: 'rgba(251, 191, 36, 0.24)',
  },
  light: {
    id: 'light',
    label: 'White',
    hex: '#f2f2f2',
    desc: '#f2f2f2 white theme',
    swatchBorder: '#a1a1aa',
    isLight: true,
    exportBg: '#f2f2f2',
    noteFill: 'rgba(242, 242, 242, 0.96)',
    noteStroke: LIGHT_PAPER_INK_PALETTE.border,
    spotlightBorder: '#2563eb',
    scrimRgba: 'rgba(15, 23, 42, 0.52)',
    spotlightGlowRgba: 'rgba(37, 99, 235, 0.25)',
  },
};

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && value in THEME_CONFIGS;
}

export function getThemeMeta(theme: ThemeMode): ThemeMeta {
  return THEME_CONFIGS[theme] ?? THEME_CONFIGS[DEFAULT_THEME];
}

export function getNextThemeMode(current: ThemeMode): ThemeMode {
  const idx = THEME_ORDER.indexOf(current);
  if (idx === -1) return DEFAULT_THEME;
  return THEME_ORDER[(idx + 1) % THEME_ORDER.length];
}
