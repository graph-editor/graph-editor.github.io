/**
 * Centralized low-brightness matte "Paper & Ink Studio" palette and graph-state mappings for the Light theme ONLY.
 * Dark ("dark") and Pitch Dark Black ("black") themes remain completely separate and unaffected.
 */

export const LIGHT_PAPER_INK_PALETTE = {
  // UI Surfaces & Chrome (Calm dimmed dusk-paper tones cutting ~50% luminance vs pure white)
  canvasBg: '#B8BEC7',
  dotGrid: '#9199A6',
  surfaceElevated: '#C5CBD3',
  surfaceSecondary: '#AAB1BC',
  surfaceSecondaryHover: '#9DA5B1',
  border: '#8E97A4',
  borderMuted: '#828B99',
  inkPrimary: '#111318',
  inkSecondary: '#2D3644',
  inkMutedStrong: '#1F2633',
  inkDisabled: '#4B5563',

  // Single Primary Interaction Accent (Deep Cobalt Blue for >4.5:1 AA contrast on dimmed light surfaces)
  primaryBlue: '#1D4ED8',
  primaryBlueHover: '#1E40AF',
  primarySoftBg: '#9DBDF0',
  primarySoftHoverBg: '#8EB2EC',
  primarySoftBorder: '#5E8FE0',

  // Graph Canvas Default & Editing States
  nodeDefaultFill: '#D1D6DD',
  nodeDefaultBorder: '#18181B',
  nodeDefaultText: '#111318',
  edgeDefault: '#2D3644',
  edgeHover: '#111318',
  edgeWeightBg: '#B8BEC7',
  edgeWeightBorder: '#8E97A4',
  edgeWeightText: '#111318',

  // Lasso Multi-Select Box
  lassoFill: 'rgba(29, 78, 216, 0.16)',
  lassoSoftStroke: 'rgba(29, 78, 216, 0.45)',
  lassoStroke: '#1D4ED8',

  // Subtle Desktop Shadow
  subtleShadowCss: '0 1px 3px rgba(15, 23, 42, 0.12)',
} as const;

export interface LightStateColorPair {
  fill: string;
  stroke: string;
  text: string;
}

/**
 * Rich 700/800-level strokes/text paired with dimmed matte fills calibrated for #B8BEC7.
 */
export const LIGHT_GRAPH_STATE_PAIRS = {
  primary: { fill: '#9DBDF0', stroke: '#1D4ED8', text: '#172554' },
  visited: { fill: '#8CD3B0', stroke: '#047857', text: '#064E3B' },
  frontier: { fill: '#DFBE74', stroke: '#B45309', text: '#78350F' },
  critical: { fill: '#E39D9D', stroke: '#B91C1C', text: '#7F1D1D' },
  secondary: { fill: '#BEB0EC', stroke: '#6D28D9', text: '#4C1D95' },
  cluster: { fill: '#8BD1C7', stroke: '#0F766E', text: '#134E4A' },
  neutral: { fill: '#AAB1BC', stroke: '#2D3644', text: '#111318' },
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
