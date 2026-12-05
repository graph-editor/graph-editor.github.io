import { GraphStroke, InkColor, InkMode, InkPoint, InkSizePreset, LaserColor, NoteColor, ThemeMode } from '../types/graph';
import { LIGHT_GRAPH_STATE_PAIRS, LIGHT_PAPER_INK_PALETTE } from './lightTheme';

const VALID_INK_COLORS = new Set<InkColor>([
  'ink',
  'amber',
  'blue',
  'emerald',
  'purple',
  'rose',
  'neutral',
]);

export const INK_COLOR_ORDER: InkColor[] = ['ink', 'blue', 'emerald', 'amber', 'rose', 'purple'];

export const LASER_COLOR_ORDER: LaserColor[] = ['rose', 'cyan', 'amber'];

export function sanitizeInkColor(raw: unknown, fallback: InkColor = 'ink'): InkColor {
  return typeof raw === 'string' && VALID_INK_COLORS.has(raw as InkColor) ? (raw as InkColor) : fallback;
}

export function resolveInkStrokeWidth(mode: InkMode, size: InkSizePreset): number {
  if (mode === 'highlighter') {
    return size === 'sm' ? 14 : size === 'lg' ? 30 : 22;
  }
  return size === 'sm' ? 2.5 : size === 'lg' ? 8 : 4.5;
}

export function resolveInkStrokeColor(color: InkColor, theme: ThemeMode): string {
  const isLight = theme === 'light';
  const isBlack = theme !== 'light' && theme !== 'dark';
  switch (color) {
    case 'ink':
      return isLight ? LIGHT_PAPER_INK_PALETTE.inkPrimary : isBlack ? '#f8fafc' : '#f0eee9';
    case 'blue':
      return isLight ? LIGHT_GRAPH_STATE_PAIRS.primary.stroke : isBlack ? '#38bdf8' : '#60a5fa';
    case 'emerald':
      return isLight ? LIGHT_GRAPH_STATE_PAIRS.visited.stroke : '#34d399';
    case 'amber':
      return isLight ? LIGHT_GRAPH_STATE_PAIRS.frontier.stroke : isBlack ? '#fbbf24' : '#d6ad74';
    case 'rose':
      return isLight ? LIGHT_GRAPH_STATE_PAIRS.critical.stroke : '#fb7185';
    case 'purple':
      return isLight ? LIGHT_GRAPH_STATE_PAIRS.secondary.stroke : '#a78bfa';
    case 'neutral':
    default:
      return isLight ? LIGHT_PAPER_INK_PALETTE.inkSecondary : isBlack ? '#cbd5e1' : '#cfc9bc';
  }
}

export function getInkColorLabel(color: InkColor | NoteColor): string {
  switch (color) {
    case 'ink':
      return 'Adaptive Ink';
    case 'blue':
      return 'Blue';
    case 'emerald':
      return 'Emerald';
    case 'amber':
      return 'Amber';
    case 'rose':
      return 'Rose';
    case 'purple':
      return 'Purple';
    case 'neutral':
      return 'Slate';
  }
}

export function resolveLaserPalette(color: LaserColor): {
  label: string;
  swatch: string;
  halo: string;
  rgb: string;
  core: string;
} {
  switch (color) {
    case 'cyan':
      return {
        label: 'Cyan Laser',
        swatch: '#06b6d4',
        halo: '#22d3ee',
        rgb: '34, 211, 238',
        core: '#ecfeff',
      };
    case 'amber':
      return {
        label: 'Amber Laser',
        swatch: '#f59e0b',
        halo: '#fbbf24',
        rgb: '251, 191, 36',
        core: '#fffbeb',
      };
    case 'rose':
    default:
      return {
        label: 'Red Laser',
        swatch: '#f43f5e',
        halo: '#fb7185',
        rgb: '244, 63, 94',
        core: '#fff1f2',
      };
  }
}

