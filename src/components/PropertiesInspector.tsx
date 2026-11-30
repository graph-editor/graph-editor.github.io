import React, { useState, useRef, useEffect, useMemo, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { GraphNode, GraphEdge, GraphSettings, GraphData, AlgorithmType, ThemeMode } from '../types/graph';
import { CP_PALETTE, detectNodeType } from '../utils/parser';
import { resolveLightEdgeStroke, resolveLightNodeStatePair } from '../utils/lightTheme';
import {
  Trash2,
  ArrowLeftRight,
  X,
  Pin,
  Sliders,
  PanelBottom,
  PanelRight,
  Settings,
  Play,
  Check,
  Network,
  GitBranch,
  Palette,
  Tag,
  Scale,
  ArrowRight,
  ArrowLeft,
  CircleDot,
} from 'lucide-react';

export interface PropertiesInspectorProps {
  position?: 'right' | 'bottom';
  onPositionChange?: (position: 'right' | 'bottom') => void;
  selectedNode: GraphNode | null;
  selectedEdge: GraphEdge | null;
  selectedNodeIds?: string[];
  selectedEdgeIds?: string[];
  settings: GraphSettings;
  data?: GraphData;
  onUpdateNode: (nodeId: string, updates: Partial<GraphNode>) => void;
  onDeleteNode: (nodeId: string) => void;
  onUpdateEdge: (edgeId: string, updates: Partial<GraphEdge>) => void;
  onDeleteEdge: (edgeId: string) => void;
  onBatchUpdateNodes?: (updates: Partial<GraphNode>) => void;
  onBatchUpdateEdges?: (updates: Partial<GraphEdge>) => void;
  onBatchDelete?: () => void;
  onSetTreeRoot: (nodeId: string) => void;
  onRunAlgorithm?: (algo: AlgorithmType, startNodeId: string) => void;
  onSelectNode?: (nodeId: string | null) => void;
  onClose: () => void;
  theme?: ThemeMode;
}

export const PropertiesInspector: React.FC<PropertiesInspectorProps> = ({
  position = 'right',
  onPositionChange,
  selectedNode,
  selectedEdge,
  selectedNodeIds = [],
  selectedEdgeIds = [],
  settings,
  data,
  onUpdateNode,
  onDeleteNode,
  onUpdateEdge,
  onDeleteEdge,
  onBatchUpdateNodes,
  onBatchUpdateEdges,
  onBatchDelete,
  onSetTreeRoot,
  onRunAlgorithm,
  onSelectNode,
  onClose,
  theme = 'dark',
}) => {
  const isLight = theme === 'light';
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const settingsPopoverId = `tracer-settings-popover-${rawUid}`;
  const settingsTitleId = `tracer-settings-title-${rawUid}`;
  const settingsAnchorName = `--tracer-settings-${rawUid}`;
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [fallbackPopoverStyle, setFallbackPopoverStyle] = useState<React.CSSProperties | null>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const settingsTriggerRef = useRef<HTMLButtonElement>(null);
  const settingsPopoverRef = useRef<HTMLDivElement>(null);
  const supportsNativePopover =
    typeof HTMLElement !== 'undefined' &&
    Object.prototype.hasOwnProperty.call(HTMLElement.prototype, 'popover');
  const supportsAnchorPosition =
    typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('position-area: block-end');

  // Compute safe max height for bottom dock relative to viewport height
  const getMaxBottomHeight = useCallback(() => {
    if (typeof window === 'undefined') return 480;
    return Math.max(220, Math.min(540, Math.floor(window.innerHeight * 0.54)));
  }, []);

  // Bottom dock resizable height state
  const [bottomHeight, setBottomHeight] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('cp_graph_tracer_bottom_height');
      const maxH = Math.max(220, Math.min(540, Math.floor(window.innerHeight * 0.54)));
      if (saved) {
        const num = Number(saved);
        if (!isNaN(num) && num >= 160) return Math.min(maxH, num);
      }
      if (window.innerHeight < 660) return Math.min(220, maxH);
      if (window.innerHeight < 760) return Math.min(256, maxH);
    }
    return 260;
  });

  // Clamp bottomHeight when window resizes or rotates
  useEffect(() => {
    const handleWindowResize = () => {
      const maxH = getMaxBottomHeight();
      setBottomHeight(prev => Math.min(maxH, Math.max(160, prev)));
    };
    window.addEventListener('resize', handleWindowResize);
    return () => window.removeEventListener('resize', handleWindowResize);
  }, [getMaxBottomHeight]);

  const updatePopoverFallbackPosition = useCallback(() => {
    if (supportsNativePopover && supportsAnchorPosition) {
      setFallbackPopoverStyle(null);
      return;
    }
    const trigger = settingsTriggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.visualViewport?.height || window.innerHeight;
    const popWidth = Math.min(256, vw - 16);
    const estPopHeight = 200;
    const left = Math.max(8, Math.min(vw - popWidth - 8, rect.right - popWidth));
    const spaceAbove = rect.top - 12;
    const spaceBelow = vh - rect.bottom - 12;
    const placeAbove = position === 'bottom' ? spaceAbove >= Math.min(estPopHeight, spaceBelow) || spaceAbove > spaceBelow : spaceBelow < estPopHeight && spaceAbove > spaceBelow;

    if (placeAbove) {
      setFallbackPopoverStyle({
        position: 'fixed',
        inset: 'auto',
        margin: 0,
        left: `${left}px`,
        bottom: `${Math.max(8, vh - rect.top + 8)}px`,
        maxHeight: `${Math.max(140, spaceAbove)}px`,
        zIndex: 9999,
      });
    } else {
      setFallbackPopoverStyle({
        position: 'fixed',
        inset: 'auto',
        margin: 0,
        left: `${left}px`,
        top: `${Math.min(vh - 140, rect.bottom + 8)}px`,
        maxHeight: `${Math.max(140, spaceBelow)}px`,
        zIndex: 9999,
      });
    }
  }, [position, supportsNativePopover, supportsAnchorPosition]);

  const closeSettingsPopover = useCallback(() => {
    const popEl = settingsPopoverRef.current as (HTMLDivElement & { hidePopover?: () => void }) | null;
    if (supportsNativePopover && popEl && popEl.matches(':popover-open')) {
      try {
        popEl.hidePopover?.();
        return;
      } catch {}
    }
    setIsSettingsOpen(false);
  }, [supportsNativePopover]);

  const toggleSettingsPopover = useCallback(() => {
    if (supportsNativePopover) {
      const popEl = settingsPopoverRef.current as (HTMLDivElement & {
        togglePopover?: (options?: { source?: HTMLElement | null }) => boolean;
        showPopover?: (options?: { source?: HTMLElement | null }) => void;
        hidePopover?: () => void;
      }) | null;
      if (!popEl) return;
      if (!(supportsAnchorPosition)) {
        updatePopoverFallbackPosition();
      }
      try {
        if (popEl.matches(':popover-open')) {
          popEl.hidePopover?.();
        } else {
          popEl.showPopover?.(settingsTriggerRef.current ? { source: settingsTriggerRef.current } : undefined);
        }
      } catch {
        try {
          if (popEl.matches(':popover-open')) popEl.hidePopover?.();
          else popEl.showPopover?.();
        } catch {}
      }
      return;
    }
    setIsSettingsOpen(prev => {
      const next = !prev;
      if (next) updatePopoverFallbackPosition();
      return next;
    });
  }, [supportsNativePopover, supportsAnchorPosition, updatePopoverFallbackPosition]);

  // Sync React open state with native Popover API toggle events (light dismiss / Esc)
  useEffect(() => {
    if (!supportsNativePopover) return;
    const popEl = settingsPopoverRef.current;
    if (!popEl) return;
    const onToggle = (e: Event) => {
      const nextOpen = (e as Event & { newState?: string }).newState === 'open' || popEl.matches(':popover-open');
      setIsSettingsOpen(nextOpen);
      if (nextOpen && !supportsAnchorPosition) {
        updatePopoverFallbackPosition();
      }
    };
    popEl.addEventListener('toggle', onToggle);
    return () => popEl.removeEventListener('toggle', onToggle);
  }, [supportsNativePopover, supportsAnchorPosition, updatePopoverFallbackPosition]);

  // Close settings popover cleanly when dock position unmounts/remounts
  useEffect(() => {
    setIsSettingsOpen(false);
  }, [position]);

  // Keep fallback-positioned popover aligned / closed on resize or outside click (non-popover browsers)
  useEffect(() => {
    if (!isSettingsOpen) return;
    if (!supportsAnchorPosition) {
      updatePopoverFallbackPosition();
      const handleViewportChange = () => updatePopoverFallbackPosition();
      window.addEventListener('resize', handleViewportChange);
      return () => window.removeEventListener('resize', handleViewportChange);
    }
  }, [isSettingsOpen, supportsAnchorPosition, updatePopoverFallbackPosition]);

  useEffect(() => {
    if (!isSettingsOpen || supportsNativePopover) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        settingsTriggerRef.current &&
        !settingsTriggerRef.current.contains(target) &&
        settingsPopoverRef.current &&
        !settingsPopoverRef.current.contains(target)
      ) {
        setIsSettingsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setIsSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [isSettingsOpen, supportsNativePopover]);

  // Handle bottom dock resizing via Pointer Events (mouse, touch, Apple Pencil)
  const handleResizePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = bottomHeight;
    const maxH = getMaxBottomHeight();

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaY = startY - moveEvent.clientY;
      const nextHeight = Math.min(maxH, Math.max(160, startHeight + deltaY));
      setBottomHeight(nextHeight);
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      const deltaY = startY - upEvent.clientY;
      const finalHeight = Math.min(maxH, Math.max(160, startHeight + deltaY));
      try {
        localStorage.setItem('cp_graph_tracer_bottom_height', String(finalHeight));
      } catch {}
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  // Node Connections & Degree calculation for live tracing
  const nodeConnections = useMemo(() => {
    if (!selectedNode || !data) {
      return { neighbors: [], inDegree: 0, outDegree: 0, totalDegree: 0 };
    }
    const neighbors: {
      id: string;
      label: string;
      edgeId: string;
      dir: 'outgoing' | 'incoming' | 'undirected';
      weight?: number | string;
    }[] = [];
    let inDegree = 0;
    let outDegree = 0;

    data.edges.forEach(edge => {
      if (edge.source === selectedNode.id && edge.target === selectedNode.id) {
        inDegree++;
        outDegree++;
        neighbors.push({
          id: selectedNode.id,
          label: selectedNode.label,
          edgeId: edge.id,
          dir: 'outgoing',
          weight: edge.weight,
        });
      } else if (edge.source === selectedNode.id) {
        outDegree++;
        const targetNode = data.nodes.find(n => n.id === edge.target);
        if (targetNode) {
          neighbors.push({
            id: targetNode.id,
            label: targetNode.label,
            edgeId: edge.id,
            dir: edge.directed ? 'outgoing' : 'undirected',
            weight: edge.weight,
          });
        }
      } else if (edge.target === selectedNode.id) {
        inDegree++;
        const sourceNode = data.nodes.find(n => n.id === edge.source);
        if (sourceNode) {
          neighbors.push({
            id: sourceNode.id,
            label: sourceNode.label,
            edgeId: edge.id,
            dir: edge.directed ? 'incoming' : 'undirected',
            weight: edge.weight,
          });
        }
      }
    });

    const totalDegree = settings.isDirected ? inDegree + outDegree : neighbors.length;
    return { neighbors, inDegree, outDegree, totalDegree };
  }, [selectedNode, data, settings.isDirected]);

  const isBottom = position === 'bottom';

  // Node type and badge styling
  const nodeType = selectedNode
    ? (selectedNode.nodeType || detectNodeType(selectedNode.label || selectedNode.id))
    : 'int';

  const typeBadgeStyles = isLight
    ? 'bg-[#9DBDF0] border-[#5E8FE0] text-[#1D4ED8] font-semibold'
    : {
        int: 'bg-blue-950/70 border-blue-500/50 text-blue-300',
        char: 'bg-purple-950/70 border-purple-500/50 text-purple-300',
        bool: 'bg-amber-950/70 border-amber-500/50 text-amber-300',
        string: 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300',
      }[nodeType] || 'bg-slate-800 border-slate-700 text-slate-300';

  // Weighted node type and badge styling
  const rawWeight = selectedNode?.weight ?? selectedNode?.value;
  const hasWeight = rawWeight !== undefined && rawWeight !== null && String(rawWeight).trim() !== '';
  const weightType = hasWeight ? detectNodeType(String(rawWeight)) : null;

  const weightBadgeStyles = weightType
    ? isLight
      ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318] font-semibold'
      : {
          int: 'bg-blue-950/70 border-blue-500/50 text-blue-300',
          char: 'bg-purple-950/70 border-purple-500/50 text-purple-300',
          bool: 'bg-amber-950/70 border-amber-500/50 text-amber-300',
          string: 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300',
        }[weightType] || 'bg-slate-800 border-slate-700 text-slate-300'
    : '';

  const selectedNodesCount = selectedNodeIds.length > 0 ? selectedNodeIds.length : (selectedNode ? 1 : 0);
  const selectedEdgesCount = selectedEdgeIds.length > 0 ? selectedEdgeIds.length : (selectedEdge ? 1 : 0);
  const isMultiMode = selectedNodesCount > 1 || selectedEdgesCount > 1 || (selectedNodesCount > 0 && selectedEdgesCount > 0);

  const selectedNodesList = useMemo(() => {
    if (!data) return selectedNode ? [selectedNode] : [];
    if (selectedNodeIds.length > 0) {
      const idSet = new Set(selectedNodeIds);
      return data.nodes.filter(n => idSet.has(n.id));
    }
    return selectedNode ? [selectedNode] : [];
  }, [data, selectedNodeIds, selectedNode]);

  const selectedEdgesList = useMemo(() => {
    if (!data) return selectedEdge ? [selectedEdge] : [];
    if (selectedEdgeIds.length > 0) {
      const idSet = new Set(selectedEdgeIds);
      return data.edges.filter(e => idSet.has(e.id));
    }
    return selectedEdge ? [selectedEdge] : [];
  }, [data, selectedEdgeIds, selectedEdge]);

  const [batchNodeWeightInput, setBatchNodeWeightInput] = useState<string>('');
  const [batchEdgeWeightInput, setBatchEdgeWeightInput] = useState<string>('');

  const nodeSelectionSignature = selectedNodeIds.join(',') || (selectedNode?.id ?? '');
  const edgeSelectionSignature = selectedEdgeIds.join(',') || (selectedEdge?.id ?? '');

  useEffect(() => {
    if (selectedNodesList.length === 0) {
      setBatchNodeWeightInput('');
      return;
    }
    const vals = selectedNodesList.map(n => n.weight ?? n.value);
    const first = vals[0];
    const allSame = vals.every(v => v === first);
    setBatchNodeWeightInput(allSame && first !== undefined && first !== null ? String(first) : '');
  }, [nodeSelectionSignature]);

  useEffect(() => {
    if (selectedEdgesList.length === 0) {
      setBatchEdgeWeightInput('');
      return;
    }
    const vals = selectedEdgesList.map(e => e.weight);
    const first = vals[0];
    const allSame = vals.every(v => v === first);
    setBatchEdgeWeightInput(allSame && first !== undefined && first !== null ? String(first) : '');
  }, [edgeSelectionSignature]);

  // Header Title formatter (avoids truncation in side dock)
  const headerTitle = useMemo(() => {
    if (isMultiMode) {
      const parts: string[] = [];
      if (selectedNodesCount > 0) parts.push(`${selectedNodesCount} ${selectedNodesCount === 1 ? 'Node' : 'Nodes'}`);
      if (selectedEdgesCount > 0) parts.push(`${selectedEdgesCount} ${selectedEdgesCount === 1 ? 'Edge' : 'Edges'}`);
      return isBottom ? `Batch Tracer • ${parts.join(', ')}` : parts.join(' • ');
    }
    if (selectedNode) {
      return isBottom ? `Node Tracer • ${selectedNode.label}` : `Node ${selectedNode.label}`;
    }
    if (selectedEdge) {
      return isBottom
        ? `Edge Tracer • ${selectedEdge.source} → ${selectedEdge.target}`
        : `Edge ${selectedEdge.source}→${selectedEdge.target}`;
    }
    return isBottom ? 'Node Tracer' : 'Tracer';
  }, [isMultiMode, selectedNodesCount, selectedEdgesCount, selectedNode, selectedEdge, isBottom]);

  // Common Header Content
  const renderHeader = () => (
    <div
      className={`border-b px-3.5 flex items-center justify-between shrink-0 transition-colors ${
        isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)]'
      } ${isBottom ? 'h-10' : 'h-11'}`}
    >
      {/* Title & Badges */}
      <div className="flex items-center gap-2 min-w-0">
        <Sliders size={13} className={`${isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'} shrink-0`} />
        <h4 className={`text-xs font-bold uppercase tracking-wider truncate ${isLight ? 'text-[#111318]' : 'text-[var(--text-primary)]'}`}>
          {headerTitle}
        </h4>
        {!isMultiMode && selectedNode && (
          <span
            className={`text-[9px] font-mono px-1.5 py-0.5 rounded border uppercase font-bold tracking-wider shrink-0 ${typeBadgeStyles}`}
          >
            {nodeType}
          </span>
        )}
      </div>

      {/* Action Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Dock position switcher */}
        <div
          role="group"
          aria-label="Tracer dock position"
          className={`flex items-center p-0.5 rounded-lg border text-[11px] ${
            isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-neutral-900 border-neutral-800'
          }`}
        >
          <button
            type="button"
            onClick={() => onPositionChange?.('bottom')}
            aria-pressed={position === 'bottom'}
            aria-label="Bottom dock layout"
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md font-medium border transition-all cursor-pointer ${
              position === 'bottom'
                ? isLight
                  ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8] font-semibold'
                  : 'border-transparent bg-blue-600 text-white shadow-sm font-semibold'
                : isLight
                ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800'
            }`}
            title="Dock Tracer to Bottom"
          >
            <PanelBottom size={12} />
            {isBottom && <span>Bottom</span>}
          </button>
          <button
            type="button"
            onClick={() => onPositionChange?.('right')}
            aria-pressed={position === 'right'}
            aria-label="Side dock layout"
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md font-medium border transition-all cursor-pointer ${
              position === 'right'
                ? isLight
                  ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8] font-semibold'
                  : 'border-transparent bg-blue-600 text-white shadow-sm font-semibold'
                : isLight
                ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800'
            }`}
            title="Dock Tracer to Right Side"
          >
            <PanelRight size={12} />
            {!isBottom && <span>Side</span>}
          </button>
        </div>

        {/* Setting Button with top-layer viewport-aware popover */}
        <div className="relative" ref={settingsRef}>
          <button
            ref={settingsTriggerRef}
            type="button"
            onClick={toggleSettingsPopover}
            style={{ anchorName: settingsAnchorName } as React.CSSProperties}
            className={`p-1.5 rounded-lg transition-colors border touch-target-compact flex items-center justify-center cursor-pointer ${
              isSettingsOpen
                ? isLight
                  ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8]'
                  : 'bg-blue-600/20 text-blue-400 border-blue-500/40 shadow-sm'
                : isLight
                ? 'text-[#2D3644] hover:text-[#111318] hover:bg-[#AAB1BC] border-transparent'
                : 'text-slate-400 hover:text-white hover:bg-slate-800 border-transparent'
            }`}
            title="Tracer Position Preferences"
            aria-label="Tracer Position Preferences"
            aria-expanded={isSettingsOpen}
            aria-controls={settingsPopoverId}
          >
            <Settings size={13} />
          </button>

          {(() => {
            const popoverContent = (
              <div
                ref={settingsPopoverRef}
                id={settingsPopoverId}
                {...(supportsNativePopover ? { popover: 'auto' as const } : {})}
                data-dock={position}
                aria-labelledby={settingsTitleId}
                style={{
                  ...(supportsNativePopover && supportsAnchorPosition
                    ? ({ positionAnchor: settingsAnchorName } as React.CSSProperties)
                    : fallbackPopoverStyle ?? {}),
                }}
                className={`${
                  supportsNativePopover ? 'tracer-settings-popover ' : ''
                }w-64 max-w-[calc(100vw-1rem)] max-h-popover-viewport overflow-y-auto overscroll-contain rounded-xl p-3 z-50 text-xs space-y-2.5 border ${
                  isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.06)]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-primary)] shadow-2xl'
                }`}
              >
                <div className={`flex items-center justify-between pb-1.5 border-b ${
                  isLight ? 'border-[#8E97A4]' : 'border-slate-800/80'
                }`}>
                  <span
                    id={settingsTitleId}
                    className={`font-semibold text-[11px] uppercase tracking-wider ${
                      isLight ? 'text-[#111318]' : 'text-slate-300'
                    }`}
                  >
                    Tracer Setup
                  </span>
                  <button
                    type="button"
                    onClick={closeSettingsPopover}
                    aria-label="Close Tracer Setup"
                    className={`p-1 rounded transition-colors cursor-pointer ${
                      isLight ? 'text-[#2D3644] hover:text-[#111318] hover:bg-[#AAB1BC]' : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <X size={12} />
                  </button>
                </div>

                <div>
                  <span className={`text-[11px] font-medium block mb-1.5 ${
                    isLight ? 'text-[#2D3644]' : 'text-slate-400'
                  }`}>
                    Default Dock Position:
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        closeSettingsPopover();
                        onPositionChange?.('bottom');
                      }}
                      className={`flex items-center justify-center gap-1.5 p-2 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                        position === 'bottom'
                          ? isLight
                            ? 'bg-[#9DBDF0] border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                            : 'bg-blue-950/70 border-blue-500 text-blue-300 shadow-sm'
                          : isLight
                          ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318] hover:bg-[#9DA5B1]'
                          : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      <PanelBottom size={13} />
                      <span>Bottom</span>
                      {position === 'bottom' && <Check size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-blue-400'} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        closeSettingsPopover();
                        onPositionChange?.('right');
                      }}
                      className={`flex items-center justify-center gap-1.5 p-2 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                        position === 'right'
                          ? isLight
                            ? 'bg-[#9DBDF0] border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                            : 'bg-blue-950/70 border-blue-500 text-blue-300 shadow-sm'
                          : isLight
                          ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318] hover:bg-[#9DA5B1]'
                          : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      <PanelRight size={13} />
                      <span>Right Side</span>
                      {position === 'right' && <Check size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-blue-400'} />}
                    </button>
                  </div>
                </div>

                <div className={`pt-2 border-t text-[10px] leading-normal ${
                  isLight ? 'border-[#8E97A4] text-[#2D3644]' : 'border-slate-800 text-slate-400'
                }`}>
                  Clicking any node on the canvas opens this tracer at your chosen position (<strong className={isLight ? 'text-[#111318]' : 'text-slate-200'}>{position === 'bottom' ? 'Bottom' : 'Right Side'}</strong>).
                </div>
              </div>
            );

            if (supportsNativePopover) return popoverContent;
            if (!isSettingsOpen) return null;
            return createPortal(popoverContent, document.body);
          })()}
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer touch-target-compact flex items-center justify-center ${
            isLight ? 'text-[#2D3644] hover:text-[#111318] hover:bg-[#AAB1BC]' : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
          title="Close Tracer (Esc)"
          aria-label="Close Tracer"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );

  // Shared Batch Selection Cards (reused across Bottom and Right docks)
  const applyBatchNodeWeight = (valStr: string) => {
    setBatchNodeWeightInput(valStr);
    const trimmed = valStr.trim();
    const num = Number(trimmed);
    const resolved = trimmed === '' ? undefined : !isNaN(num) ? num : trimmed;
    onBatchUpdateNodes?.({ weight: resolved, value: resolved });
  };

  const resolveEdgeWeightInput = (valStr: string, keepSpaces = false): number | string | undefined => {
    const trimmed = valStr.trim();
    if (trimmed === '') return undefined;
    const num = Number(trimmed);
    if (!isNaN(num) && trimmed !== '-' && !trimmed.endsWith('.') && (!keepSpaces || valStr === trimmed)) {
      return num;
    }
    return keepSpaces ? valStr : trimmed;
  };

  const applyBatchEdgeWeight = (valStr: string) => {
    setBatchEdgeWeightInput(valStr);
    onBatchUpdateEdges?.({ weight: resolveEdgeWeightInput(valStr) });
  };

  const batchSummaryText = [
    selectedNodesCount > 0 ? `${selectedNodesCount} ${selectedNodesCount === 1 ? 'Node' : 'Nodes'}` : '',
    selectedEdgesCount > 0 ? `${selectedEdgesCount} ${selectedEdgesCount === 1 ? 'Edge' : 'Edges'}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const renderBatchNodesWeightCard = () => (
    <div className={`border rounded-xl p-3 space-y-2 ${
      isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
    }`}>
      <div className="flex items-center justify-between">
        <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
          <Scale size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-indigo-400'} />
          <span>Nodes Weight / Value ({selectedNodesCount})</span>
        </span>
      </div>
      <input
        type="text"
        data-history-input="true"
        data-history-role="inspector-batch-node-weight"
        value={batchNodeWeightInput}
        placeholder="Assign value/weight to selected nodes..."
        onChange={e => applyBatchNodeWeight(e.target.value)}
        className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono border focus:outline-none focus:border-[#1D4ED8] ${
          isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] placeholder:text-[#2D3644]' : 'bg-[var(--bg-main)] border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-slate-500'
        }`}
      />
      <div className="flex items-center gap-1 flex-wrap">
        <span className={`text-[10px] mr-0.5 ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>Presets:</span>
        <button
          type="button"
          onClick={() => applyBatchNodeWeight('10')}
          className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
            isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-blue-950/40 border-blue-800/40 text-blue-300 hover:bg-blue-900/50'
          }`}
        >
          10
        </button>
        <button
          type="button"
          onClick={() => applyBatchNodeWeight('A')}
          className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
            isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-purple-950/40 border-purple-800/40 text-purple-300 hover:bg-purple-900/50'
          }`}
        >
          'A'
        </button>
        <button
          type="button"
          onClick={() => applyBatchNodeWeight('val')}
          className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
            isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-emerald-950/40 border-emerald-800/40 text-emerald-300 hover:bg-emerald-900/50'
          }`}
        >
          Text
        </button>
        <button
          type="button"
          onClick={() => applyBatchNodeWeight('')}
          className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
            isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#2D3644] hover:text-[#DC2626] hover:bg-[#FEF2F2] hover:border-[#FECACA]' : 'bg-red-950/40 border-red-800/40 text-red-300 hover:bg-red-900/50'
          }`}
        >
          Clear
        </button>
      </div>
    </div>
  );

  const renderBatchNodesColorCard = () => {
    const activeNodeColor = selectedNodesList[0]?.color || '#3b82f6';
    return (
      <div className={`border rounded-xl p-3 space-y-2 ${
        isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
      }`}>
        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
            <Palette size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-pink-500'} />
            <span>Nodes Color ({selectedNodesCount})</span>
          </span>
          <label className={`flex items-center gap-1.5 cursor-pointer px-1.5 py-0.5 rounded border ${
            isLight ? 'bg-[#C5CBD3] border-[#8E97A4] hover:border-[#1D4ED8]' : 'bg-slate-950 border-slate-800 hover:border-slate-700'
          }`} title="Pick any custom live color">
            <input
              type="color"
              value={activeNodeColor}
              onInput={e => onBatchUpdateNodes?.({ color: (e.target as HTMLInputElement).value })}
              onChange={e => onBatchUpdateNodes?.({ color: (e.target as HTMLInputElement).value })}
              className="w-3.5 h-3.5 rounded cursor-pointer border-0 bg-transparent p-0 block"
            />
            <span className={`text-[9.5px] font-mono ${isLight ? 'text-[#2D3644]' : 'text-slate-400'}`}>Custom</span>
          </label>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {CP_PALETTE.map(p => {
            const pair = isLight ? resolveLightNodeStatePair(p.color) : null;
            return (
              <button
                type="button"
                key={p.color}
                onClick={() => onBatchUpdateNodes?.({ color: p.color })}
                className={`h-6 rounded-lg transition-transform cursor-pointer hover:scale-105 ${
                  isLight ? 'border-2' : 'border border-slate-800'
                }`}
                style={{
                  backgroundColor: pair ? pair.fill : p.color,
                  ...(pair ? { borderColor: pair.stroke } : {}),
                }}
                title={p.name}
              />
            );
          })}
        </div>
      </div>
    );
  };

  const renderBatchEdgesWeightCard = () => (
    <div className={`border rounded-xl p-3 space-y-2 ${
      isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
    }`}>
      <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
        <Scale size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-blue-400'} />
        <span>Edges Weight ({selectedEdgesCount})</span>
      </span>
      <input
        type="text"
        value={batchEdgeWeightInput}
        placeholder="Assign weight (number or text)..."
        onChange={e => applyBatchEdgeWeight(e.target.value)}
        className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono border focus:outline-none focus:border-[#1D4ED8] ${
          isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] placeholder:text-[#2D3644]' : 'bg-[var(--bg-main)] border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-slate-500'
        }`}
      />
      <div className="flex items-center gap-1 flex-wrap">
        <span className={`text-[10px] mr-0.5 ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>Quick:</span>
        {[1, 5, 10].map(w => (
          <button
            type="button"
            key={w}
            onClick={() => applyBatchEdgeWeight(String(w))}
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
              isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-blue-950/40 border-blue-800/40 text-blue-300 hover:bg-blue-900/50'
            }`}
          >
            {w}
          </button>
        ))}
        <button
          type="button"
          onClick={() => applyBatchEdgeWeight('')}
          className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
            isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#2D3644] hover:text-[#DC2626] hover:bg-[#FEF2F2] hover:border-[#FECACA]' : 'bg-red-950/40 border-red-800/40 text-red-300 hover:bg-red-900/50'
          }`}
        >
          Clear
        </button>
      </div>
    </div>
  );

  const renderBatchEdgesColorCard = () => {
    const activeEdgeColor = selectedEdgesList[0]?.color || '#64748b';
    return (
      <div className={`border rounded-xl p-3 space-y-2 ${
        isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
      }`}>
        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
            <Palette size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-pink-500'} />
            <span>Edges Color ({selectedEdgesCount})</span>
          </span>
          <label className={`flex items-center gap-1.5 cursor-pointer px-1.5 py-0.5 rounded border ${
            isLight ? 'bg-[#C5CBD3] border-[#8E97A4] hover:border-[#1D4ED8]' : 'bg-slate-950 border-slate-800 hover:border-slate-700'
          }`} title="Pick any custom live color">
            <input
              type="color"
              value={activeEdgeColor}
              onInput={e => onBatchUpdateEdges?.({ color: (e.target as HTMLInputElement).value })}
              onChange={e => onBatchUpdateEdges?.({ color: (e.target as HTMLInputElement).value })}
              className="w-3.5 h-3.5 rounded cursor-pointer border-0 bg-transparent p-0 block"
            />
            <span className={`text-[9.5px] font-mono ${isLight ? 'text-[#2D3644]' : 'text-slate-400'}`}>Custom</span>
          </label>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {CP_PALETTE.map(p => (
            <button
              type="button"
              key={p.color}
              onClick={() => onBatchUpdateEdges?.({ color: p.color })}
              className={`h-6 rounded-lg transition-transform border cursor-pointer hover:scale-105 ${
                isLight ? 'border-[#8E97A4]' : 'border-slate-800'
              }`}
              style={{ backgroundColor: isLight ? resolveLightEdgeStroke(p.color) : p.color }}
              title={p.name}
            />
          ))}
        </div>
      </div>
    );
  };

  const renderBatchDeleteButton = () => (
    <button
      type="button"
      onClick={() => onBatchDelete?.()}
      className={`w-full py-2 px-3 rounded-xl transition-colors border flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer ${
        isLight ? 'bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]' : 'text-red-400 hover:bg-red-950/40 border-red-500/25'
      }`}
      title="Delete All Selected (Del)"
    >
      <Trash2 size={14} />
      <span>Delete ({batchSummaryText}) (Del)</span>
    </button>
  );

  // Fallback if neither node nor edge is selected
  if (!selectedNode && !selectedEdge && selectedNodesCount === 0 && selectedEdgesCount === 0) {
    return (
      <>
        {!isBottom && (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-30 lg:hidden animate-fade-in"
            onClick={onClose}
            aria-hidden="true"
          />
        )}
        <aside
          style={isBottom ? { height: `${bottomHeight}px` } : undefined}
          className={`${
            isBottom
              ? `w-full max-h-dock-viewport short-dock-cap border-t flex flex-col z-20 select-none shrink-0 overflow-hidden animate-slide-up ${
                  isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] shadow-2xl'
                }`
              : `fixed inset-y-0 right-0 z-40 w-[92vw] max-w-sm sm:w-80 lg:max-w-none lg:relative lg:inset-auto lg:w-[308px] xl:w-[336px] 2xl:w-[384px] lg:z-10 border-l flex flex-col select-none shrink-0 h-full overflow-hidden lg:shadow-none animate-slide-left lg:animate-none ${
                  isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.06)]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] shadow-2xl'
                }`
          }`}
        >
          {isBottom && (
            <div
              onPointerDown={handleResizePointerDown}
              className={`h-3 sm:h-2 w-full hover:bg-blue-500/80 cursor-ns-resize touch-none transition-colors shrink-0 group flex items-center justify-center ${
                isLight ? 'bg-[#AAB1BC]' : 'bg-neutral-800'
              }`}
              title="Drag to resize bottom tracer height"
            >
              <div className={`w-12 h-0.5 rounded-full group-hover:bg-[#1D4ED8] ${isLight ? 'bg-[#9199A6]' : 'bg-neutral-600'}`} />
            </div>
          )}
          {renderHeader()}
          <div className={`flex-1 flex flex-col items-center justify-center p-6 text-center ${isLight ? 'text-[#2D3644]' : 'text-neutral-400'}`}>
            <div className={`w-9 h-9 rounded-full flex items-center justify-center mb-2 ${
              isLight ? 'bg-[#9DBDF0] text-[#1D4ED8] border border-[#5E8FE0]' : 'bg-neutral-900 text-blue-500'
            }`}>
              <Sliders size={16} />
            </div>
            <p className={`text-xs font-semibold mb-1 ${isLight ? 'text-[#111318]' : 'text-neutral-200'}`}>Node Tracer is Ready</p>
            <p className={`text-[11px] max-w-xs leading-relaxed ${isLight ? 'text-[#2D3644]' : 'text-neutral-500'}`}>
              Click on any vertex in the canvas to trace its connections, inspect value weights, and run step-by-step algorithms.
            </p>
          </div>
        </aside>
      </>
    );
  }

  // -------------------------------------------------------------
  // BOTTOM DOCKED VIEW: Clean 4-Card Responsive Grid
  // -------------------------------------------------------------
  if (isBottom) {
    return (
      <aside
        data-tour="inspector-panel"
        style={{ height: `${bottomHeight}px` }}
        className={`w-full max-h-dock-viewport short-dock-cap border-t flex flex-col z-20 select-none shrink-0 overflow-hidden animate-slide-up ${
          isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] shadow-2xl'
        }`}
      >
        {/* Top Resize Handle (Pointer Events for Mouse, Touch, Stylus) */}
        <div
          onPointerDown={handleResizePointerDown}
          className={`h-3 sm:h-2 w-full hover:bg-blue-500/80 cursor-ns-resize touch-none transition-colors shrink-0 group flex items-center justify-center ${
            isLight ? 'bg-[#AAB1BC]' : 'bg-neutral-800'
          }`}
          title="Drag to resize bottom tracer height"
        >
          <div className={`w-12 h-0.5 rounded-full group-hover:bg-[#1D4ED8] ${isLight ? 'bg-[#9199A6]' : 'bg-neutral-600'}`} />
        </div>

        {renderHeader()}

        {/* 4-Card Container-Aware Grid */}
        <div className="@container flex-1 min-h-0 p-2.5 sm:p-3 overflow-y-auto overscroll-contain">
          {isMultiMode ? (
            <div className="grid grid-cols-1 @[520px]:grid-cols-2 @[920px]:grid-cols-4 gap-2.5 2xl:gap-4 items-stretch">
              {selectedNodesCount > 0 && renderBatchNodesWeightCard()}
              {selectedNodesCount > 0 && renderBatchNodesColorCard()}
              {selectedEdgesCount > 0 && renderBatchEdgesWeightCard()}
              {selectedEdgesCount > 0 && renderBatchEdgesColorCard()}
              <div className={`border rounded-xl p-2.5 flex flex-col justify-between ${
                isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
              }`}>
                <div className="space-y-1">
                  <span className={`text-[11px] font-semibold block ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>Selection Summary</span>
                  <p className={`text-xs font-mono ${isLight ? 'text-[#2D3644]' : 'text-slate-400'}`}>{batchSummaryText}</p>
                </div>
                <div className="mt-2">{renderBatchDeleteButton()}</div>
              </div>
            </div>
          ) : (
          <>
          {selectedNode && (
            <div className="grid grid-cols-1 @[520px]:grid-cols-2 @[920px]:grid-cols-4 gap-2.5 2xl:gap-4 min-h-full items-stretch">
              {/* Card 1: Identity & Pinning */}
              <div className={`border rounded-xl p-2.5 flex flex-col justify-between transition-colors ${
                isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] shadow-sm hover:border-slate-700/80'
              }`}>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
                      <Tag size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-blue-400'} />
                      <span>Node Identifier</span>
                    </span>
                    <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded border uppercase font-bold tracking-wider ${typeBadgeStyles}`}>
                      {nodeType}
                    </span>
                  </div>
                  <input
                    type="text"
                    data-history-input="true"
                    data-history-role="inspector-node-label"
                    value={selectedNode.label}
                    onChange={e => onUpdateNode(selectedNode.id, { label: e.target.value })}
                    className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono mb-2 border focus:outline-none focus:border-[#1D4ED8] ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] placeholder:text-[#2D3644]' : 'bg-[var(--bg-main)] border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-slate-500'
                    }`}
                    placeholder="e.g. 1, A, true, Root"
                  />
                  <div className="flex items-center gap-1 flex-wrap mb-2">
                    <span className={`text-[10px] mr-0.5 ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>Presets:</span>
                    <button
                      type="button"
                      onClick={() => onUpdateNode(selectedNode.id, { label: '1' })}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                        isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-blue-950/40 border-blue-800/40 text-blue-300 hover:bg-blue-900/50'
                      }`}
                    >
                      Int ('1')
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateNode(selectedNode.id, { label: 'A' })}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                        isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-purple-950/40 border-purple-800/40 text-purple-300 hover:bg-purple-900/50'
                      }`}
                    >
                      Char ('A')
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateNode(selectedNode.id, { label: selectedNode.label === 'true' ? 'false' : 'true' })}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                        isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-amber-950/40 border-amber-800/40 text-amber-300 hover:bg-amber-900/50'
                      }`}
                    >
                      Bool
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateNode(selectedNode.id, { label: 'Node' })}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                        isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-emerald-950/40 border-emerald-800/40 text-emerald-300 hover:bg-emerald-900/50'
                      }`}
                    >
                      String
                    </button>
                  </div>
                </div>
              </div>

              {/* Card 2: Value & Hierarchy */}
              <div className={`border rounded-xl p-2.5 flex flex-col justify-between transition-colors ${
                isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] shadow-sm hover:border-slate-700/80'
              }`}>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
                      <Scale size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-indigo-400'} />
                      <span>Node Weight / Value</span>
                    </span>
                    {weightType && (
                      <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded border uppercase font-bold tracking-wider ${weightBadgeStyles}`}>
                        {weightType}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    data-history-input="true"
                    data-history-role="inspector-node-weight"
                    value={selectedNode.weight ?? selectedNode.value ?? ''}
                    placeholder="e.g. 12, 'A', score, true"
                    onChange={e => {
                      const val = e.target.value;
                      const trimmed = val.trim();
                      const num = Number(trimmed);
                      const resolved = trimmed === '' ? undefined : !isNaN(num) ? num : trimmed;
                      onUpdateNode(selectedNode.id, {
                        weight: resolved,
                        value: resolved,
                      });
                    }}
                    className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono mb-2 border focus:outline-none focus:border-[#1D4ED8] ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] placeholder:text-[#2D3644]' : 'bg-[var(--bg-main)] border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-slate-500'
                    }`}
                  />
                  <div className="flex items-center gap-1 flex-wrap mb-2">
                    <span className={`text-[10px] mr-0.5 ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>Presets:</span>
                    <button
                      type="button"
                      onClick={() => onUpdateNode(selectedNode.id, { weight: 10, value: 10 })}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                        isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-blue-950/40 border-blue-800/40 text-blue-300 hover:bg-blue-900/50'
                      }`}
                    >
                      Int (10)
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateNode(selectedNode.id, { weight: 'A', value: 'A' })}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                        isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-purple-950/40 border-purple-800/40 text-purple-300 hover:bg-purple-900/50'
                      }`}
                    >
                      Char ('A')
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateNode(selectedNode.id, { weight: 'val', value: 'val' })}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                        isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-emerald-950/40 border-emerald-800/40 text-emerald-300 hover:bg-emerald-900/50'
                      }`}
                    >
                      Text
                    </button>
                    {(selectedNode.weight !== undefined || selectedNode.value !== undefined) && (
                      <button
                        type="button"
                        onClick={() => onUpdateNode(selectedNode.id, { weight: undefined, value: undefined })}
                        className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors ${
                          isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#2D3644] hover:text-[#DC2626] hover:bg-[#FEF2F2] hover:border-[#FECACA]' : 'bg-red-950/40 border-red-800/40 text-red-300 hover:bg-red-900/50'
                        }`}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Tree Root Action */}
                <button
                  type="button"
                  onClick={() => onSetTreeRoot(selectedNode.id)}
                  className={`w-full py-1.5 px-2 border text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 font-medium mt-2 cursor-pointer ${
                    isLight ? 'bg-[#C5CBD3] hover:bg-[#9DBDF0] hover:border-[#1D4ED8] hover:text-[#1D4ED8] border-[#8E97A4] text-[#111318]' : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-200'
                  }`}
                >
                  <GitBranch size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-emerald-400'} />
                  <span>Set as Tree Root</span>
                </button>
              </div>

              {/* Card 3: Connections & Algorithm Traversal */}
              <div className={`border rounded-xl p-2.5 flex flex-col justify-between transition-colors ${
                isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] shadow-sm hover:border-slate-700/80'
              }`}>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
                      <Network size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-cyan-400'} />
                      <span>Connections</span>
                    </span>
                    {settings.isDirected ? (
                      <span className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded border ${
                        isLight ? 'text-[#111318] bg-[#C5CBD3] border-[#8E97A4] font-medium' : 'text-slate-400 bg-slate-950 border-slate-800'
                      }`}>
                        In: {nodeConnections.inDegree} | Out: {nodeConnections.outDegree}
                      </span>
                    ) : (
                      <span className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded border ${
                        isLight ? 'text-[#111318] bg-[#C5CBD3] border-[#8E97A4] font-medium' : 'text-slate-400 bg-slate-950 border-slate-800'
                      }`}>
                        Degree: {nodeConnections.totalDegree}
                      </span>
                    )}
                  </div>

                  {/* Adjacent Vertices chips with clear directional cues */}
                  <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto mb-2">
                    {nodeConnections.neighbors.length === 0 ? (
                      <span className={`text-[10px] italic py-1 ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>Isolated vertex (0 edges)</span>
                    ) : (
                      nodeConnections.neighbors.map((n, idx) => (
                        <button
                          type="button"
                          key={`${n.edgeId}-${idx}`}
                          onClick={() => onSelectNode?.(n.id)}
                          className={`px-2 py-0.5 rounded text-[10.5px] border flex items-center gap-1 font-mono transition-colors group cursor-pointer ${
                            isLight
                              ? 'bg-[#C5CBD3] border-[#8E97A4] hover:border-[#1D4ED8] text-[#111318]'
                              : 'bg-slate-950 border-slate-800 hover:border-blue-500/60 text-slate-200'
                          }`}
                          title={`Click to trace Node ${n.label}`}
                        >
                          {n.dir === 'outgoing' ? (
                            <ArrowRight size={10} className={isLight ? 'text-[#1D4ED8]' : 'text-blue-400'} />
                          ) : n.dir === 'incoming' ? (
                            <ArrowLeft size={10} className={isLight ? 'text-[#1D4ED8]' : 'text-purple-400'} />
                          ) : (
                            <CircleDot size={9} className={isLight ? 'text-[#1D4ED8]' : 'text-cyan-400'} />
                          )}
                          <span className={`font-semibold ${isLight ? 'text-[#111318]' : 'text-white'}`}>{n.label}</span>
                          {n.weight !== undefined && (
                            <span className={`text-[9px] ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>w:{n.weight}</span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* Quick Algorithm Trace Launcher */}
                {onRunAlgorithm && (
                  <div className={`pt-2 border-t ${isLight ? 'border-[#8E97A4]' : 'border-slate-800/80'}`}>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRunAlgorithm('bfs', selectedNode.id)}
                        className={`flex-1 py-1.5 px-1.5 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                          isLight
                            ? 'bg-[#9DBDF0] hover:bg-[#8EB2EC] text-[#1D4ED8] border-[#5E8FE0]'
                            : 'bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border-blue-500/30'
                        }`}
                        title="Run BFS traversal starting from this node"
                      >
                        <Play size={11} className={isLight ? 'fill-[#1D4ED8] shrink-0' : 'fill-blue-300 shrink-0'} />
                        <span>Trace BFS</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunAlgorithm('dfs', selectedNode.id)}
                        className={`flex-1 py-1.5 px-1.5 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                          isLight
                            ? 'bg-[#9DBDF0] hover:bg-[#8EB2EC] text-[#1D4ED8] border-[#5E8FE0]'
                            : 'bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border-indigo-500/30'
                        }`}
                        title="Run DFS traversal starting from this node"
                      >
                        <Play size={11} className={isLight ? 'fill-[#1D4ED8] shrink-0' : 'fill-indigo-300 shrink-0'} />
                        <span>Trace DFS</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Card 4: Appearance & Actions */}
              <div className={`border rounded-xl p-2.5 flex flex-col justify-between transition-colors ${
                isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] shadow-sm hover:border-slate-700/80'
              }`}>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
                      <Palette size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-pink-500'} />
                      <span>Node Color</span>
                    </span>
                    <label className={`flex items-center gap-1.5 cursor-pointer px-1.5 py-0.5 rounded border ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] hover:border-[#1D4ED8]' : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                    }`} title="Pick any custom live color">
                      <input
                        type="color"
                        value={selectedNode.color || '#3b82f6'}
                        onInput={e => onUpdateNode(selectedNode.id, { color: (e.target as HTMLInputElement).value })}
                        onChange={e => onUpdateNode(selectedNode.id, { color: (e.target as HTMLInputElement).value })}
                        className="w-3.5 h-3.5 rounded cursor-pointer border-0 bg-transparent p-0 block"
                      />
                      <span className={`text-[9.5px] font-mono ${isLight ? 'text-[#2D3644]' : 'text-slate-400'}`}>Custom</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 mb-2">
                    {CP_PALETTE.map(p => {
                      const pair = isLight ? resolveLightNodeStatePair(p.color) : null;
                      return (
                        <button
                          type="button"
                          key={p.color}
                          onClick={() => onUpdateNode(selectedNode.id, { color: p.color })}
                          className={`h-6 rounded-lg transition-transform cursor-pointer ${
                            isLight ? 'border-2' : 'border'
                          } ${
                            selectedNode.color === p.color
                              ? isLight ? 'scale-105 ring-2 ring-[#1D4ED8]' : 'scale-110 border-white ring-2 ring-blue-500/50'
                              : isLight ? 'hover:scale-105' : 'border-slate-800 hover:scale-105'
                          }`}
                          style={{
                            backgroundColor: pair ? pair.fill : p.color,
                            ...(pair ? { borderColor: pair.stroke } : {}),
                          }}
                          title={p.name}
                          aria-label={`Color ${p.name}`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Delete Node Action */}
                <button
                  type="button"
                  onClick={() => onDeleteNode(selectedNode.id)}
                  className={`w-full py-1.5 px-2 rounded-lg transition-colors border flex items-center justify-center gap-1.5 text-xs font-medium mt-2 cursor-pointer ${
                    isLight
                      ? 'bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]'
                      : 'text-red-400 hover:bg-red-950/40 border-red-500/25'
                  }`}
                  title="Delete Node (Del)"
                >
                  <Trash2 size={13} />
                  <span>Delete Vertex (Del)</span>
                </button>
              </div>
            </div>
          )}

          {/* EDGE VIEW IN BOTTOM DOCK */}
          {selectedEdge && (
            <div className="grid grid-cols-1 @[520px]:grid-cols-2 @[760px]:grid-cols-3 gap-2.5 2xl:gap-4 min-h-full items-stretch">
              {/* Edge Direction */}
              <div className={`border rounded-xl p-2.5 flex flex-col justify-between ${
                isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
              }`}>
                <div>
                  <span className={`text-[11px] font-semibold block mb-2 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>Edge Connection</span>
                  <div className={`p-2 rounded-lg border text-xs font-mono flex items-center justify-between mb-2 ${
                    isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-primary)]'
                  }`}>
                    <strong className={isLight ? 'text-[#1D4ED8]' : 'text-blue-400'}>{selectedEdge.source}</strong>
                    <span className={isLight ? 'text-[#2D3644]' : 'text-slate-500'}>{selectedEdge.directed ? '→' : '—'}</span>
                    <strong className={isLight ? 'text-[#1D4ED8]' : 'text-blue-400'}>{selectedEdge.target}</strong>
                  </div>
                </div>
                {settings.isDirected && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateEdge(selectedEdge.id, {
                        source: selectedEdge.target,
                        target: selectedEdge.source,
                      })
                    }
                    className={`w-full py-1.5 px-2 border text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                      isLight ? 'bg-[#C5CBD3] hover:bg-[#9DBDF0] hover:border-[#1D4ED8] hover:text-[#1D4ED8] border-[#8E97A4] text-[#111318] font-medium' : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-200'
                    }`}
                  >
                    <ArrowLeftRight size={12} />
                    <span>Reverse Direction</span>
                  </button>
                )}
              </div>

              {/* Edge Weight */}
              <div className={`border rounded-xl p-2.5 flex flex-col justify-between ${
                isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
              }`}>
                <div>
                  <span className={`text-[11px] font-semibold block mb-2 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>Edge Weight</span>
                  <input
                    type="text"
                    data-history-input="true"
                    data-history-role="inspector-edge-weight"
                    value={selectedEdge.weight ?? ''}
                    placeholder="e.g. 5, cost, inf"
                    onChange={e =>
                      onUpdateEdge(selectedEdge.id, {
                        weight: resolveEdgeWeightInput(e.target.value, true),
                      })
                    }
                    className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono mb-2 border focus:outline-none focus:border-[#1D4ED8] ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] placeholder:text-[#2D3644]' : 'bg-[var(--bg-main)] border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-slate-500'
                    }`}
                  />
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className={`text-[10px] mr-0.5 ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>Quick:</span>
                    {[1, 5, 10].map(w => (
                      <button
                        type="button"
                        key={w}
                        onClick={() => onUpdateEdge(selectedEdge.id, { weight: w })}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
                          isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-blue-950/40 border-blue-800/40 text-blue-300 hover:bg-blue-900/50'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                    {selectedEdge.weight !== undefined && (
                      <button
                        type="button"
                        onClick={() => onUpdateEdge(selectedEdge.id, { weight: undefined })}
                        className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
                          isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#2D3644] hover:text-[#DC2626] hover:bg-[#FEF2F2] hover:border-[#FECACA]' : 'bg-red-950/40 border-red-800/40 text-red-300 hover:bg-red-900/50'
                        }`}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Edge Color & Delete */}
              <div className={`border rounded-xl p-2.5 flex flex-col justify-between ${
                isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
              }`}>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
                      <Palette size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-pink-500'} />
                      <span>Edge Color</span>
                    </span>
                    <label className={`flex items-center gap-1.5 cursor-pointer px-1.5 py-0.5 rounded border ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] hover:border-[#1D4ED8]' : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                    }`} title="Pick any custom live color">
                      <input
                        type="color"
                        value={selectedEdge.color || '#64748b'}
                        onInput={e => onUpdateEdge(selectedEdge.id, { color: (e.target as HTMLInputElement).value })}
                        onChange={e => onUpdateEdge(selectedEdge.id, { color: (e.target as HTMLInputElement).value })}
                        className="w-3.5 h-3.5 rounded cursor-pointer border-0 bg-transparent p-0 block"
                      />
                      <span className={`text-[9.5px] font-mono ${isLight ? 'text-[#2D3644]' : 'text-slate-400'}`}>Custom</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 mb-2">
                    {CP_PALETTE.map(p => (
                      <button
                        type="button"
                        key={p.color}
                        onClick={() => onUpdateEdge(selectedEdge.id, { color: p.color })}
                        className={`h-6 rounded-lg transition-transform border cursor-pointer ${
                          selectedEdge.color === p.color
                            ? isLight ? 'scale-105 border-[#1D4ED8] ring-2 ring-[#1D4ED8]' : 'scale-110 border-white ring-2 ring-blue-500/50'
                            : isLight ? 'border-[#8E97A4] hover:scale-105' : 'border-slate-800 hover:scale-105'
                        }`}
                        style={{ backgroundColor: isLight ? resolveLightEdgeStroke(p.color) : p.color }}
                        title={p.name}
                        aria-label={`Color ${p.name}`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteEdge(selectedEdge.id)}
                  className={`w-full py-1.5 px-2 rounded-lg transition-colors border flex items-center justify-center gap-1.5 text-xs cursor-pointer ${
                    isLight ? 'bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border-[#FECACA] font-medium' : 'text-red-400 hover:bg-red-950/40 border-red-500/25'
                  }`}
                >
                  <Trash2 size={13} />
                  <span>Delete Edge (Del)</span>
                </button>
              </div>
            </div>
          )}
          </>
          )}
        </div>
      </aside>
    );
  }

  // -------------------------------------------------------------
  // RIGHT SIDE DOCKED VIEW: Structured Cards
  // -------------------------------------------------------------
  return (
    <>
      {/* Mobile & Tablet Backdrop for Right Sheet */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs z-30 lg:hidden animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        data-tour="inspector-panel"
        className={`fixed inset-y-0 right-0 z-40 w-[92vw] max-w-sm sm:w-80 lg:max-w-none lg:relative lg:inset-auto lg:w-[308px] xl:w-[336px] 2xl:w-[384px] lg:z-10 border-l flex flex-col select-none shrink-0 h-full overflow-hidden lg:shadow-none animate-slide-left lg:animate-none transition-colors ${
        isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.06)]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] shadow-2xl'
      }`}>
      {renderHeader()}

      {/* Docked Body: Scrollable Cards */}
      <div className="flex-1 p-3.5 overflow-y-auto space-y-3">
        {isMultiMode ? (
          <div className="space-y-3">
            {selectedNodesCount > 0 && renderBatchNodesWeightCard()}
            {selectedNodesCount > 0 && renderBatchNodesColorCard()}
            {selectedEdgesCount > 0 && renderBatchEdgesWeightCard()}
            {selectedEdgesCount > 0 && renderBatchEdgesColorCard()}
            {renderBatchDeleteButton()}
          </div>
        ) : (
        <>
        {/* NODE PROPERTIES */}
        {selectedNode && (
          <>
            {/* Card 1: Identity & Value */}
            <div className={`border rounded-xl p-3 space-y-2.5 ${
              isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
                    <Tag size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-blue-400'} />
                    <span>Node Identifier</span>
                  </span>
                  <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded border uppercase font-bold tracking-wider ${typeBadgeStyles}`}>
                    {nodeType}
                  </span>
                </div>
                <input
                  type="text"
                  data-history-input="true"
                  data-history-role="inspector-node-label"
                  value={selectedNode.label}
                  onChange={e => onUpdateNode(selectedNode.id, { label: e.target.value })}
                  className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono mb-1.5 border focus:outline-none focus:border-[#1D4ED8] ${
                    isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] placeholder:text-[#2D3644]' : 'bg-[var(--bg-main)] border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-slate-500'
                  }`}
                  placeholder="e.g. 1, A, true, Root"
                />
                <div className="flex items-center gap-1 flex-wrap">
                  <span className={`text-[10px] mr-0.5 ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>Presets:</span>
                  <button
                    type="button"
                    onClick={() => onUpdateNode(selectedNode.id, { label: '1' })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-blue-950/40 border-blue-800/40 text-blue-300 hover:bg-blue-900/50'
                    }`}
                  >
                    Int ('1')
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateNode(selectedNode.id, { label: 'A' })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-purple-950/40 border-purple-800/40 text-purple-300 hover:bg-purple-900/50'
                    }`}
                  >
                    Char ('A')
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateNode(selectedNode.id, { label: selectedNode.label === 'true' ? 'false' : 'true' })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-amber-950/40 border-amber-800/40 text-amber-300 hover:bg-amber-900/50'
                    }`}
                  >
                    Bool
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateNode(selectedNode.id, { label: 'Node' })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-emerald-950/40 border-emerald-800/40 text-emerald-300 hover:bg-emerald-900/50'
                    }`}
                  >
                    String
                  </button>
                </div>
              </div>

              {/* Node Weight */}
              <div className={`pt-2 border-t ${isLight ? 'border-[#8E97A4]' : 'border-slate-800/80'}`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
                    <Scale size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-indigo-400'} />
                    <span>Weight / Value</span>
                  </span>
                  {weightType && (
                    <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded border uppercase font-bold tracking-wider ${weightBadgeStyles}`}>
                      {weightType}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  data-history-input="true"
                  data-history-role="inspector-node-weight"
                  value={selectedNode.weight ?? selectedNode.value ?? ''}
                  placeholder="e.g. 10, A, val, true"
                  onChange={e => {
                    const val = e.target.value;
                    const trimmed = val.trim();
                    const num = Number(trimmed);
                    const resolved = trimmed === '' ? undefined : !isNaN(num) ? num : trimmed;
                    onUpdateNode(selectedNode.id, {
                      weight: resolved,
                      value: resolved,
                    });
                  }}
                  className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono mb-1.5 border focus:outline-none focus:border-[#1D4ED8] ${
                    isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] placeholder:text-[#2D3644]' : 'bg-[var(--bg-main)] border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-slate-500'
                  }`}
                />
                <div className="flex items-center gap-1 flex-wrap">
                  <span className={`text-[10px] mr-0.5 ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>Presets:</span>
                  <button
                    type="button"
                    onClick={() => onUpdateNode(selectedNode.id, { weight: 10, value: 10 })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-blue-950/40 border-blue-800/40 text-blue-300 hover:bg-blue-900/50'
                    }`}
                  >
                    Int (10)
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateNode(selectedNode.id, { weight: 'A', value: 'A' })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-purple-950/40 border-purple-800/40 text-purple-300 hover:bg-purple-900/50'
                    }`}
                  >
                    Char ('A')
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateNode(selectedNode.id, { weight: 'val', value: 'val' })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-emerald-950/40 border-emerald-800/40 text-emerald-300 hover:bg-emerald-900/50'
                    }`}
                  >
                    Text
                  </button>
                  {(selectedNode.weight !== undefined || selectedNode.value !== undefined) && (
                    <button
                      type="button"
                      onClick={() => onUpdateNode(selectedNode.id, { weight: undefined, value: undefined })}
                      className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors ${
                        isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#2D3644] hover:text-[#DC2626] hover:bg-[#FEF2F2] hover:border-[#FECACA]' : 'bg-red-950/40 border-red-800/40 text-red-300 hover:bg-red-900/50'
                      }`}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Card 2: Graph Connections & Traversal */}
            <div className={`border rounded-xl p-3 space-y-2.5 ${
              isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
                  <Network size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-cyan-400'} />
                  <span>Connections &amp; Degree</span>
                </span>
                {settings.isDirected ? (
                  <span className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded border ${
                    isLight ? 'text-[#111318] bg-[#C5CBD3] border-[#8E97A4] font-medium' : 'text-slate-400 bg-slate-950 border-slate-800'
                  }`}>
                    In: {nodeConnections.inDegree} | Out: {nodeConnections.outDegree}
                  </span>
                ) : (
                  <span className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded border ${
                    isLight ? 'text-[#111318] bg-[#C5CBD3] border-[#8E97A4] font-medium' : 'text-slate-400 bg-slate-950 border-slate-800'
                  }`}>
                    Deg: {nodeConnections.totalDegree}
                  </span>
                )}
              </div>

              {/* Neighbor Chips */}
              <div className="space-y-1">
                <span className={`text-[10px] block ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>Adjacent Vertices:</span>
                <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                  {nodeConnections.neighbors.length === 0 ? (
                    <span className={`text-[10px] italic py-1 ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>No connected edges (Isolated)</span>
                  ) : (
                    nodeConnections.neighbors.map((n, idx) => (
                      <button
                        type="button"
                        key={`${n.edgeId}-${idx}`}
                        onClick={() => onSelectNode?.(n.id)}
                        className={`px-2 py-0.5 rounded text-[10.5px] border flex items-center gap-1 font-mono transition-colors cursor-pointer ${
                          isLight
                            ? 'bg-[#C5CBD3] border-[#8E97A4] hover:border-[#1D4ED8] text-[#111318]'
                            : 'bg-slate-950 border-slate-800 hover:border-blue-500/60 text-slate-200'
                        }`}
                        title={`Click to trace Node ${n.label}`}
                      >
                        {n.dir === 'outgoing' ? (
                          <ArrowRight size={10} className={isLight ? 'text-[#1D4ED8]' : 'text-blue-400'} />
                        ) : n.dir === 'incoming' ? (
                          <ArrowLeft size={10} className={isLight ? 'text-[#1D4ED8]' : 'text-purple-400'} />
                        ) : (
                          <CircleDot size={9} className={isLight ? 'text-[#1D4ED8]' : 'text-cyan-400'} />
                        )}
                        <span className={`font-semibold ${isLight ? 'text-[#111318]' : 'text-white'}`}>{n.label}</span>
                        {n.weight !== undefined && (
                          <span className={`text-[9px] ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>w:{n.weight}</span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Quick Algorithm Trace */}
              {onRunAlgorithm && (
                <div className={`pt-2 border-t ${isLight ? 'border-[#8E97A4]' : 'border-slate-800/80'}`}>
                  <span className={`text-[10px] block mb-1.5 ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>Launch Traversal from this Node:</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onRunAlgorithm('bfs', selectedNode.id)}
                      className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        isLight
                          ? 'bg-[#9DBDF0] hover:bg-[#8EB2EC] text-[#1D4ED8] border-[#5E8FE0]'
                          : 'bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border-blue-500/30'
                      }`}
                      title="Run BFS traversal starting from this node"
                    >
                      <Play size={11} className={isLight ? 'fill-[#1D4ED8]' : 'fill-blue-300'} />
                      <span>Trace BFS</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRunAlgorithm('dfs', selectedNode.id)}
                      className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        isLight
                          ? 'bg-[#9DBDF0] hover:bg-[#8EB2EC] text-[#1D4ED8] border-[#5E8FE0]'
                          : 'bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border-indigo-500/30'
                      }`}
                      title="Run DFS traversal starting from this node"
                    >
                      <Play size={11} className={isLight ? 'fill-[#1D4ED8]' : 'fill-indigo-300'} />
                      <span>Trace DFS</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Card 3: Color & Hierarchy */}
            <div className={`border rounded-xl p-3 space-y-2.5 ${
              isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
                  <Palette size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-pink-500'} />
                  <span>Node Color</span>
                </span>
                <label className={`flex items-center gap-1.5 cursor-pointer px-1.5 py-0.5 rounded border ${
                  isLight ? 'bg-[#C5CBD3] border-[#8E97A4] hover:border-[#1D4ED8]' : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                }`} title="Pick any custom live color">
                  <input
                    type="color"
                    value={selectedNode.color || '#3b82f6'}
                    onInput={e => onUpdateNode(selectedNode.id, { color: (e.target as HTMLInputElement).value })}
                    onChange={e => onUpdateNode(selectedNode.id, { color: (e.target as HTMLInputElement).value })}
                    className="w-3.5 h-3.5 rounded cursor-pointer border-0 bg-transparent p-0 block"
                  />
                  <span className={`text-[9.5px] font-mono ${isLight ? 'text-[#2D3644]' : 'text-slate-400'}`}>Custom</span>
                </label>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {CP_PALETTE.map(p => {
                  const pair = isLight ? resolveLightNodeStatePair(p.color) : null;
                  return (
                    <button
                      type="button"
                      key={p.color}
                      onClick={() => onUpdateNode(selectedNode.id, { color: p.color })}
                      className={`h-6 rounded-lg transition-transform cursor-pointer ${
                        isLight ? 'border-2' : 'border'
                      } ${
                        selectedNode.color === p.color
                          ? isLight ? 'scale-105 ring-2 ring-[#1D4ED8]' : 'scale-110 border-white ring-2 ring-blue-500/50'
                          : isLight ? 'hover:scale-105' : 'border-slate-800 hover:scale-105'
                      }`}
                      style={{
                        backgroundColor: pair ? pair.fill : p.color,
                        ...(pair ? { borderColor: pair.stroke } : {}),
                      }}
                      title={p.name}
                      aria-label={`Color ${p.name}`}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onSetTreeRoot(selectedNode.id)}
                className={`w-full py-1.5 px-2 border text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 font-medium cursor-pointer ${
                  isLight ? 'bg-[#C5CBD3] hover:bg-[#9DBDF0] hover:border-[#1D4ED8] hover:text-[#1D4ED8] border-[#8E97A4] text-[#111318]' : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-200'
                }`}
              >
                <GitBranch size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-emerald-400'} />
                <span>Set as Tree Root</span>
              </button>
            </div>

            {/* Delete Button */}
            <button
              type="button"
              onClick={() => onDeleteNode(selectedNode.id)}
              className={`w-full py-2 px-3 rounded-xl transition-colors border flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer ${
                isLight ? 'bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]' : 'text-red-400 hover:bg-red-950/40 border-red-500/25'
              }`}
              title="Delete Node (Del)"
            >
              <Trash2 size={14} />
              <span>Delete Node (Del)</span>
            </button>
          </>
        )}

        {/* EDGE PROPERTIES */}
        {selectedEdge && (
          <div className="space-y-3">
            <div className={`border rounded-xl p-3 space-y-2.5 ${
              isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}>
              <span className={`text-[11px] font-semibold block ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>Edge Connection</span>
              <div className={`p-2 rounded-lg border text-xs font-mono flex items-center justify-between ${
                isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-primary)]'
              }`}>
                <strong className={isLight ? 'text-[#1D4ED8]' : 'text-blue-400'}>{selectedEdge.source}</strong>
                <span className={isLight ? 'text-[#2D3644]' : 'text-slate-500'}>{selectedEdge.directed ? '→' : '—'}</span>
                <strong className={isLight ? 'text-[#1D4ED8]' : 'text-blue-400'}>{selectedEdge.target}</strong>
              </div>
              {settings.isDirected && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEdge(selectedEdge.id, {
                      source: selectedEdge.target,
                      target: selectedEdge.source,
                    })
                  }
                  className={`w-full py-1.5 px-2 border text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    isLight ? 'bg-[#C5CBD3] hover:bg-[#9DBDF0] hover:border-[#1D4ED8] hover:text-[#1D4ED8] border-[#8E97A4] text-[#111318] font-medium' : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-200'
                  }`}
                >
                  <ArrowLeftRight size={12} />
                  <span>Reverse Direction</span>
                </button>
              )}
            </div>

            <div className={`border rounded-xl p-3 space-y-2 ${
              isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}>
              <span className={`text-[11px] font-semibold block ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>Edge Weight</span>
              <input
                type="text"
                data-history-input="true"
                data-history-role="inspector-edge-weight"
                value={selectedEdge.weight ?? ''}
                placeholder="e.g. 5, cost, inf"
                onChange={e =>
                  onUpdateEdge(selectedEdge.id, {
                    weight: resolveEdgeWeightInput(e.target.value, true),
                  })
                }
                className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono border focus:outline-none focus:border-[#1D4ED8] ${
                  isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] placeholder:text-[#2D3644]' : 'bg-[var(--bg-main)] border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-slate-500'
                }`}
              />
              <div className="flex items-center gap-1 flex-wrap">
                <span className={`text-[10px] mr-0.5 ${isLight ? 'text-[#2D3644]' : 'text-slate-500'}`}>Quick:</span>
                {[1, 5, 10].map(w => (
                  <button
                    type="button"
                    key={w}
                    onClick={() => onUpdateEdge(selectedEdge.id, { weight: w })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] hover:border-[#1D4ED8] hover:bg-[#9DBDF0] hover:text-[#1D4ED8]' : 'bg-blue-950/40 border-blue-800/40 text-blue-300 hover:bg-blue-900/50'
                    }`}
                  >
                    {w}
                  </button>
                ))}
                {selectedEdge.weight !== undefined && (
                  <button
                    type="button"
                    onClick={() => onUpdateEdge(selectedEdge.id, { weight: undefined })}
                    className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
                      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#2D3644] hover:text-[#DC2626] hover:bg-[#FEF2F2] hover:border-[#FECACA]' : 'bg-red-950/40 border-red-800/40 text-red-300 hover:bg-red-900/50'
                    }`}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className={`border rounded-xl p-3 space-y-2 ${
              isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#111318]' : 'text-slate-300'}`}>
                  <Palette size={12} className={isLight ? 'text-[#1D4ED8]' : 'text-pink-500'} />
                  <span>Edge Color</span>
                </span>
                <label className={`flex items-center gap-1.5 cursor-pointer px-1.5 py-0.5 rounded border ${
                  isLight ? 'bg-[#C5CBD3] border-[#8E97A4] hover:border-[#1D4ED8]' : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                }`} title="Pick any custom live color">
                  <input
                    type="color"
                    value={selectedEdge.color || '#64748b'}
                    onInput={e => onUpdateEdge(selectedEdge.id, { color: (e.target as HTMLInputElement).value })}
                    onChange={e => onUpdateEdge(selectedEdge.id, { color: (e.target as HTMLInputElement).value })}
                    className="w-3.5 h-3.5 rounded cursor-pointer border-0 bg-transparent p-0 block"
                  />
                  <span className={`text-[9.5px] font-mono ${isLight ? 'text-[#2D3644]' : 'text-slate-400'}`}>Custom</span>
                </label>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {CP_PALETTE.map(p => (
                  <button
                    type="button"
                    key={p.color}
                    onClick={() => onUpdateEdge(selectedEdge.id, { color: p.color })}
                    className={`h-6 rounded-lg transition-transform border cursor-pointer ${
                      selectedEdge.color === p.color
                        ? isLight ? 'scale-105 border-[#1D4ED8] ring-2 ring-[#1D4ED8]' : 'scale-110 border-white ring-2 ring-blue-500/50'
                        : isLight ? 'border-[#8E97A4] hover:scale-105' : 'border-slate-800 hover:scale-105'
                    }`}
                    style={{ backgroundColor: isLight ? resolveLightEdgeStroke(p.color) : p.color }}
                    title={p.name}
                    aria-label={`Color ${p.name}`}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDeleteEdge(selectedEdge.id)}
              className={`w-full py-2 px-3 rounded-xl transition-colors border flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer ${
                isLight ? 'bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]' : 'text-red-400 hover:bg-red-950/40 border-red-500/25'
              }`}
              title="Delete Edge (Del)"
            >
              <Trash2 size={14} />
              <span>Delete Edge (Del)</span>
            </button>
          </div>
        )}
        </>
        )}
      </div>
      </aside>
    </>
  );
};
