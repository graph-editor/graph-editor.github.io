import React, { useRef, useState, useEffect, useMemo, useCallback, useImperativeHandle, forwardRef, lazy, Suspense } from 'react';
import {
  GraphData,
  GraphNode,
  GraphEdge,
  GraphSettings,
  AlgorithmStep,
  GraphNote,
  GraphTextItem,
  CanvasTool,
  GraphStroke,
  InkColor,
  InkMode,
  InkPoint,
  InkSizePreset,
  LaserColor,
  ThemeMode,
} from '../types/graph';
import { applyForceLayoutStep } from '../utils/layout';
import { CP_PALETTE, DEFAULT_NODE_COLOR } from '../utils/parser';
import {
  doesCircleIntersectStroke,
  pointsToSmoothInkPath,
  resolveInkStrokeColor,
  resolveInkStrokeWidth,
  resolveLaserPalette,
  simplifyInkPoints,
} from '../utils/ink';
import {
  LIGHT_ARROWHEAD_HEXES,
  LIGHT_GRAPH_STATE_PAIRS,
  LIGHT_PAPER_INK_PALETTE,
  resolveLightEdgeStroke,
  resolveLightNodeStatePair,
} from '../utils/lightTheme';

const CanvasNoteCard = lazy(() => import('./CanvasNoteCard').then(m => ({ default: m.CanvasNoteCard })));
const CanvasTextItem = lazy(() => import('./CanvasTextItem').then(m => ({ default: m.CanvasTextItem })));

// ---------------------------------------------------------------------
// Geometry helpers for Lasso polygon testing & edge intersection
// ---------------------------------------------------------------------
function isPointInPolygon(point: { x: number; y: number }, vs: { x: number; y: number }[]): boolean {
  if (vs.length < 3) return false;
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const xi = vs[i].x, yi = vs[i].y;
    const xj = vs[j].x, yj = vs[j].y;
    const intersect = ((yi > point.y) !== (yj > point.y))
        && (point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(p: { x: number; y: number }, v: { x: number; y: number }, w: { x: number; y: number }) {
  const l2 = (v.x - w.x) * (v.x - w.x) + (v.y - w.y) * (v.y - w.y);
  if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (v.x + t * (w.x - v.x)), p.y - (v.y + t * (w.y - v.y)));
}

function isPointOrCircleInPolygon(node: { x: number; y: number }, r: number, vs: { x: number; y: number }[]): boolean {
  if (isPointInPolygon(node, vs)) return true;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    if (distToSegment(node, vs[j], vs[i]) <= r) return true;
  }
  return false;
}

function segmentsIntersect(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
  d: { x: number; y: number }
): boolean {
  const ccw = (p1: { x: number; y: number }, p2: { x: number; y: number }, p3: { x: number; y: number }) =>
    (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

function doesEdgeIntersectPolygon(u: { x: number; y: number }, v: { x: number; y: number }, vs: { x: number; y: number }[]): boolean {
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    if (segmentsIntersect(u, v, vs[j], vs[i])) return true;
  }
  return false;
}

interface WorldRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function doesStrokeIntersectPolygon(stroke: GraphStroke, vs: { x: number; y: number }[]): boolean {
  const pts = stroke.points;
  if (pts.length === 0 || vs.length < 3) return false;

  const hitPad = Math.max(4, stroke.width * 0.5);
  let pMinX = Infinity, pMaxX = -Infinity, pMinY = Infinity, pMaxY = -Infinity;
  for (let i = 0; i < vs.length; i++) {
    if (vs[i].x < pMinX) pMinX = vs[i].x;
    if (vs[i].x > pMaxX) pMaxX = vs[i].x;
    if (vs[i].y < pMinY) pMinY = vs[i].y;
    if (vs[i].y > pMaxY) pMaxY = vs[i].y;
  }

  let sMinX = pts[0].x, sMaxX = pts[0].x, sMinY = pts[0].y, sMaxY = pts[0].y;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.x < sMinX) sMinX = p.x;
    if (p.x > sMaxX) sMaxX = p.x;
    if (p.y < sMinY) sMinY = p.y;
    if (p.y > sMaxY) sMaxY = p.y;
  }

  if (
    sMaxX + hitPad < pMinX ||
    sMinX - hitPad > pMaxX ||
    sMaxY + hitPad < pMinY ||
    sMinY - hitPad > pMaxY
  ) {
    return false;
  }

  for (let i = 0; i < pts.length; i++) {
    if (isPointOrCircleInPolygon(pts[i], hitPad, vs)) return true;
  }

  for (let i = 0; i < pts.length - 1; i++) {
    if (doesEdgeIntersectPolygon(pts[i], pts[i + 1], vs)) return true;
  }

  return false;
}

function doesRectIntersectPolygon(rect: WorldRect, vs: { x: number; y: number }[]): boolean {
  if (vs.length < 3) return false;
  const x1 = rect.x;
  const y1 = rect.y;
  const x2 = rect.x + rect.w;
  const y2 = rect.y + rect.h;

  const testPoints = [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
    { x: (x1 + x2) * 0.5, y: (y1 + y2) * 0.5 },
  ];
  for (let i = 0; i < testPoints.length; i++) {
    if (isPointInPolygon(testPoints[i], vs)) return true;
  }

  for (let i = 0; i < vs.length; i++) {
    const v = vs[i];
    if (v.x >= x1 && v.x <= x2 && v.y >= y1 && v.y <= y2) return true;
  }

  const corners = [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ];
  for (let i = 0; i < 4; i++) {
    if (doesEdgeIntersectPolygon(corners[i], corners[(i + 1) % 4], vs)) return true;
  }

  return false;
}

function getFallbackNoteRect(note: GraphNote): WorldRect {
  const w = note.width ?? 236;
  const estimatedLines = Math.max(2, note.text ? note.text.split('\n').length : 2);
  const linePx = (note.fontSize ?? 13) * 1.65;
  const h = note.isMinimized ? 34 : (note.height ?? Math.min(380, Math.max(115, 42 + estimatedLines * linePx)));
  return { x: note.x, y: note.y, w, h };
}

function getFallbackTextRect(item: GraphTextItem): WorldRect {
  const fontSize = item.fontSize ?? 16;
  const lines = (item.text || '').split('\n');
  const maxLen = Math.max(8, ...lines.map(l => l.length));
  const w = item.width ?? Math.min(420, Math.max(96, maxLen * fontSize * 0.62 + 24));
  const h = Math.max(fontSize * 1.35 + 14, lines.length * fontSize * 1.35 + 12);
  return { x: item.x, y: item.y, w, h };
}

function measureDomWorldSize(
  containerEl: HTMLElement | null,
  attrName: 'canvasNoteRoot' | 'canvasTextRoot',
  id: string,
  scale: number
): { w: number; h: number } | null {
  if (!containerEl) return null;
  const selector = attrName === 'canvasNoteRoot' ? '[data-canvas-note-root]' : '[data-canvas-text-root]';
  const els = containerEl.querySelectorAll<HTMLElement>(selector);
  for (let i = 0; i < els.length; i++) {
    if (els[i].dataset[attrName] === id) {
      const r = els[i].getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        const s = scale || 1;
        return { w: r.width / s, h: r.height / s };
      }
      break;
    }
  }
  return null;
}

interface LabelBox {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

function getBoxesOverlapArea(a: LabelBox, b: LabelBox, pad = 6): number {
  const overlapX =
    Math.min(a.cx + a.w / 2 + pad, b.cx + b.w / 2 + pad) -
    Math.max(a.cx - a.w / 2 - pad, b.cx - b.w / 2 - pad);
  if (overlapX <= 0) return 0;
  const overlapY =
    Math.min(a.cy + a.h / 2 + pad, b.cy + b.h / 2 + pad) -
    Math.max(a.cy - a.h / 2 - pad, b.cy - b.h / 2 - pad);
  return overlapY > 0 ? overlapX * overlapY : 0;
}

function doesCircleOverlapBox(cx: number, cy: number, r: number, box: LabelBox): boolean {
  const closestX = Math.max(box.cx - box.w / 2, Math.min(cx, box.cx + box.w / 2));
  const closestY = Math.max(box.cy - box.h / 2, Math.min(cy, box.cy + box.h / 2));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

function normalizeAngleRad(rad: number): number {
  let a = rad % (2 * Math.PI);
  if (a <= -Math.PI) a += 2 * Math.PI;
  if (a > Math.PI) a -= 2 * Math.PI;
  return a;
}

interface NodePortEntry {
  key: string;
  baseAngle: number;
  isArrow: boolean;
}

/**
 * Spreads crowded incident edge ports around a node's circumference so incoming arrowheads
 * and outgoing tails attach cleanly aside each other without colliding at the node perimeter.
 */
function distributeNodePorts(entries: NodePortEntry[]): Map<string, number> {
  const result = new Map<string, number>();
  const k = entries.length;
  if (k === 0) return result;
  if (k === 1) {
    result.set(entries[0].key, entries[0].baseAngle);
    return result;
  }

  const sorted = [...entries]
    .map(e => ({ ...e, norm: normalizeAngleRad(e.baseAngle) }))
    .sort((a, b) => (a.norm !== b.norm ? a.norm - b.norm : a.key.localeCompare(b.key)));

  const MAX_TOTAL_SPAN = Math.PI * 1.88;
  const rawGaps: number[] = [];
  let sumIdeal = 0;
  for (let i = 0; i < k; i++) {
    const next = sorted[(i + 1) % k];
    const gap = sorted[i].isArrow || next.isArrow ? 0.48 : 0.36;
    rawGaps.push(gap);
    sumIdeal += gap;
  }

  const scale = sumIdeal > MAX_TOTAL_SPAN ? MAX_TOTAL_SPAN / sumIdeal : 1;
  const targetGaps = rawGaps.map(g => g * scale);

  // If the full circle is saturated by high degree, distribute monotonically around circular mean
  if (sumIdeal > MAX_TOTAL_SPAN) {
    let sinSum = 0;
    let cosSum = 0;
    sorted.forEach(s => {
      sinSum += Math.sin(s.norm);
      cosSum += Math.cos(s.norm);
    });
    const meanCircle = Math.atan2(sinSum, cosSum);
    let cursor = meanCircle - (MAX_TOTAL_SPAN - targetGaps[k - 1]) / 2;
    for (let i = 0; i < k; i++) {
      result.set(sorted[i].key, cursor);
      cursor += targetGaps[i];
    }
    return result;
  }

  // Cut the circle at the largest empty angular gap so clusters don't wrap across the cut
  let bestCutIdx = 0;
  let maxEmptyGap = -1;
  for (let i = 0; i < k; i++) {
    const curr = sorted[i].norm;
    const next = i + 1 < k ? sorted[i + 1].norm : sorted[0].norm + 2 * Math.PI;
    const empty = next - curr;
    if (empty > maxEmptyGap) {
      maxEmptyGap = empty;
      bestCutIdx = (i + 1) % k;
    }
  }

  const ordered: { key: string; ang: number; gapAfter: number }[] = [];
  for (let offset = 0; offset < k; offset++) {
    const idx = (bestCutIdx + offset) % k;
    let ang = sorted[idx].norm;
    if (offset > 0) {
      while (ang < ordered[offset - 1].ang) ang += 2 * Math.PI;
    }
    ordered.push({ key: sorted[idx].key, ang, gapAfter: targetGaps[idx] });
  }

  // Group colliding adjacent ports into symmetric centered fans
  interface Cluster {
    start: number;
    end: number;
    angles: number[];
  }

  const buildCluster = (start: number, end: number): Cluster => {
    let totalSpan = 0;
    for (let i = start; i < end; i++) {
      totalSpan += ordered[i].gapAfter;
    }
    let sumOrig = 0;
    for (let i = start; i <= end; i++) {
      sumOrig += ordered[i].ang;
    }
    const meanOrig = sumOrig / (end - start + 1);
    const angles: number[] = [];
    let cur = meanOrig - totalSpan / 2;
    for (let i = start; i <= end; i++) {
      angles.push(cur);
      cur += ordered[i].gapAfter;
    }
    return { start, end, angles };
  };

  const clusters: Cluster[] = ordered.map((_, i) => buildCluster(i, i));

  let changed = true;
  while (changed && clusters.length > 1) {
    changed = false;
    for (let c = 0; c < clusters.length - 1; c++) {
      const left = clusters[c];
      const right = clusters[c + 1];
      const reqGap = ordered[left.end].gapAfter;
      const actualGap = right.angles[0] - left.angles[left.angles.length - 1];
      if (actualGap < reqGap - 1e-4) {
        const merged = buildCluster(left.start, right.end);
        clusters.splice(c, 2, merged);
        changed = true;
        break;
      }
    }
  }

  for (const cl of clusters) {
    for (let idx = cl.start; idx <= cl.end; idx++) {
      result.set(ordered[idx].key, normalizeAngleRad(cl.angles[idx - cl.start]));
    }
  }
  return result;
}

// 2D Convex Hull (Monotone Chain) for selection lasso enclosure
function computeConvexHull(points: { x: number; y: number }[]): { x: number; y: number }[] {
  if (points.length <= 2) return points;
  const sorted = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));

  const cross = (o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: { x: number; y: number }[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: { x: number; y: number }[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

// Contrast calculation to guarantee node labels are crisp & visible across any node background color
function getContrastTextColor(hexColor?: string, isLightMode = false): string {
  if (!hexColor) return isLightMode ? '#0f172a' : '#ffffff';
  let hex = hexColor.replace('#', '');
  if (hex.length === 3) {
    hex = hex.split('').map(c => c + c).join('');
  }
  if (hex.length !== 6) return isLightMode ? '#0f172a' : '#ffffff';
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 150 ? '#0f172a' : '#ffffff';
}

// Robust SVG marker ID generator for high-contrast arrowheads
const getMarkerId = (color: string) => {
  const clean = (color || '#94a3b8').toLowerCase().replace(/[^a-z0-9]/g, '');
  return `arrowhead-${clean}`;
};

// Compute smooth lasso perimeter around any set of selected canvas entities
function computeSelectionLassoPolygon(params: {
  nodes: GraphNode[];
  edges: { u: GraphNode; v: GraphNode }[];
  strokes: GraphStroke[];
  notes: WorldRect[];
  texts: WorldRect[];
  getNodeRadius: (n?: GraphNode) => number;
}): { x: number; y: number }[] {
  const { nodes, edges, strokes, notes, texts, getNodeRadius } = params;
  const samples: { x: number; y: number }[] = [];

  const pushCircleSamples = (cx: number, cy: number, r: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * 2 * Math.PI;
      samples.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) });
    }
  };

  const pushRectSamples = (rect: WorldRect, pad: number) => {
    samples.push(
      { x: rect.x - pad, y: rect.y - pad },
      { x: rect.x + rect.w + pad, y: rect.y - pad },
      { x: rect.x + rect.w + pad, y: rect.y + rect.h + pad },
      { x: rect.x - pad, y: rect.y + rect.h + pad }
    );
  };

  if (
    nodes.length === 1 &&
    strokes.length === 0 &&
    notes.length === 0 &&
    texts.length === 0 &&
    edges.length === 0
  ) {
    const n = nodes[0];
    pushCircleSamples(n.x, n.y, getNodeRadius(n) + 16, 16);
    return samples;
  }

  nodes.forEach(n => {
    pushCircleSamples(n.x, n.y, getNodeRadius(n) + 18, 12);
  });

  strokes.forEach(stroke => {
    const pts = stroke.points;
    if (pts.length === 0) return;
    const pad = Math.max(14, stroke.width * 0.5 + 12);
    const step = pts.length > 48 ? Math.ceil(pts.length / 48) : 1;
    for (let i = 0; i < pts.length; i += step) {
      pushCircleSamples(pts[i].x, pts[i].y, pad, 8);
    }
    if (pts.length > 1) {
      pushCircleSamples(pts[pts.length - 1].x, pts[pts.length - 1].y, pad, 8);
    }
  });

  notes.forEach(rect => pushRectSamples(rect, 12));
  texts.forEach(rect => pushRectSamples(rect, 10));

  edges.forEach(({ u, v }) => {
    pushCircleSamples((u.x + v.x) * 0.5, (u.y + v.y) * 0.5, 16, 8);
  });

  return computeConvexHull(samples);
}

export interface CanvasHandle {
  fitView: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  cancelAction: () => void;
  getVisibleCenter: () => { x: number; y: number };
  getVisibleBounds: () => { minX: number; maxX: number; minY: number; maxY: number; centerX: number; centerY: number };
  ensureNodeVisible: (nodeId: string) => void;
}

interface CanvasPalette {
  bg: string;
  gridDot: string;
  gridRadius: number;
  gridOpacity: number;
  edgeDefault: string;
  edgeHover: string;
  edgeSelect: string;
  badgeFill: string;
  badgeStrokeDefault: string;
  badgeStrokeSelect: string;
  badgeTextDefault: string;
  badgeTextSelect: string;
  annotStroke: string;
  annotText: string;
  nodeDefaultFill: string;
  nodeDefaultStroke: string;
  nodeColoredStroke: string;
  nodeSelectStroke: string;
  nodeDefaultText: string;
  haloAccent: string;
  lassoFill: string;
  lassoSoftStroke: string;
  lassoAccent: string;
  lassoBadgeFill: string;
  lassoBadgeStroke: string;
  lassoDotStroke: string;
  toastClass: string;
}

