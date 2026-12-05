import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandLogo';
import { AlgorithmType, CanvasTool, GraphSettings, ThemeMode } from '../types/graph';
import { getThemeMeta } from '../utils/themes';

export type TourPhase = 'idle' | 'welcome' | 'active';

export interface GuidedTourProps {
  phase: TourPhase;
  stepIndex: number;
  theme: ThemeMode;
  activeTool: CanvasTool;
  settings: GraphSettings;
  isPhysicsActive: boolean;
  isAlgorithmOpen: boolean;
  isInspectorOpen?: boolean;
  onStartTour: () => void;
  onStepChange: (nextIndex: number) => void;
  onDismissTour: (completed?: boolean) => void;
  // Interactive activity hooks
  onLoadTourWeightedSample: () => void;
  onApplyDirectedTree: () => void;
  onTogglePhysics: () => void;
  onRunAlgorithm: (algo: AlgorithmType) => void;
  onCloseAlgorithm: () => void;
  onSelectTool: (tool: CanvasTool) => void;
  onToggleTheme: () => void;
  onEnsureLeftPanelOpen: (open: boolean) => void;
  onSwitchLeftTab?: (tab: 'editor' | 'algorithms' | 'presets') => void;
  onAddSampleText?: () => void;
  onInspectFirstNode?: () => void;
  onGenerateSamplePreset?: () => void;
  onFitView?: () => void;
}

interface SpotRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface TourStepConfig {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  highlights: string[];
  shortcut?: string;
  hint: string;
  activityLabel: string;
  preferredSide: 'right' | 'left' | 'bottom' | 'top';
  getSelector: (isDesktop: boolean, state: { isAlgoOpen: boolean; isInspectorOpen: boolean }) => string;
  prepare?: (ctx: TourPrepContext) => void;
}

interface TourPrepContext {
  isDesktop: boolean;
  onEnsureLeftPanelOpen: (open: boolean) => void;
  onSwitchLeftTab?: (tab: 'editor' | 'algorithms' | 'presets') => void;
  onCloseAlgorithm: () => void;
  onSelectTool: (tool: CanvasTool) => void;
}

const SAMPLE_ACTIVATION_DELAY_MS = 260;

