/**
 * Centralized "Paper & Ink Studio" palette and graph-state mappings for the Clean White (light) theme ONLY.
 * Dark ("dark") and Pitch Dark Black ("black") themes remain completely separate and unaffected.
 */

export const LIGHT_PAPER_INK_PALETTE = {
  // UI Surfaces & Chrome
  canvasBg: '#F8F9FA',
  dotGrid: '#CBD5E1',
  surfaceElevated: '#FFFFFF',
  surfaceSecondary: '#F1F5F9',
  surfaceSecondaryHover: '#E2E8F0',
  border: '#E2E8F0',
  borderMuted: '#CBD5E1',
  inkPrimary: '#18181B',
  inkSecondary: '#64748B',
  inkMutedStrong: '#475569',
  inkDisabled: '#94A3B8',

  // Single Primary Interaction Accent (Electric Blue)
  primaryBlue: '#2563EB',
  primaryBlueHover: '#1D4ED8',
  primarySoftBg: '#EFF6FF',
  primarySoftHoverBg: '#DBEAFE',
  primarySoftBorder: '#BFDBFE',

  // Graph Canvas Default & Editing States
  nodeDefaultFill: '#FFFFFF',
  nodeDefaultBorder: '#334155',
  nodeDefaultText: '#18181B',
  edgeDefault: '#64748B',
  edgeHover: '#18181B',
  edgeWeightBg: '#F8F9FA',
  edgeWeightBorder: '#E2E8F0',
  edgeWeightText: '#18181B',

  // Lasso Multi-Select Box
  lassoFill: 'rgba(37, 99, 235, 0.12)',
  lassoSoftStroke: 'rgba(37, 99, 235, 0.35)',
  lassoStroke: '#2563EB',

  // Subtle Desktop Shadow
  subtleShadowCss: '0 1px 3px rgba(15, 23, 42, 0.06)',
} as const;

export interface LightStateColorPair {
  fill: string;
  stroke: string;
  text: string;
}

/**
 * High-legibility 600-level strokes/text paired with 50-level soft node fills on #F8F9FA.
 */
export const LIGHT_GRAPH_STATE_PAIRS = {
  primary: { fill: '#EFF6FF', stroke: '#2563EB', text: '#2563EB' },
  visited: { fill: '#ECFDF5', stroke: '#059669', text: '#059669' },
  frontier: { fill: '#FFFBEB', stroke: '#D97706', text: '#D97706' },
  critical: { fill: '#FEF2F2', stroke: '#DC2626', text: '#DC2626' },
  secondary: { fill: '#F5F3FF', stroke: '#7C3AED', text: '#7C3AED' },
  cluster: { fill: '#F0FDFA', stroke: '#0D9488', text: '#0D9488' },
  neutral: { fill: '#F1F5F9', stroke: '#475569', text: '#18181B' },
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
