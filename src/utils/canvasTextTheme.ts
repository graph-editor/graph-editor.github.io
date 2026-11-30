import { NoteColor } from '../types/graph';

export interface CanvasTextColorSpec {
  id: NoteColor;
  label: string;
  swatch: string;
  darkInk: string;
  lightInk: string;
}

export const CANVAS_TEXT_COLORS: CanvasTextColorSpec[] = [
  { id: 'neutral', label: 'Default', swatch: '#94a3b8', darkInk: '#f8fafc', lightInk: '#0f172a' },
  { id: 'blue', label: 'Blue', swatch: '#3b82f6', darkInk: '#60a5fa', lightInk: '#1d4ed8' },
  { id: 'emerald', label: 'Green', swatch: '#10b981', darkInk: '#34d399', lightInk: '#047857' },
  { id: 'amber', label: 'Amber', swatch: '#f59e0b', darkInk: '#fbbf24', lightInk: '#b45309' },
  { id: 'purple', label: 'Purple', swatch: '#a855f7', darkInk: '#c084fc', lightInk: '#7e22ce' },
  { id: 'rose', label: 'Rose', swatch: '#f43f5e', darkInk: '#fb7185', lightInk: '#be123c' },
];

export const CANVAS_TEXT_SANS_STACK =
  "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
export const CANVAS_TEXT_MONO_STACK =
  "'JetBrains Mono', 'Fira Code', 'Cascadia Code', ui-monospace, monospace";

export function resolveCanvasTextInkColor(color: NoteColor | undefined, isLight: boolean): string {
  const spec = CANVAS_TEXT_COLORS.find(c => c.id === color) ?? CANVAS_TEXT_COLORS[0];
  return isLight ? spec.lightInk : spec.darkInk;
}

export function resolveCanvasTextBackdropColor(isLight: boolean): string {
  return isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(0, 0, 0, 0.80)';
}
