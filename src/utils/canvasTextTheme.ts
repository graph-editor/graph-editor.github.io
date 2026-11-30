import { NoteColor } from '../types/graph';
import { LIGHT_GRAPH_STATE_PAIRS, LIGHT_PAPER_INK_PALETTE } from './lightTheme';

export interface CanvasTextColorSpec {
  id: NoteColor;
  label: string;
  swatch: string;
  darkInk: string;
  lightInk: string;
}

export const CANVAS_TEXT_COLORS: CanvasTextColorSpec[] = [
  { id: 'neutral', label: 'Default', swatch: LIGHT_PAPER_INK_PALETTE.inkSecondary, darkInk: '#f8fafc', lightInk: LIGHT_PAPER_INK_PALETTE.inkPrimary },
  { id: 'blue', label: 'Blue', swatch: '#3b82f6', darkInk: '#60a5fa', lightInk: LIGHT_GRAPH_STATE_PAIRS.primary.stroke },
  { id: 'emerald', label: 'Green', swatch: '#10b981', darkInk: '#34d399', lightInk: LIGHT_GRAPH_STATE_PAIRS.visited.stroke },
  { id: 'amber', label: 'Amber', swatch: '#f59e0b', darkInk: '#fbbf24', lightInk: LIGHT_GRAPH_STATE_PAIRS.frontier.stroke },
  { id: 'purple', label: 'Purple', swatch: '#a855f7', darkInk: '#c084fc', lightInk: LIGHT_GRAPH_STATE_PAIRS.secondary.stroke },
  { id: 'rose', label: 'Rose', swatch: '#f43f5e', darkInk: '#fb7185', lightInk: LIGHT_GRAPH_STATE_PAIRS.critical.stroke },
];

export const CANVAS_TEXT_SANS_STACK =
  "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
export const CANVAS_TEXT_MONO_STACK =
  "'JetBrains Mono', 'Fira Code', 'Cascadia Code', ui-monospace, monospace";

export function resolveCanvasTextInkColor(color: NoteColor | undefined, isLight: boolean): string {
  const spec = CANVAS_TEXT_COLORS.find(c => c.id === color) ?? CANVAS_TEXT_COLORS[0];
  return isLight ? spec.lightInk : spec.darkInk;
}

export function resolveCanvasTextBackdropColor(isLight: boolean): string {
  return isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(0, 0, 0, 0.80)';
}
