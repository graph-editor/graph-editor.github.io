import React, { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import {
  GraphData,
  GraphNode,
  GraphEdge,
  GraphSettings,
  AlgorithmStep,
  AlgorithmType,
  LayoutMode,
  GraphTab,
  GraphNote,
  GraphTextItem,
  CanvasTool,
  GraphStroke,
  InkPoint,
  InkColor,
  InkMode,
  InkSizePreset,
  LaserColor,
  ThemeMode,
} from './types/graph';
import { parseGraphInput, serializeGraphToCPInput, toggleGraphIndexing, detectNodeType, parseAndMergeTabs } from './utils/parser';
import { computeGraphStats } from './utils/graphStats';
import { applyLayout, positionNewNodesPreservingExisting, resolveNodeOverlaps, findClearNodePosition } from './utils/layout';
import { TopBar } from './components/TopBar';
import { LeftPanel } from './components/LeftPanel';
import { Canvas, CanvasHandle } from './components/Canvas';
import { BottomStatusBar } from './components/BottomStatusBar';
import { WhiteboardToolbar } from './components/WhiteboardToolbar';
import { useGraphHistory, HistoryState } from './hooks/useGraphHistory';
import { parseGraphFromHash } from './utils/share';
import { loadSavedState, saveStateToStorage, SavedGraphState } from './utils/storage';
import { DEFAULT_THEME, getNextThemeMode, getThemeMeta, isValidThemeMode } from './utils/themes';
import { Link2 } from 'lucide-react';

const PropertiesInspector = lazy(() => import('./components/PropertiesInspector').then(m => ({ default: m.PropertiesInspector })));

const AlgorithmControls = lazy(() => import('./components/AlgorithmControls').then(m => ({ default: m.AlgorithmControls })));
const ShortcutsModal = lazy(() => import('./components/ShortcutsModal').then(m => ({ default: m.ShortcutsModal })));
const LandingPage = lazy(() => import('./components/LandingPage').then(m => ({ default: m.LandingPage })));
const DownloadModal = lazy(() => import('./components/DownloadModal').then(m => ({ default: m.DownloadModal })));
const ImportModal = lazy(() => import('./components/ImportModal').then(m => ({ default: m.ImportModal })));
const ShareModal = lazy(() => import('./components/ShareModal').then(m => ({ default: m.ShareModal })));
const GuidedTour = lazy(() => import('./components/GuidedTour').then(m => ({ default: m.GuidedTour })));
type TourPhase = import('./components/GuidedTour').TourPhase;

const TOUR_STORAGE_KEY = 'cp_graph_tour_seen_v1';

// Initial CP Graph (Tree edges without manual N M header)
const INITIAL_CP_TEXT = `1 2
1 3
2 4
2 5
3 6
3 7`;

const DEMO_PRESETS: Record<string, { title: string; text: string; settings: Partial<GraphSettings>; layout: LayoutMode }> = {
  dijkstra: {
    title: 'Dijkstra Shortest Path Demo',
    text: `1 2 4\n1 3 2\n3 2 1\n2 4 5\n3 4 8\n3 5 10\n4 6 2\n5 6 3`,
    settings: { isDirected: true, isWeighted: true, isZeroIndexed: false, layout: 'force' },
    layout: 'force',
  },
  bfs: {
    title: 'BFS & DFS Traversal Demo',
    text: `1 2\n1 3\n2 4\n2 5\n3 6\n5 6\n4 7`,
    settings: { isDirected: false, isWeighted: false, isZeroIndexed: false, layout: 'tree' },
    layout: 'tree',
  },
  tree: {
    title: 'Tree DP & Binary Lifting LCA Demo',
    text: `1 2\n1 3\n2 4\n2 5\n3 6\n3 7\n5 8\n5 9`,
    settings: { isDirected: false, isWeighted: false, isZeroIndexed: false, layout: 'tree' },
    layout: 'tree',
  },
  dag: {
    title: 'Topological Sort (DAG) & Tarjan SCC Demo',
    text: `1 2\n2 3\n3 1\n3 4\n4 5\n5 6\n4 6`,
    settings: { isDirected: true, isWeighted: false, isZeroIndexed: false, layout: 'dag' },
    layout: 'dag',
  },
  leetcode: {
    title: 'LeetCode Weighted Mixed-Type Graph Demo',
    text: `0 1 10\n0 2 5\n1 3 "fast"\n2 3 2\n0 [100]`,
    settings: { isDirected: false, isWeighted: true, isZeroIndexed: true, layout: 'force' },
    layout: 'force',
  },
  directed: {
    title: 'Directed Graph (Digraph) Demo',
    text: `1 2\n2 3\n3 4\n4 2\n1 5\n5 4\n5 6`,
    settings: { isDirected: true, isWeighted: false, isZeroIndexed: false, layout: 'dag' },
    layout: 'dag',
  },
  matrix: {
    title: '5x5 Adjacency Matrix Graph Demo',
    text: `0 1 1 0 0\n1 0 1 1 0\n1 1 0 0 1\n0 1 0 0 1\n0 0 1 1 0`,
    settings: { isDirected: false, isWeighted: false, isZeroIndexed: false, layout: 'force' },
    layout: 'force',
  },
  mst: {
    title: 'Weighted Kruskal & Prim MST Graph Demo',
    text: `1 2 4\n1 3 2\n2 3 1\n2 4 5\n3 5 7\n4 5 3\n4 6 6\n5 6 2`,
    settings: { isDirected: false, isWeighted: true, isZeroIndexed: false, layout: 'force' },
    layout: 'force',
  },
};

function getRequestedDemoKey(): string | null {
  if (typeof window === 'undefined') return null;
  const demo = new URLSearchParams(window.location.search).get('demo')?.toLowerCase() ?? null;
  return demo && DEMO_PRESETS[demo] ? demo : null;
}

function computeTextDiffRange(prevText: string, nextText: string): {
  oldSpan: number;
  newSpan: number;
  caretPos: number;
} {
  let prefix = 0;
  const minLen = Math.min(prevText.length, nextText.length);
  while (prefix < minLen && prevText.charCodeAt(prefix) === nextText.charCodeAt(prefix)) {
    prefix++;
  }
  let suffix = 0;
  while (
    suffix < minLen - prefix &&
    prevText.charCodeAt(prevText.length - 1 - suffix) === nextText.charCodeAt(nextText.length - 1 - suffix)
  ) {
    suffix++;
  }
  return {
    oldSpan: prevText.length - prefix - suffix,
    newSpan: nextText.length - prefix - suffix,
    caretPos: Math.max(0, nextText.length - suffix),
  };
}

export function App() {
  const canvasRef = useRef<CanvasHandle>(null);

  const isElectron = typeof window !== 'undefined' && window.navigator?.userAgent?.toLowerCase().includes('electron');
  const [currentView, setCurrentView] = useState<'landing' | 'editor'>(() => {
    if (isElectron) return 'editor';
    if (typeof window !== 'undefined' && (window.location.hash === '#about' || window.location.hash === '#landing')) {
      return 'landing';
    }
    return 'editor';
  });
  // Centralized Modal Management (Mutually exclusive: only 1 modal can ever be open at a time, eliminating overlaps)
  type ActiveModal = 'share' | 'shortcuts' | 'download' | 'import' | null;
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  const openModal = useCallback((modal: ActiveModal) => {
    setActiveModal(modal);
  }, []);

  const closeModal = useCallback(() => {
    setActiveModal(null);
  }, []);

  const [tourPhase, setTourPhase] = useState<TourPhase>('idle');
  const [tourStepIndex, setTourStepIndex] = useState<number>(0);
  const [requestedLeftTab, setRequestedLeftTab] = useState<{ tab: 'editor' | 'algorithms' | 'presets'; seq: number } | null>(null);
  const handleSwitchLeftTab = useCallback((tab: 'editor' | 'algorithms' | 'presets') => {
    setRequestedLeftTab(prev => ({ tab, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  // Trigger classical welcome banner once for first-time newcomers entering the editor directly
  useEffect(() => {
    if (typeof window === 'undefined' || currentView !== 'editor') return;
    const hash = window.location.hash;
    if ((hash && (hash.startsWith('#graph=') || hash.startsWith('#data='))) || getRequestedDemoKey()) {
      return;
    }
    try {
      if (localStorage.getItem(TOUR_STORAGE_KEY)) return;
    } catch {
      return;
    }
    const timer = setTimeout(() => {
      setTourPhase(prev => (prev === 'idle' ? 'welcome' : prev));
    }, 450);
    return () => clearTimeout(timer);
  }, [currentView]);

  const handleOpenTourWelcomeOrStart = useCallback((skipWelcome = true) => {
    setActiveModal(null);
    setTourStepIndex(0);
    setTourPhase(skipWelcome ? 'active' : 'welcome');
  }, []);

  const handleDismissTour = useCallback((completed = false) => {
    setTourPhase('idle');
    setActiveTool('select');
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(TOUR_STORAGE_KEY, '1');
      } catch {}
    }
    if (completed) {
      setToastMessage('Virtual tour complete — replay anytime via TopBar → Tour');
      setTimeout(() => setToastMessage(null), 3500);
    }
  }, []);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Synchronously restore saved state from localStorage (unless shared URL hash or demo query param is present)
  const [savedInitial] = useState<SavedGraphState | null>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash;
      if ((hash && (hash.startsWith('#graph=') || hash.startsWith('#data='))) || getRequestedDemoKey()) {
        return null;
      }
    }
    return loadSavedState();
  });

  const [settings, setSettings] = useState<GraphSettings>(() => {
    return savedInitial?.settings || {
      isDirected: false,
      isWeighted: false,
      isZeroIndexed: false,
      layout: 'force',
      hasHeader: false,
    };
  });

  const [tabs, setTabs] = useState<GraphTab[]>(() => {
    return savedInitial?.tabs || [
      { id: 'g1', name: 'Graph 1', text: INITIAL_CP_TEXT },
    ];
  });
  const [activeTabId, setActiveTabId] = useState<string>(() => {
    return savedInitial?.activeTabId || 'g1';
  });

  const [rawText, setRawText] = useState<string>(() => {
    return savedInitial?.rawText ?? INITIAL_CP_TEXT;
  });
  const [data, setData] = useState<GraphData>(() => {
    return savedInitial?.data || { nodes: [], edges: [] };
  });
  const [notes, setNotes] = useState<GraphNote[]>(() => {
    return savedInitial?.notes || [];
  });
  const [newlyAddedNoteId, setNewlyAddedNoteId] = useState<string | null>(null);

  const [texts, setTexts] = useState<GraphTextItem[]>(() => {
    return savedInitial?.texts || [];
  });
  const [newlyAddedTextId, setNewlyAddedTextId] = useState<string | null>(null);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [strokes, setStrokes] = useState<GraphStroke[]>(() => {
    return savedInitial?.strokes || [];
  });

  // Undo / Redo History Stack
  const { canUndo, canRedo, pushState, undo, redo, initHistory } = useGraphHistory();
  const [hasPendingHistory, setHasPendingHistory] = useState(false);
  const rawTextDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rawTextMaxWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noteDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingHistorySnapshotRef = useRef<HistoryState | null>(null);
  const pendingCaretRestoreRef = useRef<{
    el: HTMLInputElement | HTMLTextAreaElement;
    caretPos: number;
  } | null>(null);

  useEffect(() => {
    if (isElectron) return;
    const handleHashChange = async () => {
      const hash = window.location.hash;
      if (hash === '#about' || hash === '#landing') {
        setCurrentView('landing');
      } else {
        setCurrentView('editor');
        if (hash.startsWith('#graph=') || hash.startsWith('#data=')) {
          const shared = await parseGraphFromHash(hash);
          if (shared && (shared.data.nodes.length > 0 || (shared.notes && shared.notes.length > 0) || (shared.texts && shared.texts.length > 0) || (shared.strokes && shared.strokes.length > 0))) {
            setData(shared.data);
            setSettings(shared.settings);
            setRawText(shared.rawText);
            setNotes(shared.notes || []);
            setTexts(shared.texts || []);
            setStrokes(shared.strokes || []);
            if (shared.theme) setTheme(shared.theme);
            initHistory({ data: shared.data, settings: shared.settings, rawText: shared.rawText, notes: shared.notes || [], texts: shared.texts || [], strokes: shared.strokes || [] });
            setToastMessage(`Loaded shared graph (${shared.data.nodes.length} nodes, ${shared.data.edges.length} edges)`);
            setTimeout(() => setToastMessage(null), 3500);
          }
        }
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [isElectron, initHistory]);

  // Tools, Whiteboard Ink/Laser & Selection
  const [activeTool, setActiveTool] = useState<CanvasTool>('select');
  const [penMode, setPenMode] = useState<InkMode>('pen');
  const [penColor, setPenColor] = useState<InkColor>('ink');
  const [penSize, setPenSize] = useState<InkSizePreset>('md');
  const [laserColor, setLaserColor] = useState<LaserColor>('rose');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedEdgeIds, setSelectedEdgeIds] = useState<string[]>([]);
  const [selectedStrokeIds, setSelectedStrokeIds] = useState<string[]>([]);
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);
  const [selectedTextIds, setSelectedTextIds] = useState<string[]>([]);

  const clearMultiSelection = useCallback(() => {
    setSelectedNodeIds([]);
    setSelectedEdgeIds([]);
    setSelectedStrokeIds([]);
    setSelectedNoteIds([]);
    setSelectedTextIds([]);
  }, []);

  // Panels: collapsed below lg (<1024px) so mobile & portrait iPads preserve full canvas
  const [isLeftPanelCollapsed, setIsLeftPanelCollapsed] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth < 1024
  );
  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(false);

  // Sync panel collapse state automatically when crossing tablet/desktop breakpoint
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(min-width: 1024px)');
    const handleBreakpointChange = (e: MediaQueryListEvent) => {
      if (!e.matches) {
        setIsLeftPanelCollapsed(true);
      }
    };
    mql.addEventListener('change', handleBreakpointChange);
    return () => mql.removeEventListener('change', handleBreakpointChange);
  }, []);

  // Tracer Dock Position (Right Side vs Bottom)
  const [tracerPosition, setTracerPosition] = useState<'right' | 'bottom'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('cp_graph_tracer_dock_position');
      if (saved === 'bottom' || saved === 'right') return saved;
    }
    return 'right';
  });

  const handleSetTracerPosition = useCallback((pos: 'right' | 'bottom') => {
    setTracerPosition(pos);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cp_graph_tracer_dock_position', pos);
      } catch {}
    }
  }, []);

  const handleToggleTracerPosition = useCallback(() => {
    handleSetTracerPosition(tracerPosition === 'bottom' ? 'right' : 'bottom');
  }, [tracerPosition, handleSetTracerPosition]);

  const handleSelectNode = useCallback((nodeId: string | null) => {
    setSelectedNodeId(nodeId);
    if (nodeId) {
      setSelectedTextId(null);
      setNewlyAddedTextId(null);
      setIsInspectorOpen(true);
      if (typeof window !== 'undefined' && window.innerWidth < 1024 && tracerPosition === 'right') {
        setIsLeftPanelCollapsed(true);
      }
      // Auto-switch active tab to the graph that owns this node
      if (tabs.length > 1) {
        const node = data.nodes.find(n => n.id === nodeId);
        if (node && node.graphIndex !== undefined && tabs[node.graphIndex]) {
          const targetTab = tabs[node.graphIndex];
          if (targetTab.id !== activeTabId) {
            setActiveTabId(targetTab.id);
            setRawText(targetTab.text);
          }
        }
      }
    }
  }, [tabs, activeTabId, data.nodes]);

  const handleSelectEdge = useCallback((edgeId: string | null) => {
    setSelectedEdgeId(edgeId);
    if (edgeId) {
      setSelectedTextId(null);
      setNewlyAddedTextId(null);
      setIsInspectorOpen(true);
      if (typeof window !== 'undefined' && window.innerWidth < 1024 && tracerPosition === 'right') {
        setIsLeftPanelCollapsed(true);
      }
      // Auto-switch active tab to the graph that owns this edge
      if (tabs.length > 1) {
        const edge = data.edges.find(e => e.id === edgeId);
        if (edge && edge.graphIndex !== undefined && tabs[edge.graphIndex]) {
          const targetTab = tabs[edge.graphIndex];
          if (targetTab.id !== activeTabId) {
            setActiveTabId(targetTab.id);
            setRawText(targetTab.text);
          }
        }
      }
    }
  }, [tabs, activeTabId, data.edges]);

  const handleSelectText = useCallback((textId: string | null) => {
    setSelectedTextId(textId);
    if (!textId || textId !== newlyAddedTextId) {
      setNewlyAddedTextId(null);
    }
    if (textId) {
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      clearMultiSelection();
    }
  }, [newlyAddedTextId, clearMultiSelection]);

  // Zoom scale reported by Canvas, Canvas Zoom Lock & Horizontal (Left/Right) Pan Lock
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [isZoomLocked, setIsZoomLocked] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('cp_graph_zoom_locked') === '1';
    }
    return false;
  });
  const [isHorizontalPanLocked, setIsHorizontalPanLocked] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('cp_graph_pan_x_locked') === '1';
    }
    return false;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('cp_graph_zoom_locked', isZoomLocked ? '1' : '0');
    }
  }, [isZoomLocked]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('cp_graph_pan_x_locked', isHorizontalPanLocked ? '1' : '0');
    }
  }, [isHorizontalPanLocked]);

  const lockToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showLockToast = useCallback((message: string) => {
    if (lockToastTimerRef.current) {
      clearTimeout(lockToastTimerRef.current);
    }
    setToastMessage(message);
    lockToastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2000);
  }, []);

  const handleToggleZoomLock = useCallback(() => {
    setIsZoomLocked(prev => {
      const next = !prev;
      showLockToast(
        next
          ? isHorizontalPanLocked
            ? 'Zoom & Left/Right locked — wheel scrolls up/down only'
            : 'Canvas zoom locked (Z)'
          : 'Canvas zoom unlocked'
      );
      return next;
    });
  }, [showLockToast, isHorizontalPanLocked]);

  const handleToggleHorizontalPanLock = useCallback(() => {
    setIsHorizontalPanLocked(prev => {
      const next = !prev;
      showLockToast(
        next
          ? isZoomLocked
            ? 'Zoom & Left/Right locked — wheel scrolls up/down only'
            : 'Left/Right pan locked — Up/Down only (H)'
          : 'Horizontal canvas pan unlocked'
      );
      return next;
    });
  }, [showLockToast, isZoomLocked]);

  const [isFullPageMode, setIsFullPageMode] = useState(false);
  const preFullPagePanelsRef = useRef<{ leftCollapsed: boolean; inspectorOpen: boolean } | null>(null);
  const enteredBrowserFullscreenRef = useRef(false);
  const isFullPageModeRef = useRef(false);
  isFullPageModeRef.current = isFullPageMode;

  const exitFullPageMode = useCallback((skipExitBrowserFullscreen = false) => {
    setIsFullPageMode(false);
    const prevPanels = preFullPagePanelsRef.current;
    preFullPagePanelsRef.current = null;
    enteredBrowserFullscreenRef.current = false;
    if (prevPanels) {
      setIsLeftPanelCollapsed(prevPanels.leftCollapsed);
      setIsInspectorOpen(prevPanels.inspectorOpen);
    }
    if (!skipExitBrowserFullscreen && typeof document !== 'undefined' && document.fullscreenElement) {
      try {
        const res = document.exitFullscreen?.();
        if (res && typeof (res as Promise<void>).catch === 'function') {
          (res as Promise<void>).catch(() => {});
        }
      } catch {}
    }
  }, []);

  const enterFullPageMode = useCallback(() => {
    if (!preFullPagePanelsRef.current) {
      preFullPagePanelsRef.current = {
        leftCollapsed: isLeftPanelCollapsed,
        inspectorOpen: isInspectorOpen,
      };
    }
    setIsFullPageMode(true);
    setIsLeftPanelCollapsed(true);
    setIsInspectorOpen(false);
    if (typeof document !== 'undefined' && !document.fullscreenElement) {
      try {
        const req = document.documentElement.requestFullscreen?.();
        if (req && typeof (req as Promise<void>).then === 'function') {
          (req as Promise<void>)
            .then(() => {
              enteredBrowserFullscreenRef.current = true;
            })
            .catch(() => {
              enteredBrowserFullscreenRef.current = false;
            });
        } else {
          enteredBrowserFullscreenRef.current = Boolean(document.fullscreenElement);
        }
      } catch {
        enteredBrowserFullscreenRef.current = false;
      }
    } else if (typeof document !== 'undefined' && document.fullscreenElement) {
      enteredBrowserFullscreenRef.current = true;
    }
  }, [isLeftPanelCollapsed, isInspectorOpen]);

  const handleToggleFullPageMode = useCallback(() => {
    if (isFullPageModeRef.current) {
      exitFullPageMode(false);
    } else {
      enterFullPageMode();
    }
  }, [enterFullPageMode, exitFullPageMode]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && isFullPageModeRef.current && enteredBrowserFullscreenRef.current) {
        exitFullPageMode(true);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [exitFullPageMode]);

  // Theme mode: 'dark' (Default) | 'black' (Dark Black #000000) | 'matt_black' | 'jet_black' | 'pure_black' | 'onyx' | 'light'
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('cp_graph_theme_v2');
      if (isValidThemeMode(saved)) return saved;
    }
    return DEFAULT_THEME;
  });

  const handleToggleTheme = useCallback(() => {
    setTheme(prev => getNextThemeMode(prev));
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('cp_graph_theme_v2', theme);
      document.documentElement.setAttribute('data-theme', theme);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getThemeMeta(theme).hex);
      if (theme === 'light') {
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      }
    }
  }, [theme]);

  // Physics Simulation
  const [isPhysicsActive, setIsPhysicsActive] = useState<boolean>(false);

  // Algorithm Player
  const [algorithmSteps, setAlgorithmSteps] = useState<AlgorithmStep[] | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);

  const clearPendingTextDebounceTimers = useCallback(() => {
    if (rawTextDebounceTimerRef.current) {
      clearTimeout(rawTextDebounceTimerRef.current);
      rawTextDebounceTimerRef.current = null;
    }
    if (rawTextMaxWaitTimerRef.current) {
      clearTimeout(rawTextMaxWaitTimerRef.current);
      rawTextMaxWaitTimerRef.current = null;
    }
    if (noteDebounceTimerRef.current) {
      clearTimeout(noteDebounceTimerRef.current);
      noteDebounceTimerRef.current = null;
    }
    if (textDebounceTimerRef.current) {
      clearTimeout(textDebounceTimerRef.current);
      textDebounceTimerRef.current = null;
    }
    pendingHistorySnapshotRef.current = null;
    setHasPendingHistory(false);
  }, []);

  const commitHistory = useCallback(
    (entry: HistoryState) => {
      clearPendingTextDebounceTimers();
      pushState(entry);
    },
    [clearPendingTextDebounceTimers, pushState]
  );

  const flushPendingTextHistory = useCallback(() => {
    const pending = pendingHistorySnapshotRef.current;
    const hasTimer = Boolean(
      rawTextDebounceTimerRef.current ||
      rawTextMaxWaitTimerRef.current ||
      noteDebounceTimerRef.current ||
      textDebounceTimerRef.current
    );
    clearPendingTextDebounceTimers();
    if (pending) {
      pushState(pending);
    } else if (hasTimer) {
      const s = stateRef.current;
      pushState({
        data: s.data,
        settings: s.settings,
        rawText: s.rawText,
        tabs: s.tabs,
        activeTabId: s.activeTabId,
        notes: s.notes,
        texts: s.texts,
        strokes: s.strokes,
      });
    }
  }, [clearPendingTextDebounceTimers, pushState]);

  const applyRestoredHistoryState = useCallback(
    (
      targetState: HistoryState,
      focusedInput: {
        el: HTMLInputElement | HTMLTextAreaElement;
        role: string | null;
        prevValue: string;
        noteId: string | null;
      } | null
    ) => {
      const prevNodeIdx = selectedNodeId
        ? data.nodes.findIndex(n => n.id === selectedNodeId)
        : -1;

      setData(targetState.data);
      setSettings(targetState.settings);
      setRawText(targetState.rawText);
      if (targetState.tabs) setTabs(targetState.tabs);
      if (targetState.activeTabId) setActiveTabId(targetState.activeTabId);
      if (targetState.notes !== undefined) setNotes(targetState.notes);
      if (targetState.texts !== undefined) setTexts(targetState.texts);
      if (targetState.strokes !== undefined) setStrokes(targetState.strokes);

      stateRef.current = {
        ...stateRef.current,
        data: targetState.data,
        settings: targetState.settings,
        rawText: targetState.rawText,
        tabs: targetState.tabs || stateRef.current.tabs,
        activeTabId: targetState.activeTabId || stateRef.current.activeTabId,
        notes: targetState.notes !== undefined ? targetState.notes : stateRef.current.notes,
        texts: targetState.texts !== undefined ? targetState.texts : stateRef.current.texts,
        strokes: targetState.strokes !== undefined ? targetState.strokes : stateRef.current.strokes,
      };

      const role = focusedInput?.role;
      let nextSelectedNodeId: string | null = null;
      let nextSelectedEdgeId: string | null = null;
      let nextSelectedTextId: string | null = null;

      if (role === 'canvas-text' && selectedTextId && targetState.texts?.some(t => t.id === selectedTextId)) {
        nextSelectedTextId = selectedTextId;
      } else if (
        (role === 'inspector-node-label' || role === 'inspector-node-weight') &&
        selectedNodeId
      ) {
        if (targetState.data.nodes.some(n => n.id === selectedNodeId)) {
          nextSelectedNodeId = selectedNodeId;
        } else if (
          prevNodeIdx >= 0 &&
          targetState.data.nodes.length === data.nodes.length &&
          targetState.data.nodes[prevNodeIdx]
        ) {
          nextSelectedNodeId = targetState.data.nodes[prevNodeIdx].id;
        }
      } else if (
        role === 'inspector-edge-weight' &&
        selectedEdgeId &&
        targetState.data.edges.some(e => e.id === selectedEdgeId)
      ) {
        nextSelectedEdgeId = selectedEdgeId;
      }

      setSelectedNodeId(nextSelectedNodeId);
      setSelectedEdgeId(nextSelectedEdgeId);
      setSelectedTextId(nextSelectedTextId);
      setNewlyAddedTextId(null);
      clearMultiSelection();
      setAlgorithmSteps(null);

      // Restore caret inside focused history-backed textboxes instead of jumping to end
      if (focusedInput) {
        let nextVal: string | null = null;
        if (role === 'edge-list') {
          nextVal = targetState.rawText;
        } else if (role === 'canvas-text' && nextSelectedTextId) {
          nextVal = targetState.texts?.find(t => t.id === nextSelectedTextId)?.text ?? '';
        } else if (role === 'note-text' && focusedInput.noteId) {
          nextVal = targetState.notes?.find(n => n.id === focusedInput.noteId)?.text ?? '';
        } else if (role === 'note-title' && focusedInput.noteId) {
          nextVal = targetState.notes?.find(n => n.id === focusedInput.noteId)?.title ?? '';
        } else if (role === 'inspector-node-label' && nextSelectedNodeId) {
          nextVal = targetState.data.nodes.find(n => n.id === nextSelectedNodeId)?.label ?? '';
        } else if (role === 'inspector-node-weight' && nextSelectedNodeId) {
          const n = targetState.data.nodes.find(node => node.id === nextSelectedNodeId);
          nextVal = String(n?.weight ?? n?.value ?? '');
        } else if (role === 'inspector-edge-weight' && nextSelectedEdgeId) {
          const edge = targetState.data.edges.find(ed => ed.id === nextSelectedEdgeId);
          nextVal = String(edge?.weight ?? '');
        }

        if (nextVal !== null && focusedInput.el.type !== 'number') {
          const { caretPos } = computeTextDiffRange(focusedInput.prevValue, nextVal);
          pendingCaretRestoreRef.current = { el: focusedInput.el, caretPos };
        }
      }
    },
    [data.nodes, selectedEdgeId, selectedNodeId, selectedTextId]
  );

  useLayoutEffect(() => {
    const pending = pendingCaretRestoreRef.current;
    if (!pending) return;
    pendingCaretRestoreRef.current = null;
    const { el, caretPos } = pending;
    if (document.activeElement === el && el.isConnected) {
      try {
        const clamped = Math.min(caretPos, el.value.length);
        el.setSelectionRange(clamped, clamped);
      } catch {}
    }
  }, [rawText, texts, notes, data]);

  const captureFocusedHistoryInput = () => {
    const active = document.activeElement;
    if (
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLInputElement
    ) {
      if (active.hasAttribute('data-history-input')) {
        return {
          el: active,
          role: active.getAttribute('data-history-role'),
          prevValue: active.value,
          noteId: active.getAttribute('data-note-id'),
        };
      }
    }
    return null;
  };

  const handleUndo = useCallback(() => {
    const focusedInput = captureFocusedHistoryInput();
    flushPendingTextHistory();
    const prevState = undo();
    if (prevState) {
      applyRestoredHistoryState(prevState, focusedInput);
    }
  }, [applyRestoredHistoryState, flushPendingTextHistory, undo]);

  const handleRedo = useCallback(() => {
    const focusedInput = captureFocusedHistoryInput();
    clearPendingTextDebounceTimers();
    const nextState = redo();
    if (nextState) {
      applyRestoredHistoryState(nextState, focusedInput);
    }
  }, [applyRestoredHistoryState, clearPendingTextDebounceTimers, redo]);

  // Ref to ensure auto-save does not overwrite before initial load finishes
  const isInitialLoadDoneRef = useRef(false);

  // Parse initial graph once on mount, or restore from URL hash (#graph=...) or localStorage
  useEffect(() => {
    const loadInitial = async () => {
      const hash = typeof window !== 'undefined' ? window.location.hash : '';
      if (hash && (hash.startsWith('#graph=') || hash.startsWith('#data='))) {
        const shared = await parseGraphFromHash(hash);
        if (shared && (shared.data.nodes.length > 0 || (shared.notes && shared.notes.length > 0) || (shared.texts && shared.texts.length > 0) || (shared.strokes && shared.strokes.length > 0))) {
          setData(shared.data);
          setSettings(shared.settings);
          setRawText(shared.rawText);
          const sharedNotes = shared.notes || [];
          const sharedTexts = shared.texts || [];
          const sharedStrokes = shared.strokes || [];
          setNotes(sharedNotes);
          setTexts(sharedTexts);
          setStrokes(sharedStrokes);
          const initialTabs: GraphTab[] = [{ id: 'g1', name: 'Graph 1', text: shared.rawText }];
          setTabs(initialTabs);
          setActiveTabId('g1');
          if (shared.theme) {
            setTheme(shared.theme);
          }
          initHistory({ data: shared.data, settings: shared.settings, rawText: shared.rawText, tabs: initialTabs, activeTabId: 'g1', notes: sharedNotes, texts: sharedTexts, strokes: sharedStrokes });
          saveStateToStorage({ tabs: initialTabs, activeTabId: 'g1', rawText: shared.rawText, data: shared.data, settings: shared.settings, notes: sharedNotes, texts: sharedTexts, strokes: sharedStrokes });
          setToastMessage(`Loaded shared graph (${shared.data.nodes.length} nodes, ${shared.data.edges.length} edges)`);
          setTimeout(() => setToastMessage(null), 3500);
          isInitialLoadDoneRef.current = true;
          return;
        }
      }

      // If restored from localStorage synchronously:
      if (savedInitial) {
        initHistory({
          data: savedInitial.data,
          settings: savedInitial.settings,
          rawText: savedInitial.rawText,
          tabs: savedInitial.tabs,
          activeTabId: savedInitial.activeTabId,
          notes: savedInitial.notes || [],
          texts: savedInitial.texts || [],
          strokes: savedInitial.strokes || [],
        });
        isInitialLoadDoneRef.current = true;
        return;
      }

      // Deep-link demo preset (?demo=dijkstra|bfs|tree|dag|leetcode)
      const demoKey = getRequestedDemoKey();
      if (demoKey) {
        const preset = DEMO_PRESETS[demoKey];
        const mergedSettings: GraphSettings = { ...settings, ...preset.settings };
        const parsed = parseGraphInput(preset.text, mergedSettings);
        const positioned = applyLayout(parsed.data, preset.layout, { width: 900, height: 650 });
        const initialTabs: GraphTab[] = [{ id: 'g1', name: 'Graph 1', text: preset.text }];
        setSettings(mergedSettings);
        setData(positioned);
        setRawText(preset.text);
        setTabs(initialTabs);
        setActiveTabId('g1');
        initHistory({ data: positioned, settings: mergedSettings, rawText: preset.text, tabs: initialTabs, activeTabId: 'g1', notes: [], texts: [], strokes: [] });
        saveStateToStorage({ tabs: initialTabs, activeTabId: 'g1', rawText: preset.text, data: positioned, settings: mergedSettings, notes: [], texts: [], strokes: [] });
        setToastMessage(`Loaded ${preset.title}`);
        setTimeout(() => setToastMessage(null), 3500);
        isInitialLoadDoneRef.current = true;
        return;
      }

      // First-time visit fallback: initialize starter graph
      const parsed = parseGraphInput(INITIAL_CP_TEXT, settings);
      const positioned = applyLayout(parsed.data, 'tree', { width: 900, height: 650 });
      setData(positioned);
      const initialTabs: GraphTab[] = [{ id: 'g1', name: 'Graph 1', text: INITIAL_CP_TEXT }];
      setTabs(initialTabs);
      setActiveTabId('g1');
      initHistory({ data: positioned, settings, rawText: INITIAL_CP_TEXT, tabs: initialTabs, activeTabId: 'g1', notes: [], texts: [], strokes: [] });
      saveStateToStorage({ tabs: initialTabs, activeTabId: 'g1', rawText: INITIAL_CP_TEXT, data: positioned, settings, notes: [], texts: [], strokes: [] });
      isInitialLoadDoneRef.current = true;
    };

    loadInitial();
  }, []);

  // Ref tracking latest state for synchronous saving
  const stateRef = useRef({ tabs, activeTabId, rawText, data, settings, notes, texts, strokes });
  stateRef.current = { tabs, activeTabId, rawText, data, settings, notes, texts, strokes };

  // Debounced auto-save to localStorage
  useEffect(() => {
    if (!isInitialLoadDoneRef.current) return;
    const timer = setTimeout(() => {
      saveStateToStorage(stateRef.current);
    }, 350);
    return () => clearTimeout(timer);
  }, [tabs, activeTabId, rawText, data, settings, notes, texts, strokes]);

  // Synchronous auto-save on page refresh/close (beforeunload / pagehide)
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (isInitialLoadDoneRef.current) {
        saveStateToStorage(stateRef.current);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
    };
  }, []);

  // Update text when graph is edited visually (and not running algorithm)
  const syncGraphToText = useCallback((newData: GraphData, newSettings: GraphSettings) => {
    clearPendingTextDebounceTimers();
    const activeIdx = Math.max(0, tabs.findIndex(t => t.id === activeTabId));
    const text = serializeGraphToCPInput(newData, newSettings, false, tabs.length > 1 ? activeIdx : undefined);
    const nextTabs = tabs.map((t, idx) => idx === activeIdx ? { ...t, text } : t);
    setTabs(nextTabs);
    setRawText(text);
    stateRef.current = {
      ...stateRef.current,
      data: newData,
      settings: newSettings,
      rawText: text,
      tabs: nextTabs,
    };
    return { text, nextTabs };
  }, [tabs, activeTabId, clearPendingTextDebounceTimers]);

  // Handle changes in the text editor - preserves node positions and records fine-grained undo checkpoints
  const handleRawTextChange = (text: string) => {
    const prevText = rawText;
    const activeIdx = Math.max(0, tabs.findIndex(t => t.id === activeTabId));
    const nextTabs = tabs.map((t, idx) => idx === activeIdx ? { ...t, text } : t);
    setTabs(nextTabs);
    setRawText(text);

    const existingNodeMap = new Map<string, GraphNode>();
    data.nodes.forEach(n => existingNodeMap.set(n.id, n));

    const effectiveSettings = text.trim() === ''
      ? { ...settings, nodeCountPreserved: undefined }
      : settings;

    const { data: mergedData, settings: parsedSettings } = parseAndMergeTabs(nextTabs, effectiveSettings, existingNodeMap);
    const center = canvasRef.current?.getVisibleCenter();
    const finalData = positionNewNodesPreservingExisting(mergedData, existingNodeMap, effectiveSettings, center);

    setData(finalData);

    const nextSettings = {
      ...effectiveSettings,
      ...parsedSettings,
      nodeCountPreserved: text.trim() === '' ? undefined : parsedSettings.nodeCountPreserved,
    };
    setSettings(nextSettings);

    const snapshot: HistoryState = {
      data: finalData,
      settings: nextSettings,
      rawText: text,
      tabs: nextTabs,
      activeTabId,
    };
    stateRef.current = {
      ...stateRef.current,
      data: finalData,
      settings: nextSettings,
      rawText: text,
      tabs: nextTabs,
    };
    pendingHistorySnapshotRef.current = snapshot;
    setHasPendingHistory(true);

    const lineCountChanged = text.split(/\r?\n/).length !== prevText.split(/\r?\n/).length;
    const { oldSpan, newSpan } = computeTextDiffRange(prevText, text);
    const isStructuralOrBulkEdit =
      lineCountChanged ||
      Math.max(oldSpan, newSpan) > 1 ||
      (text === '' && prevText !== '');

    if (isStructuralOrBulkEdit) {
      commitHistory(snapshot);
      return;
    }

    if (rawTextDebounceTimerRef.current) {
      clearTimeout(rawTextDebounceTimerRef.current);
    }
    rawTextDebounceTimerRef.current = setTimeout(() => {
      commitHistory(snapshot);
    }, 320);

    if (!rawTextMaxWaitTimerRef.current) {
      rawTextMaxWaitTimerRef.current = setTimeout(() => {
        flushPendingTextHistory();
      }, 950);
    }
  };

  const handleCommitRawTextHistory = useCallback(() => {
    flushPendingTextHistory();
  }, [flushPendingTextHistory]);

  // Tab management handlers
  const handleSelectTab = (tabId: string) => {
    flushPendingTextHistory();
    setActiveTabId(tabId);
    const tab = tabs.find(t => t.id === tabId);
    if (tab) {
      setRawText(tab.text);
    }
    // Clear selection so nodes/text from other tabs/graphs are not carried over
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setSelectedTextId(null);
    setNewlyAddedTextId(null);
    clearMultiSelection();
  };

  const activeGraphIndex = Math.max(0, tabs.findIndex(t => t.id === activeTabId));
  const handleSelectGraphTab = useCallback((graphIndex: number) => {
    if (tabs[graphIndex]) {
      handleSelectTab(tabs[graphIndex].id);
    }
  }, [tabs]);

  const handleAddTab = () => {
    const nextIdx = tabs.length + 1;
    const newId = 'g' + Date.now().toString(36);
    // Open new tab with a completely empty edges list
    const newText = '';
    const newTab: GraphTab = {
      id: newId,
      name: `Graph ${nextIdx}`,
      text: newText,
    };
    const nextTabs = [...tabs, newTab];
    setTabs(nextTabs);
    setActiveTabId(newId);
    setRawText(newText);

    const existingNodeMap = new Map<string, GraphNode>();
    data.nodes.forEach(n => existingNodeMap.set(n.id, n));

    const { data: mergedData } = parseAndMergeTabs(nextTabs, settings, existingNodeMap);
    setData(mergedData);
    commitHistory({ data: mergedData, settings, rawText: newText, tabs: nextTabs, activeTabId: newId });
    setToastMessage(`Added Graph #${nextIdx}`);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const pruneAndShiftTabAnnotations = <T extends { graphIndex?: number }>(items: T[], closedIdx: number): T[] => {
    return items
      .filter(item => (item.graphIndex ?? 0) !== closedIdx)
      .map(item => {
        const idx = item.graphIndex ?? 0;
        return idx > closedIdx ? { ...item, graphIndex: idx - 1 } : item;
      });
  };

  const handleCloseTab = (tabId: string) => {
    if (tabs.length <= 1) return;
    const closedIdx = tabs.findIndex(t => t.id === tabId);
    const nextTabs = tabs.filter(t => t.id !== tabId);
    const nextActiveId = activeTabId === tabId ? nextTabs[0].id : activeTabId;
    setTabs(nextTabs);
    setActiveTabId(nextActiveId);
    const activeTab = nextTabs.find(t => t.id === nextActiveId);
    if (activeTab) {
      setRawText(activeTab.text);
    }

    const existingNodeMap = new Map<string, GraphNode>();
    data.nodes.forEach(n => existingNodeMap.set(n.id, n));

    const { data: mergedData } = parseAndMergeTabs(nextTabs, settings, existingNodeMap);
    setData(mergedData);

    const nextNotes = closedIdx >= 0 ? pruneAndShiftTabAnnotations(notes, closedIdx) : notes;
    const nextTexts = closedIdx >= 0 ? pruneAndShiftTabAnnotations(texts, closedIdx) : texts;
    const nextStrokes = closedIdx >= 0 ? pruneAndShiftTabAnnotations(strokes, closedIdx) : strokes;
    setNotes(nextNotes);
    setTexts(nextTexts);
    setStrokes(nextStrokes);
    setSelectedTextId(null);
    setNewlyAddedTextId(null);

    commitHistory({
      data: mergedData,
      settings,
      rawText: activeTab?.text || '',
      tabs: nextTabs,
      activeTabId: nextActiveId,
      notes: nextNotes,
      texts: nextTexts,
      strokes: nextStrokes,
    });
    setToastMessage('Removed graph');
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Split multiple detected test cases into individual graph tabs
  const handleSplitMultiTestcases = useCallback((cases: { name: string; text: string }[]) => {
    const newTabs: GraphTab[] = cases.map((c, idx) => ({
      id: `g${Date.now().toString(36)}_${idx}`,
      name: c.name,
      text: c.text,
    }));
    setTabs(newTabs);
    setActiveTabId(newTabs[0].id);
    setRawText(newTabs[0].text);

    const existingNodeMap = new Map<string, GraphNode>();
    const { data: mergedData } = parseAndMergeTabs(newTabs, settings, existingNodeMap);
    const center = canvasRef.current?.getVisibleCenter();
    const finalData = positionNewNodesPreservingExisting(mergedData, existingNodeMap, settings, center);

    const nextNotes = notes.filter(n => (n.graphIndex ?? 0) < cases.length);
    const nextTexts = texts.filter(t => (t.graphIndex ?? 0) < cases.length);
    const nextStrokes = strokes.filter(s => (s.graphIndex ?? 0) < cases.length);
    if (nextNotes.length !== notes.length) setNotes(nextNotes);
    if (nextTexts.length !== texts.length) setTexts(nextTexts);
    if (nextStrokes.length !== strokes.length) setStrokes(nextStrokes);
    setSelectedTextId(null);
    setNewlyAddedTextId(null);

    setData(finalData);
    commitHistory({ data: finalData, settings, rawText: newTabs[0].text, tabs: newTabs, activeTabId: newTabs[0].id, notes: nextNotes, texts: nextTexts, strokes: nextStrokes });
    setToastMessage(`Split into ${cases.length} graph tabs`);
    setTimeout(() => setToastMessage(null), 3000);
  }, [settings, notes, texts, strokes, commitHistory]);

  // Toggle explicit N M Header mode
  const handleToggleHeaderMode = (hasHeader: boolean) => {
    const newSettings = { ...settings, hasHeader };
    setSettings(newSettings);

    const existingNodeMap = new Map<string, GraphNode>();
    data.nodes.forEach(n => existingNodeMap.set(n.id, n));

    const parsed = parseGraphInput(rawText, newSettings, existingNodeMap);
    const center = canvasRef.current?.getVisibleCenter();
    const finalData = positionNewNodesPreservingExisting(parsed.data, existingNodeMap, newSettings, center);
    setData(finalData);
    commitHistory({ data: finalData, settings: newSettings, rawText, tabs, activeTabId });

    if (finalData.nodes.length > data.nodes.length) {
      const lastNewNode = finalData.nodes[finalData.nodes.length - 1];
      if (lastNewNode) {
        setTimeout(() => {
          canvasRef.current?.ensureNodeVisible(lastNewNode.id);
        }, 20);
      }
    }
  };

  // Allow setting custom isolated node count from the Nodes field, or reset to auto (null)
  const handleSetCustomNodeCount = (count: number | null) => {
    const newSettings = { ...settings, nodeCountPreserved: count ?? undefined };
    setSettings(newSettings);

    const existingNodeMap = new Map<string, GraphNode>();
    data.nodes.forEach(n => existingNodeMap.set(n.id, n));

    const parsed = parseGraphInput(rawText, newSettings, existingNodeMap);
    const center = canvasRef.current?.getVisibleCenter();
    const finalData = positionNewNodesPreservingExisting(parsed.data, existingNodeMap, newSettings, center);
    setData(finalData);

    const activeIdx = Math.max(0, tabs.findIndex(t => t.id === activeTabId));
    const nextText = count !== null && finalData.nodes.length > data.nodes.length
      ? serializeGraphToCPInput(finalData, newSettings, false, tabs.length > 1 ? activeIdx : undefined)
      : rawText;
    const nextTabs = nextText !== rawText
      ? tabs.map((t, idx) => idx === activeIdx ? { ...t, text: nextText } : t)
      : tabs;
    if (nextText !== rawText) {
      setRawText(nextText);
      setTabs(nextTabs);
    }
    commitHistory({ data: finalData, settings: newSettings, rawText: nextText, tabs: nextTabs, activeTabId });

    if (finalData.nodes.length > data.nodes.length) {
      const lastNewNode = finalData.nodes[finalData.nodes.length - 1];
      if (lastNewNode) {
        setTimeout(() => {
          canvasRef.current?.ensureNodeVisible(lastNewNode.id);
        }, 20);
      }
    }
  };

  // Compute live graph stats
  const stats = useMemo(() => computeGraphStats(data, settings.isDirected), [data, settings.isDirected]);

  // Visual Node Addition
  const handleAddNode = (x: number, y: number) => {
    const activeIdx = Math.max(0, tabs.findIndex(t => t.id === activeTabId));
    const activeTab = tabs[activeIdx];
    const prefix = tabs.length > 1 ? `${activeTab.id}:` : '';

    const tabNodes = data.nodes.filter(n => (n.graphIndex ?? 0) === activeIdx);
    const existingNums = tabNodes
      .map(n => n.label || (n.id.includes(':') ? n.id.slice(n.id.indexOf(':') + 1) : n.id))
      .filter(id => /^-?\d+$/.test(id))
      .map(Number)
      .filter(n => !isNaN(n));

    let nextNum = settings.isZeroIndexed ? 0 : 1;
    if (existingNums.length > 0) {
      nextNum = Math.max(...existingNums) + 1;
    }
    const existingIds = new Set(tabNodes.map(n => n.label || (n.id.includes(':') ? n.id.slice(n.id.indexOf(':') + 1) : n.id)));
    while (existingIds.has(String(nextNum))) {
      nextNum++;
    }

    const candidateNode: GraphNode = {
      id: `${prefix}${nextNum}`,
      label: String(nextNum),
      nodeType: 'int',
      index: nextNum,
      graphIndex: activeIdx,
      x,
      y,
      color: '#3b82f6',
    };

    const clearPos = findClearNodePosition(x, y, candidateNode, data.nodes, 28);
    const newNode: GraphNode = {
      ...candidateNode,
      x: clearPos.x,
      y: clearPos.y,
    };

    const nextSettings = settings.nodeCountPreserved !== undefined
      ? { ...settings, nodeCountPreserved: undefined }
      : settings;
    if (nextSettings !== settings) setSettings(nextSettings);

    const nextData = {
      ...data,
      nodes: [...data.nodes, newNode],
    };
    setData(nextData);
    const { text, nextTabs } = syncGraphToText(nextData, nextSettings);
    handleSelectNode(newNode.id);
    commitHistory({ data: nextData, settings: nextSettings, rawText: text, tabs: nextTabs, activeTabId });
  };

  // Visual Edge Addition
  const handleAddEdge = (sourceId: string, targetId: string) => {
    const activeIdx = Math.max(0, tabs.findIndex(t => t.id === activeTabId));
    const newEdge: GraphEdge = {
      id: `e-${sourceId}-${targetId}-${Date.now()}`,
      source: sourceId,
      target: targetId,
      weight: settings.isWeighted ? 1 : undefined,
      color: '#64748b',
      directed: settings.isDirected,
      graphIndex: activeIdx,
    };

    const nextData = {
      ...data,
      edges: [...data.edges, newEdge],
    };
    setData(nextData);
    const { text, nextTabs } = syncGraphToText(nextData, settings);
    setSelectedEdgeId(newEdge.id);
    commitHistory({ data: nextData, settings, rawText: text, tabs: nextTabs, activeTabId });
  };

  // Update Node Position (from dragging - always updates coordinates directly)
  const handleUpdateNodePosition = (id: string, x: number, y: number, isFixed?: boolean) => {
    setData(prev => ({
      ...prev,
      nodes: prev.nodes.map(n => {
        if (n.id === id) {
          return {
            ...n,
            x,
            y,
            fx: x,
            fy: y,
            vx: 0,
            vy: 0,
          };
        }
        return n;
      }),
    }));
  };

  // Batch update node positions for multi-selection / lasso dragging
  const handleUpdateNodePositions = useCallback((updates: { id: string; x: number; y: number }[]) => {
    const updateMap = new Map<string, { x: number; y: number }>();
    updates.forEach(u => updateMap.set(u.id, { x: u.x, y: u.y }));
    setData(prev => ({
      ...prev,
      nodes: prev.nodes.map(n => {
        const u = updateMap.get(n.id);
        if (u) {
          return {
            ...n,
            x: u.x,
            y: u.y,
            fx: u.x,
            fy: u.y,
            vx: 0,
            vy: 0,
          };
        }
        return n;
      }),
    }));
  }, []);

  // Finish dragging: keep non-dragged nodes stationary while nudging only the dropped node(s) clear of overlaps
  const handleFinishDragNode = (id: string) => {
    setData(prev => {
      const otherNodes = prev.nodes.filter(n => n.id !== id);
      const nextNodes = prev.nodes.map(n => {
        if (n.id === id) {
          const clearPos = findClearNodePosition(n.x, n.y, n, otherNodes, 28);
          return {
            ...n,
            x: clearPos.x,
            y: clearPos.y,
            fx: null,
            fy: null,
            vx: 0,
            vy: 0,
          };
        }
        return n;
      });
      const nextData = { ...prev, nodes: nextNodes };
      const { text, nextTabs } = syncGraphToText(nextData, settings);
      commitHistory({ data: nextData, settings, rawText: text, tabs: nextTabs, activeTabId });
      return nextData;
    });
  };

  // Batch transform nodes, handwritten strokes, notes, and text items during lasso drag
  const handleBatchTransformEntities = useCallback((updates: {
    nodes?: { id: string; x: number; y: number }[];
    strokes?: { id: string; points: InkPoint[] }[];
    notes?: { id: string; x: number; y: number }[];
    texts?: { id: string; x: number; y: number }[];
  }) => {
    const s = stateRef.current;
    let nextData = s.data;
    let nextStrokes = s.strokes;
    let nextNotes = s.notes;
    let nextTexts = s.texts;

    if (updates.nodes && updates.nodes.length > 0) {
      const nodeMap = new Map(updates.nodes.map(u => [u.id, u]));
      nextData = {
        ...s.data,
        nodes: s.data.nodes.map(n => {
          const u = nodeMap.get(n.id);
          return u ? { ...n, x: u.x, y: u.y, fx: u.x, fy: u.y, vx: 0, vy: 0 } : n;
        }),
      };
      setData(nextData);
    }

    if (updates.strokes && updates.strokes.length > 0) {
      const strokeMap = new Map(updates.strokes.map(u => [u.id, u.points]));
      nextStrokes = s.strokes.map(st => {
        const pts = strokeMap.get(st.id);
        return pts ? { ...st, points: pts } : st;
      });
      setStrokes(nextStrokes);
    }

    if (updates.notes && updates.notes.length > 0) {
      const noteMap = new Map(updates.notes.map(u => [u.id, u]));
      nextNotes = s.notes.map(nt => {
        const u = noteMap.get(nt.id);
        return u ? { ...nt, x: u.x, y: u.y } : nt;
      });
      setNotes(nextNotes);
    }

    if (updates.texts && updates.texts.length > 0) {
      const textMap = new Map(updates.texts.map(u => [u.id, u]));
      nextTexts = s.texts.map(tx => {
        const u = textMap.get(tx.id);
        return u ? { ...tx, x: u.x, y: u.y } : tx;
      });
      setTexts(nextTexts);
    }

    stateRef.current = {
      ...s,
      data: nextData,
      strokes: nextStrokes,
      notes: nextNotes,
      texts: nextTexts,
    };
  }, []);

  const handleFinishBatchTransform = useCallback((movedNodeIds: string[]) => {
    const s = stateRef.current;
    let nextData = s.data;

    if (movedNodeIds.length > 0) {
      const idSet = new Set(movedNodeIds);
      const fixedIds = new Set(s.data.nodes.filter(n => !idSet.has(n.id)).map(n => n.id));
      const updatedNodes = s.data.nodes.map(n =>
        idSet.has(n.id) ? { ...n, fx: null, fy: null, vx: 0, vy: 0 } : n
      );
      const nextNodes = resolveNodeOverlaps(updatedNodes, 16, 28, fixedIds);
      nextData = { ...s.data, nodes: nextNodes };
      setData(nextData);
      stateRef.current = { ...s, data: nextData };
    }

    const { text, nextTabs } = syncGraphToText(nextData, s.settings);
    commitHistory({
      data: nextData,
      settings: s.settings,
      rawText: text,
      tabs: nextTabs,
      activeTabId: s.activeTabId,
      notes: s.notes,
      texts: s.texts,
      strokes: s.strokes,
    });
  }, [syncGraphToText, commitHistory]);

  // Finish dragging multiple nodes: keep non-dragged nodes fixed in place
  const handleFinishDragNodes = useCallback((ids: string[]) => {
    handleFinishBatchTransform(ids);
  }, [handleFinishBatchTransform]);

  // Node property update
  const handleUpdateNode = (nodeId: string, updates: Partial<GraphNode>) => {
    const trimmedLabel = updates.label !== undefined ? updates.label.trim() : undefined;
    const isRenaming = trimmedLabel !== undefined && trimmedLabel !== '' && trimmedLabel !== nodeId;

    let targetId = nodeId;
    if (isRenaming) {
      const collision = data.nodes.some(n => n.id === trimmedLabel && n.id !== nodeId);
      if (!collision) {
        targetId = trimmedLabel;
      }
    }

    const isBatchUpdate =
      (updates.color !== undefined || 'weight' in updates || 'value' in updates) &&
      selectedNodeIds.includes(nodeId) &&
      selectedNodeIds.length > 1;
    const batchNodeSet = isBatchUpdate ? new Set(selectedNodeIds) : null;

    const nextNodes = data.nodes.map(n => {
      if (batchNodeSet && batchNodeSet.has(n.id)) {
        return {
          ...n,
          ...(updates.color !== undefined ? { color: updates.color } : {}),
          ...('weight' in updates ? { weight: updates.weight } : {}),
          ...('value' in updates ? { value: updates.value } : {}),
          ...(n.id === nodeId
            ? {
                ...updates,
                id: targetId,
                label: updates.label !== undefined ? updates.label : n.label,
                nodeType: detectNodeType(targetId),
              }
            : {}),
        };
      }
      if (n.id === nodeId) {
        return {
          ...n,
          ...updates,
          id: targetId,
          label: updates.label !== undefined ? updates.label : n.label,
          nodeType: detectNodeType(targetId),
        };
      }
      return n;
    });

    const nextEdges = isRenaming && targetId !== nodeId
      ? data.edges.map(e => ({
          ...e,
          source: e.source === nodeId ? targetId : e.source,
          target: e.target === nodeId ? targetId : e.target,
        }))
      : data.edges;

    const nextSettings = settings.nodeCountPreserved !== undefined
      ? { ...settings, nodeCountPreserved: undefined }
      : settings;
    if (nextSettings !== settings) setSettings(nextSettings);

    const nextData = { nodes: nextNodes, edges: nextEdges };
    setData(nextData);
    const { text, nextTabs } = syncGraphToText(nextData, nextSettings);
    commitHistory({ data: nextData, settings: nextSettings, rawText: text, tabs: nextTabs, activeTabId });

    if (selectedNodeId === nodeId && targetId !== nodeId) {
      setSelectedNodeId(targetId);
    }
  };

  // Delete Node
  const handleDeleteNode = (nodeId: string) => {
    const nextSettings = settings.nodeCountPreserved !== undefined
      ? { ...settings, nodeCountPreserved: undefined }
      : settings;
    if (nextSettings !== settings) setSettings(nextSettings);

    const nextNodes = data.nodes.filter(n => n.id !== nodeId);
    const nextEdges = data.edges.filter(e => e.source !== nodeId && e.target !== nodeId);
    const nextData = { nodes: nextNodes, edges: nextEdges };
    setData(nextData);
    const { text, nextTabs } = syncGraphToText(nextData, nextSettings);
    setSelectedNodeId(null);
    commitHistory({ data: nextData, settings: nextSettings, rawText: text, tabs: nextTabs, activeTabId });
  };

  // Edge property update
  const handleUpdateEdge = (edgeId: string, updates: Partial<GraphEdge>) => {
    const isBatchUpdate =
      (updates.color !== undefined || 'weight' in updates || updates.style !== undefined) &&
      selectedEdgeIds.includes(edgeId) &&
      selectedEdgeIds.length > 1;
    const batchEdgeSet = isBatchUpdate ? new Set(selectedEdgeIds) : null;

    const shouldEnableWeighted = 'weight' in updates && updates.weight !== undefined && !settings.isWeighted;
    const nextSettings = shouldEnableWeighted ? { ...settings, isWeighted: true } : settings;
    if (shouldEnableWeighted) setSettings(nextSettings);

    const nextEdges = data.edges.map(e => {
      if (batchEdgeSet && batchEdgeSet.has(e.id)) {
        return {
          ...e,
          ...(updates.color !== undefined ? { color: updates.color } : {}),
          ...('weight' in updates ? { weight: updates.weight } : {}),
          ...(updates.style !== undefined ? { style: updates.style } : {}),
          ...(e.id === edgeId ? updates : {}),
        };
      }
      return e.id === edgeId ? { ...e, ...updates } : e;
    });
    const nextData = { ...data, edges: nextEdges };
    setData(nextData);
    const { text, nextTabs } = syncGraphToText(nextData, nextSettings);
    commitHistory({ data: nextData, settings: nextSettings, rawText: text, tabs: nextTabs, activeTabId });
  };

  // Delete Edge
  const handleDeleteEdge = (edgeId: string) => {
    const nextEdges = data.edges.filter(e => e.id !== edgeId);
    const nextData = { ...data, edges: nextEdges };
    setData(nextData);
    const { text, nextTabs } = syncGraphToText(nextData, settings);
    setSelectedEdgeId(null);
    commitHistory({ data: nextData, settings, rawText: text, tabs: nextTabs, activeTabId });
  };

  // Batch Multi-Selection Handlers (Lasso across nodes, edges, strokes, notes, texts / Ctrl-select)
  const handleBatchSelect = useCallback((
    nodeIds: string[],
    edgeIds: string[],
    strokeIds: string[] = [],
    noteIds: string[] = [],
    textIds: string[] = []
  ) => {
    setSelectedNodeIds(nodeIds);
    setSelectedEdgeIds(edgeIds);
    setSelectedStrokeIds(strokeIds);
    setSelectedNoteIds(noteIds);
    setSelectedTextIds(textIds);
    if (nodeIds.length > 0 || edgeIds.length > 0) {
      setSelectedTextId(null);
      setNewlyAddedTextId(null);
      setIsInspectorOpen(true);
    } else if (strokeIds.length > 0 || noteIds.length > 0 || textIds.length > 0) {
      setSelectedTextId(null);
      setNewlyAddedTextId(null);
    }
  }, []);

  const handleBatchUpdateNodes = useCallback((updates: Partial<GraphNode>) => {
    const targetIds = selectedNodeIds.length > 0 ? selectedNodeIds : (selectedNodeId ? [selectedNodeId] : []);
    if (targetIds.length === 0) return;
    const nodeSet = new Set(targetIds);

    const nextNodes = data.nodes.map(n => {
      if (!nodeSet.has(n.id)) return n;
      return {
        ...n,
        ...(updates.color !== undefined ? { color: updates.color } : {}),
        ...('weight' in updates ? { weight: updates.weight } : {}),
        ...('value' in updates ? { value: updates.value } : {}),
      };
    });

    const nextSettings = settings.nodeCountPreserved !== undefined
      ? { ...settings, nodeCountPreserved: undefined }
      : settings;
    if (nextSettings !== settings) setSettings(nextSettings);

    const nextData = { ...data, nodes: nextNodes };
    setData(nextData);
    const { text, nextTabs } = syncGraphToText(nextData, nextSettings);
    commitHistory({ data: nextData, settings: nextSettings, rawText: text, tabs: nextTabs, activeTabId });
  }, [selectedNodeIds, selectedNodeId, data, settings, activeTabId, syncGraphToText, commitHistory]);

  const handleBatchUpdateEdges = useCallback((updates: Partial<GraphEdge>) => {
    const targetIds = selectedEdgeIds.length > 0 ? selectedEdgeIds : (selectedEdgeId ? [selectedEdgeId] : []);
    if (targetIds.length === 0) return;
    const edgeSet = new Set(targetIds);

    const shouldEnableWeighted = 'weight' in updates && updates.weight !== undefined && !settings.isWeighted;
    const nextSettings = shouldEnableWeighted ? { ...settings, isWeighted: true } : settings;
    if (shouldEnableWeighted) setSettings(nextSettings);

    const nextEdges = data.edges.map(e => {
      if (!edgeSet.has(e.id)) return e;
      return {
        ...e,
        ...(updates.color !== undefined ? { color: updates.color } : {}),
        ...('weight' in updates ? { weight: updates.weight } : {}),
        ...(updates.style !== undefined ? { style: updates.style } : {}),
      };
    });

    const nextData = { ...data, edges: nextEdges };
    setData(nextData);
    const { text, nextTabs } = syncGraphToText(nextData, nextSettings);
    commitHistory({ data: nextData, settings: nextSettings, rawText: text, tabs: nextTabs, activeTabId });
  }, [selectedEdgeIds, selectedEdgeId, data, settings, activeTabId, syncGraphToText, commitHistory]);

  // Batch Delete: Delete all selected nodes, edges, handwritten strokes, notes, and text items atomically
  const handleBatchDelete = useCallback(() => {
    if (
      selectedNodeIds.length === 0 &&
      selectedEdgeIds.length === 0 &&
      selectedStrokeIds.length === 0 &&
      selectedNoteIds.length === 0 &&
      selectedTextIds.length === 0
    ) {
      return;
    }

    if (noteDebounceTimerRef.current) {
      clearTimeout(noteDebounceTimerRef.current);
      noteDebounceTimerRef.current = null;
    }
    if (textDebounceTimerRef.current) {
      clearTimeout(textDebounceTimerRef.current);
      textDebounceTimerRef.current = null;
    }

    const nodeSet = new Set(selectedNodeIds);
    const edgeSet = new Set(selectedEdgeIds);
    const strokeSet = new Set(selectedStrokeIds);
    const noteSet = new Set(selectedNoteIds);
    const textSet = new Set(selectedTextIds);

    const s = stateRef.current;
    const nextNodes = s.data.nodes.filter(n => !nodeSet.has(n.id));
    const nextEdges = s.data.edges.filter(
      e => !edgeSet.has(e.id) && !nodeSet.has(e.source) && !nodeSet.has(e.target)
    );
    const nextStrokes = s.strokes.filter(st => !strokeSet.has(st.id));
    const nextNotes = s.notes.filter(nt => !noteSet.has(nt.id));
    const nextTexts = s.texts.filter(tx => !textSet.has(tx.id));

    const nextSettings = s.settings.nodeCountPreserved !== undefined
      ? { ...s.settings, nodeCountPreserved: undefined }
      : s.settings;
    if (nextSettings !== s.settings) setSettings(nextSettings);

    const nextData = { nodes: nextNodes, edges: nextEdges };
    setData(nextData);
    setStrokes(nextStrokes);
    setNotes(nextNotes);
    setTexts(nextTexts);
    stateRef.current = {
      ...s,
      data: nextData,
      settings: nextSettings,
      notes: nextNotes,
      texts: nextTexts,
      strokes: nextStrokes,
    };

    const { text, nextTabs } = syncGraphToText(nextData, nextSettings);
    commitHistory({
      data: nextData,
      settings: nextSettings,
      rawText: text,
      tabs: nextTabs,
      activeTabId: s.activeTabId,
      notes: nextNotes,
      texts: nextTexts,
      strokes: nextStrokes,
    });

    clearMultiSelection();
    if (selectedNodeId && nodeSet.has(selectedNodeId)) setSelectedNodeId(null);
    if (selectedEdgeId && edgeSet.has(selectedEdgeId)) setSelectedEdgeId(null);
    if (selectedTextId && textSet.has(selectedTextId)) setSelectedTextId(null);
    if (newlyAddedTextId && textSet.has(newlyAddedTextId)) setNewlyAddedTextId(null);
    if (newlyAddedNoteId && noteSet.has(newlyAddedNoteId)) setNewlyAddedNoteId(null);
    setIsInspectorOpen(false);
  }, [
    selectedNodeIds,
    selectedEdgeIds,
    selectedStrokeIds,
    selectedNoteIds,
    selectedTextIds,
    syncGraphToText,
    selectedNodeId,
    selectedEdgeId,
    selectedTextId,
    newlyAddedTextId,
    newlyAddedNoteId,
    clearMultiSelection,
    commitHistory,
  ]);

  // Change indexing mode (0-based vs 1-based)
  const handleToggleIndexMode = () => {
    const nextZero = !settings.isZeroIndexed;
    const toggled = toggleGraphIndexing(data, nextZero);
    const nextSettings = { ...settings, isZeroIndexed: nextZero };
    setSettings(nextSettings);
    setData(toggled);
    const { text, nextTabs } = syncGraphToText(toggled, nextSettings);
    commitHistory({ data: toggled, settings: nextSettings, rawText: text, tabs: nextTabs, activeTabId });
  };

  // Apply layout
  const handleApplyLayout = (layout: LayoutMode) => {
    const nextSettings = { ...settings, layout };
    setSettings(nextSettings);
    const activeIdx = tabs.length > 1 ? tabs.findIndex(t => t.id === activeTabId) : undefined;
    const laidOut = applyLayout(data, layout, {
      rootId: settings.treeRootId,
      isDirected: settings.isDirected,
      targetGraphIndex: activeIdx !== undefined && activeIdx >= 0 ? activeIdx : undefined,
    });
    setData(laidOut);
    setIsPhysicsActive(layout === 'force');
    const text = serializeGraphToCPInput(laidOut, nextSettings, false, tabs.length > 1 ? activeIdx : undefined);
    commitHistory({ data: laidOut, settings: nextSettings, rawText: text, tabs, activeTabId });
  };

  // Load Preset
  const handleLoadPreset = (newData: GraphData, newSettings: Partial<GraphSettings>) => {
    const mergedSettings = { ...settings, ...newSettings, nodeCountPreserved: newSettings.nodeCountPreserved };
    setSettings(mergedSettings);
    setData(newData);
    const { text, nextTabs } = syncGraphToText(newData, mergedSettings);
    setAlgorithmSteps(null);
    commitHistory({ data: newData, settings: mergedSettings, rawText: text, tabs: nextTabs, activeTabId });
  };

  // Clear Graph
  const handleClearGraph = () => {
    const empty = { nodes: [], edges: [] };
    const nextSettings = settings.nodeCountPreserved !== undefined
      ? { ...settings, nodeCountPreserved: undefined }
      : settings;
    if (nextSettings !== settings) setSettings(nextSettings);

    const activeIdx = Math.max(0, tabs.findIndex(t => t.id === activeTabId));
    if (tabs.length <= 1) {
      const resetTabs: GraphTab[] = [{ id: 'g1', name: 'Graph 1', text: '' }];
      setTabs(resetTabs);
      setActiveTabId('g1');
      setRawText('');
      setData(empty);
      setNotes([]);
      setTexts([]);
      setStrokes([]);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setSelectedTextId(null);
      setNewlyAddedTextId(null);
      clearMultiSelection();
      setAlgorithmSteps(null);
      commitHistory({ data: empty, settings: nextSettings, rawText: '', tabs: resetTabs, activeTabId: 'g1', notes: [], texts: [], strokes: [] });
    } else {
      // Multiple tabs: clear the active tab's edges & scoped annotations
      const nextTabs = tabs.map((t, idx) => idx === activeIdx ? { ...t, text: '' } : t);
      setTabs(nextTabs);
      setRawText('');
      const existingNodeMap = new Map<string, GraphNode>();
      data.nodes.filter(n => (n.graphIndex ?? 0) !== activeIdx).forEach(n => existingNodeMap.set(n.id, n));
      const { data: mergedData } = parseAndMergeTabs(nextTabs, nextSettings, existingNodeMap);
      setData(mergedData);
      const nextNotes = notes.filter(n => (n.graphIndex ?? 0) !== activeIdx);
      const nextTexts = texts.filter(t => (t.graphIndex ?? 0) !== activeIdx);
      const nextStrokes = strokes.filter(s => (s.graphIndex ?? 0) !== activeIdx);
      setNotes(nextNotes);
      setTexts(nextTexts);
      setStrokes(nextStrokes);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setSelectedTextId(null);
      setNewlyAddedTextId(null);
      clearMultiSelection();
      setAlgorithmSteps(null);
      commitHistory({ data: mergedData, settings: nextSettings, rawText: '', tabs: nextTabs, activeTabId, notes: nextNotes, texts: nextTexts, strokes: nextStrokes });
    }
    setToastMessage('Cleared graph');
    setTimeout(() => setToastMessage(null), 2000);
  };

  // Shared smart placement helper for both Notes and Borderless Canvas Text (respects Option 3 multi-tab clusters)
  const computeTabAnnotationSpawn = useCallback(
    (existing: { x: number; y: number; graphIndex?: number }[], offsetX: number, offsetY: number) => {
      const center = canvasRef.current?.getVisibleCenter() ?? { x: 400, y: 300 };
      let targetX = center.x + offsetX;
      let targetY = center.y + offsetY;

      if (tabs.length > 1) {
        const tabNodes = data.nodes.filter(n => (n.graphIndex ?? 0) === activeGraphIndex);
        if (tabNodes.length > 0) {
          const avgX = tabNodes.reduce((acc, n) => acc + n.x, 0) / tabNodes.length;
          const minY = Math.min(...tabNodes.map(n => n.y));
          const bounds = canvasRef.current?.getVisibleBounds();
          const isClusterOutOfCenter =
            !bounds ||
            avgX < bounds.minX ||
            avgX > bounds.maxX ||
            Math.abs(center.x - avgX) > 260;
          if (isClusterOutOfCenter) {
            targetX = avgX - 80;
            targetY = minY - 90;
          }
        }
      }

      const tabItems = existing.filter(item => tabs.length <= 1 || (item.graphIndex ?? 0) === activeGraphIndex);
      let attempts = 0;
      while (
        attempts < 12 &&
        tabItems.some(item => Math.abs(item.x - targetX) < 150 && Math.abs(item.y - targetY) < 70)
      ) {
        targetY += 76;
        if (attempts % 3 === 2) {
          targetX += 36;
        }
        attempts++;
      }
      return { x: targetX, y: targetY };
    },
    [tabs.length, data.nodes, activeGraphIndex]
  );

  // Canvas Notes CRUD Handlers (Structured Boxed Notes — distinct from Floating Text)
  const handleAddNote = useCallback(() => {
    const { x: targetX, y: targetY } = computeTabAnnotationSpawn([...notes, ...texts], -120, -65);

    const newNote: GraphNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: targetX,
      y: targetY,
      width: 236,
      title: 'Note',
      text: '',
      color: 'neutral',
      graphIndex: tabs.length > 1 ? activeGraphIndex : 0,
    };

    const nextNotes = [...notes, newNote];
    setNotes(nextNotes);
    setNewlyAddedNoteId(newNote.id);
    pushState({ data, settings, rawText, notes: nextNotes, texts });
  }, [computeTabAnnotationSpawn, notes, texts, tabs.length, activeGraphIndex, data, settings, rawText, pushState]);

  const handleUpdateNote = useCallback((noteId: string, updates: Partial<GraphNote>) => {
    const prevNotes = stateRef.current.notes;
    const nextNotes = prevNotes.map(n => (n.id === noteId ? { ...n, ...updates } : n));
    setNotes(nextNotes);
    stateRef.current = { ...stateRef.current, notes: nextNotes };
    const s = stateRef.current;
    const snapshot: HistoryState = {
      data: s.data,
      settings: s.settings,
      rawText: s.rawText,
      tabs: s.tabs,
      activeTabId: s.activeTabId,
      notes: nextNotes,
      texts: s.texts,
      strokes: s.strokes,
    };
    pendingHistorySnapshotRef.current = snapshot;
    setHasPendingHistory(true);
    if (noteDebounceTimerRef.current) {
      clearTimeout(noteDebounceTimerRef.current);
    }
    noteDebounceTimerRef.current = setTimeout(() => {
      commitHistory(snapshot);
    }, 380);
  }, [commitHistory]);

  const handleCommitNoteHistory = useCallback(() => {
    flushPendingTextHistory();
  }, [flushPendingTextHistory]);

  const handleDeleteNote = useCallback((noteId: string) => {
    if (noteDebounceTimerRef.current) {
      clearTimeout(noteDebounceTimerRef.current);
      noteDebounceTimerRef.current = null;
    }
    const nextNotes = notes.filter(n => n.id !== noteId);
    setNotes(nextNotes);
    if (newlyAddedNoteId === noteId) {
      setNewlyAddedNoteId(null);
    }
    pushState({ data, settings, rawText, notes: nextNotes, texts });
  }, [notes, newlyAddedNoteId, data, settings, rawText, texts, pushState]);

  const handleBringNoteToFront = useCallback((noteId: string) => {
    setNotes(prev => {
      if (prev.length <= 1 || prev[prev.length - 1].id === noteId) return prev;
      const target = prev.find(n => n.id === noteId);
      if (!target) return prev;
      return [...prev.filter(n => n.id !== noteId), target];
    });
  }, []);

  // Borderless Canvas Text CRUD Handlers (Teaching / Explanatory Typography)
  const handleAddText = useCallback(() => {
    const { x: targetX, y: targetY } = computeTabAnnotationSpawn([...notes, ...texts], -75, -24);

    const newText: GraphTextItem = {
      id: `text-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: targetX,
      y: targetY,
      fontSize: 16,
      fontWeight: 'normal',
      fontFamily: 'sans',
      textAlign: 'left',
      color: 'neutral',
      backdrop: 'none',
      text: '',
      graphIndex: tabs.length > 1 ? activeGraphIndex : 0,
    };

    const nextTexts = [...texts, newText];
    setTexts(nextTexts);
    setSelectedTextId(newText.id);
    setNewlyAddedTextId(newText.id);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    clearMultiSelection();
    pushState({ data, settings, rawText, notes, texts: nextTexts });
  }, [computeTabAnnotationSpawn, texts, tabs.length, activeGraphIndex, data, settings, rawText, notes, pushState]);

  const handleUpdateText = useCallback((textId: string, updates: Partial<GraphTextItem>) => {
    const prevTexts = stateRef.current.texts;
    const nextTexts = prevTexts.map(t => (t.id === textId ? { ...t, ...updates } : t));
    setTexts(nextTexts);
    stateRef.current = { ...stateRef.current, texts: nextTexts };
    const s = stateRef.current;
    const snapshot: HistoryState = {
      data: s.data,
      settings: s.settings,
      rawText: s.rawText,
      tabs: s.tabs,
      activeTabId: s.activeTabId,
      notes: s.notes,
      texts: nextTexts,
      strokes: s.strokes,
    };
    pendingHistorySnapshotRef.current = snapshot;
    setHasPendingHistory(true);
    if (textDebounceTimerRef.current) {
      clearTimeout(textDebounceTimerRef.current);
    }
    textDebounceTimerRef.current = setTimeout(() => {
      commitHistory(snapshot);
    }, 380);
  }, [commitHistory]);

  const handleCommitTextHistory = useCallback(() => {
    flushPendingTextHistory();
  }, [flushPendingTextHistory]);

  const handleDeleteText = useCallback((textId: string) => {
    if (textDebounceTimerRef.current) {
      clearTimeout(textDebounceTimerRef.current);
      textDebounceTimerRef.current = null;
    }
    const nextTexts = texts.filter(t => t.id !== textId);
    setTexts(nextTexts);
    if (selectedTextId === textId) {
      setSelectedTextId(null);
    }
    if (newlyAddedTextId === textId) {
      setNewlyAddedTextId(null);
    }
    pushState({ data, settings, rawText, notes, texts: nextTexts, strokes });
  }, [texts, selectedTextId, newlyAddedTextId, data, settings, rawText, notes, strokes, pushState]);

  // Whiteboard Pen & Stroke Eraser CRUD Handlers
  const handleSelectTool = useCallback((tool: CanvasTool) => {
    setActiveTool(tool);
    if (tool === 'pen' || tool === 'eraser' || tool === 'laser') {
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setSelectedTextId(null);
      setNewlyAddedTextId(null);
      clearMultiSelection();
    }
  }, [clearMultiSelection]);

  const handleAddStroke = useCallback((stroke: GraphStroke) => {
    const s = stateRef.current;
    const nextStrokes = [...s.strokes, stroke];
    setStrokes(nextStrokes);
    pushState({ data: s.data, settings: s.settings, rawText: s.rawText, notes: s.notes, texts: s.texts, strokes: nextStrokes });
  }, [pushState]);

  const handleDeleteStrokes = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const s = stateRef.current;
    const nextStrokes = s.strokes.filter(st => !idSet.has(st.id));
    if (nextStrokes.length === s.strokes.length) return;
    setStrokes(nextStrokes);
    pushState({ data: s.data, settings: s.settings, rawText: s.rawText, notes: s.notes, texts: s.texts, strokes: nextStrokes });
  }, [pushState]);

  const handleClearCurrentInk = useCallback(() => {
    const s = stateRef.current;
    const nextStrokes =
      tabs.length > 1
        ? s.strokes.filter(st => (st.graphIndex ?? 0) !== activeGraphIndex)
        : [];
    if (nextStrokes.length === s.strokes.length) return;
    setStrokes(nextStrokes);
    pushState({ data: s.data, settings: s.settings, rawText: s.rawText, notes: s.notes, texts: s.texts, strokes: nextStrokes });
  }, [tabs.length, activeGraphIndex, pushState]);

  const handleDuplicateText = useCallback((textId: string) => {
    const source = texts.find(t => t.id === textId);
    if (!source) return;
    const duplicate: GraphTextItem = {
      ...source,
      id: `text-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: source.x + 24,
      y: source.y + 24,
      graphIndex: tabs.length > 1 ? activeGraphIndex : source.graphIndex,
    };
    const nextTexts = [...texts, duplicate];
    setTexts(nextTexts);
    setSelectedTextId(duplicate.id);
    setNewlyAddedTextId(null);
    pushState({ data, settings, rawText, notes, texts: nextTexts });
  }, [texts, tabs.length, activeGraphIndex, data, settings, rawText, notes, pushState]);

  const handleBringTextToFront = useCallback((textId: string) => {
    setTexts(prev => {
      if (prev.length <= 1 || prev[prev.length - 1].id === textId) return prev;
      const target = prev.find(t => t.id === textId);
      if (!target) return prev;
      return [...prev.filter(t => t.id !== textId), target];
    });
  }, []);

  // Run CP Algorithm (lazy-loads algorithm bundle on first execution)
  const handleRunAlgorithm = async (algo: AlgorithmType, startNodeId: string) => {
    const algos = await import('./utils/algorithms');
    let steps: AlgorithmStep[] = [];
    switch (algo) {
      case 'bfs':
        steps = algos.runBFS(data, startNodeId, settings.isDirected);
        break;
      case 'dfs':
        steps = algos.runDFS(data, startNodeId, settings.isDirected);
        break;
      case 'dijkstra':
        steps = algos.runDijkstra(data, startNodeId, settings.isDirected);
        break;
      case 'toposort':
        steps = algos.runTopologicalSort(data);
        break;
      case 'tarjan_scc':
        steps = algos.runTarjanSCC(data);
        break;
      case 'bridges_articulations':
        steps = algos.runBridgesAndCutVertices(data);
        break;
      case 'kruskal_mst':
        steps = algos.runKruskalMST(data);
        break;
      case 'prim_mst':
        steps = algos.runPrimMST(data, startNodeId, settings.isDirected);
        break;
      case 'bipartite_check':
        steps = algos.runBipartiteCheck(data);
        break;
      case 'bellman_ford':
        steps = algos.runBellmanFord(data, startNodeId, settings.isDirected);
        break;
      case 'eulerian_path':
        steps = algos.runEulerianPath(data, settings.isDirected);
        break;
      case 'max_bipartite_matching':
        steps = algos.runMaxBipartiteMatching(data);
        break;
      case 'tree_diameter':
        steps = algos.runTreeDiameter(data);
        break;
      case 'tree_lca':
        steps = algos.runTreeLCA(data, startNodeId);
        break;
      case 'tree_subtree_dp':
        steps = algos.runTreeSubtreeDP(data, startNodeId);
        break;
      case 'tree_mis_dp':
        steps = algos.runTreeMISDP(data, startNodeId);
        break;
      case 'tree_centroid':
        steps = algos.runTreeCentroid(data);
        break;
    }

    if (steps.length > 0) {
      setAlgorithmSteps(steps);
      setCurrentStepIndex(0);
      setIsPhysicsActive(false); // Stop physics during algorithm playback
    }
  };

  // Cancel / remove all active actions across the whole application
  const handleCancelAllActions = useCallback(() => {
    // 1. Unfocus / blur any active input, textarea or button
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    // 2. Clear selections (node, edge, stroke, note, text and batch)
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setSelectedTextId(null);
    setNewlyAddedTextId(null);
    clearMultiSelection();

    // 3. Reset active tool to default select/move mode
    setActiveTool('select');

    // 4. Close properties inspector
    setIsInspectorOpen(false);

    // 5. Close any open modal
    closeModal();

    // 6. Stop and remove algorithm playback/visualization
    setAlgorithmSteps(null);
    setCurrentStepIndex(0);

    // 7. Reset all canvas interactions (connecting edges, dragging nodes, panning)
    canvasRef.current?.cancelAction();
  }, []);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isEsc = e.key === 'Escape' || e.key === 'Esc' || e.key.toLowerCase() === 'escape';

      // Pressing Esc removes open overlays cleanly before clearing canvas selection/tools
      if (isEsc) {
        try {
          const openPopovers = document.querySelectorAll('[popover]:popover-open');
          if (openPopovers.length > 0) {
            e.preventDefault();
            openPopovers.forEach(el => {
              (el as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
            });
            return;
          }
        } catch {}
        e.preventDefault();
        handleCancelAllActions();
        return;
      }

      // Handle Undo (Ctrl+Z / Cmd+Z) and Redo (Ctrl+Y / Cmd+Y / Ctrl+Shift+Z / Cmd+Shift+Z)
      const isCtrlOrCmd = e.ctrlKey || e.metaKey;
      if (isCtrlOrCmd && !e.altKey) {
        const key = e.key.toLowerCase();
        const targetEl = e.target as HTMLElement | null;
        const isEditable = Boolean(targetEl && ['TEXTAREA', 'INPUT'].includes(targetEl.tagName));
        const isHistoryInput = Boolean(targetEl?.closest('[data-history-input="true"]'));
        if (key === 'z' && (!isEditable || isHistoryInput)) {
          e.preventDefault();
          if (e.shiftKey) {
            handleRedo();
          } else {
            handleUndo();
          }
          return;
        }
        if (key === 'y' && (!isEditable || isHistoryInput)) {
          e.preventDefault();
          handleRedo();
          return;
        }
      }

      if (isCtrlOrCmd || e.altKey) {
        return;
      }

      if (['TEXTAREA', 'INPUT'].includes((e.target as HTMLElement).tagName)) {
        return;
      }

      const key = e.key.toLowerCase();

      if (key === 'v' || key === 's') {
        handleSelectTool('select');
      } else if (key === 'l') {
        handleSelectTool('lasso');
      } else if (key === 'p') {
        handleSelectTool('pen');
      } else if (key === 'x') {
        handleSelectTool(activeTool === 'eraser' ? 'pen' : 'eraser');
      } else if (key === 'k') {
        handleSelectTool(activeTool === 'laser' ? 'select' : 'laser');
      } else if (key === 'n') {
        handleSelectTool('node');
      } else if (key === 'e') {
        handleSelectTool('edge');
      } else if (key === 't') {
        e.preventDefault();
        handleAddText();
      } else if (key === 'd') {
        setSettings(s => {
          const nextDirected = !s.isDirected;
          const next = { ...s, isDirected: nextDirected };
          setData(prev => {
            const nextData = {
              ...prev,
              edges: prev.edges.map(e => ({ ...e, directed: nextDirected })),
            };
            const { text, nextTabs } = syncGraphToText(nextData, next);
            commitHistory({ data: nextData, settings: next, rawText: text, tabs: nextTabs, activeTabId });
            return nextData;
          });
          return next;
        });
      } else if (key === 'w') {
        setSettings(s => {
          const nextWeighted = !s.isWeighted;
          const next = { ...s, isWeighted: nextWeighted };
          const { text, nextTabs } = syncGraphToText(data, next);
          commitHistory({ data, settings: next, rawText: text, tabs: nextTabs, activeTabId });
          return next;
        });
      } else if (key === ' ') {
        e.preventDefault();
        setIsPhysicsActive(prev => !prev);
      } else if (key === 'f' && e.shiftKey) {
        e.preventDefault();
        handleToggleFullPageMode();
      } else if (key === 'f') {
        canvasRef.current?.fitView();
      } else if (key === 'z') {
        handleToggleZoomLock();
      } else if (key === 'h') {
        handleToggleHorizontalPanLock();
      } else if (key === 'delete' || key === 'backspace') {
        if (
          selectedNodeIds.length > 0 ||
          selectedEdgeIds.length > 0 ||
          selectedStrokeIds.length > 0 ||
          selectedNoteIds.length > 0 ||
          selectedTextIds.length > 0
        ) {
          handleBatchDelete();
        } else if (selectedNodeId) {
          handleDeleteNode(selectedNodeId);
        } else if (selectedEdgeId) {
          handleDeleteEdge(selectedEdgeId);
        } else if (selectedTextId) {
          handleDeleteText(selectedTextId);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleCancelAllActions, handleUndo, handleRedo, handleAddText, handleToggleZoomLock, handleToggleHorizontalPanLock, handleToggleFullPageMode, selectedNodeId, selectedEdgeId, selectedTextId, selectedNodeIds, selectedEdgeIds, selectedStrokeIds, selectedNoteIds, selectedTextIds, handleBatchDelete, handleDeleteText, data, settings, activeTabId, syncGraphToText, commitHistory]);

  const selectedNode = useMemo(() => {
    if (selectedNodeId) return data.nodes.find(n => n.id === selectedNodeId) || null;
    if (selectedNodeIds.length > 0) return data.nodes.find(n => n.id === selectedNodeIds[selectedNodeIds.length - 1]) || null;
    return null;
  }, [data.nodes, selectedNodeId, selectedNodeIds]);

  const selectedEdge = useMemo(() => {
    if (selectedEdgeId) return data.edges.find(e => e.id === selectedEdgeId) || null;
    if (selectedEdgeIds.length > 0) return data.edges.find(e => e.id === selectedEdgeIds[selectedEdgeIds.length - 1]) || null;
    return null;
  }, [data.edges, selectedEdgeId, selectedEdgeIds]);

  const hasSelection = Boolean(selectedNode || selectedEdge || selectedNodeIds.length > 0 || selectedEdgeIds.length > 0);

  // Automatically hide Node Tracer / Properties Inspector when no nodes or edges are selected
  useEffect(() => {
    if (!hasSelection) {
      setIsInspectorOpen(false);
    }
  }, [hasSelection]);

  if (currentView === 'landing') {
    return (
      <Suspense fallback={<div className="min-h-viewport-full w-full bg-black text-neutral-400 flex items-center justify-center font-mono text-xs">Loading CP Graph...</div>}>
        <LandingPage
          onOpenEditor={() => {
            setCurrentView('editor');
            if (typeof window !== 'undefined') window.location.hash = '';
          }}
          onOpenDownloadModal={() => openModal('download')}
        />
        <DownloadModal
          isOpen={activeModal === 'download'}
          onClose={closeModal}
          theme={theme}
        />
      </Suspense>
    );
  }

  return (
    <div className="cp-editor-shell flex flex-col w-full h-viewport-full max-w-full overflow-hidden font-sans transition-colors duration-150 bg-[var(--bg-main)] text-[var(--text-primary)]">
      {/* Top Navigation Bar */}
      <TopBar
        activeTool={activeTool}
        onSelectTool={handleSelectTool}
        settings={settings}
        onUpdateSettings={s => {
          const merged = { ...settings, ...s };
          if (s.isDirected !== undefined && s.isDirected !== settings.isDirected) {
            setData(prev => {
              const nextData = {
                ...prev,
                edges: prev.edges.map(e => ({ ...e, directed: s.isDirected! })),
              };
              const { text, nextTabs } = syncGraphToText(nextData, merged);
              commitHistory({ data: nextData, settings: merged, rawText: text, tabs: nextTabs, activeTabId });
              return nextData;
            });
          } else {
            const { text, nextTabs } = syncGraphToText(data, merged);
            commitHistory({ data, settings: merged, rawText: text, tabs: nextTabs, activeTabId });
          }
          setSettings(merged);
        }}
        onApplyLayout={handleApplyLayout}
        onClearGraph={handleClearGraph}
        onToggleIndexMode={handleToggleIndexMode}
        onOpenShareModal={() => openModal('share')}
        onOpenShortcutsModal={() => openModal('shortcuts')}
        isShareOpen={activeModal === 'share'}
        isShortcutsOpen={activeModal === 'shortcuts'}
        isInspectorOpen={isInspectorOpen && hasSelection}
        onToggleInspector={() => {
          if (isInspectorOpen && hasSelection) {
            setIsInspectorOpen(false);
          } else {
            if (!hasSelection && data.nodes.length > 0) {
              handleSelectNode(data.nodes[0].id);
            }
            if (typeof window !== 'undefined' && window.innerWidth < 1024 && tracerPosition === 'right') {
              setIsLeftPanelCollapsed(true);
            }
            setIsInspectorOpen(true);
          }
        }}
        tracerPosition={tracerPosition}
        onToggleTracerPosition={handleToggleTracerPosition}
        onGoHome={isElectron ? undefined : () => {
          setCurrentView('landing');
          if (typeof window !== 'undefined') window.location.hash = '#about';
        }}
        onOpenDownloadModal={() => openModal('download')}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSelectTheme={setTheme}
        canUndo={canUndo || hasPendingHistory}
        canRedo={canRedo}
        onUndo={handleUndo}
        onRedo={handleRedo}
        isLeftPanelCollapsed={isLeftPanelCollapsed}
        onToggleLeftPanel={() => {
          setIsLeftPanelCollapsed(prev => {
            const nextCollapsed = !prev;
            if (!nextCollapsed && typeof window !== 'undefined' && window.innerWidth < 1024 && tracerPosition === 'right') {
              setIsInspectorOpen(false);
            }
            return nextCollapsed;
          });
        }}
        onStartTour={() => handleOpenTourWelcomeOrStart(true)}
        isFullPageMode={isFullPageMode}
        onToggleFullPageMode={handleToggleFullPageMode}
      />

      {/* Main Workspace: Left Panel, Center Canvas Area, Bottom/Right Docked Inspector */}
      <div className="flex-1 flex overflow-hidden relative min-h-0">
        {/* Docked Left Panel (Collapsible / Overlay Drawer below lg) */}
        <LeftPanel
          rawText={rawText}
          onRawTextChange={handleRawTextChange}
          onCommitRawTextHistory={handleCommitRawTextHistory}
          data={data}
          settings={settings}
          selectedEdgeId={selectedEdgeId}
          selectedEdgeIds={selectedEdgeIds}
          onRunAlgorithm={handleRunAlgorithm}
          onLoadPreset={handleLoadPreset}
          isCollapsed={isLeftPanelCollapsed}
          onToggleCollapse={() => {
            setIsLeftPanelCollapsed(prev => {
              const nextCollapsed = !prev;
              if (!nextCollapsed && typeof window !== 'undefined' && window.innerWidth < 1024 && tracerPosition === 'right') {
                setIsInspectorOpen(false);
              }
              return nextCollapsed;
            });
          }}
          onSetCustomNodeCount={handleSetCustomNodeCount}
          onToggleHeaderMode={handleToggleHeaderMode}
          theme={theme}
          tabs={tabs}
          activeTabId={activeTabId}
          onSelectTab={handleSelectTab}
          onAddTab={handleAddTab}
          onCloseTab={handleCloseTab}
          onSplitMultiTestcases={handleSplitMultiTestcases}
          onOpenImportModal={() => openModal('import')}
          onAddNote={handleAddNote}
          onAddText={handleAddText}
          requestedTab={requestedLeftTab}
        />

        {/* Center Workspace (Canvas + Bottom Docked Inspector + Floating Algorithm Controls) */}
        <main id="main-content" aria-label="Interactive graph editor workspace" className="flex-1 flex flex-col overflow-hidden relative min-w-0">
          {/* Unobstructed Canvas with Solid Background (Charcoal Studio, Dark Black OLED, or Soft Off-White) */}
          <div className="flex-1 relative overflow-hidden transition-colors bg-[var(--canvas-bg)]">
            <WhiteboardToolbar
              activeTool={activeTool}
              penMode={penMode}
              penColor={penColor}
              penSize={penSize}
              laserColor={laserColor}
              strokeCount={
                tabs.length > 1
                  ? strokes.filter(s => (s.graphIndex ?? 0) === activeGraphIndex).length
                  : strokes.length
              }
              theme={theme}
              onSelectPenMode={mode => {
                setPenMode(mode);
                handleSelectTool('pen');
              }}
              onSelectEraser={() => handleSelectTool(activeTool === 'eraser' ? 'pen' : 'eraser')}
              onSelectPenColor={color => {
                setPenColor(color);
                if (activeTool === 'eraser') handleSelectTool('pen');
              }}
              onSelectPenSize={sz => {
                setPenSize(sz);
                if (activeTool === 'eraser') handleSelectTool('pen');
              }}
              onSelectLaserColor={setLaserColor}
              onClearInk={handleClearCurrentInk}
              onExitTool={() => handleSelectTool('select')}
            />
            <Canvas
              ref={canvasRef}
              data={data}
              settings={settings}
              activeTool={activeTool}
              selectedNodeId={selectedNodeId}
              selectedEdgeId={selectedEdgeId}
              selectedNodeIds={selectedNodeIds}
              selectedEdgeIds={selectedEdgeIds}
              selectedStrokeIds={selectedStrokeIds}
              selectedNoteIds={selectedNoteIds}
              selectedTextIds={selectedTextIds}
              onSelectNode={handleSelectNode}
              onSelectEdge={handleSelectEdge}
              onBatchSelect={handleBatchSelect}
              onBatchTransformEntities={handleBatchTransformEntities}
              onFinishBatchTransform={handleFinishBatchTransform}
              onAddNode={handleAddNode}
              onAddEdge={handleAddEdge}
              onUpdateNodePosition={handleUpdateNodePosition}
              onUpdateNodePositions={handleUpdateNodePositions}
              onFinishDragNode={handleFinishDragNode}
              onFinishDragNodes={handleFinishDragNodes}
              onUpdateGraphData={setData}
              currentStep={algorithmSteps ? algorithmSteps[currentStepIndex] : undefined}
              isPhysicsActive={isPhysicsActive}
              isZoomLocked={isZoomLocked}
              isHorizontalPanLocked={isHorizontalPanLocked}
              onZoomChange={setZoomScale}
              theme={theme}
              activeGraphIndex={activeGraphIndex}
              tabsCount={tabs.length}
              onSelectGraphTab={handleSelectGraphTab}
              notes={notes}
              newlyAddedNoteId={newlyAddedNoteId}
              onUpdateNote={handleUpdateNote}
              onCommitNoteHistory={handleCommitNoteHistory}
              onDeleteNote={handleDeleteNote}
              onBringNoteToFront={handleBringNoteToFront}
              texts={texts}
              newlyAddedTextId={newlyAddedTextId}
              selectedTextId={selectedTextId}
              onSelectText={handleSelectText}
              onUpdateText={handleUpdateText}
              onCommitTextHistory={handleCommitTextHistory}
              onDeleteText={handleDeleteText}
              onDuplicateText={handleDuplicateText}
              onBringTextToFront={handleBringTextToFront}
              strokes={strokes}
              penMode={penMode}
              penColor={penColor}
              penSize={penSize}
              laserColor={laserColor}
              onAddStroke={handleAddStroke}
              onDeleteStrokes={handleDeleteStrokes}
            />

            {/* Algorithm Controls Card: Floating at BOTTOM CENTER, scales cleanly above bottom dock */}
            {algorithmSteps && (
              <div className="absolute bottom-2.5 sm:bottom-4 lg:bottom-5 left-1/2 -translate-x-1/2 w-[calc(100%-1rem)] sm:w-[92%] max-w-lg sm:max-w-xl 2xl:max-w-2xl max-h-algo-viewport z-30 pointer-events-none flex flex-col">
                <div className="pointer-events-auto min-h-0 flex flex-col max-h-full">
                  <Suspense fallback={null}>
                    <AlgorithmControls
                      steps={algorithmSteps}
                      currentStepIndex={currentStepIndex}
                      onSetStepIndex={setCurrentStepIndex}
                      onClose={() => setAlgorithmSteps(null)}
                      theme={theme}
                    />
                  </Suspense>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Docked Node Tracer / Properties Inspector */}
          {tracerPosition === 'bottom' && isInspectorOpen && hasSelection && (selectedNode || selectedEdge) && (
            <Suspense fallback={null}>
              <PropertiesInspector
                position="bottom"
                onPositionChange={handleSetTracerPosition}
                data={data}
                selectedNode={selectedNode}
                selectedEdge={selectedEdge}
                selectedNodeIds={selectedNodeIds}
                selectedEdgeIds={selectedEdgeIds}
                settings={settings}
                onUpdateNode={handleUpdateNode}
                onDeleteNode={handleDeleteNode}
                onUpdateEdge={handleUpdateEdge}
                onDeleteEdge={handleDeleteEdge}
                onBatchUpdateNodes={handleBatchUpdateNodes}
                onBatchUpdateEdges={handleBatchUpdateEdges}
                onBatchDelete={handleBatchDelete}
                onSetTreeRoot={id => setSettings(s => ({ ...s, treeRootId: id }))}
                onRunAlgorithm={handleRunAlgorithm}
                onSelectNode={handleSelectNode}
                onClose={() => {
                  setSelectedNodeId(null);
                  setSelectedEdgeId(null);
                  clearMultiSelection();
                  setIsInspectorOpen(false);
                }}
                theme={theme}
              />
            </Suspense>
          )}
        </main>

        {/* Docked Right Properties Inspector: Slides in beside canvas, zero overlap */}
        {tracerPosition === 'right' && isInspectorOpen && hasSelection && (selectedNode || selectedEdge) && (
          <Suspense fallback={null}>
            <PropertiesInspector
              position="right"
              onPositionChange={handleSetTracerPosition}
              data={data}
              selectedNode={selectedNode}
              selectedEdge={selectedEdge}
              selectedNodeIds={selectedNodeIds}
              selectedEdgeIds={selectedEdgeIds}
              settings={settings}
              onUpdateNode={handleUpdateNode}
              onDeleteNode={handleDeleteNode}
              onUpdateEdge={handleUpdateEdge}
              onDeleteEdge={handleDeleteEdge}
              onBatchUpdateNodes={handleBatchUpdateNodes}
              onBatchUpdateEdges={handleBatchUpdateEdges}
              onBatchDelete={handleBatchDelete}
              onSetTreeRoot={id => setSettings(s => ({ ...s, treeRootId: id }))}
              onRunAlgorithm={handleRunAlgorithm}
              onSelectNode={handleSelectNode}
              onClose={() => {
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
                clearMultiSelection();
                setIsInspectorOpen(false);
              }}
              theme={theme}
            />
          </Suspense>
        )}
      </div>

      {/* Docked Bottom Status Bar: Permanent, zero canvas overlap */}
      <BottomStatusBar
        stats={stats}
        activeTool={activeTool}
        zoomScale={zoomScale}
        isZoomLocked={isZoomLocked}
        onToggleZoomLock={handleToggleZoomLock}
        isHorizontalPanLocked={isHorizontalPanLocked}
        onToggleHorizontalPanLock={handleToggleHorizontalPanLock}
        onZoomIn={() => canvasRef.current?.zoomIn()}
        onZoomOut={() => canvasRef.current?.zoomOut()}
        onResetZoom={() => canvasRef.current?.resetZoom()}
        onFitView={() => canvasRef.current?.fitView()}
        theme={theme}
      />

      {/* Mutually Exclusive Modals (Lazy loaded + Guaranteed Zero Overlap via document.body Portal) */}
      <Suspense fallback={null}>
        {activeModal === 'share' && (
          <ShareModal
            data={data}
            settings={settings}
            notes={notes}
            texts={texts}
            strokes={strokes}
            theme={theme}
            onClose={closeModal}
          />
        )}

        {activeModal === 'shortcuts' && (
          <ShortcutsModal
            onClose={closeModal}
            theme={theme}
            onReplayTour={() => handleOpenTourWelcomeOrStart(false)}
          />
        )}

        {activeModal === 'download' && (
          <DownloadModal
            isOpen={true}
            onClose={closeModal}
            theme={theme}
          />
        )}

        {activeModal === 'import' && (
          <ImportModal
            onClose={closeModal}
            onImportSingle={text => {
              handleRawTextChange(text);
            }}
            onImportMulti={cases => {
              handleSplitMultiTestcases(cases);
            }}
            theme={theme}
          />
        )}

        {tourPhase !== 'idle' && (
          <GuidedTour
            phase={tourPhase}
            stepIndex={tourStepIndex}
            theme={theme}
            activeTool={activeTool}
            settings={settings}
            isPhysicsActive={isPhysicsActive}
            isAlgorithmOpen={Boolean(algorithmSteps && algorithmSteps.length > 0)}
            isInspectorOpen={isInspectorOpen}
            onStartTour={() => {
              setTourStepIndex(0);
              setTourPhase('active');
            }}
            onStepChange={setTourStepIndex}
            onDismissTour={handleDismissTour}
            onLoadTourWeightedSample={() => {
              handleRawTextChange('1 2 4\n1 3 2\n2 3 1\n2 4 5\n3 5 7\n4 5 2');
              setTimeout(() => canvasRef.current?.fitView(), 120);
            }}
            onApplyDirectedTree={() => {
              const nextSettings: GraphSettings = { ...settings, isDirected: true, layout: 'tree' };
              setSettings(nextSettings);
              const activeIdx = tabs.length > 1 ? tabs.findIndex(t => t.id === activeTabId) : undefined;
              const directedData: GraphData = {
                ...data,
                edges: data.edges.map(e => ({ ...e, directed: true })),
              };
              const laidOut = applyLayout(directedData, 'tree', {
                rootId: nextSettings.treeRootId,
                isDirected: true,
                targetGraphIndex: activeIdx !== undefined && activeIdx >= 0 ? activeIdx : undefined,
              });
              setData(laidOut);
              setIsPhysicsActive(false);
              syncGraphToText(laidOut, nextSettings);
              setTimeout(() => canvasRef.current?.fitView(), 100);
            }}
            onTogglePhysics={() => setIsPhysicsActive(prev => !prev)}
            onRunAlgorithm={algo => {
              const startId = data.nodes[0]?.id || '1';
              if (data.nodes.length === 0) {
                handleRawTextChange('1 2 4\n1 3 2\n2 3 1\n2 4 5\n3 5 7\n4 5 2');
                setTimeout(() => handleRunAlgorithm(algo, '1'), 150);
              } else {
                handleRunAlgorithm(algo, startId);
              }
            }}
            onCloseAlgorithm={() => setAlgorithmSteps(null)}
            onSelectTool={handleSelectTool}
            onToggleTheme={handleToggleTheme}
            onEnsureLeftPanelOpen={open => {
              setIsLeftPanelCollapsed(!open);
              if (open && typeof window !== 'undefined' && window.innerWidth < 1024 && tracerPosition === 'right') {
                setIsInspectorOpen(false);
              }
            }}
            onSwitchLeftTab={handleSwitchLeftTab}
            onAddSampleText={handleAddText}
            onInspectFirstNode={() => {
              if (data.nodes.length > 0) {
                handleSelectNode(data.nodes[0].id);
              } else {
                handleRawTextChange('1 2 4\n1 3 2\n2 3 1');
                setTimeout(() => setIsInspectorOpen(true), 120);
              }
            }}
            onGenerateSamplePreset={() => {
              void import('./utils/generators').then(g => {
                const res = g.generateRandomTree({
                  n: 7,
                  weighted: settings.isWeighted,
                  isZeroIndexed: settings.isZeroIndexed,
                });
                handleLoadPreset(res.data, res.settings);
              });
            }}
            onFitView={() => canvasRef.current?.fitView()}
          />
        )}
      </Suspense>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-11 sm:bottom-12 left-1/2 -translate-x-1/2 max-w-[calc(100vw-1.5rem)] z-50 flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl border shadow-2xl backdrop-blur-md bg-blue-600/95 border-blue-400 text-white text-xs font-medium animate-in fade-in slide-in-from-bottom-3 pointer-events-none">
          <Link2 size={15} className="shrink-0 text-white" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