const TOUR_STEPS: TourStepConfig[] = [
  {
    id: 'edge-input',
    eyebrow: '01 · TEXT EDITOR & QUICK COPY',
    title: 'Multi-Tabs, Formats & 1-Click Copy',
    description:
      'Write or paste graphs cleanly and watch the canvas sync in real time. Supports multiple independent tabs (+ New) and automatic multi-testcase (T) splitting.',
    highlights: [
      'Formats: u v [w] edges, N M headers, LeetCode arrays, Parent Arrays & Adjacency Matrices',
      '1-Click Copy: Copy All (N M + edges), Copy Node count (N), Copy Edge count (M), or Copy Edges List',
      'Customize Nodes (N) directly or reset to Auto, and track highlighted lines when selecting edges',
    ],
    hint: 'Activity: Edit text directly or click below to load a sample weighted graph.',
    activityLabel: 'Load Weighted Graph Sample',
    preferredSide: 'right',
    getSelector: isDesktop => (isDesktop ? '[data-tour="edge-textarea"]' : '[data-tour="canvas-stage"]'),
    prepare: ({ onCloseAlgorithm, onEnsureLeftPanelOpen, onSwitchLeftTab }) => {
      onCloseAlgorithm();
      onSwitchLeftTab?.('editor');
      onEnsureLeftPanelOpen(true);
    },
  },
  {
    id: 'notes-text',
    eyebrow: '02 · NOTES & TEACHING TEXT',
    title: 'Sticky Notes & Borderless Canvas Labels',
    description:
      'Annotate proofs, complexity bounds, and recurrence relations right beside your graph using collapsible Sticky Notes or borderless Floating Text.',
    highlights: [
      'Note Cards: Movable, resizable, minimizable cards with titles & font-size controls',
      'Floating Text (T): Sans or Monospace font, Bold, S/M/L presets, alignment & soft readability backdrop',
      'Included automatically in compressed Share URLs and SVG / PNG image exports',
    ],
    shortcut: 'T',
    hint: 'Activity: Click Note or Text in the panel, or drop a sample teaching label now.',
    activityLabel: 'Add Sample Canvas Text',
    preferredSide: 'right',
    getSelector: isDesktop => (isDesktop ? '[data-tour="notes-text-actions"]' : '[data-tour="canvas-stage"]'),
    prepare: ({ isDesktop, onCloseAlgorithm, onEnsureLeftPanelOpen, onSwitchLeftTab }) => {
      onCloseAlgorithm();
      onSwitchLeftTab?.('editor');
      if (isDesktop) onEnsureLeftPanelOpen(true);
    },
  },
  {
    id: 'graph-config',
    eyebrow: '03 · TOPOLOGY, HISTORY & LAYOUTS',
    title: '0/1-Indexing, Directed, Weighted & 6 Layouts',
    description:
      'Configure graph rules and history from the top toolbar without rewriting your edge list manually.',
    highlights: [
      'Indexing (I): Shift all vertices cleanly between 0-Idx and 1-Idx; Undo/Redo (Ctrl+Z / Ctrl+Y)',
      'Edge Rules (D / W): Flip Directed/Undirected arrows and Weighted/Unweighted labels',
      '6 Auto-Layouts: Organic Force, Hierarchical Tree, Topological DAG, Bipartite, Circular & Grid',
    ],
    shortcut: 'I · D · Ctrl+Z',
    hint: 'Activity: Toggle Directed or switch Layouts above, or apply Directed Tree below.',
    activityLabel: 'Apply Directed Tree Layout',
    preferredSide: 'bottom',
    getSelector: () => '[data-tour="graph-config"]',
    prepare: ({ isDesktop, onEnsureLeftPanelOpen, onCloseAlgorithm }) => {
      onCloseAlgorithm();
      if (!isDesktop) onEnsureLeftPanelOpen(false);
    },
  },
  {
    id: 'canvas-physics',
    eyebrow: '04 · INTERACTIVE CANVAS & PHYSICS',
    title: 'Drag, Double-Click, Edge Connect & Force',
    description:
      'Build or refine topologies directly on the interactive canvas with smooth pan/zoom and optional spring-force physics.',
    highlights: [
      'Double-click empty canvas to create a vertex; Shift+Drag from node to node to connect an edge',
      'Drag nodes smoothly anywhere or press C to re-center; press Delete to remove selected items',
      'Spacebar toggles live Organic Force physics without blocking manual node pinning',
    ],
    shortcut: 'Space · C · Del',
    hint: 'Activity: Drag a vertex directly on the canvas or toggle Force Physics below.',
    activityLabel: 'Toggle Force Physics',
    preferredSide: 'top',
    getSelector: () => '[data-tour="canvas-stage"]',
    prepare: ({ isDesktop, onEnsureLeftPanelOpen }) => {
      if (!isDesktop) onEnsureLeftPanelOpen(false);
    },
  },
  {
    id: 'inspector',
    eyebrow: '05 · NODE & EDGE TRACER',
    title: 'Properties Inspector & Degree Tracer',
    description:
      'Click any node or edge — or select a subgraph with Lasso — to inspect properties, customize colors, and jump between connected neighbors.',
    highlights: [
      'Nodes: Edit IDs (Int, Char, Bool, String), node Weight/Value, In/Out degree & Set as Tree Root',
      'Neighbors & Algo: Click adjacent chips to trace paths, or launch Trace BFS / Trace DFS from any node',
      'Dockable Bottom or Right panel with batch color & weight editing for multi-selections',
    ],
    hint: 'Activity: Click any vertex on the canvas or inspect the first vertex now.',
    activityLabel: 'Open Node Tracer Inspector',
    preferredSide: 'left',
    getSelector: (_isDesktop, { isInspectorOpen }) =>
      isInspectorOpen ? '[data-tour="inspector-panel"]' : '[data-tour="actions-cluster"]',
    prepare: ({ isDesktop, onEnsureLeftPanelOpen }) => {
      if (!isDesktop) onEnsureLeftPanelOpen(false);
    },
  },
  {
    id: 'algorithms',
    eyebrow: '06 · CP ALGORITHM TRACER',
    title: '17+ Step-by-Step Graph & Tree Algorithms',
    description:
      'Animate textbook Competitive Programming algorithms live on your graph with Play/Pause, step scrubbers, playback speed, and queue/table inspection.',
    highlights: [
      'Shortest Paths & Search: BFS, DFS & Cycles, Dijkstra, Bellman-Ford, Topological Sort',
      'Connectivity, MST & Matching: Tarjan SCC, Bridges/Articulation, Kruskal, Prim, Bipartite, Kuhn, Eulerian',
      'Tree Algorithms & DP: Tree Diameter, Binary Lifting LCA, Subtree Size/Depth DP, MIS DP & Centroid',
    ],
    hint: 'Activity: Choose any algorithm on the left or run Dijkstra Shortest Path below.',
    activityLabel: 'Run Dijkstra Shortest Path',
    preferredSide: 'right',
    getSelector: (isDesktop, { isAlgoOpen }) =>
      isAlgoOpen
        ? '[data-tour="algo-player"]'
        : isDesktop
        ? '[data-tour="left-panel"]'
        : '[data-tour="canvas-stage"]',
    prepare: ({ isDesktop, onEnsureLeftPanelOpen, onSwitchLeftTab }) => {
      onSwitchLeftTab?.('algorithms');
      if (isDesktop) onEnsureLeftPanelOpen(true);
    },
  },
  {
    id: 'presets',
    eyebrow: '07 · PRESETS & STRESS GENERATORS',
    title: 'Customizable Trees, DAGs, Cliques & Grids',
    description:
      'Quickly generate structured test graphs with configurable Vertices (N), Edges (M), and random integer weights [1..10].',
    highlights: [
      '7 Built-in Families: Bamboo / Line, Star, Random Tree, Random DAG, Complete K_n, Grid Lattice & Cycle',
      'Adjust Vertices (3–25) and DAG Edges (2–35) live with optional weighted generation',
      'Applies matching layout automatically and keeps 0-based or 1-based indexing consistent',
    ],
    hint: 'Activity: Pick any generator on the left or generate a Random Tree preset now.',
    activityLabel: 'Generate Random Tree Preset',
    preferredSide: 'right',
    getSelector: isDesktop => (isDesktop ? '[data-tour="left-panel"]' : '[data-tour="canvas-stage"]'),
    prepare: ({ isDesktop, onCloseAlgorithm, onEnsureLeftPanelOpen, onSwitchLeftTab }) => {
      onCloseAlgorithm();
      onSwitchLeftTab?.('presets');
      if (isDesktop) onEnsureLeftPanelOpen(true);
    },
  },
  {
    id: 'whiteboard',
    eyebrow: '08 · WHITEBOARD INK, LASER & LASSO',
    title: 'Pen, Highlighter, Laser Pointer & Lasso',
    description:
      'Switch pointer modes in the top bar for multi-selection, teaching overlays, and live code-walkthrough presentations.',
    highlights: [
      'Lasso (L / Shift+Drag): Circle multiple nodes & edges to move, recolor, or batch-edit together',
      'Pen & Highlighter (P / X): Draw smooth freehand SVG vector ink in 6 adaptive colors & S/M/L sizes',
      'Laser Pointer (K): Temporary glowing Red, Cyan, or Amber beam that vanishes cleanly after release',
    ],
    shortcut: 'V · L · P · K',
    hint: 'Activity: Click Lasso, Pen, or Laser above, or activate the Laser Pointer below.',
    activityLabel: 'Try Whiteboard Laser Pointer',
    preferredSide: 'bottom',
    getSelector: () => '[data-tour="tools-cluster"]',
    prepare: ({ isDesktop, onEnsureLeftPanelOpen, onCloseAlgorithm }) => {
      onCloseAlgorithm();
      if (!isDesktop) onEnsureLeftPanelOpen(false);
    },
  },
  {
    id: 'footer-controls',
    eyebrow: '09 · FOOTER TELEMETRY, LOCKS & ZOOM',
    title: 'Live Graph Properties, Zoom Lock & Pan Lock',
    description:
      'Track structural invariants at a glance and stabilize your canvas while scrolling or zooming complex diagrams.',
    highlights: [
      'Live Metrics & Badges: Vertex/Edge/Component counts plus auto Tree, DAG, Bipartite & warning pills',
      'Zoom Lock (Z): Freeze scroll/pinch zoom level; Reset to 100% or Fit Graph to View (F) anytime',
      'Up/Down Pan Lock (H): Restrict movement to vertical scrolling only (great for tall DP trees)',
    ],
    shortcut: 'Z · H · F',
    hint: 'Activity: Toggle Zoom or Up/Down locks in the footer, or Fit Graph below.',
    activityLabel: 'Fit Graph to Screen (F)',
    preferredSide: 'top',
    getSelector: () => '[data-tour="footer-status"]',
    prepare: ({ isDesktop, onEnsureLeftPanelOpen, onSelectTool }) => {
      onSelectTool('select');
      if (!isDesktop) onEnsureLeftPanelOpen(false);
    },
  },
  {
    id: 'export-theme',
    eyebrow: '10 · SHARE, SHORTCUTS & 8 THEMES',
    title: 'Share Links, Shortcuts & Dark/Light Themes',
    description:
      'Collaborate via self-contained Share links, browse keyboard shortcuts, and switch across 8 workspace themes.',
    highlights: [
      'Share Link: Encodes graph, tabs, layout, notes, text, ink strokes & active theme into one URL',
      '8 Themes: Dark (default), Dark Black (#000000), Matt Black (#28282B), Jet Black (#343434), Black (#000000), Onyx (#353935), Charcoal (#36454F) & White (#f2f2f2)',
      'Press ? anytime to open Keyboard & Mouse Shortcuts or replay this guided tour',
    ],
    shortcut: '?',
    hint: 'Activity: Switch themes via the Theme menu above or cycle themes below.',
    activityLabel: 'Cycle Workspace Theme',
    preferredSide: 'bottom',
    getSelector: () => '[data-tour="actions-cluster"]',
    prepare: ({ isDesktop, onEnsureLeftPanelOpen, onSelectTool, onSwitchLeftTab }) => {
      onSelectTool('select');
      onSwitchLeftTab?.('editor');
      if (!isDesktop) onEnsureLeftPanelOpen(false);
    },
  },
];