function roundPoint(p: InkPoint): InkPoint {
  return {
    x: Math.round(p.x * 10) / 10,
    y: Math.round(p.y * 10) / 10,
  };
}

function perpendicularDistance(pt: InkPoint, lineStart: InkPoint, lineEnd: InkPoint): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const magSq = dx * dx + dy * dy;
  if (magSq <= 1e-6) {
    return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
  }
  const t = ((pt.x - lineStart.x) * dx + (pt.y - lineStart.y) * dy) / magSq;
  const projX = lineStart.x + t * dx;
  const projY = lineStart.y + t * dy;
  return Math.hypot(pt.x - projX, pt.y - projY);
}

function rdpSimplify(points: InkPoint[], start: number, end: number, epsilon: number, keep: Uint8Array): void {
  let maxDist = 0;
  let splitIdx = -1;
  for (let i = start + 1; i < end; i++) {
    const dist = perpendicularDistance(points[i], points[start], points[end]);
    if (dist > maxDist) {
      maxDist = dist;
      splitIdx = i;
    }
  }
  if (maxDist > epsilon && splitIdx !== -1) {
    keep[splitIdx] = 1;
    rdpSimplify(points, start, splitIdx, epsilon, keep);
    rdpSimplify(points, splitIdx, end, epsilon, keep);
  }
}

/**
 * Ramer-Douglas-Peucker simplification + 0.1px world coordinate quantization.
 * Preserves sharp inflection vertices while cutting redundant high-FPS pointer samples.
 */
export function simplifyInkPoints(points: InkPoint[], epsilon = 0.85): InkPoint[] {
  if (points.length === 0) return [];
  if (points.length <= 2) return points.map(roundPoint);

  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  rdpSimplify(points, 0, points.length - 1, epsilon, keep);

  const result: InkPoint[] = [];
  for (let i = 0; i < points.length; i++) {
    if (keep[i]) {
      result.push(roundPoint(points[i]));
    }
  }
  return result;
}

/**
 * Converts world-space ink samples into a smooth quadratic midpoint SVG path.
 * Uses a tiny epsilon sub-segment for single-tap dots so SVG stroke-linecap="round" renders cleanly everywhere.
 */
export function pointsToSmoothInkPath(points: InkPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.05).toFixed(2)} ${p.y.toFixed(1)}`;
  }
  if (points.length === 2) {
    const [a, b] = points;
    return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }

  const parts: string[] = [`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`];
  for (let i = 1; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    parts.push(`Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`);
  }
  const last = points[points.length - 1];
  parts.push(`L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
  return parts.join(' ');
}

function distSqToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) {
    const dpx = px - ax;
    const dpy = py - ay;
    return dpx * dpx + dpy * dpy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  const dpx = px - cx;
  const dpy = py - cy;
  return dpx * dpx + dpy * dpy;
}

/**
 * Exact segment-vs-circle collision check with AABB fast reject for instant eraser sweeping.
 */
export function doesCircleIntersectStroke(
  cx: number,
  cy: number,
  eraserRadiusWorld: number,
  stroke: GraphStroke
): boolean {
  const pts = stroke.points;
  if (pts.length === 0) return false;
  const hitRadius = eraserRadiusWorld + stroke.width * 0.5;
  const hitRadiusSq = hitRadius * hitRadius;

  let minX = pts[0].x;
  let maxX = pts[0].x;
  let minY = pts[0].y;
  let maxY = pts[0].y;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  if (cx < minX - hitRadius || cx > maxX + hitRadius || cy < minY - hitRadius || cy > maxY + hitRadius) {
    return false;
  }

  if (pts.length === 1) {
    const dx = cx - pts[0].x;
    const dy = cy - pts[0].y;
    return dx * dx + dy * dy <= hitRadiusSq;
  }

  for (let i = 0; i < pts.length - 1; i++) {
    if (distSqToSegment(cx, cy, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= hitRadiusSq) {
      return true;
    }
  }
  return false;
}