const CANVAS_THEME_PALETTES: Record<ThemeMode, CanvasPalette> = {
  light: {
    bg: LIGHT_PAPER_INK_PALETTE.canvasBg,
    gridDot: LIGHT_PAPER_INK_PALETTE.dotGrid,
    gridRadius: 1,
    gridOpacity: 0.45,
    edgeDefault: LIGHT_PAPER_INK_PALETTE.edgeDefault,
    edgeHover: LIGHT_PAPER_INK_PALETTE.edgeHover,
    edgeSelect: LIGHT_PAPER_INK_PALETTE.primaryBlue,
    badgeFill: LIGHT_PAPER_INK_PALETTE.edgeWeightBg,
    badgeStrokeDefault: LIGHT_PAPER_INK_PALETTE.edgeWeightBorder,
    badgeStrokeSelect: LIGHT_PAPER_INK_PALETTE.primaryBlue,
    badgeTextDefault: LIGHT_PAPER_INK_PALETTE.edgeWeightText,
    badgeTextSelect: LIGHT_PAPER_INK_PALETTE.primaryBlue,
    annotStroke: LIGHT_PAPER_INK_PALETTE.primaryBlue,
    annotText: LIGHT_PAPER_INK_PALETTE.primaryBlue,
    nodeDefaultFill: LIGHT_PAPER_INK_PALETTE.nodeDefaultFill,
    nodeDefaultStroke: LIGHT_PAPER_INK_PALETTE.nodeDefaultBorder,
    nodeColoredStroke: LIGHT_PAPER_INK_PALETTE.nodeDefaultBorder,
    nodeSelectStroke: LIGHT_PAPER_INK_PALETTE.primaryBlue,
    nodeDefaultText: LIGHT_PAPER_INK_PALETTE.nodeDefaultText,
    haloAccent: LIGHT_PAPER_INK_PALETTE.primaryBlue,
    lassoFill: LIGHT_PAPER_INK_PALETTE.lassoFill,
    lassoSoftStroke: LIGHT_PAPER_INK_PALETTE.lassoSoftStroke,
    lassoAccent: LIGHT_PAPER_INK_PALETTE.lassoStroke,
    lassoBadgeFill: LIGHT_PAPER_INK_PALETTE.primaryBlue,
    lassoBadgeStroke: LIGHT_PAPER_INK_PALETTE.surfaceElevated,
    lassoDotStroke: LIGHT_PAPER_INK_PALETTE.surfaceElevated,
    toastClass: 'bg-[#f2f2f2] text-[#000000] border-[#cfcfd4] shadow-[0_1px_3px_rgba(15,23,42,0.08)]',
  },
  dark: {
    bg: '#1e1e1d',
    gridDot: '#3a3a35',
    gridRadius: 1,
    gridOpacity: 0.65,
    edgeDefault: '#e5e1d8',
    edgeHover: '#c79d63',
    edgeSelect: '#c79d63',
    badgeFill: '#242422',
    badgeStrokeDefault: '#635f54',
    badgeStrokeSelect: '#c79d63',
    badgeTextDefault: '#f0eee9',
    badgeTextSelect: '#d6ad74',
    annotStroke: '#c79d63',
    annotText: '#f0eee9',
    nodeDefaultFill: '#232321',
    nodeDefaultStroke: '#f0eee9',
    nodeColoredStroke: '#1b1b1a',
    nodeSelectStroke: '#c79d63',
    nodeDefaultText: '#f5f2eb',
    haloAccent: '#c79d63',
    lassoFill: 'rgba(199, 157, 99, 0.12)',
    lassoSoftStroke: 'rgba(199, 157, 99, 0.45)',
    lassoAccent: '#c79d63',
    lassoBadgeFill: '#8c6b3d',
    lassoBadgeStroke: '#d8af75',
    lassoDotStroke: '#1e1e1d',
    toastClass: 'bg-[#252523]/95 text-[#f0eee9] border-[#3f3f39] shadow-2xl',
  },
  black: {
    bg: '#000000',
    gridDot: '#262626',
    gridRadius: 1,
    gridOpacity: 0.75,
    edgeDefault: '#94a3b8',
    edgeHover: '#38bdf8',
    edgeSelect: '#38bdf8',
    badgeFill: '#0b0f19',
    badgeStrokeDefault: '#2D3644',
    badgeStrokeSelect: '#38bdf8',
    badgeTextDefault: '#f8fafc',
    badgeTextSelect: '#38bdf8',
    annotStroke: '#38bdf8',
    annotText: '#f8fafc',
    nodeDefaultFill: '#3b82f6',
    nodeDefaultStroke: '#000000',
    nodeColoredStroke: '#000000',
    nodeSelectStroke: '#ffffff',
    nodeDefaultText: '#ffffff',
    haloAccent: '#38bdf8',
    lassoFill: 'rgba(56, 189, 248, 0.14)',
    lassoSoftStroke: 'rgba(56, 189, 248, 0.45)',
    lassoAccent: '#38bdf8',
    lassoBadgeFill: '#0284c7',
    lassoBadgeStroke: '#38bdf8',
    lassoDotStroke: '#000000',
    toastClass: 'bg-neutral-900/95 text-neutral-200 border-neutral-700 shadow-2xl',
  },
  matt_black: {
    bg: '#28282B',
    gridDot: '#424248',
    gridRadius: 1,
    gridOpacity: 0.7,
    edgeDefault: '#e4e4e7',
    edgeHover: '#fbbf24',
    edgeSelect: '#fbbf24',
    badgeFill: '#202023',
    badgeStrokeDefault: '#424248',
    badgeStrokeSelect: '#fbbf24',
    badgeTextDefault: '#ffffff',
    badgeTextSelect: '#fbbf24',
    annotStroke: '#fbbf24',
    annotText: '#ffffff',
    nodeDefaultFill: '#1f1f22',
    nodeDefaultStroke: '#f4f4f5',
    nodeColoredStroke: '#1b1b1e',
    nodeSelectStroke: '#fbbf24',
    nodeDefaultText: '#ffffff',
    haloAccent: '#fbbf24',
    lassoFill: 'rgba(251, 191, 36, 0.14)',
    lassoSoftStroke: 'rgba(251, 191, 36, 0.45)',
    lassoAccent: '#fbbf24',
    lassoBadgeFill: '#b45309',
    lassoBadgeStroke: '#fbbf24',
    lassoDotStroke: '#28282B',
    toastClass: 'bg-[#202023]/95 text-white border-[#424248] shadow-2xl',
  },
  jet_black: {
    bg: '#343434',
    gridDot: '#525252',
    gridRadius: 1,
    gridOpacity: 0.7,
    edgeDefault: '#f4f4f5',
    edgeHover: '#fbbf24',
    edgeSelect: '#fbbf24',
    badgeFill: '#2a2a2a',
    badgeStrokeDefault: '#4f4f4f',
    badgeStrokeSelect: '#fbbf24',
    badgeTextDefault: '#ffffff',
    badgeTextSelect: '#fbbf24',
    annotStroke: '#fbbf24',
    annotText: '#ffffff',
    nodeDefaultFill: '#262626',
    nodeDefaultStroke: '#ffffff',
    nodeColoredStroke: '#222222',
    nodeSelectStroke: '#fbbf24',
    nodeDefaultText: '#ffffff',
    haloAccent: '#fbbf24',
    lassoFill: 'rgba(251, 191, 36, 0.14)',
    lassoSoftStroke: 'rgba(251, 191, 36, 0.45)',
    lassoAccent: '#fbbf24',
    lassoBadgeFill: '#b45309',
    lassoBadgeStroke: '#fbbf24',
    lassoDotStroke: '#343434',
    toastClass: 'bg-[#2a2a2a]/95 text-white border-[#4f4f4f] shadow-2xl',
  },
  pure_black: {
    bg: '#000000',
    gridDot: '#262626',
    gridRadius: 1,
    gridOpacity: 0.75,
    edgeDefault: '#e5e5e5',
    edgeHover: '#fbbf24',
    edgeSelect: '#fbbf24',
    badgeFill: '#0a0a0a',
    badgeStrokeDefault: '#2a2a2a',
    badgeStrokeSelect: '#fbbf24',
    badgeTextDefault: '#ffffff',
    badgeTextSelect: '#fbbf24',
    annotStroke: '#fbbf24',
    annotText: '#ffffff',
    nodeDefaultFill: '#111111',
    nodeDefaultStroke: '#ffffff',
    nodeColoredStroke: '#000000',
    nodeSelectStroke: '#fbbf24',
    nodeDefaultText: '#ffffff',
    haloAccent: '#fbbf24',
    lassoFill: 'rgba(251, 191, 36, 0.14)',
    lassoSoftStroke: 'rgba(251, 191, 36, 0.45)',
    lassoAccent: '#fbbf24',
    lassoBadgeFill: '#b45309',
    lassoBadgeStroke: '#fbbf24',
    lassoDotStroke: '#000000',
    toastClass: 'bg-[#080808]/95 text-white border-[#2a2a2a] shadow-2xl',
  },
  onyx: {
    bg: '#353935',
    gridDot: '#555b55',
    gridRadius: 1,
    gridOpacity: 0.7,
    edgeDefault: '#f0f2f0',
    edgeHover: '#fbbf24',
    edgeSelect: '#fbbf24',
    badgeFill: '#2b2f2b',
    badgeStrokeDefault: '#525852',
    badgeStrokeSelect: '#fbbf24',
    badgeTextDefault: '#ffffff',
    badgeTextSelect: '#fbbf24',
    annotStroke: '#fbbf24',
    annotText: '#ffffff',
    nodeDefaultFill: '#272b27',
    nodeDefaultStroke: '#f5f7f5',
    nodeColoredStroke: '#232723',
    nodeSelectStroke: '#fbbf24',
    nodeDefaultText: '#ffffff',
    haloAccent: '#fbbf24',
    lassoFill: 'rgba(251, 191, 36, 0.14)',
    lassoSoftStroke: 'rgba(251, 191, 36, 0.45)',
    lassoAccent: '#fbbf24',
    lassoBadgeFill: '#b45309',
    lassoBadgeStroke: '#fbbf24',
    lassoDotStroke: '#353935',
    toastClass: 'bg-[#2b2f2b]/95 text-white border-[#525852] shadow-2xl',
  },
  charcoal: {
    bg: '#36454F',
    gridDot: '#526675',
    gridRadius: 1,
    gridOpacity: 0.7,
    edgeDefault: '#f1f5f9',
    edgeHover: '#fbbf24',
    edgeSelect: '#fbbf24',
    badgeFill: '#2c3942',
    badgeStrokeDefault: '#526675',
    badgeStrokeSelect: '#fbbf24',
    badgeTextDefault: '#ffffff',
    badgeTextSelect: '#fbbf24',
    annotStroke: '#fbbf24',
    annotText: '#ffffff',
    nodeDefaultFill: '#243038',
    nodeDefaultStroke: '#ffffff',
    nodeColoredStroke: '#1e293b',
    nodeSelectStroke: '#fbbf24',
    nodeDefaultText: '#ffffff',
    haloAccent: '#fbbf24',
    lassoFill: 'rgba(251, 191, 36, 0.14)',
    lassoSoftStroke: 'rgba(251, 191, 36, 0.45)',
    lassoAccent: '#fbbf24',
    lassoBadgeFill: '#b45309',
    lassoBadgeStroke: '#fbbf24',
    lassoDotStroke: '#36454F',
    toastClass: 'bg-[#2c3942]/95 text-white border-[#526675] shadow-2xl',
  },
};

interface CanvasProps {
  data: GraphData;
  settings: GraphSettings;
  activeTool: CanvasTool;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  selectedNodeIds?: string[];
  selectedEdgeIds?: string[];
  selectedStrokeIds?: string[];
  selectedNoteIds?: string[];
  selectedTextIds?: string[];
  onSelectNode: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
  onBatchSelect?: (
    nodeIds: string[],
    edgeIds: string[],
    strokeIds?: string[],
    noteIds?: string[],
    textIds?: string[]
  ) => void;
  onBatchTransformEntities?: (updates: {
    nodes?: { id: string; x: number; y: number }[];
    strokes?: { id: string; points: InkPoint[] }[];
    notes?: { id: string; x: number; y: number }[];
    texts?: { id: string; x: number; y: number }[];
  }) => void;
  onFinishBatchTransform?: (movedNodeIds: string[]) => void;
  onAddNode: (x: number, y: number) => void;
  onAddEdge: (sourceId: string, targetId: string) => void;
  onUpdateNodePosition: (id: string, x: number, y: number, isFixed?: boolean) => void;
  onUpdateNodePositions?: (updates: { id: string; x: number; y: number }[]) => void;
  onFinishDragNode: (id: string) => void;
  onFinishDragNodes?: (ids: string[]) => void;
  onUpdateGraphData: (newData: GraphData) => void;
  currentStep?: AlgorithmStep;
  isPhysicsActive: boolean;
  isZoomLocked?: boolean;
  isHorizontalPanLocked?: boolean;
  onZoomChange?: (scale: number) => void;
  theme?: ThemeMode;
  activeGraphIndex?: number;
  tabsCount?: number;
  onSelectGraphTab?: (graphIndex: number) => void;
  notes?: GraphNote[];
  newlyAddedNoteId?: string | null;
  onUpdateNote?: (id: string, updates: Partial<GraphNote>) => void;
  onCommitNoteHistory?: () => void;
  onDeleteNote?: (id: string) => void;
  onBringNoteToFront?: (id: string) => void;
  texts?: GraphTextItem[];
  newlyAddedTextId?: string | null;
  selectedTextId?: string | null;
  onSelectText?: (id: string | null) => void;
  onUpdateText?: (id: string, updates: Partial<GraphTextItem>) => void;
  onCommitTextHistory?: () => void;
  onDeleteText?: (id: string) => void;
  onDuplicateText?: (id: string) => void;
  onBringTextToFront?: (id: string) => void;
  strokes?: GraphStroke[];
  penMode?: InkMode;
  penColor?: InkColor;
  penSize?: InkSizePreset;
  laserColor?: LaserColor;
  onAddStroke?: (stroke: GraphStroke) => void;
  onDeleteStrokes?: (ids: string[]) => void;
}

const CANVAS_MONO_FONT = "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace";