function computeCardPosition(
  spot: SpotRect | null,
  preferred: 'right' | 'left' | 'bottom' | 'top',
  vw: number,
  vh: number
): React.CSSProperties {
  // On compact viewports, dock cleanly using exact pixel offsets (avoids keyframe transform conflicts)
  if (vw < 720 || vh < 520 || !spot) {
    const w = Math.min(400, vw - 24);
    const left = Math.max(12, Math.round((vw - w) / 2));
    const pinTop = spot && spot.top + spot.height / 2 > vh * 0.56;
    return pinTop
      ? { left: `${left}px`, top: '12px', width: `${w}px` }
      : { left: `${left}px`, bottom: '12px', width: `${w}px` };
  }

  const cardW = Math.min(420, vw - 32);
  const approxCardH = 380;
  const gap = 16;
  const pad = 16;

  // For full-canvas steps (large spotlight box), nest the card elegantly in bottom-right corner
  if (spot.width > vw * 0.55 && spot.height > vh * 0.55) {
    return {
      right: `${pad + 8}px`,
      bottom: '52px',
      width: `${cardW}px`,
    };
  }

  const candidates: ('right' | 'left' | 'bottom' | 'top')[] = [
    preferred,
    'bottom',
    'right',
    'left',
    'top',
  ];

  for (const side of candidates) {
    if (side === 'right' && spot.left + spot.width + gap + cardW <= vw - pad) {
      const top = Math.max(pad, Math.min(spot.top, vh - approxCardH - pad));
      return { left: `${spot.left + spot.width + gap}px`, top: `${top}px`, width: `${cardW}px` };
    }
    if (side === 'left' && spot.left - gap - cardW >= pad) {
      const top = Math.max(pad, Math.min(spot.top, vh - approxCardH - pad));
      return { left: `${spot.left - gap - cardW}px`, top: `${top}px`, width: `${cardW}px` };
    }
    if (side === 'bottom' && spot.top + spot.height + gap + approxCardH <= vh - pad) {
      const left = Math.max(
        pad,
        Math.min(spot.left + spot.width / 2 - cardW / 2, vw - cardW - pad)
      );
      return { left: `${left}px`, top: `${spot.top + spot.height + gap}px`, width: `${cardW}px` };
    }
    if (side === 'top' && spot.top - gap - approxCardH >= pad) {
      const left = Math.max(
        pad,
        Math.min(spot.left + spot.width / 2 - cardW / 2, vw - cardW - pad)
      );
      return {
        left: `${left}px`,
        bottom: `${vh - (spot.top - gap)}px`,
        width: `${cardW}px`,
      };
    }
  }

  // Fallback safe pixel-centered bottom dock
  return {
    left: `${Math.max(pad, Math.round((vw - cardW) / 2))}px`,
    bottom: '56px',
    width: `${cardW}px`,
  };
}

