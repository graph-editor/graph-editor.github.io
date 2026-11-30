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

export type TourPhase = 'idle' | 'welcome' | 'active';

export interface GuidedTourProps {
  phase: TourPhase;
  stepIndex: number;
  theme: ThemeMode;
  activeTool: CanvasTool;
  settings: GraphSettings;
  isPhysicsActive: boolean;
  isAlgorithmOpen: boolean;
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
  hint: string;
  activityLabel: string;
  preferredSide: 'right' | 'left' | 'bottom' | 'top';
  getSelector: (isDesktop: boolean, isAlgoOpen: boolean) => string;
  prepare?: (ctx: TourPrepContext) => void;
}

interface TourPrepContext {
  isDesktop: boolean;
  onEnsureLeftPanelOpen: (open: boolean) => void;
  onCloseAlgorithm: () => void;
  onSelectTool: (tool: CanvasTool) => void;
}

const SAMPLE_ACTIVATION_DELAY_MS = 260;

const TOUR_STEPS: TourStepConfig[] = [
  {
    id: 'edge-input',
    eyebrow: '01 · TEXT & EDGE LISTS',
    title: 'Instant Text-to-Graph Parsing',
    description:
      'Visualizes graphs and trees from text/edge lists with live synchronization. Paste u v pairs, weighted triples, LeetCode 2D arrays, or adjacency matrices without manual N & M headers.',
    hint: 'Activity: Type in the highlighted editor or click below to load a weighted network.',
    activityLabel: 'Load Weighted Graph',
    preferredSide: 'right',
    getSelector: () => '[data-tour="edge-textarea"]',
    prepare: ({ onEnsureLeftPanelOpen, onCloseAlgorithm }) => {
      onCloseAlgorithm();
      onEnsureLeftPanelOpen(true);
    },
  },
  {
    id: 'graph-config',
    eyebrow: '02 · TOPOLOGY & LAYOUTS',
    title: 'Indexing, Directions & Auto-Layout',
    description:
      'Toggle 0-based or 1-based indexing, flip Directed and Weighted edges, and arrange diagrams cleanly using Force, Hierarchical Tree, DAG, Bipartite, Circular, or Grid layouts.',
    hint: 'Activity: Toggle Directed or switch Layouts above, or run the preset activity below.',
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
    eyebrow: '03 · CANVAS & FORCE PHYSICS',
    title: 'Drag-and-Drop & Physics Simulation',
    description:
      'Drag any vertex smoothly across the canvas, double-click empty space to drop a node, zoom or fit to screen, and toggle organic physics springs.',
    hint: 'Activity: Drag a node directly inside the canvas, or activate Force Physics below.',
    activityLabel: 'Toggle Force Physics',
    preferredSide: 'top',
    getSelector: () => '[data-tour="canvas-stage"]',
    prepare: ({ isDesktop, onEnsureLeftPanelOpen }) => {
      if (!isDesktop) onEnsureLeftPanelOpen(false);
    },
  },
  {
    id: 'algorithms',
    eyebrow: '04 · ALGORITHM TRACER',
    title: 'Shortest Path, MST & Adjacency Matrix',
    description:
      'Trace 17+ classic algorithms step-by-step — Dijkstra shortest path, BFS/DFS, Kruskal & Prim MST, Tarjan SCC, Topological Sort, and Tree DP — with live queue inspection.',
    hint: 'Activity: Launch Dijkstra Shortest Path live on this graph to inspect step playback.',
    activityLabel: 'Run Dijkstra Shortest Path',
    preferredSide: 'right',
    getSelector: (isDesktop, isAlgoOpen) =>
      isAlgoOpen
        ? '[data-tour="algo-player"]'
        : isDesktop
        ? '[data-tour="left-tab-algorithms"]'
        : '[data-tour="canvas-stage"]',
    prepare: ({ isDesktop, onEnsureLeftPanelOpen }) => {
      if (isDesktop) onEnsureLeftPanelOpen(true);
    },
  },
  {
    id: 'whiteboard',
    eyebrow: '05 · WHITEBOARD & LASSO',
    title: 'Pen, Highlighter, Laser & Lasso',
    description:
      'Teach and annotate right on your graph using the freehand vector Pen & Highlighter (P), fading Laser Pointer (K), or Lasso multi-select (L) alongside Floating Canvas Text.',
    hint: 'Activity: Switch to Whiteboard Pen & Laser tools to draw or point on canvas.',
    activityLabel: 'Try Whiteboard Laser Pointer',
    preferredSide: 'bottom',
    getSelector: () => '[data-tour="tools-cluster"]',
    prepare: ({ isDesktop, onEnsureLeftPanelOpen, onCloseAlgorithm }) => {
      onCloseAlgorithm();
      if (!isDesktop) onEnsureLeftPanelOpen(false);
    },
  },
  {
    id: 'export-theme',
    eyebrow: '06 · EXPORT, SHARE & THEMES',
    title: 'Export, Share Links & Three Workspace Themes',
    description:
      'Export 2x PNG, vector SVG, Adjacency Matrices, and C++/Python templates, share compressed URL links, or cycle between Charcoal Studio, Dark Black OLED, and glare-free Soft White themes.',
    hint: 'Activity: Cycle through Charcoal, Dark Black OLED, and Soft White themes or finish to start building.',
    activityLabel: 'Cycle Workspace Theme',
    preferredSide: 'bottom',
    getSelector: () => '[data-tour="actions-cluster"]',
    prepare: ({ isDesktop, onEnsureLeftPanelOpen, onSelectTool }) => {
      onSelectTool('select');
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

  const cardW = Math.min(392, vw - 32);
  const approxCardH = 290;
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
      onCloseAlgorithm,
      onSelectTool,
    });
  }, [phase, safeIndex, currentStep, onEnsureLeftPanelOpen, onCloseAlgorithm, onSelectTool]);

  // Measure target bounding rect with smooth settling after drawer transitions
  const measureSpot = useCallback(() => {
    if (phase !== 'active') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ w: vw, h: vh });

    const selector = currentStep.getSelector(vw >= 1024, isAlgorithmOpen);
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
  }, [phase, safeIndex, isAlgorithmOpen, measureSpot]);

  // Auto-detect organic user interaction inside the spotlighted area
  useEffect(() => {
    if (phase !== 'active') return;
    if (currentStep.id === 'graph-config' && (settings.isDirected || settings.layout !== 'force')) {
      markCompleted('graph-config');
    }
    if (currentStep.id === 'canvas-physics' && isPhysicsActive) {
      markCompleted('canvas-physics');
    }
    if (currentStep.id === 'algorithms' && isAlgorithmOpen) {
      markCompleted('algorithms');
    }
    if (currentStep.id === 'whiteboard' && (activeTool === 'pen' || activeTool === 'laser' || activeTool === 'lasso')) {
      markCompleted('whiteboard');
    }
  }, [phase, currentStep.id, settings.isDirected, settings.layout, isPhysicsActive, isAlgorithmOpen, activeTool, markCompleted]);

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
      case 'graph-config':
        onApplyDirectedTree();
        markCompleted('graph-config');
        break;
      case 'canvas-physics':
        onTogglePhysics();
        markCompleted('canvas-physics');
        break;
      case 'algorithms':
        onRunAlgorithm('dijkstra');
        markCompleted('algorithms');
        break;
      case 'whiteboard':
        onSelectTool('laser');
        markCompleted('whiteboard');
        break;
      case 'export-theme':
        onToggleTheme();
        markCompleted('export-theme');
        break;
    }
  }, [
    currentStep.id,
    onLoadTourWeightedSample,
    onApplyDirectedTree,
    onTogglePhysics,
    onRunAlgorithm,
    onSelectTool,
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
        className={`rounded-2xl border overflow-y-auto max-h-[90vh] transition-colors ${
          isLight
            ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.06)]'
            : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] shadow-2xl'
        }`}
      >
        <div
          className={`px-6 pt-6 pb-4 border-b flex items-start justify-between gap-4 ${
            isLight ? 'bg-[#C5CBD3] border-[#8E97A4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
          }`}
        >
          <div className="flex items-center gap-3">
            <BrandMark size={40} className={`rounded-xl ${isLight ? '' : 'shadow-md shadow-black/25'}`} />
            <div>
              <div
                className={`text-[10px] font-mono uppercase tracking-[0.16em] font-semibold ${
                  isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'
                }`}
              >
                First-Time Guided Overview
              </div>
              <h1
                id="welcome-tour-title"
                className={`text-lg font-bold tracking-tight mt-0.5 ${
                  isLight ? 'text-[#111318]' : 'text-[var(--text-primary)]'
                }`}
              >
                Welcome to CP Graph
              </h1>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismissTour(false)}
            aria-label="Skip welcome banner"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isLight
                ? 'text-[#2D3644] hover:text-[#111318] hover:bg-[#AAB1BC]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <p className={`text-xs sm:text-[13px] leading-relaxed ${isLight ? 'text-[#334155]' : 'text-[var(--text-secondary)]'}`}>
            Visualizes graphs and trees from text/edge lists with drag-and-drop nodes, physics force layout,
            step-by-step shortest path &amp; MST algorithms, and built-in whiteboard drawing tools.
          </p>

          <div
            className={`rounded-xl border p-3.5 space-y-2 text-xs ${
              isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}
          >
            <div className={`flex items-center gap-2 font-semibold ${isLight ? 'text-[#111318]' : 'text-[var(--text-primary)]'}`}>
              <Compass size={14} className={isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'} aria-hidden="true" />
              <span>6 Interactive Hands-On Stops (~45 sec)</span>
            </div>
            <ul className={`space-y-1 text-[11.5px] pl-5 list-disc ${isLight ? 'text-[#2D3644]' : 'text-[var(--text-muted)]'}`}>
              <li>Parse live edge lists &amp; load weighted templates</li>
              <li>Switch Directed, Tree/DAG layouts &amp; Physics force</li>
              <li>Trace Dijkstra Shortest Path, use Laser Pointer &amp; export</li>
            </ul>
          </div>
        </div>

        <div
          className={`px-6 py-4 border-t flex flex-wrap items-center justify-between gap-2.5 ${
            isLight ? 'bg-[#C5CBD3] border-[#8E97A4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
          }`}
        >
          <button
            type="button"
            onClick={() => onDismissTour(false)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              isLight
                ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318] hover:bg-[#9DA5B1]'
                : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            Skip for Now
          </button>

          <button
            type="button"
            autoFocus
            onClick={onStartTour}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
              isLight
                ? 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#E2E8F0]'
                : 'bg-[var(--color-accent)] hover:bg-[var(--color-accent-strong)] text-[var(--color-accent-ink)] shadow-md'
            }`}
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
  const spotlightBorderColor = isLight ? '#2563eb' : theme === 'black' ? '#38bdf8' : '#c79d63';
  const scrimRgba = isLight ? 'rgba(15, 23, 42, 0.52)' : theme === 'black' ? 'rgba(0, 0, 0, 0.78)' : 'rgba(8, 8, 7, 0.68)';
  const spotlightGlowRgba = isLight
    ? 'rgba(37, 99, 235, 0.25)'
    : theme === 'black'
    ? 'rgba(56, 189, 248, 0.28)'
    : 'rgba(199, 157, 99, 0.28)';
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
        className={`tour-card-transition pointer-events-auto rounded-2xl border overflow-y-auto max-h-[calc(100vh-20px)] ${
          isLight
            ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.06)]'
            : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] shadow-[0_24px_64px_rgba(0,0,0,0.82)]'
        }`}
      >
        {/* Top Classical Step Header */}
        <div
          className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
            isLight ? 'bg-[#C5CBD3] border-[#8E97A4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`text-[10px] font-mono uppercase tracking-[0.14em] font-bold truncate ${
                isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'
              }`}
            >
              {currentStep.eyebrow}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-[10.5px] font-mono px-2 py-0.5 rounded border ${
                isLight
                  ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318]'
                  : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-secondary)]'
              }`}
            >
              {String(safeIndex + 1).padStart(2, '0')} / {String(TOUR_STEPS.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => onDismissTour(false)}
              aria-label="Close virtual tour"
              title="Exit Tour (Esc)"
              className={`p-1 rounded-md transition-colors cursor-pointer ${
                isLight
                  ? 'text-[#2D3644] hover:text-[#111318] hover:bg-[#AAB1BC]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Fine Hairline Step Progress Bar */}
        <div className={`h-[2px] w-full ${isLight ? 'bg-[#9DA5B1]' : 'bg-[var(--border-subtle)]'}`}>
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
            <h2 className={`text-sm font-bold tracking-tight ${isLight ? 'text-[#111318]' : 'text-[var(--text-primary)]'}`}>
              {currentStep.title}
            </h2>
            <p className={`mt-1.5 text-xs leading-relaxed ${isLight ? 'text-[#334155]' : 'text-[var(--text-secondary)]'}`}>
              {currentStep.description}
            </p>
          </div>

          <div
            className={`rounded-xl border p-3 space-y-2.5 ${
              isCompleted
                ? isLight
                  ? 'bg-[#9DBDF0]/60 border-[#5E8FE0]'
                  : 'bg-[var(--badge-ok-bg)]/60 border-[var(--badge-ok-border)]'
                : isLight
                ? 'bg-[#AAB1BC] border-[#8E97A4]'
                : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className={`text-[11px] leading-snug ${
                  isCompleted
                    ? isLight
                      ? 'text-[#1D4ED8] font-medium'
                      : 'text-[var(--badge-ok-text)] font-medium'
                    : isLight
                    ? 'text-[#2D3644]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {isCompleted ? 'Activity completed — nicely done! Try modifying again or advance.' : currentStep.hint}
              </span>
              {isCompleted && (
                <CheckCircle2
                  size={15}
                  className={`${isLight ? 'text-[#1D4ED8]' : 'text-[#34d399]'} shrink-0 mt-0.5`}
                  aria-hidden="true"
                />
              )}
            </div>

            <button
              type="button"
              onClick={handleRunStepActivity}
              className={`w-full py-1.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98] ${
                isCompleted
                  ? isLight
                    ? 'bg-[#C5CBD3] border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#9DBDF0]'
                    : 'bg-[var(--action-primary)] border-[var(--action-primary-border)] text-[var(--text-primary)] hover:bg-[var(--action-primary-hover)]'
                  : isLight
                  ? 'bg-[#9DBDF0] border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#8EB2EC]'
                  : 'bg-[var(--accent-soft-bg)] border-[var(--color-accent)]/50 text-[var(--accent-soft-text)] hover:brightness-115'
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
            isLight ? 'bg-[#C5CBD3] border-[#8E97A4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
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
                    ? 'w-1.5 bg-[#9199A6] hover:bg-[#2D3644]'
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
                    ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318] hover:bg-[#9DA5B1]'
                    : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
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
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                isLight
                  ? 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#E2E8F0]'
                  : 'bg-[var(--color-accent)] hover:bg-[var(--color-accent-strong)] text-[var(--color-accent-ink)] shadow-sm'
              }`}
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