export const Canvas = forwardRef<CanvasHandle, CanvasProps>(({
  data,
  settings,
  activeTool,
  selectedNodeId,
  selectedEdgeId,
  selectedNodeIds = [],
  selectedEdgeIds = [],
  selectedStrokeIds = [],
  selectedNoteIds = [],
  selectedTextIds = [],
  onSelectNode,
  onSelectEdge,
  onBatchSelect,
  onBatchTransformEntities,
  onFinishBatchTransform,
  onAddNode,
  onAddEdge,
  onUpdateNodePosition,
  onUpdateNodePositions,
  onFinishDragNode,
  onFinishDragNodes,
  onUpdateGraphData,
  currentStep,
  isPhysicsActive,
  isZoomLocked = false,
  isHorizontalPanLocked = false,
  onZoomChange,
  theme = 'dark',
  activeGraphIndex = 0,
  tabsCount = 1,
  onSelectGraphTab,
  notes = [],
  newlyAddedNoteId = null,
  onUpdateNote,
  onCommitNoteHistory,
  onDeleteNote,
  onBringNoteToFront,
  texts = [],
  newlyAddedTextId = null,
  selectedTextId = null,
  onSelectText,
  onUpdateText,
  onCommitTextHistory,
  onDeleteText,
  onDuplicateText,
  onBringTextToFront,
  strokes = [],
  penMode = 'pen',
  penColor = 'ink',
  penSize = 'md',
  laserColor = 'rose',
  onAddStroke,
  onDeleteStrokes,
}, ref) => {
  const isLight = theme === 'light';
  const canvasPalette = CANVAS_THEME_PALETTES[theme] ?? CANVAS_THEME_PALETTES.dark;
  const isWhiteboardTool = activeTool === 'pen' || activeTool === 'eraser' || activeTool === 'laser';
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const laserCanvasRef = useRef<HTMLCanvasElement>(null);
  const liveInkPathRef = useRef<SVGPathElement>(null);
  const eraserCursorRef = useRef<SVGCircleElement>(null);
  const [a11yStatusMessage, setA11yStatusMessage] = useState('');
  const a11yStatusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announceA11yStatus = useCallback((message: string) => {
    setA11yStatusMessage(message);
    if (a11yStatusTimerRef.current) clearTimeout(a11yStatusTimerRef.current);
    a11yStatusTimerRef.current = setTimeout(() => setA11yStatusMessage(''), 1200);
  }, []);

  // Option 3 rule: scope notes, canvas text, and ink strokes per active tab when multiple tabs exist
  const visibleNotes = useMemo(
    () => (tabsCount > 1 ? notes.filter(n => (n.graphIndex ?? 0) === activeGraphIndex) : notes),
    [notes, tabsCount, activeGraphIndex]
  );

  const visibleTexts = useMemo(
    () => (tabsCount > 1 ? texts.filter(t => (t.graphIndex ?? 0) === activeGraphIndex) : texts),
    [texts, tabsCount, activeGraphIndex]
  );

  const visibleStrokes = useMemo(
    () => (tabsCount > 1 ? strokes.filter(s => (s.graphIndex ?? 0) === activeGraphIndex) : strokes),
    [strokes, tabsCount, activeGraphIndex]
  );

  const activePenWidth = resolveInkStrokeWidth(penMode, penSize);
  const activePenHex = resolveInkStrokeColor(penColor, theme);

  // Whiteboard Pen, Eraser & Ephemeral Laser Engine Refs
  const isDrawingInkRef = useRef(false);
  const activeInkPointsRef = useRef<InkPoint[]>([]);
  const isErasingRef = useRef(false);
  const pendingErasedIdsRef = useRef<Set<string>>(new Set());
  const [pendingErasedIds, setPendingErasedIds] = useState<Set<string>>(() => new Set());

  const isLaseringRef = useRef(false);
  const laserStrokeIdRef = useRef(0);
  const laserTrailRef = useRef<{ x: number; y: number; strokeId: number }[]>([]);
  const laserLastDetachedAtRef = useRef<number | null>(null);
  const laserVanishProgressRef = useRef(0);
  const laserClickPulseRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const laserHoverPosRef = useRef<{ x: number; y: number } | null>(null);
  const laserRafRef = useRef<number | null>(null);
  const lastEraserSweepRef = useRef<{ x: number; y: number } | null>(null);

  const viewTransformRef = useRef({ x: 0, y: 0, scale: 1 });
  const laserColorRef = useRef(laserColor);
  const activeToolRef = useRef(activeTool);
  const visibleStrokesRef = useRef(visibleStrokes);
  const visibleNotesRef = useRef(visibleNotes);
  const visibleTextsRef = useRef(visibleTexts);
  const penModeRef = useRef(penMode);
  const penColorRef = useRef(penColor);
  const activePenWidthRef = useRef(activePenWidth);
  const tabsCountRef = useRef(tabsCount);
  const activeGraphIndexRef = useRef(activeGraphIndex);
  const onAddStrokeRef = useRef(onAddStroke);
  const onDeleteStrokesRef = useRef(onDeleteStrokes);

  laserColorRef.current = laserColor;
  activeToolRef.current = activeTool;
  visibleStrokesRef.current = visibleStrokes;
  visibleNotesRef.current = visibleNotes;
  visibleTextsRef.current = visibleTexts;
  penModeRef.current = penMode;
  penColorRef.current = penColor;
  activePenWidthRef.current = activePenWidth;
  tabsCountRef.current = tabsCount;
  activeGraphIndexRef.current = activeGraphIndex;
  onAddStrokeRef.current = onAddStroke;
  onDeleteStrokesRef.current = onDeleteStrokes;

  // Pan and Zoom
  const [viewTransform, setViewTransform] = useState({ x: 0, y: 0, scale: 1 });
  viewTransformRef.current = viewTransform;
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0 });
  const lastPinchDistRef = useRef<number | null>(null);
  const twoFingerPanMidRef = useRef<{ x: number; y: number } | null>(null);
  const hasAutoFittedRef = useRef(false);

  // Dragging Node state
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const batchDragStartPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const batchStrokeStartPointsRef = useRef<Map<string, InkPoint[]>>(new Map());
  const batchNoteStartPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const batchTextStartPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const clearBatchDragSnapshots = useCallback(() => {
    batchDragStartPositionsRef.current.clear();
    batchStrokeStartPointsRef.current.clear();
    batchNoteStartPositionsRef.current.clear();
    batchTextStartPositionsRef.current.clear();
  }, []);
  const dragNodeStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const nodeClickStartPosRef = useRef<{ x: number; y: number; nodeId: string } | null>(null);
  const touchDragActivatedRef = useRef(false);

  // Connecting Edge state
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);

  // Hover states
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);

  // Lasso Multi-selection states (active only while drawing with pointer down)
  const [activeLassoPoints, setActiveLassoPoints] = useState<{ x: number; y: number }[]>([]);
  const isLassoingRef = useRef(false);
  const activeLassoPointsRef = useRef<{ x: number; y: number }[]>([]);
  const [isLassoSelected, setIsLassoSelected] = useState(false);

  const hasAnyExternalSelection =
    Boolean(selectedNodeId || selectedEdgeId) ||
    selectedNodeIds.length > 0 ||
    selectedEdgeIds.length > 0 ||
    selectedStrokeIds.length > 0 ||
    selectedNoteIds.length > 0 ||
    selectedTextIds.length > 0;

  useEffect(() => {
    if (!hasAnyExternalSelection && isLassoSelected) {
      setIsLassoSelected(false);
    }
  }, [hasAnyExternalSelection, isLassoSelected]);

  // Reset lasso & transient whiteboard tool states cleanly on tool change
  useEffect(() => {
    if (activeTool !== 'lasso') {
      setIsLassoSelected(false);
      setActiveLassoPoints([]);
      isLassoingRef.current = false;
      activeLassoPointsRef.current = [];
    }
    isDrawingInkRef.current = false;
    activeInkPointsRef.current = [];
    if (liveInkPathRef.current) {
      liveInkPathRef.current.setAttribute('d', '');
    }
    isErasingRef.current = false;
    lastEraserSweepRef.current = null;
    if (pendingErasedIdsRef.current.size > 0) {
      pendingErasedIdsRef.current.clear();
      setPendingErasedIds(new Set());
    }
    if (activeTool !== 'eraser' && eraserCursorRef.current) {
      eraserCursorRef.current.setAttribute('opacity', '0');
    }
    if (isLaseringRef.current) {
      isLaseringRef.current = false;
      if (laserTrailRef.current.length > 0) {
        laserLastDetachedAtRef.current = performance.now();
        laserVanishProgressRef.current = 0;
      }
    }
    if (activeTool !== 'laser') {
      laserHoverPosRef.current = null;
    }
  }, [activeTool]);

  const scheduleLaserRender = useCallback(() => {
    if (laserRafRef.current !== null) return;

    const getPointLife = (globalIdx: number, totalPts: number, progress: number) => {
      if (progress <= 0) return 1;
      if (progress >= 1) return 0;
      if (totalPts <= 1) {
        const t = 1 - progress;
        return t * t * (3 - 2 * t);
      }
      const u = globalIdx / (totalPts - 1);
      const vanishEnd = 0.25 + 0.75 * u;
      const vanishStart = Math.max(0, vanishEnd - 0.35);
      const raw = Math.max(0, Math.min(1, 1 - (progress - vanishStart) / Math.max(0.05, vanishEnd - vanishStart)));
      return raw * raw * (3 - 2 * raw);
    };

    const renderFrame = () => {
      const canvas = laserCanvasRef.current;
      if (!canvas) {
        laserRafRef.current = null;
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        laserRafRef.current = null;
        return;
      }

      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const cssW = canvas.width / dpr;
      const cssH = canvas.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const now = performance.now();
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const vanishDelayMs = 3000;
      const pulseLife = 460;

      // Behave 100% as a pen while touching/holding canvas; when detached (no touch),
      // progressively vanish tail-to-head bit by bit across 3 seconds instead of all at once.
      let detachProgress = 0;
      if (!isLaseringRef.current && laserTrailRef.current.length > 0 && laserLastDetachedAtRef.current !== null) {
        const elapsedSinceDetach = Math.max(0, now - laserLastDetachedAtRef.current);
        if (elapsedSinceDetach >= vanishDelayMs) {
          laserTrailRef.current = [];
          laserLastDetachedAtRef.current = null;
          laserVanishProgressRef.current = 0;
          detachProgress = 1;
        } else {
          detachProgress = elapsedSinceDetach / vanishDelayMs;
          laserVanishProgressRef.current = detachProgress;
        }
      }

      if (laserClickPulseRef.current && now - laserClickPulseRef.current.t >= pulseLife) {
        laserClickPulseRef.current = null;
      }

      const vt = viewTransformRef.current;
      const pal = resolveLaserPalette(laserColorRef.current);
      const totalPts = laserTrailRef.current.length;

      // Draw smooth continuous pen-style laser strokes grouped by strokeId
      if (totalPts > 0 && detachProgress < 1) {
        const strokeGroups = new Map<number, { x: number; y: number; life: number }[]>();
        for (let idx = 0; idx < totalPts; idx++) {
          const pt = laserTrailRef.current[idx];
          const life = isLaseringRef.current ? 1 : getPointLife(idx, totalPts, detachProgress);
          let group = strokeGroups.get(pt.strokeId);
          if (!group) {
            group = [];
            strokeGroups.set(pt.strokeId, group);
          }
          group.push({ x: pt.x * vt.scale + vt.x, y: pt.y * vt.scale + vt.y, life });
        }

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        strokeGroups.forEach(pts => {
          const traceStrokeSegmentList = (subPts: { x: number; y: number }[]) => {
            ctx.beginPath();
            ctx.moveTo(subPts[0].x, subPts[0].y);
            if (subPts.length === 2) {
              ctx.lineTo(subPts[1].x, subPts[1].y);
            } else {
              for (let i = 1; i < subPts.length - 1; i++) {
                const midX = (subPts[i].x + subPts[i + 1].x) / 2;
                const midY = (subPts[i].y + subPts[i + 1].y) / 2;
                ctx.quadraticCurveTo(subPts[i].x, subPts[i].y, midX, midY);
              }
              const lastPt = subPts[subPts.length - 1];
              ctx.lineTo(lastPt.x, lastPt.y);
            }
          };

          if (pts.length === 1) {
            const p = pts[0];
            if (p.life <= 0.005) return;
            const rScale = 0.45 + 0.55 * p.life;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 6 * rScale, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${pal.rgb}, ${(0.38 * p.life).toFixed(3)})`;
            ctx.fill();

            ctx.beginPath();
            ctx.arc(p.x, p.y, 2.8 * rScale, 0, Math.PI * 2);
            ctx.fillStyle = pal.swatch;
            ctx.globalAlpha = 0.94 * p.life;
            ctx.fill();

            ctx.beginPath();
            ctx.arc(p.x, p.y, 1.2 * rScale, 0, Math.PI * 2);
            ctx.fillStyle = pal.core;
            ctx.globalAlpha = 0.92 * p.life;
            ctx.fill();
            ctx.globalAlpha = 1;
            return;
          }

          // If all points in this stroke are still completely solid (e.g. while touching/holding),
          // draw one unified multi-layer pen path with zero sub-segment joints.
          if (pts.every(p => p.life >= 0.995)) {
            traceStrokeSegmentList(pts);
            ctx.strokeStyle = `rgba(${pal.rgb}, 0.36)`;
            ctx.lineWidth = 10.5;
            ctx.globalAlpha = 1;
            ctx.stroke();

            traceStrokeSegmentList(pts);
            ctx.strokeStyle = pal.swatch;
            ctx.lineWidth = 4.4;
            ctx.globalAlpha = 0.94;
            ctx.stroke();

            traceStrokeSegmentList(pts);
            ctx.strokeStyle = pal.core;
            ctx.lineWidth = 1.6;
            ctx.globalAlpha = 0.9;
            ctx.stroke();
            ctx.globalAlpha = 1;
            return;
          }

          // Progressive gradual vanish: collect solid head + non-overlapping fading spline pieces
          const solidPts: { x: number; y: number }[] = [];
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            const segLife = p.life;
            if (segLife <= 0.005) continue;

            if (segLife >= 0.995) {
              if (solidPts.length === 0 && i > 0) {
                solidPts.push({ x: (pts[i - 1].x + p.x) / 2, y: (pts[i - 1].y + p.y) / 2 });
              }
              solidPts.push(p);
              continue;
            }

            if (pts.length === 2) {
              if (i === 1) continue;
              const p1 = pts[1];
              const avgLife = Math.min(1, (p.life + p1.life) * 0.5);
              if (avgLife <= 0.005) continue;
              const widthScale = 0.28 + 0.72 * avgLife;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.strokeStyle = `rgba(${pal.rgb}, ${(0.34 * avgLife).toFixed(3)})`;
              ctx.lineWidth = Math.max(1.2, 10.5 * widthScale);
              ctx.globalAlpha = 1;
              ctx.stroke();
              ctx.strokeStyle = pal.swatch;
              ctx.lineWidth = Math.max(0.8, 4.4 * widthScale);
              ctx.globalAlpha = 0.94 * avgLife;
              ctx.stroke();
              ctx.strokeStyle = pal.core;
              ctx.lineWidth = Math.max(0.5, 1.6 * widthScale);
              ctx.globalAlpha = 0.9 * avgLife;
              ctx.stroke();
              ctx.globalAlpha = 1;
              continue;
            }

            const widthScale = 0.28 + 0.72 * segLife;
            ctx.beginPath();
            if (i === 0) {
              ctx.moveTo(p.x, p.y);
              ctx.lineTo((p.x + pts[1].x) / 2, (p.y + pts[1].y) / 2);
            } else if (i === pts.length - 1) {
              ctx.moveTo((pts[i - 1].x + p.x) / 2, (pts[i - 1].y + p.y) / 2);
              ctx.lineTo(p.x, p.y);
            } else {
              const startPt = { x: (pts[i - 1].x + p.x) / 2, y: (pts[i - 1].y + p.y) / 2 };
              const endPt = { x: (p.x + pts[i + 1].x) / 2, y: (p.y + pts[i + 1].y) / 2 };
              ctx.moveTo(startPt.x, startPt.y);
              ctx.quadraticCurveTo(p.x, p.y, endPt.x, endPt.y);
            }
            ctx.lineCap = i === 0 || i === pts.length - 1 ? 'round' : 'butt';
            ctx.strokeStyle = `rgba(${pal.rgb}, ${(0.34 * segLife).toFixed(3)})`;
            ctx.lineWidth = Math.max(1.2, 10.5 * widthScale);
            ctx.globalAlpha = 1;
            ctx.stroke();

            ctx.strokeStyle = pal.swatch;
            ctx.lineWidth = Math.max(0.8, 4.4 * widthScale);
            ctx.globalAlpha = 0.94 * segLife;
            ctx.stroke();

            ctx.strokeStyle = pal.core;
            ctx.lineWidth = Math.max(0.5, 1.6 * widthScale);
            ctx.globalAlpha = 0.9 * segLife;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          ctx.lineCap = 'round';

          if (solidPts.length >= 2) {
            traceStrokeSegmentList(solidPts);
            ctx.strokeStyle = `rgba(${pal.rgb}, 0.36)`;
            ctx.lineWidth = 10.5;
            ctx.globalAlpha = 1;
            ctx.stroke();

            traceStrokeSegmentList(solidPts);
            ctx.strokeStyle = pal.swatch;
            ctx.lineWidth = 4.4;
            ctx.globalAlpha = 0.94;
            ctx.stroke();

            traceStrokeSegmentList(solidPts);
            ctx.strokeStyle = pal.core;
            ctx.lineWidth = 1.6;
            ctx.globalAlpha = 0.9;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        });

        ctx.restore();
      }

      // Expanding pulse ring on tap/click (disabled under reduced motion)
      if (!reducedMotion && laserClickPulseRef.current) {
        const pulse = laserClickPulseRef.current;
        const progress = Math.min(1, (now - pulse.t) / pulseLife);
        const sx = pulse.x * vt.scale + vt.x;
        const sy = pulse.y * vt.scale + vt.y;
        ctx.save();
        ctx.beginPath();
        ctx.arc(sx, sy, 6 + progress * 24, 0, Math.PI * 2);
        ctx.strokeStyle = pal.halo;
        ctx.globalAlpha = (1 - progress) * 0.72;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      // Draw crisp glowing pointer dot when actively beaming or hovering in Laser tool
      const lastTrail =
        isLaseringRef.current && laserTrailRef.current.length > 0
          ? laserTrailRef.current[laserTrailRef.current.length - 1]
          : null;
      const head = lastTrail || (activeToolRef.current === 'laser' ? laserHoverPosRef.current : null);
      if (head) {
        const hx = head.x * vt.scale + vt.x;
        const hy = head.y * vt.scale + vt.y;
        ctx.save();
        ctx.beginPath();
        ctx.arc(hx, hy, isLaseringRef.current || lastTrail ? 10 : 7, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${pal.rgb}, ${isLaseringRef.current || lastTrail ? 0.35 : 0.22})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(hx, hy, isLaseringRef.current || lastTrail ? 4 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = pal.swatch;
        ctx.stroke();
        ctx.restore();
      }

      if (laserTrailRef.current.length > 0 || laserClickPulseRef.current !== null || (activeToolRef.current === 'laser' && laserHoverPosRef.current !== null)) {
        laserRafRef.current = requestAnimationFrame(renderFrame);
      } else {
        laserRafRef.current = null;
      }
    };

    laserRafRef.current = requestAnimationFrame(renderFrame);
  }, []);

  // Size DPR-aware Laser HUD canvas and trigger redraws when viewTransform shifts
  useEffect(() => {
    const container = containerRef.current;
    const canvas = laserCanvasRef.current;
    if (!container || !canvas) return;

    const syncCanvasSize = () => {
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(container.clientWidth));
      const h = Math.max(1, Math.round(container.clientHeight));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        scheduleLaserRender();
      }
    };

    syncCanvasSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncCanvasSize) : null;
    ro?.observe(container);
    return () => {
      ro?.disconnect();
    };
  }, [scheduleLaserRender]);

  useEffect(() => {
    if (laserTrailRef.current.length > 0 || laserClickPulseRef.current || (activeTool === 'laser' && laserHoverPosRef.current)) {
      scheduleLaserRender();
    }
  }, [viewTransform, laserColor, activeTool, scheduleLaserRender]);

  useEffect(() => {
    return () => {
      if (laserRafRef.current !== null) {
        cancelAnimationFrame(laserRafRef.current);
        laserRafRef.current = null;
      }
    };
  }, []);

  const resetWhiteboardInteractions = useCallback(() => {
    isDrawingInkRef.current = false;
    activeInkPointsRef.current = [];
    if (liveInkPathRef.current) {
      liveInkPathRef.current.setAttribute('d', '');
    }
    isErasingRef.current = false;
    lastEraserSweepRef.current = null;
    if (pendingErasedIdsRef.current.size > 0) {
      pendingErasedIdsRef.current.clear();
      setPendingErasedIds(new Set());
    }
    if (eraserCursorRef.current) {
      eraserCursorRef.current.setAttribute('opacity', '0');
    }
    if (isLaseringRef.current) {
      isLaseringRef.current = false;
      if (laserTrailRef.current.length > 0) {
        laserLastDetachedAtRef.current = performance.now();
        laserVanishProgressRef.current = 0;
        scheduleLaserRender();
      }
    }
  }, [scheduleLaserRender]);

  const startInkStroke = useCallback((world: InkPoint) => {
    isDrawingInkRef.current = true;
    activeInkPointsRef.current = [world];
    if (liveInkPathRef.current) {
      liveInkPathRef.current.setAttribute('d', pointsToSmoothInkPath([world]));
    }
  }, []);

  const appendInkPoint = useCallback((world: InkPoint) => {
    const pts = activeInkPointsRef.current;
    if (pts.length === 0) {
      activeInkPointsRef.current = [world];
    } else {
      const last = pts[pts.length - 1];
      const minStep = Math.max(1.2, 2.2 / viewTransformRef.current.scale);
      if (Math.hypot(world.x - last.x, world.y - last.y) < minStep) return;
      pts.push(world);
    }
    if (liveInkPathRef.current) {
      liveInkPathRef.current.setAttribute('d', pointsToSmoothInkPath(pts));
    }
  }, []);

  const finalizeInkStroke = useCallback(() => {
    if (!isDrawingInkRef.current) return;
    isDrawingInkRef.current = false;
    const rawPts = activeInkPointsRef.current;
    activeInkPointsRef.current = [];
    if (liveInkPathRef.current) {
      liveInkPathRef.current.setAttribute('d', '');
    }
    if (rawPts.length === 0) return;

    const epsilon = Math.max(0.45, 0.8 / viewTransformRef.current.scale);
    const simplified = simplifyInkPoints(rawPts, epsilon);
    if (simplified.length === 0) return;

    onAddStrokeRef.current?.({
      id: `ink-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      points: simplified,
      mode: penModeRef.current,
      color: penColorRef.current,
      width: activePenWidthRef.current,
      graphIndex: tabsCountRef.current > 1 ? activeGraphIndexRef.current : 0,
    });
  }, []);

  const updateEraserIndicator = useCallback((world: InkPoint | null) => {
    const el = eraserCursorRef.current;
    if (!el) return;
    if (!world || activeToolRef.current !== 'eraser') {
      el.setAttribute('opacity', '0');
      return;
    }
    const r = Math.max(6, 14 / viewTransformRef.current.scale);
    el.setAttribute('cx', world.x.toFixed(1));
    el.setAttribute('cy', world.y.toFixed(1));
    el.setAttribute('r', r.toFixed(1));
    el.setAttribute('opacity', isErasingRef.current ? '0.95' : '0.6');
  }, []);

  const sweepEraserAt = useCallback((world: InkPoint) => {
    updateEraserIndicator(world);
    const radius = Math.max(6, 14 / viewTransformRef.current.scale);
    const prev = lastEraserSweepRef.current || world;
    const dist = Math.hypot(world.x - prev.x, world.y - prev.y);
    const steps = Math.max(1, Math.ceil(dist / Math.max(3, radius * 0.6)));
    lastEraserSweepRef.current = world;

    let added = false;
    for (let s = 0; s <= steps; s++) {
      const t = steps === 0 ? 1 : s / steps;
      const sx = prev.x + (world.x - prev.x) * t;
      const sy = prev.y + (world.y - prev.y) * t;
      for (const stroke of visibleStrokesRef.current) {
        if (pendingErasedIdsRef.current.has(stroke.id)) continue;
        if (doesCircleIntersectStroke(sx, sy, radius, stroke)) {
          pendingErasedIdsRef.current.add(stroke.id);
          added = true;
        }
      }
    }
    if (added) {
      setPendingErasedIds(new Set(pendingErasedIdsRef.current));
    }
  }, [updateEraserIndicator]);

  const finalizeEraser = useCallback(() => {
    if (!isErasingRef.current) return;
    isErasingRef.current = false;
    lastEraserSweepRef.current = null;
    const ids = Array.from(pendingErasedIdsRef.current);
    pendingErasedIdsRef.current.clear();
    if (ids.length > 0) {
      setPendingErasedIds(new Set());
      onDeleteStrokesRef.current?.(ids);
    }
  }, []);

  const startLaserPoint = useCallback((world: InkPoint) => {
    // Discard any tail points that already finished vanishing during previous release
    const prevProgress = laserVanishProgressRef.current;
    if (prevProgress > 0 && laserTrailRef.current.length > 0) {
      const total = laserTrailRef.current.length;
      if (total <= 1 || prevProgress >= 1) {
        laserTrailRef.current = [];
      } else {
        laserTrailRef.current = laserTrailRef.current.filter(
          (_, idx) => 0.25 + 0.75 * (idx / (total - 1)) > prevProgress
        );
      }
    }
    laserVanishProgressRef.current = 0;
    isLaseringRef.current = true;
    laserLastDetachedAtRef.current = null;
    const strokeId = ++laserStrokeIdRef.current;
    const now = performance.now();
    laserTrailRef.current.push({ x: world.x, y: world.y, strokeId });
    laserClickPulseRef.current = { x: world.x, y: world.y, t: now };
    laserHoverPosRef.current = world;
    scheduleLaserRender();
  }, [scheduleLaserRender]);

  const appendLaserPoint = useCallback((world: InkPoint) => {
    laserHoverPosRef.current = world;
    if (isLaseringRef.current) {
      laserLastDetachedAtRef.current = null;
      laserVanishProgressRef.current = 0;
      const pts = laserTrailRef.current;
      const last = pts.length > 0 ? pts[pts.length - 1] : null;
      const minStep = Math.max(1, 1.5 / viewTransformRef.current.scale);
      if (!last || last.strokeId !== laserStrokeIdRef.current || Math.hypot(world.x - last.x, world.y - last.y) >= minStep) {
        pts.push({ x: world.x, y: world.y, strokeId: laserStrokeIdRef.current });
      }
    }
    scheduleLaserRender();
  }, [scheduleLaserRender]);

  const finalizeLaserStroke = useCallback(() => {
    if (isLaseringRef.current) {
      isLaseringRef.current = false;
      if (laserTrailRef.current.length > 0) {
        laserLastDetachedAtRef.current = performance.now();
        laserVanishProgressRef.current = 0;
        scheduleLaserRender();
      }
    }
  }, [scheduleLaserRender]);

  // Persistent reference to latest selectedNodeIds to avoid stale closures
  const selectedNodeIdsRef = useRef(selectedNodeIds);
  useEffect(() => {
    selectedNodeIdsRef.current = selectedNodeIds;
  }, [selectedNodeIds]);

  const pointsToSvgPath = useCallback((pts: { x: number; y: number }[]): string => {
    if (pts.length === 0) return '';
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
  }, []);

  // Floating Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<any>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  }, []);

  const isZoomLockedRef = useRef(isZoomLocked);
  isZoomLockedRef.current = isZoomLocked;
  const isHorizontalPanLockedRef = useRef(isHorizontalPanLocked);
  isHorizontalPanLockedRef.current = isHorizontalPanLocked;
  const lastZoomLockToastAtRef = useRef<number>(0);

  const notifyZoomLocked = useCallback(() => {
    const now = performance.now();
    if (now - lastZoomLockToastAtRef.current < 2400) return;
    lastZoomLockToastAtRef.current = now;
    showToast('Zoom locked — press Z or unlock in status bar');
  }, [showToast]);

  // Double click & touch ghost-click suppression refs
  const lastCanvasClickRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const lastAddedNodeTimeRef = useRef<number>(0);
  const lastTouchTimeRef = useRef<number>(0);

  const NODE_RADIUS = 20;

  const getNodeRadius = useCallback((node?: GraphNode): number => {
    if (!node) return NODE_RADIUS;
    const len = String(node.label ?? node.id).length;
    if (len <= 2) return 20;
    if (len <= 4) return 23;
    if (len <= 6) return 26;
    return Math.min(45, 22 + len * 2.5);
  }, []);

  const getNodeFontSize = useCallback((node?: GraphNode): number => {
    if (!node) return 14;
    const len = String(node.label ?? node.id).length;
    if (len <= 2) return 15;
    if (len <= 4) return 13;
    if (len <= 6) return 11.5;
    return Math.max(10, Math.floor(13 - len * 0.35));
  }, []);

  // Notify parent of zoom changes
  useEffect(() => {
    onZoomChange?.(viewTransform.scale);
  }, [viewTransform.scale, onZoomChange]);

  // Transform screen coordinates to SVG graph world coordinates
  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      if (!svgRef.current) return { x: 0, y: 0 };
      const rect = svgRef.current.getBoundingClientRect();
      const screenX = clientX - rect.left;
      const screenY = clientY - rect.top;
      return {
        x: (screenX - viewTransform.x) / viewTransform.scale,
        y: (screenY - viewTransform.y) / viewTransform.scale,
      };
    },
    [viewTransform]
  );

  // Fit View / Center
  const handleFitView = useCallback((ignorePanXLock = false) => {
    if (!svgRef.current || data.nodes.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const lockX = !ignorePanXLock && isHorizontalPanLockedRef.current;

    if (data.nodes.length === 1) {
      const node = data.nodes[0];
      setViewTransform(prev => {
        const nextScale = isZoomLockedRef.current ? prev.scale : 1;
        return {
          x: lockX ? prev.x : width / 2 - node.x * nextScale,
          y: height / 2 - node.y * nextScale,
          scale: nextScale,
        };
      });
      return;
    }

    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    data.nodes.forEach(n => {
      minX = Math.min(minX, n.x);
      maxX = Math.max(maxX, n.x);
      minY = Math.min(minY, n.y);
      maxY = Math.max(maxY, n.y);
    });

    const graphWidth = Math.max(100, maxX - minX + NODE_RADIUS * 4);
    const graphHeight = Math.max(100, maxY - minY + NODE_RADIUS * 4);
    const pad = width < 520 ? 44 : width > 1800 ? 140 : 96;
    const maxFitScale = width >= 1920 ? 1.6 : 1.45;
    const availW = Math.max(120, width - pad);
    const availH = Math.max(120, height - pad);
    const fitScale = Math.min(maxFitScale, Math.max(0.15, Math.min(availW / graphWidth, availH / graphHeight)));

    const graphCenterX = (minX + maxX) / 2;
    const graphCenterY = (minY + maxY) / 2;

    setViewTransform(prev => {
      const scale = isZoomLockedRef.current ? prev.scale : fitScale;
      return {
        x: lockX ? prev.x : width / 2 - graphCenterX * scale,
        y: height / 2 - graphCenterY * scale,
        scale,
      };
    });
  }, [data.nodes]);

  // Initial viewport-adaptive auto-fit once SVG mounts with non-zero dimensions
  useEffect(() => {
    if (hasAutoFittedRef.current || data.nodes.length === 0) return;
    const rafId = requestAnimationFrame(() => {
      if (!svgRef.current || hasAutoFittedRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        hasAutoFittedRef.current = true;
        handleFitView(true);
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [data.nodes.length, handleFitView]);

  // Cancel any in-progress canvas interaction
  const cancelAction = useCallback(() => {
    setConnectSourceId(null);
    if (draggingNodeId) {
      const movedNodeIds = Array.from(batchDragStartPositionsRef.current.keys());
      const hasAnyBatch =
        movedNodeIds.length > 0 ||
        batchStrokeStartPointsRef.current.size > 0 ||
        batchNoteStartPositionsRef.current.size > 0 ||
        batchTextStartPositionsRef.current.size > 0;
      if (hasAnyBatch) {
        if (onFinishBatchTransform) {
          onFinishBatchTransform(movedNodeIds);
        } else if (onFinishDragNodes && movedNodeIds.length > 0) {
          onFinishDragNodes(movedNodeIds);
        } else {
          movedNodeIds.forEach(id => onFinishDragNode(id));
        }
        batchDragStartPositionsRef.current.clear();
        batchStrokeStartPointsRef.current.clear();
        batchNoteStartPositionsRef.current.clear();
        batchTextStartPositionsRef.current.clear();
      } else if (draggingNodeId !== '__lasso_batch__' && !draggingNodeId.startsWith('__graph_box_')) {
        onFinishDragNode(draggingNodeId);
      }
      setDraggingNodeId(null);
    }
    setIsPanning(false);
    isLassoingRef.current = false;
    activeLassoPointsRef.current = [];
    setActiveLassoPoints([]);
    setIsLassoSelected(false);
    resetWhiteboardInteractions();
    onBatchSelect?.([], []);
    setHoveredNodeId(null);
    setHoveredEdgeId(null);
    setToastMessage(null);
  }, [draggingNodeId, onFinishDragNode, onFinishDragNodes, onBatchSelect, resetWhiteboardInteractions]);

  // Get current world coordinates of visible viewport bounds and center
  const getVisibleBounds = useCallback(() => {
    if (!svgRef.current) {
      return { minX: 0, maxX: 800, minY: 0, maxY: 600, centerX: 400, centerY: 300 };
    }
    const rect = svgRef.current.getBoundingClientRect();
    const width = rect.width || 800;
    const height = rect.height || 600;
    const minX = (0 - viewTransform.x) / viewTransform.scale;
    const maxX = (width - viewTransform.x) / viewTransform.scale;
    const minY = (0 - viewTransform.y) / viewTransform.scale;
    const maxY = (height - viewTransform.y) / viewTransform.scale;
    const centerX = (width / 2 - viewTransform.x) / viewTransform.scale;
    const centerY = (height / 2 - viewTransform.y) / viewTransform.scale;
    return { minX, maxX, minY, maxY, centerX, centerY };
  }, [viewTransform]);

  const getVisibleCenter = useCallback(() => {
    const b = getVisibleBounds();
    return { x: b.centerX, y: b.centerY };
  }, [getVisibleBounds]);

  // Ensure specified node is visibly positioned inside viewport
  const ensureNodeVisible = useCallback((nodeId: string) => {
    if (!svgRef.current) return;
    const node = dataRef.current.nodes.find(n => n.id === nodeId);
    if (!node) return;
    const rect = svgRef.current.getBoundingClientRect();
    const width = rect.width || 800;
    const height = rect.height || 600;
    const pad = 75;

    const screenX = node.x * viewTransform.scale + viewTransform.x;
    const screenY = node.y * viewTransform.scale + viewTransform.y;
    const isPanXLocked = isHorizontalPanLockedRef.current;
    const needsAdjust = isPanXLocked
      ? (screenY < pad || screenY > height - pad)
      : (screenX < pad || screenX > width - pad || screenY < pad || screenY > height - pad);

    if (needsAdjust) {
      setViewTransform(prev => ({
        ...prev,
        x: isPanXLocked ? prev.x : width / 2 - node.x * prev.scale,
        y: height / 2 - node.y * prev.scale,
      }));
    }
  }, [viewTransform]);

  // Expose imperative handle to BottomStatusBar and App
  useImperativeHandle(ref, () => ({
    fitView: () => handleFitView(false),
    zoomIn: () => {
      if (isZoomLockedRef.current) {
        notifyZoomLocked();
        return;
      }
      setViewTransform(v => ({ ...v, scale: Math.min(4.0, v.scale * 1.2) }));
    },
    zoomOut: () => {
      if (isZoomLockedRef.current) {
        notifyZoomLocked();
        return;
      }
      setViewTransform(v => ({ ...v, scale: Math.max(0.15, v.scale * 0.8) }));
    },
    resetZoom: () => {
      if (isZoomLockedRef.current) {
        notifyZoomLocked();
        return;
      }
      setViewTransform(v => ({ ...v, scale: 1 }));
    },
    cancelAction,
    getVisibleCenter,
    getVisibleBounds,
    ensureNodeVisible,
  }), [handleFitView, notifyZoomLocked, cancelAction, getVisibleCenter, getVisibleBounds, ensureNodeVisible]);

  // Cancel connecting edge if active tool changes away from 'edge'
  useEffect(() => {
    if (activeTool !== 'edge') {
      setConnectSourceId(null);
    }
  }, [activeTool]);

  // Escape key listener on Canvas to cancel all in-progress canvas actions
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Esc' || e.key.toLowerCase() === 'escape') {
        cancelAction();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cancelAction]);

  const dataRef = useRef(data);
  dataRef.current = data;

  // Continuous Force Physics loop with requestAnimationFrame and equilibrium detection
  useEffect(() => {
    if (!isPhysicsActive || draggingNodeId !== null || data.nodes.length === 0) return;

    let animId: number;
    let lastTime = performance.now();

    const loop = (time: number) => {
      // Throttle to ~35-40 FPS to avoid high CPU and ensure clean WebKit paint cycles
      if (time - lastTime >= 26) {
        lastTime = time;
        if (svgRef.current && dataRef.current.nodes.length > 0) {
          const rect = svgRef.current.getBoundingClientRect();
          const nextData = applyForceLayoutStep(dataRef.current, rect.width || 800, rect.height || 600, 1);

          // Check if there was actual movement; if settled into equilibrium, skip state update
          let maxDelta = 0;
          for (let i = 0; i < nextData.nodes.length; i++) {
            const prev = dataRef.current.nodes[i];
            const curr = nextData.nodes[i];
            if (prev && curr) {
              const d = Math.abs(curr.x - prev.x) + Math.abs(curr.y - prev.y);
              if (d > maxDelta) maxDelta = d;
            }
          }

          if (maxDelta > 0.08) {
            onUpdateGraphData(nextData);
          }
        }
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [isPhysicsActive, draggingNodeId, onUpdateGraphData]);

  // Mouse wheel zoom — or vertical-only scroll when BOTH Zoom Lock and Left/Right Pan Lock are active
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (isZoomLockedRef.current) {
      if (isHorizontalPanLockedRef.current) {
        const lineScale =
          e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? (svgRef.current?.clientHeight || 600) * 0.8 : 1;
        const dy = e.deltaY * lineScale;
        if (dy !== 0) {
          setViewTransform(prev => ({
            ...prev,
            y: prev.y - dy,
          }));
        }
        return;
      }
      notifyZoomLocked();
      return;
    }
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    const newScale = Math.min(4.0, Math.max(0.15, viewTransform.scale * zoomFactor));

    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const newX = isHorizontalPanLockedRef.current
      ? viewTransform.x
      : mouseX - (mouseX - viewTransform.x) * (newScale / viewTransform.scale);
    const newY = mouseY - (mouseY - viewTransform.y) * (newScale / viewTransform.scale);

    setViewTransform({ x: newX, y: newY, scale: newScale });
  };

  // Canvas Mouse Down: Starts Pen, Eraser, Laser, Lasso selection, Panning, or Node Creation
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (performance.now() - lastTouchTimeRef.current < 500) return;
    // If we were in connect mode, clear on canvas click
    if (connectSourceId) {
      setConnectSourceId(null);
    }

    // Rapid double click on empty canvas detection (disabled in lasso and whiteboard tools)
    if (e.button === 0 && !e.shiftKey && activeTool !== 'lasso' && !isWhiteboardTool) {
      const now = performance.now();
      const last = lastCanvasClickRef.current;
      if (last && now - last.time < 350 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 20) {
        lastCanvasClickRef.current = null;
        lastAddedNodeTimeRef.current = now;
        const { x, y } = screenToWorld(e.clientX, e.clientY);
        onAddNode(x, y);
        showToast('Added new node');
        return;
      }
      lastCanvasClickRef.current = { time: now, x: e.clientX, y: e.clientY };
    }

    // 1. Whiteboard Pen / Eraser / Laser on left button (keep Alt/Middle/Right free for panning)
    if (e.button === 0 && !e.altKey) {
      if (activeTool === 'pen') {
        startInkStroke(screenToWorld(e.clientX, e.clientY));
        return;
      }
      if (activeTool === 'eraser') {
        isErasingRef.current = true;
        sweepEraserAt(screenToWorld(e.clientX, e.clientY));
        return;
      }
      if (activeTool === 'laser') {
        startLaserPoint(screenToWorld(e.clientX, e.clientY));
        return;
      }
    }

    // 2. Lasso Tool or Shift + Left-click: starts drawing Lasso loop
    if (e.button === 0 && (activeTool === 'lasso' || (e.shiftKey && !isWhiteboardTool))) {
      isLassoingRef.current = true;
      const world = screenToWorld(e.clientX, e.clientY);
      activeLassoPointsRef.current = [world];
      setActiveLassoPoints([world]);
      return;
    }

    // 3. Middle click (1), Right click (2), Alt key, or Left click (0) in select mode -> Pan canvas
    if (e.button === 1 || e.button === 2 || e.altKey || (e.button === 0 && activeTool === 'select')) {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX - viewTransform.x, y: e.clientY - viewTransform.y };
        if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
        onSelectNode(null);
        onSelectEdge(null);
        onSelectText?.(null);
        onBatchSelect?.([], [], [], [], []);
        setIsLassoSelected(false);
      }
      return;
    }

    if (activeTool === 'node' && e.button === 0) {
      lastAddedNodeTimeRef.current = performance.now();
      const { x, y } = screenToWorld(e.clientX, e.clientY);
      onAddNode(x, y);
      showToast('Added new node');
    }
  };

  // Node Mouse Down: Handles selection, edge connection, and initiates node / batch dragging
  const handleNodeMouseDown = (e: React.MouseEvent, node: GraphNode) => {
    e.stopPropagation();
    if (performance.now() - lastTouchTimeRef.current < 500) return;

    // If already in connect mode (e.g. from double-clicking a node or using edge tool)
    if (connectSourceId) {
      if (connectSourceId !== node.id || settings.isDirected) {
        onAddEdge(connectSourceId, node.id);
        showToast(`Connected node ${connectSourceId} → ${node.id}`);
      }
      setConnectSourceId(null);
      return;
    }

    // Right click on a node pans canvas
    if (e.button === 2) {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX - viewTransform.x, y: e.clientY - viewTransform.y };
      return;
    }

    const isMultiSelect = e.ctrlKey || e.metaKey || e.shiftKey;

    // If holding Ctrl/Cmd/Shift: toggle node in/out of multi-selection and prepare batch dragging
    if (isMultiSelect) {
      setIsLassoSelected(false);
      nodeClickStartPosRef.current = { x: e.clientX, y: e.clientY, nodeId: node.id };
      const baseNodes = selectedNodeId && !selectedNodeIds.includes(selectedNodeId)
        ? [...selectedNodeIds, selectedNodeId]
        : selectedNodeIds;
      const baseEdges = selectedEdgeId && !selectedEdgeIds.includes(selectedEdgeId)
        ? [...selectedEdgeIds, selectedEdgeId]
        : selectedEdgeIds;
      const isAlreadySelected = baseNodes.includes(node.id);
      const nextNodes = isAlreadySelected
        ? baseNodes.filter(id => id !== node.id)
        : [...baseNodes, node.id];
      onBatchSelect?.(nextNodes, baseEdges);
      onSelectNode(isAlreadySelected ? (nextNodes[nextNodes.length - 1] || null) : node.id);

      // Prepare batch drag positions in case user drags while holding modifier
      const nodeGIdx = node.graphIndex ?? 0;
      const nodesToMove = data.nodes.filter(n => nextNodes.includes(n.id) && (n.graphIndex ?? 0) === nodeGIdx);
      if (nodesToMove.length > 0) {
        const world = screenToWorld(e.clientX, e.clientY);
        dragOffsetRef.current = {
          x: node.x - world.x,
          y: node.y - world.y,
        };
        dragNodeStartPosRef.current = { x: node.x, y: node.y };

        const posMap = new Map<string, { x: number; y: number }>();
        nodesToMove.forEach(n => {
          posMap.set(n.id, { x: n.x, y: n.y });
        });
        batchDragStartPositionsRef.current = posMap;
        setDraggingNodeId(node.id);
      }
      return;
    }

    if (activeTool === 'edge') {
      setConnectSourceId(node.id);
      return;
    }

    // Record position on pointer down to distinguish pure click (selection change) from dragging
    nodeClickStartPosRef.current = { x: e.clientX, y: e.clientY, nodeId: node.id };

    const nodeGIdx = node.graphIndex ?? 0;
    const isNodeInSelection =
      selectedNodeIds.includes(node.id) ||
      selectedNodeId === node.id ||
      allSelectedNodesForLasso.some(n => n.id === node.id);

    // If node is already part of the lasso/multi selection:
    // Move selected nodes in the same graph + any lasso-marked ink, notes, and text items!
    const nodesToBatchMove = allSelectedNodesForLasso.filter(n => (n.graphIndex ?? 0) === nodeGIdx);
    const hasBatchExtras = isLassoSelected && hasNonNodeSelectionForLasso;
    if (isNodeInSelection && (nodesToBatchMove.length > 1 || hasBatchExtras)) {
      const world = screenToWorld(e.clientX, e.clientY);
      dragOffsetRef.current = {
        x: node.x - world.x,
        y: node.y - world.y,
      };
      dragNodeStartPosRef.current = { x: node.x, y: node.y };

      captureLassoBatchSnapshots(nodesToBatchMove, isLassoSelected);

      setDraggingNodeId(node.id);
      return;
    }

    // Single select mode: select node and initiate drag
    setIsLassoSelected(false);
    onSelectNode(node.id);
    onSelectEdge(null);
    if (!selectedNodeIds.includes(node.id)) {
      onBatchSelect?.([node.id], [], [], [], []);
    }

    // Always initiate drag - user can drag and move any node freely
    const world = screenToWorld(e.clientX, e.clientY);
    dragOffsetRef.current = {
      x: node.x - world.x,
      y: node.y - world.y,
    };
    dragNodeStartPosRef.current = { x: node.x, y: node.y };

    clearBatchDragSnapshots();
    setDraggingNodeId(node.id);
  };

  // Node Touch Start: Handles selection and initiates touch dragging (always movable)
  const handleNodeTouchStart = (e: React.TouchEvent, node: GraphNode) => {
    e.stopPropagation();
    lastTouchTimeRef.current = performance.now();
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];

    if (connectSourceId) {
      if (connectSourceId !== node.id || settings.isDirected) {
        onAddEdge(connectSourceId, node.id);
        showToast(`Connected node ${connectSourceId} → ${node.id}`);
      }
      setConnectSourceId(null);
      return;
    }

    if (activeTool === 'edge') {
      setConnectSourceId(node.id);
      return;
    }

    nodeClickStartPosRef.current = { x: touch.clientX, y: touch.clientY, nodeId: node.id };
    touchDragActivatedRef.current = false;

    const nodeGIdx = node.graphIndex ?? 0;
    const isNodeInSelection =
      selectedNodeIds.includes(node.id) ||
      selectedNodeId === node.id ||
      allSelectedNodesForLasso.some(n => n.id === node.id);

    const nodesToBatchMove = allSelectedNodesForLasso.filter(n => (n.graphIndex ?? 0) === nodeGIdx);
    const hasBatchExtras = isLassoSelected && hasNonNodeSelectionForLasso;
    const world = screenToWorld(touch.clientX, touch.clientY);
    dragOffsetRef.current = {
      x: node.x - world.x,
      y: node.y - world.y,
    };
    dragNodeStartPosRef.current = { x: node.x, y: node.y };

    if (isNodeInSelection && (nodesToBatchMove.length > 1 || hasBatchExtras)) {
      captureLassoBatchSnapshots(nodesToBatchMove, isLassoSelected);
      setDraggingNodeId(node.id);
      return;
    }

    setIsLassoSelected(false);
    onSelectNode(node.id);
    onSelectEdge(null);
    if (!selectedNodeIds.includes(node.id)) {
      onBatchSelect?.([node.id], [], [], [], []);
    }

    clearBatchDragSnapshots();
    setDraggingNodeId(node.id);
  };

  // Lasso Enclosure Mouse Down: Move all lasso-marked nodes, strokes, notes, and text items
  const handleLassoMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (allSelectedNodesForLasso.length === 0 && !hasNonNodeSelectionForLasso) return;

    const world = screenToWorld(e.clientX, e.clientY);
    dragOffsetRef.current = { x: 0, y: 0 };
    dragNodeStartPosRef.current = { x: world.x, y: world.y };

    captureLassoBatchSnapshots(allSelectedNodesForLasso, true);

    setDraggingNodeId('__lasso_batch__');
  };

  // Lasso Enclosure Touch Start: Touch drag all lasso-marked entities together
  const handleLassoTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (e.touches.length !== 1) return;
    if (allSelectedNodesForLasso.length === 0 && !hasNonNodeSelectionForLasso) return;

    const touch = e.touches[0];
    const world = screenToWorld(touch.clientX, touch.clientY);
    dragOffsetRef.current = { x: 0, y: 0 };
    dragNodeStartPosRef.current = { x: world.x, y: world.y };

    captureLassoBatchSnapshots(allSelectedNodesForLasso, true);

    setDraggingNodeId('__lasso_batch__');
  };

  // Node Double Click: Enter edge connection mode to connect to another node
  const handleNodeDoubleClick = (e: React.MouseEvent, node: GraphNode) => {
    e.stopPropagation();
    onSelectNode(node.id);
    setConnectSourceId(node.id);
    showToast(`Connecting from Node ${node.label || node.id}... Click another node to connect`);
  };

  // Canvas Double Click: Add new node
  const handleCanvasDoubleClick = (e: React.MouseEvent) => {
    if (isWhiteboardTool || activeTool === 'lasso') return;
    const now = performance.now();
    if (now - lastTouchTimeRef.current < 500 || now - lastAddedNodeTimeRef.current < 450) {
      return;
    }
    lastAddedNodeTimeRef.current = now;
    const { x, y } = screenToWorld(e.clientX, e.clientY);
    onAddNode(x, y);
    showToast('Added new node');
  };

  // Shared Lasso finalization for mouse and touch across nodes, edges, handwritten strokes, notes & text
  const finalizeLassoSelection = useCallback(() => {
    if (!isLassoingRef.current) return;
    isLassoingRef.current = false;
    const currentPts = [...activeLassoPointsRef.current];
    activeLassoPointsRef.current = [];
    setActiveLassoPoints([]);

    if (currentPts.length < 3) {
      onSelectNode(null);
      onSelectEdge(null);
      onSelectText?.(null);
      onBatchSelect?.([], [], [], [], []);
      setIsLassoSelected(false);
      return;
    }

    const newlySelectedNodeIds: string[] = [];
    const newlySelectedEdgeIds: string[] = [];
    const newlySelectedStrokeIds: string[] = [];
    const newlySelectedNoteIds: string[] = [];
    const newlySelectedTextIds: string[] = [];

    dataRef.current.nodes.forEach(node => {
      const r = getNodeRadius(node);
      if (isPointOrCircleInPolygon(node, r, currentPts)) {
        newlySelectedNodeIds.push(node.id);
      }
    });

    const nodeMapLocal = new Map<string, GraphNode>();
    dataRef.current.nodes.forEach(n => nodeMapLocal.set(n.id, n));

    dataRef.current.edges.forEach(edge => {
      const u = nodeMapLocal.get(edge.source);
      const v = nodeMapLocal.get(edge.target);
      if (u && v) {
        const uIn = newlySelectedNodeIds.includes(u.id);
        const vIn = newlySelectedNodeIds.includes(v.id);
        if ((uIn && vIn) || doesEdgeIntersectPolygon(u, v, currentPts)) {
          newlySelectedEdgeIds.push(edge.id);
        }
      }
    });

    visibleStrokesRef.current.forEach(stroke => {
      if (doesStrokeIntersectPolygon(stroke, currentPts)) {
        newlySelectedStrokeIds.push(stroke.id);
      }
    });

    const scaleNow = viewTransformRef.current.scale;
    visibleNotesRef.current.forEach(note => {
      const fallback = getFallbackNoteRect(note);
      const domSize = measureDomWorldSize(containerRef.current, 'canvasNoteRoot', note.id, scaleNow);
      const rect = domSize ? { x: note.x, y: note.y, w: domSize.w, h: domSize.h } : fallback;
      if (doesRectIntersectPolygon(rect, currentPts)) {
        newlySelectedNoteIds.push(note.id);
      }
    });

    visibleTextsRef.current.forEach(textItem => {
      const fallback = getFallbackTextRect(textItem);
      const domSize = measureDomWorldSize(containerRef.current, 'canvasTextRoot', textItem.id, scaleNow);
      const rect = domSize ? { x: textItem.x, y: textItem.y, w: domSize.w, h: domSize.h } : fallback;
      if (doesRectIntersectPolygon(rect, currentPts)) {
        newlySelectedTextIds.push(textItem.id);
      }
    });

    const totalMarked =
      newlySelectedNodeIds.length +
      newlySelectedEdgeIds.length +
      newlySelectedStrokeIds.length +
      newlySelectedNoteIds.length +
      newlySelectedTextIds.length;

    onSelectNode(newlySelectedNodeIds.length > 0 ? newlySelectedNodeIds[newlySelectedNodeIds.length - 1] : null);
    onSelectEdge(newlySelectedEdgeIds.length > 0 ? newlySelectedEdgeIds[newlySelectedEdgeIds.length - 1] : null);
    onBatchSelect?.(
      newlySelectedNodeIds,
      newlySelectedEdgeIds,
      newlySelectedStrokeIds,
      newlySelectedNoteIds,
      newlySelectedTextIds
    );
    setIsLassoSelected(totalMarked > 0);

    if (totalMarked > 0) {
      const parts: string[] = [];
      if (newlySelectedNodeIds.length > 0) parts.push(`${newlySelectedNodeIds.length} node${newlySelectedNodeIds.length > 1 ? 's' : ''}`);
      if (newlySelectedStrokeIds.length > 0) parts.push(`${newlySelectedStrokeIds.length} ink stroke${newlySelectedStrokeIds.length > 1 ? 's' : ''}`);
      if (newlySelectedNoteIds.length > 0) parts.push(`${newlySelectedNoteIds.length} note${newlySelectedNoteIds.length > 1 ? 's' : ''}`);
      if (newlySelectedTextIds.length > 0) parts.push(`${newlySelectedTextIds.length} text${newlySelectedTextIds.length > 1 ? 's' : ''}`);
      if (parts.length === 0 && newlySelectedEdgeIds.length > 0) {
        parts.push(`${newlySelectedEdgeIds.length} edge${newlySelectedEdgeIds.length > 1 ? 's' : ''}`);
      }
      showToast(`Lasso marked ${parts.join(', ')} (drag to move or Del)`);
    }
  }, [getNodeRadius, onSelectNode, onSelectEdge, onSelectText, onBatchSelect, showToast]);

  // Global Pointer/Mouse and Touch Move & Up listeners for 100% reliable dragging and panning
  useEffect(() => {
    const applyBatchDelta = (dx: number, dy: number): boolean => {
      const hasNodes = batchDragStartPositionsRef.current.size > 0;
      const hasStrokes = batchStrokeStartPointsRef.current.size > 0;
      const hasNotes = batchNoteStartPositionsRef.current.size > 0;
      const hasTexts = batchTextStartPositionsRef.current.size > 0;
      if (!hasNodes && !hasStrokes && !hasNotes && !hasTexts) return false;

      const nodeUpdates: { id: string; x: number; y: number }[] = [];
      batchDragStartPositionsRef.current.forEach((initialPos, id) => {
        nodeUpdates.push({ id, x: initialPos.x + dx, y: initialPos.y + dy });
      });

      const strokeUpdates: { id: string; points: InkPoint[] }[] = [];
      batchStrokeStartPointsRef.current.forEach((initialPts, id) => {
        strokeUpdates.push({
          id,
          points: initialPts.map(p => ({ x: p.x + dx, y: p.y + dy })),
        });
      });

      const noteUpdates: { id: string; x: number; y: number }[] = [];
      batchNoteStartPositionsRef.current.forEach((initialPos, id) => {
        noteUpdates.push({ id, x: initialPos.x + dx, y: initialPos.y + dy });
      });

      const textUpdates: { id: string; x: number; y: number }[] = [];
      batchTextStartPositionsRef.current.forEach((initialPos, id) => {
        textUpdates.push({ id, x: initialPos.x + dx, y: initialPos.y + dy });
      });

      if (onBatchTransformEntities) {
        onBatchTransformEntities({
          nodes: nodeUpdates,
          strokes: strokeUpdates,
          notes: noteUpdates,
          texts: textUpdates,
        });
      } else if (nodeUpdates.length > 0) {
        if (onUpdateNodePositions) {
          onUpdateNodePositions(nodeUpdates);
        } else {
          nodeUpdates.forEach(u => onUpdateNodePosition(u.id, u.x, u.y, false));
        }
      }
      return true;
    };

    const completeBatchDrag = () => {
      const movedNodeIds = Array.from(batchDragStartPositionsRef.current.keys());
      const hasAnyBatch =
        movedNodeIds.length > 0 ||
        batchStrokeStartPointsRef.current.size > 0 ||
        batchNoteStartPositionsRef.current.size > 0 ||
        batchTextStartPositionsRef.current.size > 0;
      if (hasAnyBatch) {
        if (onFinishBatchTransform) {
          onFinishBatchTransform(movedNodeIds);
        } else if (movedNodeIds.length > 0) {
          if (onFinishDragNodes) {
            onFinishDragNodes(movedNodeIds);
          } else {
            movedNodeIds.forEach(id => onFinishDragNode(id));
          }
        }
        clearBatchDragSnapshots();
        return true;
      }
      return false;
    };

    const appendLassoPoint = (world: { x: number; y: number }) => {
      const pts = activeLassoPointsRef.current;
      if (pts.length === 0) {
        activeLassoPointsRef.current = [world];
        setActiveLassoPoints([world]);
      } else {
        const last = pts[pts.length - 1];
        if (Math.hypot(world.x - last.x, world.y - last.y) >= 3) {
          activeLassoPointsRef.current.push(world);
          setActiveLassoPoints([...activeLassoPointsRef.current]);
        }
      }
    };

    const handleGlobalMouseMove = (e: MouseEvent) => {
      const world = screenToWorld(e.clientX, e.clientY);

      if (isDrawingInkRef.current) {
        appendInkPoint(world);
        return;
      }

      if (isErasingRef.current) {
        sweepEraserAt(world);
        return;
      }

      if (isLaseringRef.current) {
        appendLaserPoint(world);
        return;
      }

      if (activeToolRef.current === 'eraser') {
        const cr = containerRef.current?.getBoundingClientRect();
        const targetInCanvas = e.target instanceof Node && !!containerRef.current?.contains(e.target);
        const inside = targetInCanvas && !!cr && e.clientX >= cr.left && e.clientX <= cr.right && e.clientY >= cr.top && e.clientY <= cr.bottom;
        updateEraserIndicator(inside ? world : null);
      } else if (activeToolRef.current === 'laser') {
        const cr = containerRef.current?.getBoundingClientRect();
        const targetInCanvas = e.target instanceof Node && !!containerRef.current?.contains(e.target);
        const inside = targetInCanvas && !!cr && e.clientX >= cr.left && e.clientX <= cr.right && e.clientY >= cr.top && e.clientY <= cr.bottom;
        if (inside) {
          appendLaserPoint(world);
        } else {
          laserHoverPosRef.current = null;
        }
      }

      setMousePos(world);

      // Handle active Lasso path tracing
      if (isLassoingRef.current) {
        appendLassoPoint(world);
        return;
      }

      if (isPanning) {
        setViewTransform(prev => ({
          ...prev,
          x: isHorizontalPanLockedRef.current ? prev.x : e.clientX - panStartRef.current.x,
          y: e.clientY - panStartRef.current.y,
        }));
        return;
      }

      if (draggingNodeId) {
        const newX = world.x + dragOffsetRef.current.x;
        const newY = world.y + dragOffsetRef.current.y;
        const dx = newX - (dragNodeStartPosRef.current?.x ?? newX);
        const dy = newY - (dragNodeStartPosRef.current?.y ?? newY);

        if (!applyBatchDelta(dx, dy) && draggingNodeId !== '__lasso_batch__') {
          onUpdateNodePosition(draggingNodeId, newX, newY, false);
        }
      }
    };

    const handleGlobalMouseUp = (e: MouseEvent) => {
      if (isDrawingInkRef.current) {
        finalizeInkStroke();
      }
      if (isErasingRef.current) {
        finalizeEraser();
      }
      if (isLaseringRef.current) {
        finalizeLaserStroke();
      }

      // Finalize Lasso selection
      if (isLassoingRef.current) {
        finalizeLassoSelection();
      }

      if (nodeClickStartPosRef.current) {
        const { x, y, nodeId } = nodeClickStartPosRef.current;
        nodeClickStartPosRef.current = null;
        const distMoved = Math.hypot(e.clientX - x, e.clientY - y);
        if (distMoved < 4 && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
          onSelectNode(nodeId);
          onBatchSelect?.([nodeId], [], [], [], []);
        }
      }

      if (isPanning) {
        setIsPanning(false);
      }
      if (draggingNodeId) {
        if (!completeBatchDrag() && draggingNodeId !== '__lasso_batch__' && !draggingNodeId.startsWith('__graph_box_')) {
          onFinishDragNode(draggingNodeId);
        }
        setDraggingNodeId(null);
      }
    };

    const handleGlobalTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && lastPinchDistRef.current !== null) {
        e.preventDefault();
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const zoomDelta = dist / (lastPinchDistRef.current || 1);
        lastPinchDistRef.current = dist;

        const clientMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const clientMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        const panDx = twoFingerPanMidRef.current ? clientMidX - twoFingerPanMidRef.current.x : 0;
        const panDy = twoFingerPanMidRef.current ? clientMidY - twoFingerPanMidRef.current.y : 0;
        twoFingerPanMidRef.current = { x: clientMidX, y: clientMidY };

        if (svgRef.current) {
          const rect = svgRef.current.getBoundingClientRect();
          const midX = clientMidX - rect.left;
          const midY = clientMidY - rect.top;

          setViewTransform(prev => {
            const lockX = isHorizontalPanLockedRef.current;
            if (isZoomLockedRef.current) {
              return {
                x: lockX ? prev.x : prev.x + panDx,
                y: prev.y + panDy,
                scale: prev.scale,
              };
            }
            const nextScale = Math.min(4.0, Math.max(0.15, prev.scale * zoomDelta));
            const nextX = lockX ? prev.x : midX - (midX - prev.x) * (nextScale / prev.scale) + panDx;
            const nextY = midY - (midY - prev.y) * (nextScale / prev.scale) + panDy;
            return { x: nextX, y: nextY, scale: nextScale };
          });
        }
        return;
      }

      if (e.touches.length === 1) {
        const touch = e.touches[0];
        const world = screenToWorld(touch.clientX, touch.clientY);

        if (isDrawingInkRef.current) {
          e.preventDefault();
          appendInkPoint(world);
          return;
        }
        if (isErasingRef.current) {
          e.preventDefault();
          sweepEraserAt(world);
          return;
        }
        if (isLaseringRef.current) {
          e.preventDefault();
          appendLaserPoint(world);
          return;
        }

        setMousePos(world);

        if (isLassoingRef.current) {
          e.preventDefault();
          appendLassoPoint(world);
          return;
        }

        if (isPanning) {
          e.preventDefault();
          setViewTransform(prev => ({
            ...prev,
            x: isHorizontalPanLockedRef.current ? prev.x : touch.clientX - panStartRef.current.x,
            y: touch.clientY - panStartRef.current.y,
          }));
          return;
        }

        if (draggingNodeId) {
          e.preventDefault();
          if (!touchDragActivatedRef.current && nodeClickStartPosRef.current) {
            const distMoved = Math.hypot(
              touch.clientX - nodeClickStartPosRef.current.x,
              touch.clientY - nodeClickStartPosRef.current.y
            );
            if (distMoved < 4) return;
            touchDragActivatedRef.current = true;
          }

          const newX = world.x + dragOffsetRef.current.x;
          const newY = world.y + dragOffsetRef.current.y;
          const dx = newX - (dragNodeStartPosRef.current?.x ?? newX);
          const dy = newY - (dragNodeStartPosRef.current?.y ?? newY);

          if (!applyBatchDelta(dx, dy) && draggingNodeId !== '__lasso_batch__') {
            onUpdateNodePosition(draggingNodeId, newX, newY, false);
          }
        }
      }
    };

    const handleGlobalTouchEnd = () => {
      lastTouchTimeRef.current = performance.now();
      lastPinchDistRef.current = null;
      twoFingerPanMidRef.current = null;

      if (isDrawingInkRef.current) {
        finalizeInkStroke();
      }
      if (isErasingRef.current) {
        finalizeEraser();
      }
      if (isLaseringRef.current) {
        finalizeLaserStroke();
      }
      if (activeToolRef.current === 'laser') {
        laserHoverPosRef.current = null;
      }

      if (isLassoingRef.current) {
        finalizeLassoSelection();
      }

      const wasDragActivated = touchDragActivatedRef.current;
      touchDragActivatedRef.current = false;
      nodeClickStartPosRef.current = null;

      if (isPanning) {
        setIsPanning(false);
      }
      if (draggingNodeId) {
        if (wasDragActivated || draggingNodeId === '__lasso_batch__') {
          if (!completeBatchDrag() && draggingNodeId !== '__lasso_batch__' && !draggingNodeId.startsWith('__graph_box_')) {
            onFinishDragNode(draggingNodeId);
          }
        } else {
          clearBatchDragSnapshots();
        }
        setDraggingNodeId(null);
      }
    };

    const handleWindowBlur = () => {
      if (isDrawingInkRef.current) {
        finalizeInkStroke();
      }
      if (isErasingRef.current) {
        finalizeEraser();
      }
      if (isLaseringRef.current) {
        finalizeLaserStroke();
      }
    };

    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);
    window.addEventListener('touchmove', handleGlobalTouchMove, { passive: false });
    window.addEventListener('touchend', handleGlobalTouchEnd);
    window.addEventListener('touchcancel', handleGlobalTouchEnd);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
      window.removeEventListener('touchmove', handleGlobalTouchMove);
      window.removeEventListener('touchend', handleGlobalTouchEnd);
      window.removeEventListener('touchcancel', handleGlobalTouchEnd);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [
    isPanning,
    draggingNodeId,
    screenToWorld,
    finalizeLassoSelection,
    appendInkPoint,
    finalizeInkStroke,
    sweepEraserAt,
    finalizeEraser,
    updateEraserIndicator,
    appendLaserPoint,
    finalizeLaserStroke,
    onUpdateNodePosition,
    onUpdateNodePositions,
    onFinishDragNode,
    onFinishDragNodes,
    onBatchTransformEntities,
    onFinishBatchTransform,
    clearBatchDragSnapshots,
    onSelectNode,
    onBatchSelect,
  ]);

  // Fast node lookup
  const nodeMap = useMemo(() => {
    const map = new Map<string, GraphNode>();
    data.nodes.forEach(n => map.set(n.id, n));
    return map;
  }, [data.nodes]);

  // Edges by pair to calculate curved paths
  const edgePairStats = useMemo(() => {
    const map = new Map<string, { total: number; index: number }>();
    const pairCounts = new Map<string, number>();

    data.edges.forEach(e => {
      const u = e.source;
      const v = e.target;
      const hasOpp = data.edges.some(oe => oe.id !== e.id && oe.source === v && oe.target === u);
      const isDir = Boolean(e.directed || settings.isDirected || hasOpp);
      const key = isDir ? `${u}->${v}` : (u < v ? `${u}--${v}` : `${v}--${u}`);
      pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
    });

    const currentIndices = new Map<string, number>();
    data.edges.forEach(e => {
      const u = e.source;
      const v = e.target;
      const hasOpp = data.edges.some(oe => oe.id !== e.id && oe.source === v && oe.target === u);
      const isDir = Boolean(e.directed || settings.isDirected || hasOpp);
      const key = isDir ? `${u}->${v}` : (u < v ? `${u}--${v}` : `${v}--${u}`);
      const total = pairCounts.get(key) || 1;
      const idx = currentIndices.get(key) || 0;
      currentIndices.set(key, idx + 1);
      map.set(e.id, { total, index: idx });
    });

    return map;
  }, [data.edges, settings.isDirected]);

  // Edges sorted so hovered/selected/highlighted edges are rendered on top
  const renderedEdges = useMemo(() => {
    return [...data.edges].sort((a, b) => {
      const aStep = currentStep?.highlightedEdges.some(h => h.edgeId === a.id);
      const bStep = currentStep?.highlightedEdges.some(h => h.edgeId === b.id);
      if (aStep && !bStep) return 1;
      if (!aStep && bStep) return -1;

      const aSelected = selectedEdgeId === a.id || selectedEdgeIds.includes(a.id);
      const bSelected = selectedEdgeId === b.id || selectedEdgeIds.includes(b.id);
      if (aSelected && !bSelected) return 1;
      if (!aSelected && bSelected) return -1;

      const aHovered = hoveredEdgeId === a.id;
      const bHovered = hoveredEdgeId === b.id;
      if (aHovered && !bHovered) return 1;
      if (!aHovered && bHovered) return -1;

      return 0;
    });
  }, [data.edges, selectedEdgeId, selectedEdgeIds, hoveredEdgeId, currentStep]);

  // Nodes involved in selection for lasso enclosure
  const allSelectedNodesForLasso = useMemo(() => {
    const set = new Set<string>();
    if (selectedNodeIds.length > 0) {
      selectedNodeIds.forEach(id => set.add(id));
    } else if (selectedNodeId) {
      set.add(selectedNodeId);
    }

    return Array.from(set)
      .map(id => nodeMap.get(id))
      .filter((n): n is GraphNode => Boolean(n));
  }, [selectedNodeIds, selectedNodeId, nodeMap]);

  const selectedStrokeSet = useMemo(() => new Set(selectedStrokeIds), [selectedStrokeIds]);
  const selectedNoteSet = useMemo(() => new Set(selectedNoteIds), [selectedNoteIds]);
  const selectedTextSet = useMemo(() => new Set(selectedTextIds), [selectedTextIds]);

  const allSelectedStrokesForLasso = useMemo(
    () => visibleStrokes.filter(s => selectedStrokeSet.has(s.id)),
    [visibleStrokes, selectedStrokeSet]
  );

  const allSelectedNotesForLasso = useMemo(
    () => visibleNotes.filter(n => selectedNoteSet.has(n.id)),
    [visibleNotes, selectedNoteSet]
  );

  const allSelectedTextsForLasso = useMemo(
    () => visibleTexts.filter(t => selectedTextSet.has(t.id)),
    [visibleTexts, selectedTextSet]
  );

  const captureLassoBatchSnapshots = useCallback((nodesToMove: GraphNode[], includeNonGraphEntities: boolean) => {
    const posMap = new Map<string, { x: number; y: number }>();
    nodesToMove.forEach(n => {
      posMap.set(n.id, { x: n.x, y: n.y });
    });
    batchDragStartPositionsRef.current = posMap;

    const strokeMap = new Map<string, InkPoint[]>();
    const noteMap = new Map<string, { x: number; y: number }>();
    const textMap = new Map<string, { x: number; y: number }>();

    if (includeNonGraphEntities) {
      allSelectedStrokesForLasso.forEach(st => {
        strokeMap.set(st.id, st.points.map(p => ({ x: p.x, y: p.y })));
      });
      allSelectedNotesForLasso.forEach(nt => {
        noteMap.set(nt.id, { x: nt.x, y: nt.y });
      });
      allSelectedTextsForLasso.forEach(tx => {
        textMap.set(tx.id, { x: tx.x, y: tx.y });
      });
    }

    batchStrokeStartPointsRef.current = strokeMap;
    batchNoteStartPositionsRef.current = noteMap;
    batchTextStartPositionsRef.current = textMap;
  }, [allSelectedStrokesForLasso, allSelectedNotesForLasso, allSelectedTextsForLasso]);

  const hasNonNodeSelectionForLasso =
    allSelectedStrokesForLasso.length > 0 ||
    allSelectedNotesForLasso.length > 0 ||
    allSelectedTextsForLasso.length > 0;

  // Displayed lasso points for the selection enclosure (covers nodes, edges, handwritten strokes, notes, and text)
  const displayLassoPoints = useMemo(() => {
    if (!isLassoSelected) return [];
    const totalCount =
      allSelectedNodesForLasso.length +
      allSelectedStrokesForLasso.length +
      allSelectedNotesForLasso.length +
      allSelectedTextsForLasso.length;
    const selectedEdgePairs: { u: GraphNode; v: GraphNode }[] = [];
    if (totalCount === 0 && selectedEdgeIds.length > 0) {
      const edgeSet = new Set(selectedEdgeIds);
      data.edges.forEach(edge => {
        if (!edgeSet.has(edge.id)) return;
        const u = nodeMap.get(edge.source);
        const v = nodeMap.get(edge.target);
        if (u && v) selectedEdgePairs.push({ u, v });
      });
    }
    if (totalCount === 0 && selectedEdgePairs.length === 0) return [];

    const noteRects = allSelectedNotesForLasso.map(nt => {
      const fallback = getFallbackNoteRect(nt);
      const domSize = measureDomWorldSize(containerRef.current, 'canvasNoteRoot', nt.id, viewTransform.scale);
      return domSize ? { x: nt.x, y: nt.y, w: domSize.w, h: domSize.h } : fallback;
    });

    const textRects = allSelectedTextsForLasso.map(tx => {
      const fallback = getFallbackTextRect(tx);
      const domSize = measureDomWorldSize(containerRef.current, 'canvasTextRoot', tx.id, viewTransform.scale);
      return domSize ? { x: tx.x, y: tx.y, w: domSize.w, h: domSize.h } : fallback;
    });

    return computeSelectionLassoPolygon({
      nodes: allSelectedNodesForLasso,
      edges: selectedEdgePairs,
      strokes: allSelectedStrokesForLasso,
      notes: noteRects,
      texts: textRects,
      getNodeRadius,
    });
  }, [
    isLassoSelected,
    allSelectedNodesForLasso,
    allSelectedStrokesForLasso,
    allSelectedNotesForLasso,
    allSelectedTextsForLasso,
    selectedEdgeIds,
    data.edges,
    nodeMap,
    getNodeRadius,
    viewTransform.scale,
  ]);

  // Bounding box of lasso enclosure for move indicator pill
  const lassoBBox = useMemo(() => {
    if (displayLassoPoints.length < 3) return null;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    displayLassoPoints.forEach(p => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    });
    return { minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }, [displayLassoPoints]);

  // World-space bounding boxes of Note cards so weight badges avoid hiding underneath Notes
  const noteBoxes = useMemo<LabelBox[]>(() => {
    return notes.map(nt => {
      const w = nt.width ?? 236;
      const estimatedLines = Math.max(2, nt.text ? nt.text.split('\n').length : 2);
      const linePx = (nt.fontSize ?? 13) * 1.65;
      const h = nt.isMinimized ? 34 : (nt.height ?? Math.min(380, Math.max(115, 42 + estimatedLines * linePx)));
      return { cx: nt.x + w / 2, cy: nt.y + h / 2, w, h };
    });
  }, [notes]);

  const prevEdgeBadgeChoiceRef = useRef<Map<string, { t: number; n: number }>>(new Map());

  // Compute collision-free Node Weight badge placements so w:... pills stay clearly visible
  const nodeWeightLayoutMap = useMemo(() => {
    const map = new Map<string, { dx: number; dy: number; w: number; h: number; wStr: string; isBelow: boolean }>();
    const nodeCircles = data.nodes.map(n => ({ id: n.id, x: n.x, y: n.y, r: getNodeRadius(n) + 6 }));
    const placedBoxes: LabelBox[] = [];

    data.nodes.forEach(node => {
      const rawW = node.weight ?? node.value;
      if (rawW === undefined || rawW === null || String(rawW).trim() === '') return;
      const wStr = String(rawW);
      const w = Math.max(34, wStr.length * 8 + 18);
      const h = 18;
      const r = getNodeRadius(node);

      const candidates: { dx: number; dy: number; isBelow: boolean; basePenalty: number }[] = [
        { dx: 0, dy: r + 14, isBelow: true, basePenalty: 0 },
        { dx: 0, dy: -(r + 14), isBelow: false, basePenalty: node.badge ? 40000 : 12 },
        { dx: r + w / 2 + 6, dy: 0, isBelow: false, basePenalty: 20 },
        { dx: -(r + w / 2 + 6), dy: 0, isBelow: false, basePenalty: 25 },
        { dx: r * 0.8 + w / 3, dy: r + 12, isBelow: true, basePenalty: 35 },
        { dx: -(r * 0.8 + w / 3), dy: r + 12, isBelow: true, basePenalty: 40 },
      ];

      let best = candidates[0];
      let bestScore = Infinity;

      for (const cand of candidates) {
        const box: LabelBox = { cx: node.x + cand.dx, cy: node.y + cand.dy, w, h };
        let score = cand.basePenalty;

        for (const circle of nodeCircles) {
          if (circle.id === node.id) continue;
          if (doesCircleOverlapBox(circle.x, circle.y, circle.r, box)) {
            score += 80000;
          }
        }
        for (const placed of placedBoxes) {
          const area = getBoxesOverlapArea(box, placed, 4);
          if (area > 0) score += 50000 + area * 100;
        }
        for (const nBox of noteBoxes) {
          const area = getBoxesOverlapArea(box, nBox, 4);
          if (area > 0) score += 70000 + area * 120;
        }

        if (score < bestScore) {
          bestScore = score;
          best = cand;
          if (score === 0) break;
        }
      }

      map.set(node.id, { dx: best.dx, dy: best.dy, w, h, wStr, isBelow: best.isBelow });
      placedBoxes.push({ cx: node.x + best.dx, cy: node.y + best.dy, w, h });
    });

    return map;
  }, [data.nodes, noteBoxes, getNodeRadius]);

  interface EdgeLayoutInfo {
    edge: GraphEdge;
    sourceNode: GraphNode;
    targetNode: GraphNode;
    oppEdge?: GraphEdge;
    hasOppositeEdge: boolean;
    isSharedOppositeLine: boolean;
    isDirected: boolean;
    isCurved: boolean;
    curvature: number;
    pathD: string;
    labelX: number;
    labelY: number;
  }

  // Precompute all edge paths, non-overlapping incident port attachments & weight badge positions
  const edgeLayoutMap = useMemo(() => {
    const map = new Map<string, EdgeLayoutInfo>();
    interface EdgeGeomInternal extends EdgeLayoutInfo {
      samplePoint: (t: number, normalShift?: number) => { x: number; y: number };
      isSelfLoop: boolean;
      loopRadius: number;
    }

    const internalList: EdgeGeomInternal[] = [];
    const edgeSegments: {
      edgeId: string;
      p1: { x: number; y: number };
      p2: { x: number; y: number };
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
    }[] = [];

    // Pass 0: gather incident ports per node so indegree/outdegree edges fan around node rim cleanly
    const nodePortRequests = new Map<string, Map<string, NodePortEntry>>();
    const edgePreGeom = new Map<
      string,
      {
        oppEdge?: GraphEdge;
        hasOppositeEdge: boolean;
        isWeighted: boolean;
        isDirected: boolean;
        isSharedOppositeLine: boolean;
        curvature: number;
        naturalSrcAngle: number;
        naturalTgtAngle: number;
        srcPortKey: string;
        tgtPortKey: string;
      }
    >();

    for (const edge of data.edges) {
      if (edge.source === edge.target) continue;
      const sourceNode = nodeMap.get(edge.source);
      const targetNode = nodeMap.get(edge.target);
      if (!sourceNode || !targetNode) continue;

      const oppEdge = data.edges.find(
        e => e.id !== edge.id && e.source === edge.target && e.target === edge.source
      );
      const hasOppositeEdge = Boolean(oppEdge);
      const isDirected = Boolean(edge.directed || settings.isDirected || hasOppositeEdge);
      const isWeighted = Boolean(
        settings.isWeighted || edge.weight !== undefined || (oppEdge && oppEdge.weight !== undefined)
      );
      const stats = edgePairStats.get(edge.id) || { total: 1, index: 0 };

      const dx = targetNode.x - sourceNode.x;
      const dy = targetNode.y - sourceNode.y;
      const dist = Math.hypot(dx, dy) || 1;

      let curvature = 0;
      if (isWeighted) {
        if (stats.total > 1) {
          const offsetStep = 36;
          const centerOffset = (stats.total - 1) / 2;
          curvature = (stats.index - centerOffset) * offsetStep;
        } else if (hasOppositeEdge) {
          curvature = Math.max(34, Math.min(48, dist * 0.18));
        }
      }

      const sourceRadius = getNodeRadius(sourceNode);
      const isCurved = Math.abs(curvature) >= 1;
      const sinA = isCurved ? Math.max(-0.35, Math.min(0.35, (curvature / sourceRadius) * 0.16)) : 0;
      const curveAngle = isCurved ? Math.asin(sinA) : 0;

      const baseSrcAngle = Math.atan2(dy, dx);
      const baseTgtAngle = Math.atan2(-dy, -dx);
      const naturalSrcAngle = normalizeAngleRad(baseSrcAngle + curveAngle);
      const naturalTgtAngle = normalizeAngleRad(baseTgtAngle - curveAngle);

      const isSharedOppositeLine = hasOppositeEdge && !isCurved;
      const canonicalSharedPair =
        edge.source < edge.target ? `${edge.source}--${edge.target}` : `${edge.target}--${edge.source}`;
      const srcPortKey = isSharedOppositeLine ? `shared:${canonicalSharedPair}` : `${edge.id}:src`;
      const tgtPortKey = isSharedOppositeLine ? `shared:${canonicalSharedPair}` : `${edge.id}:tgt`;

      edgePreGeom.set(edge.id, {
        oppEdge,
        hasOppositeEdge,
        isWeighted,
        isDirected,
        isSharedOppositeLine,
        curvature,
        naturalSrcAngle,
        naturalTgtAngle,
        srcPortKey,
        tgtPortKey,
      });

      if (!nodePortRequests.has(edge.source)) nodePortRequests.set(edge.source, new Map());
      const srcMap = nodePortRequests.get(edge.source)!;
      if (!srcMap.has(srcPortKey)) {
        srcMap.set(srcPortKey, {
          key: srcPortKey,
          baseAngle: naturalSrcAngle,
          isArrow: isSharedOppositeLine && isDirected,
        });
      }

      if (!nodePortRequests.has(edge.target)) nodePortRequests.set(edge.target, new Map());
      const tgtMap = nodePortRequests.get(edge.target)!;
      if (!tgtMap.has(tgtPortKey)) {
        tgtMap.set(tgtPortKey, {
          key: tgtPortKey,
          baseAngle: naturalTgtAngle,
          isArrow: isDirected,
        });
      }
    }

    const resolvedNodePorts = new Map<string, Map<string, number>>();
    nodePortRequests.forEach((portMap, nodeId) => {
      resolvedNodePorts.set(nodeId, distributeNodePorts(Array.from(portMap.values())));
    });

    // Pass 1: compute edge curves & attachment points using resolved node ports
    for (const edge of data.edges) {
      const sourceNode = nodeMap.get(edge.source);
      const targetNode = nodeMap.get(edge.target);
      if (!sourceNode || !targetNode) continue;

      if (edge.source === edge.target) {
        const isDirected = Boolean(edge.directed || settings.isDirected);
        const stats = edgePairStats.get(edge.id) || { total: 1, index: 0 };
        const sourceRadius = getNodeRadius(sourceNode);
        const x = sourceNode.x;
        const y = sourceNode.y - sourceRadius;
        const loopRadius = Math.max(22, sourceRadius + 4) + stats.index * 16;
        const endY = isDirected ? y - 10 : y;
        const pathD = `M ${x - 10} ${y} A ${loopRadius} ${loopRadius} 0 1 1 ${x + 10} ${endY}`;
        const sampleLoop = (t: number, normalShift = 0) => {
          const angle = (t - 0.5) * Math.PI * 1.1;
          const rPos = loopRadius + 6 + normalShift;
          return {
            x: x + Math.sin(angle) * rPos,
            y: y - loopRadius * 0.55 - Math.cos(angle) * (loopRadius * 0.55 + 6 + normalShift),
          };
        };

        const info: EdgeGeomInternal = {
          edge,
          sourceNode,
          targetNode,
          oppEdge: undefined,
          hasOppositeEdge: false,
          isSharedOppositeLine: false,
          isDirected,
          isCurved: true,
          curvature: 0,
          pathD,
          labelX: x,
          labelY: y - loopRadius - 6,
          samplePoint: sampleLoop,
          isSelfLoop: true,
          loopRadius,
        };
        internalList.push(info);
        continue;
      }

      const pre = edgePreGeom.get(edge.id);
      if (!pre) continue;

      const {
        oppEdge,
        hasOppositeEdge,
        isDirected,
        isSharedOppositeLine,
        curvature,
        naturalSrcAngle,
        naturalTgtAngle,
        srcPortKey,
        tgtPortKey,
      } = pre;

      const dx = targetNode.x - sourceNode.x;
      const dy = targetNode.y - sourceNode.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;
      const nx = -uy;
      const ny = ux;

      const srcAngle = resolvedNodePorts.get(edge.source)?.get(srcPortKey) ?? naturalSrcAngle;
      const tgtAngle = resolvedNodePorts.get(edge.target)?.get(tgtPortKey) ?? naturalTgtAngle;

      const srcShift = normalizeAngleRad(srcAngle - naturalSrcAngle);
      const tgtShift = normalizeAngleRad(tgtAngle - naturalTgtAngle);

      const sourceRadius = getNodeRadius(sourceNode);
      const targetRadius = getNodeRadius(targetNode);
      const arrowOffset = isDirected ? 12.5 : 0;
      const isParallelCurved = Math.abs(curvature) >= 1;
      const startOffset = isDirected && isSharedOppositeLine ? arrowOffset : 0;

      const srcDirX = Math.cos(srcAngle);
      const srcDirY = Math.sin(srcAngle);
      const tgtDirX = Math.cos(tgtAngle);
      const tgtDirY = Math.sin(tgtAngle);

      const startX = sourceNode.x + srcDirX * (sourceRadius + startOffset);
      const startY = sourceNode.y + srcDirY * (sourceRadius + startOffset);
      const endX = targetNode.x + tgtDirX * (targetRadius + arrowOffset);
      const endY = targetNode.y + tgtDirY * (targetRadius + arrowOffset);

      const hasPortFanCurve =
        !isParallelCurved && (Math.abs(srcShift) > 0.015 || Math.abs(tgtShift) > 0.015);
      const isCurved = isParallelCurved || hasPortFanCurve;

      let pathD = '';
      let samplePoint: (t: number, normalShift?: number) => { x: number; y: number };

      if (!isCurved) {
        pathD = `M ${startX} ${startY} L ${endX} ${endY}`;
        const oppShift = isSharedOppositeLine ? 18 : 0;
        samplePoint = (t: number, normalShift = 0) => ({
          x: startX + (endX - startX) * t + nx * (oppShift + normalShift),
          y: startY + (endY - startY) * t + ny * (oppShift + normalShift),
        });
        edgeSegments.push({
          edgeId: edge.id,
          p1: { x: startX, y: startY },
          p2: { x: endX, y: endY },
          minX: Math.min(startX, endX),
          maxX: Math.max(startX, endX),
          minY: Math.min(startY, endY),
          maxY: Math.max(startY, endY),
        });
      } else {
        const chordDx = endX - startX;
        const chordDy = endY - startY;
        const chordDist = Math.hypot(chordDx, chordDy) || 1;
        const chordUx = chordDx / chordDist;
        const chordUy = chordDy / chordDist;

        let cp1x: number;
        let cp1y: number;
        let cp2x: number;
        let cp2y: number;

        if (isParallelCurved) {
          const cpDist = chordDist * 0.38;
          cp1x = startX + chordUx * cpDist + nx * curvature;
          cp1y = startY + chordUy * cpDist + ny * curvature;
          cp2x = endX - chordUx * cpDist + nx * curvature;
          cp2y = endY - chordUy * cpDist + ny * curvature;
        } else {
          // Port-aligned smooth bezier so incident edges dock cleanly around node rims
          const arm = Math.min(54, chordDist * 0.32);
          const departX = srcDirX * 0.68 + chordUx * 0.32;
          const departY = srcDirY * 0.68 + chordUy * 0.32;
          const departLen = Math.hypot(departX, departY) || 1;

          const arriveX = -tgtDirX * 0.78 + chordUx * 0.22;
          const arriveY = -tgtDirY * 0.78 + chordUy * 0.22;
          const arriveLen = Math.hypot(arriveX, arriveY) || 1;

          cp1x = startX + (departX / departLen) * arm;
          cp1y = startY + (departY / departLen) * arm;
          cp2x = endX - (arriveX / arriveLen) * arm;
          cp2y = endY - (arriveY / arriveLen) * arm;
        }

        pathD = `M ${startX} ${startY} C ${cp1x} ${cp1y} ${cp2x} ${cp2y} ${endX} ${endY}`;
        samplePoint = (t: number, normalShift = 0) => {
          const mt = 1 - t;
          const xPos =
            mt * mt * mt * startX +
            3 * mt * mt * t * cp1x +
            3 * mt * t * t * cp2x +
            t * t * t * endX;
          const yPos =
            mt * mt * mt * startY +
            3 * mt * mt * t * cp1y +
            3 * mt * t * t * cp2y +
            t * t * t * endY;
          return { x: xPos + nx * normalShift, y: yPos + ny * normalShift };
        };

        const pts = [0, 0.33, 0.67, 1].map(tt => samplePoint(tt, 0));
        for (let k = 0; k < pts.length - 1; k++) {
          edgeSegments.push({
            edgeId: edge.id,
            p1: pts[k],
            p2: pts[k + 1],
            minX: Math.min(pts[k].x, pts[k + 1].x),
            maxX: Math.max(pts[k].x, pts[k + 1].x),
            minY: Math.min(pts[k].y, pts[k + 1].y),
            maxY: Math.max(pts[k].y, pts[k + 1].y),
          });
        }
      }

      const mid = samplePoint(0.5, 0);
      internalList.push({
        edge,
        sourceNode,
        targetNode,
        oppEdge,
        hasOppositeEdge,
        isSharedOppositeLine,
        isDirected,
        isCurved: isParallelCurved,
        curvature,
        pathD,
        labelX: mid.x,
        labelY: mid.y,
        samplePoint,
        isSelfLoop: false,
        loopRadius: 0,
      });
    }

    // Pass 2: resolve non-overlapping edge weight badge positions
    if (settings.isWeighted) {
      const nodeCircles = data.nodes.map(n => ({ x: n.x, y: n.y, r: getNodeRadius(n) + 7 }));
      const nodeWeightBoxes: LabelBox[] = [];
      data.nodes.forEach(n => {
        const nw = nodeWeightLayoutMap.get(n.id);
        if (nw) {
          nodeWeightBoxes.push({ cx: n.x + nw.dx, cy: n.y + nw.dy, w: nw.w, h: nw.h });
        }
      });

      const placedBadges: LabelBox[] = [];

      // Candidate positions strictly along the edge path first, then gentle normal offsets if crowded
      const candidates: { t: number; n: number }[] = [
        { t: 0.5, n: 0 },
        { t: 0.35, n: 0 },
        { t: 0.65, n: 0 },
        { t: 0.28, n: 0 },
        { t: 0.72, n: 0 },
        { t: 0.42, n: 0 },
        { t: 0.58, n: 0 },
        { t: 0.22, n: 0 },
        { t: 0.78, n: 0 },
        { t: 0.5, n: 18 },
        { t: 0.5, n: -18 },
        { t: 0.35, n: 18 },
        { t: 0.65, n: -18 },
        { t: 0.35, n: -18 },
        { t: 0.65, n: 18 },
      ];

      const skipHeavyEdgeCrossings = draggingNodeId !== null && data.edges.length > 180;
      const nextChoiceMap = new Map<string, { t: number; n: number }>();

      for (const item of internalList) {
        if (item.edge.weight === undefined || item.edge.weight === null || String(item.edge.weight).trim() === '') continue;

        const weightStr = String(item.edge.weight);
        const badgeW = Math.max(28, weightStr.length * 8 + 14);
        const badgeH = 20;
        const prevChoice = prevEdgeBadgeChoiceRef.current.get(item.edge.id);

        let bestX = item.labelX;
        let bestY = item.labelY;
        let bestCand = candidates[0];
        let bestScore = Infinity;

        for (const cand of candidates) {
          if (item.isSelfLoop && cand.n !== 0) continue;
          const pt = item.samplePoint(cand.t, cand.n);
          const box: LabelBox = { cx: pt.x, cy: pt.y, w: badgeW, h: badgeH };

          const stabilityBonus =
            prevChoice && prevChoice.t === cand.t && prevChoice.n === cand.n ? -35 : 0;
          let score =
            Math.abs(cand.t - 0.5) * 20 +
            (cand.n !== 0 ? 600 + Math.abs(cand.n) : 0) +
            stabilityBonus;

          // 1. Avoid overlapping other placed edge weight badges (with generous 6px gap)
          for (const placed of placedBadges) {
            const area = getBoxesOverlapArea(box, placed, 6);
            if (area > 0) {
              score += 100000 + area * 150;
            }
          }

          // 2. Avoid overlapping any node circle
          for (const circle of nodeCircles) {
            if (doesCircleOverlapBox(circle.x, circle.y, circle.r, box)) {
              score += 80000;
            }
          }

          // 3. Avoid overlapping any Canvas Note card
          for (const noteBox of noteBoxes) {
            const area = getBoxesOverlapArea(box, noteBox, 6);
            if (area > 0) {
              score += 70000 + area * 120;
            }
          }

          // 4. Avoid overlapping any node weight pill (w:...)
          for (const nwBox of nodeWeightBoxes) {
            const area = getBoxesOverlapArea(box, nwBox, 5);
            if (area > 0) {
              score += 60000 + area * 120;
            }
          }

          // 5. Prefer positions clear of other crossing/adjacent edge lines (throttled during massive graph drags)
          if (!skipHeavyEdgeCrossings) {
            const padHit = Math.max(badgeW * 0.45, 14);
            for (const seg of edgeSegments) {
              if (seg.edgeId === item.edge.id) continue;
              if (
                pt.x + padHit < seg.minX ||
                pt.x - padHit > seg.maxX ||
                pt.y + padHit < seg.minY ||
                pt.y - padHit > seg.maxY
              ) {
                continue;
              }
              if (distToSegment(pt, seg.p1, seg.p2) < 13) {
                score += 300;
              }
            }
          }

          if (score < bestScore) {
            bestScore = score;
            bestX = pt.x;
            bestY = pt.y;
            bestCand = cand;
            if (score <= 0) break;
          }
        }

        item.labelX = bestX;
        item.labelY = bestY;
        nextChoiceMap.set(item.edge.id, bestCand);
        placedBadges.push({ cx: bestX, cy: bestY, w: badgeW, h: badgeH });
      }
      prevEdgeBadgeChoiceRef.current = nextChoiceMap;
    }

    for (const item of internalList) {
      map.set(item.edge.id, item);
    }
    return map;
  }, [data.edges, data.nodes, nodeMap, edgePairStats, nodeWeightLayoutMap, noteBoxes, draggingNodeId, settings.isDirected, settings.isWeighted, getNodeRadius]);

  // Shared mouse/click/touch handlers for both edge strokes and edge weight badges
  const getEdgeInteractionHandlers = (
    edge: GraphEdge,
    oppEdge: GraphEdge | undefined,
    isSharedOppositeLine: boolean,
    sourceNode: GraphNode,
    targetNode: GraphNode
  ) => ({
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      let targetEdge = edge;
      if (isSharedOppositeLine && oppEdge) {
        if (selectedEdgeId === edge.id) {
          targetEdge = oppEdge;
        } else if (selectedEdgeId === oppEdge.id) {
          targetEdge = edge;
        } else {
          const world = screenToWorld(e.clientX, e.clientY);
          const distToSource = Math.hypot(world.x - sourceNode.x, world.y - sourceNode.y);
          const distToTarget = Math.hypot(world.x - targetNode.x, world.y - targetNode.y);
          targetEdge = distToTarget <= distToSource ? edge : oppEdge;
        }
      }

      const isMulti = e.ctrlKey || e.metaKey || e.shiftKey || activeTool === 'lasso';
      setIsLassoSelected(false);
      if (isMulti) {
        const baseNodes = selectedNodeId && !selectedNodeIds.includes(selectedNodeId)
          ? [...selectedNodeIds, selectedNodeId]
          : selectedNodeIds;
        const baseEdges = selectedEdgeId && !selectedEdgeIds.includes(selectedEdgeId)
          ? [...selectedEdgeIds, selectedEdgeId]
          : selectedEdgeIds;
        const nextEdges = baseEdges.includes(targetEdge.id)
          ? baseEdges.filter(id => id !== targetEdge.id)
          : [...baseEdges, targetEdge.id];
        onBatchSelect?.(baseNodes, nextEdges);
        onSelectEdge(nextEdges[nextEdges.length - 1] || null);
        return;
      }
      onSelectEdge(targetEdge.id);
      onSelectNode(null);
      onBatchSelect?.([], [targetEdge.id]);
    },
    onMouseDown: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (e.button !== 0) return;
      setIsLassoSelected(false);
    },
    onTouchStart: (e: React.TouchEvent) => {
      e.stopPropagation();
      if (e.touches.length !== 1) return;
      setIsLassoSelected(false);
    },
    onMouseEnter: (e: React.MouseEvent) => {
      if (isSharedOppositeLine && oppEdge) {
        const world = screenToWorld(e.clientX, e.clientY);
        const distToSource = Math.hypot(world.x - sourceNode.x, world.y - sourceNode.y);
        const distToTarget = Math.hypot(world.x - targetNode.x, world.y - targetNode.y);
        setHoveredEdgeId(distToTarget <= distToSource ? edge.id : oppEdge.id);
      } else {
        setHoveredEdgeId(edge.id);
      }
    },
    onMouseMove: (e: React.MouseEvent) => {
      if (isSharedOppositeLine && oppEdge) {
        const world = screenToWorld(e.clientX, e.clientY);
        const distToSource = Math.hypot(world.x - sourceNode.x, world.y - sourceNode.y);
        const distToTarget = Math.hypot(world.x - targetNode.x, world.y - targetNode.y);
        const targetId = distToTarget <= distToSource ? edge.id : oppEdge.id;
        if (hoveredEdgeId !== targetId) {
          setHoveredEdgeId(targetId);
        }
      }
    },
    onMouseLeave: () => setHoveredEdgeId(null),
  });

  // Render edge stroke path (Straight, Curved, or Self-loop)
  const renderEdgePath = (edge: GraphEdge) => {
    const layout = edgeLayoutMap.get(edge.id);
    if (!layout) return null;

    const { sourceNode, targetNode, oppEdge, isSharedOppositeLine, isDirected, pathD } = layout;
    const isSelected = selectedEdgeId === edge.id || selectedEdgeIds.includes(edge.id);
    const isHovered = hoveredEdgeId === edge.id;

    const algoEdgeHighlight = currentStep?.highlightedEdges.find(h => h.edgeId === edge.id);
    const defaultColor = canvasPalette.edgeDefault;
    const hoveredColor = canvasPalette.edgeHover;
    const rawEdgeColor = edge.color && edge.color !== '#64748b' ? edge.color : null;
    const edgeActualColor = rawEdgeColor ? (isLight ? resolveLightEdgeStroke(rawEdgeColor) : rawEdgeColor) : defaultColor;
    const rawHighlightColor = algoEdgeHighlight?.color ? (isLight ? resolveLightEdgeStroke(algoEdgeHighlight.color) : algoEdgeHighlight.color) : null;
    const effectiveEdgeColor = rawHighlightColor || (isHovered && !isSelected ? hoveredColor : edgeActualColor);
    const strokeWidth = isSelected || algoEdgeHighlight ? 5 : isHovered ? 4 : 3.2;
    const markerId = getMarkerId(effectiveEdgeColor);
    const handlers = getEdgeInteractionHandlers(edge, oppEdge, isSharedOppositeLine, sourceNode, targetNode);

    return (
      <g key={edge.id} className="edge-group cursor-pointer" {...handlers}>
        <path d={pathD} fill="none" stroke="transparent" strokeWidth="16" />
        {isSelected && (
          <path
            d={pathD}
            fill="none"
            stroke={canvasPalette.edgeSelect}
            strokeWidth={strokeWidth + 5}
            strokeOpacity="0.45"
            strokeLinecap="round"
          />
        )}
        <path
          d={pathD}
          fill="none"
          stroke={effectiveEdgeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={algoEdgeHighlight?.style === 'dashed' ? '5,5' : undefined}
          markerEnd={isDirected ? `url(#${markerId})` : undefined}
        />
      </g>
    );
  };

  // Render edge weight badge in dedicated upper layer so no edge line cuts through any weight pill
  const renderEdgeBadge = (edge: GraphEdge) => {
    if (!settings.isWeighted || edge.weight === undefined || edge.weight === null || String(edge.weight).trim() === '') return null;
    const layout = edgeLayoutMap.get(edge.id);
    if (!layout) return null;

    const { sourceNode, targetNode, oppEdge, isSharedOppositeLine, labelX, labelY } = layout;
    const isSelected = selectedEdgeId === edge.id || selectedEdgeIds.includes(edge.id);
    const isHovered = hoveredEdgeId === edge.id;
    const hoveredColor = canvasPalette.edgeHover;
    const weightStr = String(edge.weight);
    const badgeWidth = Math.max(28, weightStr.length * 8 + 14);
    const badgeHeight = 20;
    const handlers = getEdgeInteractionHandlers(edge, oppEdge, isSharedOppositeLine, sourceNode, targetNode);

    return (
      <g
        key={`badge-${edge.id}`}
        transform={`translate(${labelX}, ${labelY})`}
        className="edge-badge cursor-pointer select-none"
        {...handlers}
      >
        <rect
          x={-badgeWidth / 2}
          y={-badgeHeight / 2}
          width={badgeWidth}
          height={badgeHeight}
          rx="6"
          fill={canvasPalette.badgeFill}
          stroke={isSelected ? canvasPalette.badgeStrokeSelect : isHovered ? hoveredColor : canvasPalette.badgeStrokeDefault}
          strokeWidth={isLight ? '1' : '1.8'}
          filter={isLight ? undefined : 'url(#badge-shadow)'}
        />
        <text
          textAnchor="middle"
          dy="4.2"
          fill={isSelected ? canvasPalette.badgeTextSelect : isHovered ? hoveredColor : canvasPalette.badgeTextDefault}
          fontSize="12"
          fontFamily={CANVAS_MONO_FONT}
          fontWeight="800"
          style={{ fontWeight: 800 }}
        >
          {edge.weight}
        </text>
      </g>
    );
  };

  // Render individual Node
  const renderNode = (node: GraphNode) => {
    const isSelected = selectedNodeId === node.id || selectedNodeIds.includes(node.id);
    const isHovered = hoveredNodeId === node.id;
    const isConnectSource = connectSourceId === node.id;
    const isNodeInBatch = allSelectedNodesForLasso.some(n => n.id === node.id);
    const isDragging = draggingNodeId === node.id || (draggingNodeId !== null && (isNodeInBatch || batchDragStartPositionsRef.current.has(node.id)));

    // Algorithm state overrides
    const isActiveAlgo = currentStep?.activeNodes.includes(node.id);
    const isVisitedAlgo = currentStep?.visitedNodes.includes(node.id);
    const isFrontierAlgo = currentStep?.frontierNodes.includes(node.id);
    const algoNodeColor = currentStep?.nodeColors?.[node.id];
    const annotation = currentStep?.nodeAnnotations[node.id] || node.annotation;

    const baseColor = algoNodeColor || node.color;
    const isThemeDefaultNode = !algoNodeColor && (!node.color || node.color.toLowerCase() === DEFAULT_NODE_COLOR);
    const lightStatePair = isLight
      ? algoNodeColor
        ? resolveLightNodeStatePair(algoNodeColor)
        : isActiveAlgo
        ? LIGHT_GRAPH_STATE_PAIRS.primary
        : isFrontierAlgo
        ? LIGHT_GRAPH_STATE_PAIRS.frontier
        : isVisitedAlgo
        ? LIGHT_GRAPH_STATE_PAIRS.visited
        : !isThemeDefaultNode
        ? resolveLightNodeStatePair(baseColor)
        : null
      : null;
    const nodeFill = lightStatePair
      ? lightStatePair.fill
      : isThemeDefaultNode
      ? isSelected && isLight
        ? LIGHT_PAPER_INK_PALETTE.primarySoftBg
        : canvasPalette.nodeDefaultFill
      : baseColor;
    const nodeStroke = isSelected
      ? canvasPalette.nodeSelectStroke
      : lightStatePair
      ? lightStatePair.stroke
      : isThemeDefaultNode
      ? canvasPalette.nodeDefaultStroke
      : canvasPalette.nodeColoredStroke;
    const nodeTextColor = lightStatePair
      ? lightStatePair.text
      : isThemeDefaultNode
      ? isSelected && isLight
        ? LIGHT_PAPER_INK_PALETTE.primaryBlue
        : canvasPalette.nodeDefaultText
      : getContrastTextColor(baseColor, isLight);
    const r = getNodeRadius(node);
    const fontSize = getNodeFontSize(node);

    // Cursor styling: Clean grab/grabbing indicator
    const cursorClass = isDragging ? 'cursor-grabbing' : 'cursor-grab';

    return (
      <g
        key={node.id}
        transform={`translate(${node.x}, ${node.y})`}
        className={`node-group ${cursorClass} select-none`}
        onMouseDown={e => handleNodeMouseDown(e, node)}
        onTouchStart={e => handleNodeTouchStart(e, node)}
        onDoubleClick={e => handleNodeDoubleClick(e, node)}
        onMouseEnter={() => setHoveredNodeId(node.id)}
        onMouseLeave={() => setHoveredNodeId(null)}
      >
        {/* Outer Halo on Selection or Algorithm Focus */}
        {(isSelected || isActiveAlgo || isConnectSource) && (
          <circle
            r={r + 7}
            fill="none"
            stroke={
              isActiveAlgo
                ? isLight
                  ? LIGHT_PAPER_INK_PALETTE.primaryBlue
                  : '#f59e0b'
                : canvasPalette.haloAccent
            }
            strokeWidth="2.5"
            strokeDasharray={isActiveAlgo ? '4,4' : undefined}
          />
        )}

        {/* Frontier (Queue/Stack) Ring */}
        {isFrontierAlgo && !isActiveAlgo && (
          <circle
            r={r + 5}
            fill="none"
            stroke={isLight ? LIGHT_GRAPH_STATE_PAIRS.frontier.stroke : '#f59e0b'}
            strokeWidth="2"
            opacity="0.85"
          />
        )}

        {/* Main Node Circle */}
        <circle
          r={r}
          fill={nodeFill}
          stroke={nodeStroke}
          strokeWidth={isSelected ? (isLight ? '2.4' : '3.4') : isLight ? '2' : isThemeDefaultNode ? '2.5' : '2.4'}
          filter={undefined}
        />

        {/* Node Index / Label with high-contrast luminance text and fat font */}
        <text
          textAnchor="middle"
          dy={fontSize * 0.35}
          fill={nodeTextColor}
          fontSize={fontSize}
          fontFamily={CANVAS_MONO_FONT}
          fontWeight="900"
          style={{ fontWeight: 900 }}
          pointerEvents="none"
        >
          {node.label}
        </text>

        {/* Badge (e.g. Root, Hub, Cut) */}
        {node.badge && (
          <g transform={`translate(0, ${-r - 8})`}>
            <rect
              x="-18"
              y="-7"
              width="36"
              height="14"
              rx="4"
              fill={isLight ? LIGHT_GRAPH_STATE_PAIRS.critical.fill : canvasPalette.badgeFill}
              stroke={isLight ? LIGHT_GRAPH_STATE_PAIRS.critical.stroke : '#ef4444'}
              strokeWidth="1"
              filter={isLight ? undefined : 'url(#badge-shadow)'}
            />
            <text
              textAnchor="middle"
              dy="3.5"
              fill={isLight ? LIGHT_GRAPH_STATE_PAIRS.critical.text : '#ef4444'}
              fontSize="9"
              fontWeight="700"
            >
              {node.badge}
            </text>
          </g>
        )}

        {/* Node Weight Badge (supports number, char, or string with smart non-overlapping placement) */}
        {(() => {
          const nw = nodeWeightLayoutMap.get(node.id);
          if (!nw) return null;
          return (
            <g transform={`translate(${nw.dx}, ${nw.dy})`} className="pointer-events-none">
              <rect
                x={-nw.w / 2}
                y={-nw.h / 2}
                width={nw.w}
                height={nw.h}
                rx="9"
                fill={canvasPalette.badgeFill}
                stroke={isSelected ? canvasPalette.badgeStrokeSelect : canvasPalette.badgeStrokeDefault}
                strokeWidth={isLight ? '1' : '2'}
                filter={isLight ? undefined : 'url(#badge-shadow)'}
              />
              <text
                textAnchor="middle"
                dy="4"
                fill={isSelected ? canvasPalette.badgeTextSelect : canvasPalette.badgeTextDefault}
                fontSize="10.5"
                fontFamily={CANVAS_MONO_FONT}
                fontWeight="900"
                style={{ fontWeight: 900 }}
              >
                {`w:${nw.wStr}`}
              </text>
            </g>
          );
        })()}

        {/* Annotation (e.g. dist: 4, low: 1, SCC #1) */}
        {annotation && (() => {
          const nw = nodeWeightLayoutMap.get(node.id);
          const annotY = nw?.isBelow ? r + 34 : r + 14;
          return (
            <g transform={`translate(0, ${annotY})`}>
              <rect
                x={-Math.max(24, annotation.length * 4.5)}
                y="-9"
                width={Math.max(48, annotation.length * 9)}
                height="18"
                rx="5"
                fill={isLight ? LIGHT_PAPER_INK_PALETTE.primarySoftBg : canvasPalette.badgeFill}
                stroke={canvasPalette.annotStroke}
                strokeWidth={isLight ? '1.2' : '2'}
                filter={isLight ? undefined : 'url(#badge-shadow)'}
              />
              <text
                textAnchor="middle"
                dy="4"
                fill={canvasPalette.annotText}
                fontSize="10.5"
                fontFamily={CANVAS_MONO_FONT}
                fontWeight="900"
                style={{ fontWeight: 900 }}
              >
                {annotation}
              </text>
            </g>
          );
        })()}
      </g>
    );
  };

  // Collect unique colors for SVG marker arrowheads
  const arrowheadColors = useMemo(() => {
    const colors = new Set<string>();
    // Default & high-contrast UI state colors
    colors.add('#e5e1d8'); // default edge charcoal dark
    colors.add('#3f4752'); // default edge soft light
    colors.add('#c79d63'); // hovered/selected charcoal sandstone
    colors.add('#d6ad74'); // warm amber accent
    colors.add('#f0eee9'); // cream white
    colors.add('#94a3b8'); // legacy slate
    colors.add('#cbd5e1'); // light slate
    colors.add('#334155'); // slate-700
    colors.add('#64748b'); // default edge raw slate
    colors.add('#52525b'); // legacy dark fallback
    colors.add('#0f172a'); // hovered edge light
    colors.add('#38bdf8'); // sky-400
    colors.add('#2563eb'); // selected light (Blue-600)
    colors.add('#a1a1aa'); // legacy hovered dark
    colors.add('#f8fafc'); // white / light slate
    colors.add('#ffffff'); // pure white
    colors.add('#10b981'); // success / MST
    colors.add('#ef4444'); // error / bridge
    colors.add('#f59e0b'); // active / relax
    colors.add('#8b5cf6'); // purple
    colors.add('#ec4899'); // pink
    Object.values(CANVAS_THEME_PALETTES).forEach(palette => {
      colors.add(palette.edgeDefault.toLowerCase());
      colors.add(palette.edgeHover.toLowerCase());
      colors.add(palette.edgeSelect.toLowerCase());
      colors.add(palette.lassoAccent.toLowerCase());
    });
    LIGHT_ARROWHEAD_HEXES.forEach(c => colors.add(c.toLowerCase()));

    CP_PALETTE.forEach(p => {
      if (p.color) colors.add(p.color.toLowerCase());
    });
    data.edges.forEach(e => {
      if (e.color) {
        colors.add(e.color.toLowerCase());
        colors.add(resolveLightEdgeStroke(e.color).toLowerCase());
      }
    });
    currentStep?.highlightedEdges.forEach(h => {
      if (h.color) {
        colors.add(h.color.toLowerCase());
        colors.add(resolveLightEdgeStroke(h.color).toLowerCase());
      }
    });
    return Array.from(colors);
  }, [data.edges, currentStep]);

  return (
    <div
      ref={containerRef}
      data-tour="canvas-stage"
      className={`relative w-full h-full overflow-hidden select-none flex-1 touch-none transition-colors ${
        isPanning
          ? isHorizontalPanLocked
            ? 'cursor-ns-resize'
            : 'cursor-grabbing'
          : isWhiteboardTool
            ? 'cursor-crosshair'
            : 'cursor-default'
      }`}
      style={{ backgroundColor: canvasPalette.bg, isolation: 'isolate' }}
      onContextMenu={e => e.preventDefault()}
      onWheel={handleWheel}
      onMouseDown={handleCanvasMouseDown}
      onDoubleClick={handleCanvasDoubleClick}
      onMouseLeave={() => {
        laserHoverPosRef.current = null;
        if (eraserCursorRef.current) {
          eraserCursorRef.current.setAttribute('opacity', '0');
        }
      }}
      onTouchStart={e => {
        lastTouchTimeRef.current = performance.now();
        if (e.touches.length === 2) {
          lastPinchDistRef.current = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          twoFingerPanMidRef.current = {
            x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
            y: (e.touches[0].clientY + e.touches[1].clientY) / 2,
          };
          setIsPanning(false);
          isLassoingRef.current = false;
          activeLassoPointsRef.current = [];
          setActiveLassoPoints([]);
          resetWhiteboardInteractions();
          return;
        }
        if (e.touches.length === 1) {
          const touch = e.touches[0];
          if (connectSourceId) {
            setConnectSourceId(null);
          }
          if (activeTool === 'pen') {
            startInkStroke(screenToWorld(touch.clientX, touch.clientY));
            return;
          }
          if (activeTool === 'eraser') {
            isErasingRef.current = true;
            sweepEraserAt(screenToWorld(touch.clientX, touch.clientY));
            return;
          }
          if (activeTool === 'laser') {
            startLaserPoint(screenToWorld(touch.clientX, touch.clientY));
            return;
          }
          if (activeTool === 'lasso') {
            isLassoingRef.current = true;
            const world = screenToWorld(touch.clientX, touch.clientY);
            activeLassoPointsRef.current = [world];
            setActiveLassoPoints([world]);
            return;
          }
          if (activeTool === 'node') {
            lastAddedNodeTimeRef.current = performance.now();
            const { x, y } = screenToWorld(touch.clientX, touch.clientY);
            onAddNode(x, y);
            showToast('Added new node');
            return;
          }
          if (activeTool === 'select') {
            const now = performance.now();
            const last = lastCanvasClickRef.current;
            if (last && now - last.time < 350 && Math.hypot(touch.clientX - last.x, touch.clientY - last.y) < 28) {
              lastCanvasClickRef.current = null;
              lastAddedNodeTimeRef.current = now;
              const { x, y } = screenToWorld(touch.clientX, touch.clientY);
              onAddNode(x, y);
              showToast('Added new node');
              return;
            }
            lastCanvasClickRef.current = { time: now, x: touch.clientX, y: touch.clientY };

            setIsPanning(true);
            panStartRef.current = { x: touch.clientX - viewTransform.x, y: touch.clientY - viewTransform.y };
            onSelectNode(null);
            onSelectEdge(null);
            onSelectText?.(null);
            onBatchSelect?.([], []);
            setIsLassoSelected(false);
            setConnectSourceId(null);
          }
        }
      }}
    >
      <svg
        id="graph-canvas-svg"
        ref={svgRef}
        data-view-x={viewTransform.x}
        data-view-y={viewTransform.y}
        data-view-scale={viewTransform.scale}
        className="w-full h-full block"
        style={{ backgroundColor: canvasPalette.bg, contain: 'strict' }}
      >
        {/* Solid Canvas Background rect to guarantee clean frame clears without WebKit/Chromium dirty-rect trails */}
        <rect data-canvas-bg="true" width="100%" height="100%" fill={canvasPalette.bg} />

        <defs>
          {/* Subtle Grid Dot Pattern for Canvas Orientation */}
          <pattern id="canvas-grid-dots" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="14" cy="14" r={canvasPalette.gridRadius} fill={canvasPalette.gridDot} opacity={canvasPalette.gridOpacity} />
          </pattern>

          {/* Elevated Drop Shadow Filter for Nodes in Light Mode */}
          <filter id="node-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0f172a" floodOpacity={isLight ? 0.12 : 0.45} />
          </filter>

          {/* Crisp Shadow Filter for Badges */}
          <filter id="badge-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#000000" floodOpacity={isLight ? 0.12 : 0.55} />
          </filter>

          {/* Dynamic Arrowheads for each color - Crisp, professional solid triangle with clean docking */}
          {arrowheadColors.map(c => {
            const id = getMarkerId(c);
            return (
              <marker
                key={id}
                id={id}
                viewBox="0 0 14 14"
                refX="2.5"
                refY="7"
                markerUnits="userSpaceOnUse"
                markerWidth="14"
                markerHeight="14"
                orient="auto-start-reverse"
              >
                <path
                  d="M 1.5 2 L 12.5 7 L 1.5 12 Z"
                  fill={c}
                  stroke={c}
                  strokeWidth="0.8"
                  strokeLinejoin="round"
                />
              </marker>
            );
          })}
          {/* Fallback default arrowhead in case any unusual color is referenced */}
          <marker
            id="arrowhead-default"
            viewBox="0 0 14 14"
            refX="2.5"
            refY="7"
            markerUnits="userSpaceOnUse"
            markerWidth="14"
            markerHeight="14"
            orient="auto-start-reverse"
          >
            <path
              d="M 1.5 2 L 12.5 7 L 1.5 12 Z"
              fill={canvasPalette.edgeDefault}
              stroke={canvasPalette.edgeDefault}
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
          </marker>
        </defs>

        {/* Pan/Zoom World Container: Clean Solid Canvas with subtle dot orientation */}
        <g transform={`translate(${viewTransform.x}, ${viewTransform.y}) scale(${viewTransform.scale})`}>
          {/* Subtle Dot Grid Layer */}
          <rect x="-100000" y="-100000" width="200000" height="200000" fill="url(#canvas-grid-dots)" pointerEvents="none" />

          {/* Edges Layer */}
          <g className={`edges-layer ${isWhiteboardTool ? 'pointer-events-none' : ''}`}>{renderedEdges.map(renderEdgePath)}</g>

          {/* Edge Weight Badges Layer (rendered above all edge lines for unobstructed readability) */}
          <g className={`edge-badges-layer ${isWhiteboardTool ? 'pointer-events-none' : ''}`}>{renderedEdges.map(renderEdgeBadge)}</g>

          {/* Selection Lasso Enclosure (Shown whenever a lasso loop marked any entities on the canvas) */}
          {isLassoSelected && activeLassoPoints.length < 2 && displayLassoPoints.length >= 3 && (
            <g
              className={`selection-lasso select-none transition-opacity ${draggingNodeId ? 'cursor-grabbing' : 'cursor-grab'}`}
              onMouseDown={handleLassoMouseDown}
              onTouchStart={handleLassoTouchStart}
            >
              {/* Invisible wider boundary stroke to make grabbing effortless */}
              <path
                d={pointsToSvgPath(displayLassoPoints)}
                fill="none"
                stroke="transparent"
                strokeWidth="28"
                className="cursor-grab active:cursor-grabbing pointer-events-auto"
              />
              <path
                d={pointsToSvgPath(displayLassoPoints)}
                fill={canvasPalette.lassoFill}
                stroke={canvasPalette.lassoSoftStroke}
                strokeWidth="4"
                strokeLinejoin="round"
                className="cursor-grab active:cursor-grabbing pointer-events-auto"
              />
              <path
                d={pointsToSvgPath(displayLassoPoints)}
                fill="none"
                stroke={canvasPalette.lassoAccent}
                strokeWidth="2"
                strokeDasharray="6,4"
                strokeLinejoin="round"
                filter={isLight ? undefined : 'drop-shadow(0 0 6px rgba(56, 189, 248, 0.35))'}
                className="pointer-events-none"
              />

              {/* Move Indicator Badge at the top of the lasso enclosure */}
              {lassoBBox && (
                <g
                  transform={`translate(${lassoBBox.cx}, ${lassoBBox.minY - 14})`}
                  className="cursor-grab active:cursor-grabbing pointer-events-auto select-none"
                >
                  <rect
                    x="-50"
                    y="-12"
                    width="100"
                    height="24"
                    rx="12"
                    fill={canvasPalette.lassoBadgeFill}
                    stroke={canvasPalette.lassoBadgeStroke}
                    strokeWidth="1.5"
                    filter={isLight ? undefined : 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))'}
                  />
                  <text
                    textAnchor="middle"
                    dy="4.5"
                    fill="#ffffff"
                    fontSize="11"
                    fontFamily={CANVAS_MONO_FONT}
                    fontWeight="700"
                  >
                    ✥ Move Area
                  </text>
                </g>
              )}
            </g>
          )}

          {/* Temporary Connecting Edge when dragging in connect mode */}
          {connectSourceId && mousePos && nodeMap.get(connectSourceId) && (() => {
            const src = nodeMap.get(connectSourceId)!;
            const dx = mousePos.x - src.x;
            const dy = mousePos.y - src.y;
            const dist = Math.hypot(dx, dy) || 1;
            const ux = dx / dist;
            const uy = dy / dist;
            const arrowOffset = settings.isDirected ? 10 : 0;
            const x2 = mousePos.x - ux * arrowOffset;
            const y2 = mousePos.y - uy * arrowOffset;
            return (
              <line
                x1={src.x}
                y1={src.y}
                x2={x2}
                y2={y2}
                stroke={canvasPalette.lassoAccent}
                strokeWidth="3.2"
                strokeDasharray="5,5"
                className="pointer-events-none"
                markerEnd={settings.isDirected ? `url(#${getMarkerId(canvasPalette.lassoAccent)})` : undefined}
              />
            );
          })()}

          {/* Nodes Layer */}
          <g className={`nodes-layer ${isWhiteboardTool ? 'pointer-events-none' : ''}`}>{data.nodes.map(renderNode)}</g>

          {/* Whiteboard Freehand Ink & Highlighter Layer (Exports cleanly to SVG & PNG) */}
          <g className="ink-layer pointer-events-none">
            {visibleStrokes
              .filter(s => s.mode === 'highlighter')
              .concat(visibleStrokes.filter(s => s.mode !== 'highlighter'))
              .map(stroke => {
                const pathD = pointsToSmoothInkPath(stroke.points);
                const isMarked = selectedStrokeSet.has(stroke.id);
                const isHighlighter = stroke.mode === 'highlighter';
                const strokeOpacity = pendingErasedIds.has(stroke.id)
                  ? isHighlighter ? 0.1 : 0.14
                  : isHighlighter ? 0.34 : 1;
                return (
                  <React.Fragment key={stroke.id}>
                    {isMarked && (
                      <path
                        data-lasso-marked-stroke={stroke.id}
                        d={pathD}
                        fill="none"
                        stroke={canvasPalette.lassoAccent}
                        strokeWidth={stroke.width + 6}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeOpacity={isHighlighter ? 0.38 : 0.42}
                      />
                    )}
                    <path
                      d={pathD}
                      fill="none"
                      stroke={resolveInkStrokeColor(stroke.color, theme)}
                      strokeWidth={stroke.width}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeOpacity={strokeOpacity}
                    />
                  </React.Fragment>
                );
              })}
            <path
              ref={liveInkPathRef}
              data-transient="true"
              d=""
              fill="none"
              stroke={activePenHex}
              strokeWidth={activePenWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={penMode === 'highlighter' ? 0.34 : 1}
            />
            <circle
              ref={eraserCursorRef}
              data-transient="true"
              cx={0}
              cy={0}
              r={14}
              fill="rgba(244, 63, 94, 0.1)"
              stroke={isLight ? LIGHT_GRAPH_STATE_PAIRS.critical.stroke : '#fb7185'}
              strokeWidth={Math.max(1, 1.5 / viewTransform.scale)}
              strokeDasharray="3,2"
              opacity={0}
            />
          </g>

          {/* Active Real-Time Lasso Path (Rendered on top of everything while tracking) */}
          {activeLassoPoints.length > 1 && (
            <g className="active-lasso pointer-events-none">
              {/* Semi-transparent closed preview */}
              <path
                d={pointsToSvgPath(activeLassoPoints)}
                fill={canvasPalette.lassoFill}
                stroke="none"
              />
              {/* Active drawn path line */}
              <path
                d={activeLassoPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')}
                fill="none"
                stroke={canvasPalette.lassoAccent}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={isLight ? "drop-shadow(0 0 4px rgba(37, 99, 235, 0.4))" : "drop-shadow(0 0 5px rgba(56, 189, 248, 0.45))"}
              />
              {/* Dashed closing line back to loop origin */}
              <line
                x1={activeLassoPoints[activeLassoPoints.length - 1].x}
                y1={activeLassoPoints[activeLassoPoints.length - 1].y}
                x2={activeLassoPoints[0].x}
                y2={activeLassoPoints[0].y}
                stroke={canvasPalette.lassoAccent}
                strokeWidth="1.5"
                strokeDasharray="4,4"
                opacity="0.8"
              />
              {/* Anchor point at origin */}
              <circle
                cx={activeLassoPoints[0].x}
                cy={activeLassoPoints[0].y}
                r="4.5"
                fill={canvasPalette.lassoAccent}
                stroke={canvasPalette.lassoDotStroke}
                strokeWidth="2"
              />
            </g>
          )}
        </g>
      </svg>

      {/* World-Space Canvas Notes & Borderless Floating Texts Overlay (Zooms & Pans smoothly with the SVG canvas) */}
      {(visibleNotes.length > 0 || visibleTexts.length > 0) && (
        <div
          className={`absolute top-0 left-0 origin-top-left pointer-events-none z-20 ${
            isWhiteboardTool || activeTool === 'lasso' || isLassoSelected || activeLassoPoints.length > 0
              ? '[&_*]:!pointer-events-none'
              : ''
          }`}
          style={{
            transform: `translate(${viewTransform.x}px, ${viewTransform.y}px) scale(${viewTransform.scale})`,
          }}
        >
          <Suspense fallback={null}>
            {visibleNotes.map(note => (
              <CanvasNoteCard
                key={note.id}
                note={note}
                viewScale={viewTransform.scale}
                theme={theme}
                isSelected={selectedNoteSet.has(note.id)}
                autoFocus={note.id === newlyAddedNoteId}
                onUpdateNote={(id, updates) => onUpdateNote?.(id, updates)}
                onCommitHistory={onCommitNoteHistory}
                onDeleteNote={id => onDeleteNote?.(id)}
                onBringToFront={onBringNoteToFront}
              />
            ))}
            {visibleTexts.map(textItem => (
              <CanvasTextItem
                key={textItem.id}
                item={textItem}
                viewScale={viewTransform.scale}
                theme={theme}
                isSelected={textItem.id === selectedTextId}
                isLassoSelected={selectedTextSet.has(textItem.id)}
                autoFocus={textItem.id === newlyAddedTextId}
                onSelect={onSelectText}
                onUpdateText={(id, updates) => onUpdateText?.(id, updates)}
                onCommitHistory={onCommitTextHistory}
                onDeleteText={id => onDeleteText?.(id)}
                onDuplicateText={onDuplicateText}
                onBringToFront={onBringTextToFront}
                onAnnounceStatus={announceA11yStatus}
              />
            ))}
          </Suspense>
        </div>
      )}

      {/* Ephemeral 60-120fps Whiteboard Laser Pointer Canvas Overlay */}
      <canvas
        ref={laserCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none z-30"
        aria-hidden="true"
      />

      {/* Polite screen reader announcements for keyboard text movements */}
      <div className="sr-only" aria-live="polite">
        {a11yStatusMessage}
      </div>

      {/* Interactive Toast Notification (cleanly centered top banner that fades) */}
      {toastMessage && (
        <div className={`absolute ${isWhiteboardTool ? 'top-16' : 'top-4'} left-1/2 -translate-x-1/2 backdrop-blur-md px-4 py-1.5 rounded-full text-xs font-medium shadow-2xl border pointer-events-none animate-slide-up flex items-center gap-2 z-30 ${canvasPalette.toastClass}`}>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
});