export const GuidedTour: React.FC<GuidedTourProps> = ({
  phase,
  stepIndex,
  theme,
  activeTool,
  settings,
  isPhysicsActive,
  isAlgorithmOpen,
  isInspectorOpen = false,
  onStartTour,
  onStepChange,
  onDismissTour,
  onLoadTourWeightedSample,
  onApplyDirectedTree,
  onTogglePhysics,
  onRunAlgorithm,
  onCloseAlgorithm,
  onSelectTool,
  onToggleTheme,
  onEnsureLeftPanelOpen,
  onSwitchLeftTab,
  onAddSampleText,
  onInspectFirstNode,
  onGenerateSamplePreset,
  onFitView,
}) => {
  const isLight = theme === 'light';
  const welcomeDialogRef = useRef<HTMLDialogElement>(null);
  const [spot, setSpot] = useState<SpotRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const dragMarkRef = useRef(false);

  const safeIndex = Math.max(0, Math.min(stepIndex, TOUR_STEPS.length - 1));
  const currentStep = TOUR_STEPS[safeIndex];
  const isCompleted = !!completedSteps[currentStep.id];

  const markCompleted = useCallback((id: string) => {
    setCompletedSteps(prev => (prev[id] ? prev : { ...prev, [id]: true }));
  }, []);

  // Sync native <dialog> modal open/close cleanly per modern-web-guidance
  useEffect(() => {
    const dlg = welcomeDialogRef.current;
    if (!dlg) return;
    if (phase === 'welcome') {
      if (!dlg.open) {
        try {
          dlg.showModal();
        } catch {
          // Ignore if already open or detached during strict mode remount
        }
      }
    } else if (dlg.open) {
      dlg.close();
    }
  }, [phase]);

  // Light-dismiss fallback for browsers lacking <dialog closedby="any">
  useEffect(() => {
    const dlg = welcomeDialogRef.current;
    if (!dlg || phase !== 'welcome') return;
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onDismissTour(false);
    };
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) onDismissTour(false);
    };
    dlg.addEventListener('cancel', handleCancel);
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dlg.addEventListener('pointerdown', onDown);
      dlg.addEventListener('pointerup', onUp);
    }
    return () => {
      dlg.removeEventListener('cancel', handleCancel);
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('pointerup', onUp);
    };
  }, [phase, onDismissTour]);

  // Reset activity state tracker on tour fresh launch
  useEffect(() => {
    if (phase === 'idle') {
      setCompletedSteps({});
      dragMarkRef.current = false;
    }
  }, [phase]);

  // Prepare panels for the active step
  useEffect(() => {
    if (phase !== 'active') return;
    const isDesktop = window.innerWidth >= 1024;
    currentStep.prepare?.({
      isDesktop,
      onEnsureLeftPanelOpen,
      onSwitchLeftTab,
      onCloseAlgorithm,
      onSelectTool,
    });
  }, [phase, safeIndex, currentStep, onEnsureLeftPanelOpen, onSwitchLeftTab, onCloseAlgorithm, onSelectTool]);

  // Measure target bounding rect with smooth settling after drawer transitions
  const measureSpot = useCallback(() => {
    if (phase !== 'active') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ w: vw, h: vh });

    const selector = currentStep.getSelector(vw >= 1024, {
      isAlgoOpen: isAlgorithmOpen,
      isInspectorOpen,
    });
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) {
      setSpot(null);
      return;
    }

    // Ensure target element stays visible in overflow-x topbars
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });

    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setSpot(null);
      return;
    }

    const pad = currentStep.id === 'canvas-physics' ? 4 : 6;
    const clampedLeft = Math.max(4, r.left - pad);
    const clampedTop = Math.max(4, r.top - pad);
    const clampedWidth = Math.min(vw - clampedLeft - 4, r.width + pad * 2);
    const clampedHeight = Math.min(vh - clampedTop - 4, r.height + pad * 2);
    setSpot({
      left: clampedLeft,
      top: clampedTop,
      width: Math.max(24, clampedWidth),
      height: Math.max(24, clampedHeight),
    });
  }, [phase, currentStep, isAlgorithmOpen]);

  useEffect(() => {
    if (phase !== 'active') {
      setSpot(null);
      return;
    }
    const raf = requestAnimationFrame(measureSpot);
    const settle1 = setTimeout(measureSpot, 140);
    const settle2 = setTimeout(measureSpot, SAMPLE_ACTIVATION_DELAY_MS + 60);

    window.addEventListener('resize', measureSpot);
    window.addEventListener('scroll', measureSpot, true);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(settle1);
      clearTimeout(settle2);
      window.removeEventListener('resize', measureSpot);
      window.removeEventListener('scroll', measureSpot, true);
    };
  }, [phase, safeIndex, isAlgorithmOpen, isInspectorOpen, measureSpot]);

  // Auto-detect organic user interaction inside the spotlighted area
  useEffect(() => {
    if (phase !== 'active') return;
    if (currentStep.id === 'graph-config' && (settings.isDirected || settings.layout !== 'force')) {
      markCompleted('graph-config');
    }
    if (currentStep.id === 'canvas-physics' && isPhysicsActive) {
      markCompleted('canvas-physics');
    }
    if (currentStep.id === 'inspector' && isInspectorOpen) {
      markCompleted('inspector');
    }
    if (currentStep.id === 'algorithms' && isAlgorithmOpen) {
      markCompleted('algorithms');
    }
    if (currentStep.id === 'whiteboard' && (activeTool === 'pen' || activeTool === 'laser' || activeTool === 'lasso')) {
      markCompleted('whiteboard');
    }
  }, [phase, currentStep.id, settings.isDirected, settings.layout, isPhysicsActive, isInspectorOpen, isAlgorithmOpen, activeTool, markCompleted]);

  // Detect real canvas drag during Step 3 & text editing during Step 1
  useEffect(() => {
    if (phase !== 'active') return;
    if (currentStep.id === 'edge-input') {
      const ta = document.querySelector<HTMLTextAreaElement>('[data-tour="edge-textarea"] textarea');
      if (!ta) return;
      const onInput = () => markCompleted('edge-input');
      ta.addEventListener('input', onInput);
      return () => ta.removeEventListener('input', onInput);
    }
    if (currentStep.id === 'canvas-physics') {
      const stage = document.querySelector<HTMLElement>('[data-tour="canvas-stage"]');
      if (!stage) return;
      let down = false;
      const onDown = () => {
        down = true;
      };
      const onMove = () => {
        if (down && !dragMarkRef.current) {
          dragMarkRef.current = true;
          markCompleted('canvas-physics');
        }
      };
      const onUp = () => {
        down = false;
      };
      stage.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return () => {
        stage.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
    }
  }, [phase, currentStep.id, markCompleted]);

  // Keyboard navigation during active tour (Esc closes; Left/Right arrows outside text inputs)
  useEffect(() => {
    if (phase !== 'active') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismissTour(false);
        return;
      }
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'textarea' || tag === 'input' || tag === 'select') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (safeIndex < TOUR_STEPS.length - 1) onStepChange(safeIndex + 1);
        else onDismissTour(true);
      } else if (e.key === 'ArrowLeft' && safeIndex > 0) {
        e.preventDefault();
        onStepChange(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, safeIndex, onStepChange, onDismissTour]);

  const handleRunStepActivity = useCallback(() => {
    switch (currentStep.id) {
      case 'edge-input':
        onLoadTourWeightedSample();
        markCompleted('edge-input');
        break;
      case 'notes-text':
        onAddSampleText?.();
        markCompleted('notes-text');
        break;
      case 'graph-config':
        onApplyDirectedTree();
        markCompleted('graph-config');
        break;
      case 'canvas-physics':
        onTogglePhysics();
        markCompleted('canvas-physics');
        break;
      case 'inspector':
        onInspectFirstNode?.();
        markCompleted('inspector');
        break;
      case 'algorithms':
        onRunAlgorithm('dijkstra');
        markCompleted('algorithms');
        break;
      case 'presets':
        onGenerateSamplePreset?.();
        markCompleted('presets');
        break;
      case 'whiteboard':
        onSelectTool('laser');
        markCompleted('whiteboard');
        break;
      case 'footer-controls':
        onFitView?.();
        markCompleted('footer-controls');
        break;
      case 'export-theme':
        onToggleTheme();
        markCompleted('export-theme');
        break;
    }
  }, [
    currentStep.id,
    onLoadTourWeightedSample,
    onAddSampleText,
    onApplyDirectedTree,
    onTogglePhysics,
    onInspectFirstNode,
    onRunAlgorithm,
    onGenerateSamplePreset,
    onSelectTool,
    onFitView,
    onToggleTheme,
    markCompleted,
  ]);

  const effectiveSide =
    currentStep.id === 'algorithms' && isAlgorithmOpen ? 'top' : currentStep.preferredSide;

  const cardPosStyle = useMemo(() => {
    if (currentStep.id === 'algorithms' && isAlgorithmOpen && viewport.w >= 1180) {
      return {
        right: '16px',
        top: '68px',
        width: '372px',
      };
    }
    return computeCardPosition(spot, effectiveSide, viewport.w, viewport.h);
  }, [currentStep.id, isAlgorithmOpen, spot, effectiveSide, viewport]);

  // Welcome Dialog Banner rendered safely via native <dialog>
  const welcomeModal = (
    <dialog
      ref={welcomeDialogRef}
      aria-labelledby="welcome-tour-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto p-0 bg-transparent border-0 max-w-md w-[calc(100vw-24px)] backdrop:bg-black/65 backdrop:backdrop-blur-sm open:animate-fade-in"
    >
      <div
        className={`rounded-2xl border overflow-y-auto max-h-[90vh] transition-colors text-[var(--text-primary)] ${
          isLight
            ? 'bg-[#f2f2f2] border-[#cfcfd4] shadow-[0_1px_3px_rgba(15,23,42,0.08)]'
            : 'bg-[var(--bg-surface)] border-[var(--border-color)] shadow-2xl'
        }`}
      >
        <div
          className={`px-6 pt-6 pb-4 border-b flex items-start justify-between gap-4 ${
            isLight ? 'bg-[#f2f2f2] border-[#cfcfd4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
          }`}
        >
          <div className="flex items-center gap-3">
            <BrandMark size={40} className={`rounded-xl ${isLight ? '' : 'shadow-md shadow-black/25'}`} />
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.16em] font-semibold text-[var(--text-primary)]">
                First-Time Guided Overview
              </div>
              <h1
                id="welcome-tour-title"
                className="text-lg font-bold tracking-tight mt-0.5 text-[var(--text-primary)]"
              >
                Welcome to CP Graph
              </h1>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismissTour(false)}
            aria-label="Skip welcome banner"
            className="p-1.5 rounded-lg bg-transparent transition-colors cursor-pointer text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--text-primary)]">
            Visualizes graphs and trees from text/edge lists with drag-and-drop nodes, physics force layout,
            step-by-step shortest path &amp; MST algorithms, and built-in whiteboard drawing tools.
          </p>

          <div
            className={`rounded-xl border p-3.5 space-y-2 text-xs text-[var(--text-primary)] ${
              isLight ? 'bg-[#e6e6e8] border-[#cfcfd4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <Compass size={14} aria-hidden="true" />
              <span>{TOUR_STEPS.length} Complete Feature Tour Stops</span>
            </div>
            <ul className="space-y-1 text-[11.5px] pl-5 list-disc text-[var(--text-primary)]">
              <li>Multi-tabs, smart input formats, 1-click Copy &amp; Notes / Floating Text</li>
              <li>0/1-Indexing, 6 Auto-Layouts, Force Physics &amp; Node/Edge Tracer Inspector</li>
              <li>17+ CP Algorithms, Presets, Whiteboard Ink / Laser, Locks &amp; 8 Themes</li>
            </ul>
          </div>
        </div>

        <div
          className={`px-6 py-4 border-t flex flex-wrap items-center justify-between gap-2.5 ${
            isLight ? 'bg-[#f2f2f2] border-[#cfcfd4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
          }`}
        >
          <button
            type="button"
            onClick={() => onDismissTour(false)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              isLight
                ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            } text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]`}
          >
            Skip for Now
          </button>

          <button
            type="button"
            autoFocus
            onClick={onStartTour}
            className={`px-4 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95 ${
              isLight
                ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            } text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]`}
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>Begin Virtual Tour</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </dialog>
  );

  if (phase === 'idle') return null;
  if (phase === 'welcome') return createPortal(welcomeModal, document.body);

  // Active Spotlight + Classical Interactive Card
  const themeMeta = getThemeMeta(theme);
  const spotlightBorderColor = themeMeta.spotlightBorder;
  const scrimRgba = themeMeta.scrimRgba;
  const spotlightGlowRgba = themeMeta.spotlightGlowRgba;
  const isLastStep = safeIndex === TOUR_STEPS.length - 1;

  return createPortal(
    <div className="fixed inset-0 z-[115] pointer-events-none select-none">
      {/* Smoothly transitioning Spotlight Ring + Surrounding Backdrop Scrim */}
      {spot ? (
        <>
          {/* 4 outer click shields keep highlighted zone 100% interactive while blocking stray outside clicks */}
          <div
            className="fixed inset-x-0 top-0 pointer-events-auto"
            style={{ height: `${spot.top}px` }}
            aria-hidden="true"
          />
          <div
            className="fixed inset-x-0 bottom-0 pointer-events-auto"
            style={{ top: `${spot.top + spot.height}px` }}
            aria-hidden="true"
          />
          <div
            className="fixed left-0 pointer-events-auto"
            style={{ top: `${spot.top}px`, height: `${spot.height}px`, width: `${spot.left}px` }}
            aria-hidden="true"
          />
          <div
            className="fixed right-0 pointer-events-auto"
            style={{
              top: `${spot.top}px`,
              height: `${spot.height}px`,
              left: `${spot.left + spot.width}px`,
            }}
            aria-hidden="true"
          />

          {/* Smoothly Animated Cutout Frame */}
          <div
            aria-hidden="true"
            style={{
              position: 'fixed',
              left: `${spot.left}px`,
              top: `${spot.top}px`,
              width: `${spot.width}px`,
              height: `${spot.height}px`,
              borderRadius: '12px',
              boxShadow: `0 0 0 9999px ${scrimRgba}, 0 0 0 2px ${spotlightBorderColor}, 0 0 24px ${spotlightGlowRgba}`,
              transition:
                'left 360ms cubic-bezier(0.22, 1, 0.36, 1), top 360ms cubic-bezier(0.22, 1, 0.36, 1), width 360ms cubic-bezier(0.22, 1, 0.36, 1), height 360ms cubic-bezier(0.22, 1, 0.36, 1), border-color 250ms ease',
              pointerEvents: 'none',
            }}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 pointer-events-auto"
          style={{ backgroundColor: scrimRgba }}
          aria-hidden="true"
        />
      )}

      {/* Classical Professional Floating Tour Card */}
      <div
        key={currentStep.id}
        role="region"
        aria-label={`Guided Tour Step ${safeIndex + 1} of ${TOUR_STEPS.length}: ${currentStep.title}`}
        aria-live="polite"
        style={{
          position: 'fixed',
          zIndex: 125,
          transition: 'left 360ms cubic-bezier(0.22, 1, 0.36, 1), top 360ms cubic-bezier(0.22, 1, 0.36, 1)',
          ...cardPosStyle,
        }}
        className={`tour-card-transition pointer-events-auto rounded-2xl border overflow-y-auto max-h-[calc(100vh-20px)] text-[var(--text-primary)] ${
          isLight
            ? 'bg-[#f2f2f2] border-[#cfcfd4] shadow-[0_1px_3px_rgba(15,23,42,0.08)]'
            : 'bg-[var(--bg-surface)] border-[var(--border-color)] shadow-[0_24px_64px_rgba(0,0,0,0.82)]'
        }`}
      >
        {/* Top Classical Step Header */}
        <div
          className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
            isLight ? 'bg-[#f2f2f2] border-[#cfcfd4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] font-bold truncate text-[var(--text-primary)]">
              {currentStep.eyebrow}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-[10.5px] font-mono px-2 py-0.5 rounded border text-[var(--text-primary)] ${
                isLight
                  ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                  : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
              }`}
            >
              {String(safeIndex + 1).padStart(2, '0')} / {String(TOUR_STEPS.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => onDismissTour(false)}
              aria-label="Close virtual tour"
              title="Exit Tour (Esc)"
              className="p-1 rounded-md bg-transparent transition-colors cursor-pointer text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Fine Hairline Step Progress Bar */}
        <div className={`h-[2px] w-full ${isLight ? 'bg-[#cfcfd4]' : 'bg-[var(--border-subtle)]'}`}>
          <div
            className={`h-full transition-all duration-300 ${
              isLight ? 'bg-[#1D4ED8]' : 'bg-[var(--color-accent)]'
            }`}
            style={{ width: `${((safeIndex + 1) / TOUR_STEPS.length) * 100}%` }}
          />
        </div>

        {/* Feature Description & Interactive Activity Box */}
        <div className="p-4 space-y-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
                {currentStep.title}
              </h2>
              {currentStep.shortcut && (
                <kbd
                  className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold shrink-0 text-[var(--text-primary)] ${
                    isLight ? 'bg-[#e6e6e8] border-[#cfcfd4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
                  }`}
                >
                  {currentStep.shortcut}
                </kbd>
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)]">
              {currentStep.description}
            </p>
            {currentStep.highlights.length > 0 && (
              <ul className="mt-2 space-y-1 text-[11px] leading-snug pl-4 list-disc text-[var(--text-primary)]">
                {currentStep.highlights.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          <div
            className={`rounded-xl border p-3 space-y-2.5 ${
              isLight
                ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className={`text-[11px] leading-snug ${
                  isCompleted
                    ? 'text-[var(--ui-text-active)] font-medium'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {isCompleted ? 'Activity completed — nicely done! Try modifying again or advance.' : currentStep.hint}
              </span>
              {isCompleted && (
                <CheckCircle2
                  size={15}
                  className="text-[var(--ui-text-active)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
            </div>

            <button
              type="button"
              onClick={handleRunStepActivity}
              className={`w-full py-1.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98] ${
                isLight
                  ? 'bg-[#f2f2f2] border-[#cfcfd4]'
                  : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
              } ${
                isCompleted
                  ? 'text-[var(--ui-text-active)]'
                  : 'text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]'
              }`}
            >
              <Play size={12} className="fill-current" aria-hidden="true" />
              <span>{currentStep.activityLabel}</span>
            </button>
          </div>
        </div>

        {/* Footer Controls */}
        <div
          className={`px-4 py-2.5 border-t flex items-center justify-between gap-2 ${
            isLight ? 'bg-[#f2f2f2] border-[#cfcfd4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
          }`}
        >
          {/* Step dots */}
          <div className="flex items-center gap-1" aria-hidden="true">
            {TOUR_STEPS.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onStepChange(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === safeIndex
                    ? isLight
                      ? 'w-5 bg-[#1D4ED8]'
                      : 'w-5 bg-[var(--color-accent)]'
                    : completedSteps[st.id]
                    ? isLight
                      ? 'w-1.5 bg-[#93C5FD]'
                      : 'w-1.5 bg-[#34d399]'
                    : isLight
                    ? 'w-1.5 bg-[#c4c4c9] hover:bg-[#52525b]'
                    : 'w-1.5 bg-[var(--border-color)] hover:bg-[var(--text-disabled)]'
                }`}
                title={`Jump to Step ${idx + 1}: ${st.title}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {safeIndex > 0 && (
              <button
                type="button"
                onClick={() => onStepChange(safeIndex - 1)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                    : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
                } text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]`}
              >
                <ArrowLeft size={12} aria-hidden="true" />
                <span>Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLastStep) onDismissTour(true);
                else onStepChange(safeIndex + 1);
              }}
              className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95 ${
                isLight
                  ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                  : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
              } text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]`}
            >
              <span>{isLastStep ? 'Finish Tour' : 'Next'}</span>
              {!isLastStep && <ArrowRight size={12} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
