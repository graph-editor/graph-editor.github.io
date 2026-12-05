/**
 * Centralized #f2f2f2 "Paper & Ink Studio" palette and graph-state mappings for the White (light) theme ONLY.
 * Dark and Black themes remain completely separate and unaffected.
 */

export const LIGHT_PAPER_INK_PALETTE = {
  // UI Surfaces & Chrome calibrated around #f2f2f2
  canvasBg: '#f2f2f2',
  dotGrid: '#c4c4c9',
  surfaceElevated: '#f2f2f2',
  surfaceSecondary: '#e6e6e8',
  surfaceSecondaryHover: '#dcdce0',
  border: '#cfcfd4',
  borderMuted: '#dedee2',
  inkPrimary: '#000000',
  inkSecondary: '#27272a',
  inkMutedStrong: '#18181b',
  inkDisabled: '#52525b',

  // Single Primary Interaction Accent (Cobalt Blue for high contrast on #f2f2f2)
  primaryBlue: '#1D4ED8',
  primaryBlueHover: '#1E40AF',
  primarySoftBg: '#dbeafe',
  primarySoftHoverBg: '#bfdbfe',
  primarySoftBorder: '#60a5fa',

  // Graph Canvas Default & Editing States
  nodeDefaultFill: '#ffffff',
  nodeDefaultBorder: '#18181b',
  nodeDefaultText: '#000000',
  edgeDefault: '#27272a',
  edgeHover: '#000000',
  edgeWeightBg: '#f2f2f2',
  edgeWeightBorder: '#cfcfd4',
  edgeWeightText: '#000000',

  // Lasso Multi-Select Box
  lassoFill: 'rgba(29, 78, 216, 0.14)',
  lassoSoftStroke: 'rgba(29, 78, 216, 0.4)',
  lassoStroke: '#1D4ED8',

  // Subtle Desktop Shadow
  subtleShadowCss: '0 1px 3px rgba(15, 23, 42, 0.08)',
} as const;

export interface LightStateColorPair {
  fill: string;
  stroke: string;
  text: string;
}

/**
 * High-contrast 700/800-level strokes paired with soft pastel fills calibrated for #f2f2f2.
 */
export const LIGHT_GRAPH_STATE_PAIRS = {
  primary: { fill: '#dbeafe', stroke: '#1D4ED8', text: '#1e3a8a' },
  visited: { fill: '#d1fae5', stroke: '#047857', text: '#064e3b' },
  frontier: { fill: '#fef3c7', stroke: '#B45309', text: '#78350F' },
  critical: { fill: '#fee2e2', stroke: '#B91C1C', text: '#7F1D1D' },
  secondary: { fill: '#ede9fe', stroke: '#6D28D9', text: '#4C1D95' },
  cluster: { fill: '#ccfbf1', stroke: '#0F766E', text: '#134E4A' },
  neutral: { fill: '#e6e6e8', stroke: '#27272a', text: '#000000' },
} as const satisfies Record<string, LightStateColorPair>;

const RAW_HEX_TO_LIGHT_STATE: Record<string, LightStateColorPair> = {
  '#2563eb': LIGHT_GRAPH_STATE_PAIRS.primary,
  '#3b82f6': LIGHT_GRAPH_STATE_PAIRS.primary,
  '#60a5fa': LIGHT_GRAPH_STATE_PAIRS.primary,

  '#10b981': LIGHT_GRAPH_STATE_PAIRS.visited,
  '#059669': LIGHT_GRAPH_STATE_PAIRS.visited,
  '#34d399': LIGHT_GRAPH_STATE_PAIRS.visited,
  '#84cc16': LIGHT_GRAPH_STATE_PAIRS.visited,

  '#f59e0b': LIGHT_GRAPH_STATE_PAIRS.frontier,
  '#d97706': LIGHT_GRAPH_STATE_PAIRS.frontier,
  '#c79d63': LIGHT_GRAPH_STATE_PAIRS.frontier,
  '#fbbf24': LIGHT_GRAPH_STATE_PAIRS.frontier,

  '#ef4444': LIGHT_GRAPH_STATE_PAIRS.critical,
  '#dc2626': LIGHT_GRAPH_STATE_PAIRS.critical,
  '#f43f5e': LIGHT_GRAPH_STATE_PAIRS.critical,
  '#e11d48': LIGHT_GRAPH_STATE_PAIRS.critical,

  '#8b5cf6': LIGHT_GRAPH_STATE_PAIRS.secondary,
  '#7c3aed': LIGHT_GRAPH_STATE_PAIRS.secondary,
  '#ec4899': LIGHT_GRAPH_STATE_PAIRS.secondary,
  '#a855f7': LIGHT_GRAPH_STATE_PAIRS.secondary,

  '#06b6d4': LIGHT_GRAPH_STATE_PAIRS.cluster,
  '#0d9488': LIGHT_GRAPH_STATE_PAIRS.cluster,

  '#475569': LIGHT_GRAPH_STATE_PAIRS.neutral,
  '#64748b': LIGHT_GRAPH_STATE_PAIRS.neutral,

  '#f0eee9': {
    fill: LIGHT_PAPER_INK_PALETTE.nodeDefaultFill,
    stroke: LIGHT_PAPER_INK_PALETTE.nodeDefaultBorder,
    text: LIGHT_PAPER_INK_PALETTE.nodeDefaultText,
  },
};

/**
 * Maps algorithm or palette node colors to crisp pastel Paper & Ink fill/stroke/text triplets
 * in light mode so states stay vibrant yet readable against #F8F9FA.
 */
export function resolveLightNodeStatePair(rawColor: string | undefined): LightStateColorPair | null {
  if (!rawColor) return null;
  return RAW_HEX_TO_LIGHT_STATE[rawColor.trim().toLowerCase()] ?? null;
}

/**
 * Maps algorithm edge highlight colors to high-contrast 600-level ink strokes in light mode.
 */
export function resolveLightEdgeStroke(rawColor: string): string {
  const mapped = RAW_HEX_TO_LIGHT_STATE[rawColor.trim().toLowerCase()];
  return mapped ? mapped.stroke : rawColor;
}

export const LIGHT_ARROWHEAD_HEXES: readonly string[] = [
  LIGHT_PAPER_INK_PALETTE.edgeDefault,
  LIGHT_PAPER_INK_PALETTE.edgeHover,
  LIGHT_GRAPH_STATE_PAIRS.primary.stroke.toLowerCase(),
  LIGHT_GRAPH_STATE_PAIRS.visited.stroke.toLowerCase(),
  LIGHT_GRAPH_STATE_PAIRS.frontier.stroke.toLowerCase(),
  LIGHT_GRAPH_STATE_PAIRS.critical.stroke.toLowerCase(),
  LIGHT_GRAPH_STATE_PAIRS.secondary.stroke.toLowerCase(),
  LIGHT_GRAPH_STATE_PAIRS.cluster.stroke.toLowerCase(),
];
