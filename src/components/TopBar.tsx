import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  MousePointer,
  GitBranch,
  ArrowRight,
  Minus,
  Hash,
  Share2,
  Trash2,
  HelpCircle,
  LayoutGrid,
  Download,
  Sliders,
  PanelBottom,
  PanelRight,
  ChevronDown,
  LassoSelect,
  Sparkles,
  Workflow,
  Columns,
  Circle,
  Check,
  Sun,
  Moon,
  Undo2,
  Redo2,
  Link2,
  PanelLeft,
} from 'lucide-react';
import { GraphSettings, LayoutMode } from '../types/graph';

const LAYOUT_OPTIONS: { id: LayoutMode; label: string; icon: React.ReactNode; desc: string }[] = [
  { id: 'force', label: 'Organic Force', icon: <Sparkles size={13} className="text-blue-400 shrink-0" />, desc: 'Physics simulation' },
  { id: 'tree', label: 'Hierarchical Tree', icon: <GitBranch size={13} className="text-emerald-400 shrink-0" />, desc: 'Rooted tree layers' },
  { id: 'dag', label: 'Topological DAG', icon: <Workflow size={13} className="text-indigo-400 shrink-0" />, desc: 'Dependency hierarchy' },
  { id: 'bipartite', label: 'Bipartite Columns', icon: <Columns size={13} className="text-amber-400 shrink-0" />, desc: 'Two partitioned sets' },
  { id: 'circular', label: 'Circular Ring', icon: <Circle size={13} className="text-purple-400 shrink-0" />, desc: 'Radial chord ring' },
  { id: 'grid', label: 'Grid Lattice', icon: <LayoutGrid size={13} className="text-cyan-400 shrink-0" />, desc: 'Row-column matrix' },
];

interface TopBarProps {
  activeTool: 'select' | 'lasso' | 'node' | 'edge';
  onSelectTool: (tool: 'select' | 'lasso' | 'node' | 'edge') => void;
  settings: GraphSettings;
  onUpdateSettings: (newSettings: Partial<GraphSettings>) => void;
  onApplyLayout: (layout: LayoutMode) => void;
  onClearGraph: () => void;
  onToggleIndexMode: () => void;
  onOpenExportModal: () => void;
  onOpenShareModal?: () => void;
  onOpenShortcutsModal: () => void;
  isInspectorOpen: boolean;
  onToggleInspector: () => void;
  tracerPosition?: 'right' | 'bottom';
  onToggleTracerPosition?: () => void;
  onGoHome?: () => void;
  onOpenDownloadModal?: () => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  isLeftPanelCollapsed?: boolean;
  onToggleLeftPanel?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTool,
  onSelectTool,
  settings,
  onUpdateSettings,
  onApplyLayout,
  onClearGraph,
  onToggleIndexMode,
  onOpenExportModal,
  onOpenShareModal,
  onOpenShortcutsModal,
  isInspectorOpen,
  onToggleInspector,
  tracerPosition = 'right',
  onToggleTracerPosition,
  onGoHome,
  onOpenDownloadModal,
  theme = 'dark',
  onToggleTheme,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  isLeftPanelCollapsed = false,
  onToggleLeftPanel,
}) => {
  const isLight = theme === 'light';
  const [isLayoutDropdownOpen, setIsLayoutDropdownOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{ top?: number; bottom?: number; left: number; maxHeight: number } | null>(null);
  const triggerButtonRef = useRef<HTMLButtonElement>(null);
  const dropdownMenuRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  const updateDropdownPos = useCallback(() => {
    if (triggerButtonRef.current) {
      const rect = triggerButtonRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.visualViewport?.height || window.innerHeight;
      const menuWidth = Math.min(224, vw - 16);
      const estMenuHeight = 290;
      let left = rect.left;
      if (left + menuWidth > vw - 8) {
        left = vw - menuWidth - 8;
      }
      if (left < 8) left = 8;

      const spaceBelow = vh - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      if (spaceBelow < estMenuHeight && spaceAbove > spaceBelow) {
        setDropdownPos({
          bottom: vh - rect.top + 6,
          left,
          maxHeight: Math.max(160, spaceAbove),
        });
      } else {
        setDropdownPos({
          top: rect.bottom + 6,
          left,
          maxHeight: Math.max(180, spaceBelow),
        });
      }
    }
  }, []);

  const toggleDropdown = () => {
    if (!isLayoutDropdownOpen) {
      updateDropdownPos();
      setIsLayoutDropdownOpen(true);
    } else {
      setIsLayoutDropdownOpen(false);
    }
  };

  useEffect(() => {
    if (!isLayoutDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerButtonRef.current &&
        !triggerButtonRef.current.contains(target) &&
        dropdownMenuRef.current &&
        !dropdownMenuRef.current.contains(target)
      ) {
        setIsLayoutDropdownOpen(false);
      }
    };
    const handleResize = () => {
      setIsLayoutDropdownOpen(false);
    };
    const handleScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (target && dropdownMenuRef.current && dropdownMenuRef.current.contains(target)) {
        return;
      }
      if (target && headerRef.current && headerRef.current.contains(target)) {
        updateDropdownPos();
        return;
      }
      setIsLayoutDropdownOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsLayoutDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [isLayoutDropdownOpen, updateDropdownPos]);

  // Fallback roving tabindex + ArrowLeft/ArrowRight navigation when native focusgroup is unsupported
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar) return;
    if (typeof HTMLElement !== 'undefined' && 'focusGroup' in HTMLElement.prototype) return;

    const getVisibleControls = () =>
      Array.from(bar.querySelectorAll<HTMLButtonElement>('button')).filter(
        el => el.offsetParent !== null && !el.disabled
      );

    const syncInitialTabStops = () => {
      const items = getVisibleControls();
      const hasZero = items.some(el => el.tabIndex === 0 && items.indexOf(el) > 0);
      if (!hasZero && items.length > 0) {
        items.forEach((b, i) => {
          b.tabIndex = i === 0 ? 0 : -1;
        });
      }
    };
    syncInitialTabStops();

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      const items = getVisibleControls();
      if (target instanceof HTMLButtonElement && items.includes(target)) {
        items.forEach(b => {
          b.tabIndex = b === target ? 0 : -1;
        });
      }
    };

    const handleToolbarKeyDown = (e: KeyboardEvent) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      const items = getVisibleControls();
      if (items.length === 0) return;
      const currentIdx = items.indexOf(document.activeElement as HTMLButtonElement);
      if (currentIdx === -1) return;

      const rtl = getComputedStyle(bar).direction === 'rtl';
      const step = rtl ? -1 : 1;
      let nextIdx = currentIdx;
      if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = items.length - 1;
      else if (e.key === 'ArrowRight') nextIdx = (currentIdx + step + items.length) % items.length;
      else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - step + items.length) % items.length;

      e.preventDefault();
      items[nextIdx].focus();
    };

    bar.addEventListener('focusin', handleFocusIn);
    bar.addEventListener('keydown', handleToolbarKeyDown);
    return () => {
      bar.removeEventListener('focusin', handleFocusIn);
      bar.removeEventListener('keydown', handleToolbarKeyDown);
    };
  }, [isLeftPanelCollapsed, isInspectorOpen, onToggleLeftPanel, onToggleTracerPosition, onOpenShareModal, onToggleTheme]);

  const activeLayout = LAYOUT_OPTIONS.find(l => l.id === settings.layout) || LAYOUT_OPTIONS[0];
  return (
    <header
      ref={headerRef}
      className={`min-h-13 border-b safe-x safe-top flex items-center justify-between z-30 select-none shrink-0 gap-2 relative transition-colors overflow-x-auto no-scrollbar scroll-smooth ${
        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-black border-neutral-800 text-white'
      }`}
    >
      <h1 className="sr-only">Graph Editor — Online Node &amp; Edge Graph Visualizer</h1>

      {/* Brand anchor + Primary Workspace Toolbar */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {onToggleLeftPanel && (
          <button
            type="button"
            onClick={onToggleLeftPanel}
            aria-label="Toggle editor and algorithm panel"
            aria-expanded={!isLeftPanelCollapsed}
            className={`sm:hidden flex items-center justify-center min-h-8 min-w-8 rounded-lg border transition-colors cursor-pointer toolbar-focus toolbar-hit shrink-0 ${
              !isLeftPanelCollapsed
                ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                : isLight
                ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
            }`}
            title={!isLeftPanelCollapsed ? 'Close Editor Panel' : 'Open Editor & Algorithms'}
          >
            <PanelLeft size={15} aria-hidden="true" />
          </button>
        )}

        {/* Brand (real semantic anchor for mobile & desktop crawlers + SPA handler) */}
        <a
          href="./about.html"
          onClick={e => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              onGoHome?.();
            }
          }}
          className={`flex items-center gap-2 min-h-8 toolbar-focus rounded-lg shrink-0 ${onGoHome ? 'cursor-pointer hover:opacity-85 transition-opacity' : ''}`}
          title={onGoHome ? 'About CP Graph & Desktop Downloads' : 'CP Graph Editor'}
        >
          <span className="sr-only">About CP Graph Visualizer &amp; Editor</span>
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
            <Share2 size={15} aria-hidden="true" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`font-bold text-sm tracking-tight font-sans hidden sm:inline leading-none ${isLight ? 'text-slate-900' : 'text-white'}`}>CP Graph</span>
            <span className="text-[9.5px] leading-none bg-blue-500/10 text-blue-500 border border-blue-500/20 font-mono font-medium px-1.5 py-1 rounded hidden xs:inline">
              PRO
            </span>
          </div>
        </a>

        <span
          role="separator"
          aria-orientation="vertical"
          className={`w-[1px] h-5 shrink-0 hidden sm:block ${isLight ? 'bg-slate-200' : 'bg-neutral-800'}`}
        />
      </div>

      {/* Unified Horizontal Toolbar: every standalone button & segmented group shares uniform 32px (min-h-8) height */}
      <div
        ref={toolbarRef}
        role="toolbar"
        {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
        aria-label="Graph editor toolbar"
        className="flex-1 flex items-center justify-between gap-2 min-w-max"
      >
        {/* Left Tools & History */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Canvas Tool Segmented Pill (Move, Lasso) */}
          <div
            role="group"
            aria-label="Canvas pointer mode"
            className={`min-h-8 p-[3px] flex items-center gap-0.5 rounded-lg border transition-colors shrink-0 ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-neutral-900 border-neutral-800'
            }`}
          >
            <button
              type="button"
              aria-pressed={activeTool === 'select'}
              aria-label="Move tool"
              onClick={() => onSelectTool('select')}
              className={`min-h-[24px] flex items-center justify-center gap-1.5 px-2 sm:px-2.5 rounded-[5px] text-xs leading-none font-medium transition-all cursor-pointer toolbar-focus ${
                activeTool === 'select'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/80'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
              }`}
              title="Move & Drag Nodes (V)"
            >
              <MousePointer size={13} aria-hidden="true" />
              <span className="hidden md:inline">Move</span>
            </button>

            <button
              type="button"
              aria-pressed={activeTool === 'lasso'}
              aria-label="Lasso selection tool"
              onClick={() => onSelectTool('lasso')}
              className={`min-h-[24px] flex items-center justify-center gap-1.5 px-2 sm:px-2.5 rounded-[5px] text-xs leading-none font-medium transition-all cursor-pointer toolbar-focus ${
                activeTool === 'lasso'
                  ? 'bg-blue-600 text-white shadow-sm font-semibold'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/80'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
              }`}
              title="Lasso Select Nodes & Edges (L or Shift+Drag)"
            >
              <LassoSelect size={13} aria-hidden="true" />
              <span className="hidden md:inline">Lasso</span>
            </button>
          </div>

          {/* Undo & Redo History Controls */}
          <div
            role="group"
            aria-label="History controls"
            className={`min-h-8 p-[3px] flex items-center gap-0.5 rounded-lg border transition-colors shrink-0 ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-neutral-900 border-neutral-800'
            }`}
          >
            <button
              type="button"
              onClick={() => canUndo && onUndo?.()}
              aria-disabled={!canUndo}
              className={`min-h-[24px] min-w-[26px] flex items-center justify-center rounded-[5px] text-xs font-medium transition-all toolbar-focus toolbar-hit ${
                !canUndo
                  ? isLight
                    ? 'text-slate-400 cursor-not-allowed opacity-45'
                    : 'text-neutral-600 cursor-not-allowed opacity-45'
                  : isLight
                  ? 'text-slate-700 hover:text-slate-900 hover:bg-slate-200 cursor-pointer active:scale-95'
                  : 'text-neutral-300 hover:text-white hover:bg-neutral-800 cursor-pointer active:scale-95'
              }`}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <Undo2 size={14} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => canRedo && onRedo?.()}
              aria-disabled={!canRedo}
              className={`min-h-[24px] min-w-[26px] flex items-center justify-center rounded-[5px] text-xs font-medium transition-all toolbar-focus toolbar-hit ${
                !canRedo
                  ? isLight
                    ? 'text-slate-400 cursor-not-allowed opacity-45'
                    : 'text-neutral-600 cursor-not-allowed opacity-45'
                  : isLight
                  ? 'text-slate-700 hover:text-slate-900 hover:bg-slate-200 cursor-pointer active:scale-95'
                  : 'text-neutral-300 hover:text-white hover:bg-neutral-800 cursor-pointer active:scale-95'
              }`}
              title="Redo (Ctrl+Y or Ctrl+Shift+Z)"
              aria-label="Redo"
            >
              <Redo2 size={14} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right: CP Configuration Toggles, Theme Switcher & Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div role="group" aria-label="Graph configuration" className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* 1-indexed vs 0-indexed toggle */}
            <button
              type="button"
              aria-pressed={settings.isZeroIndexed}
              onClick={onToggleIndexMode}
              className={`min-h-8 flex items-center justify-center gap-1.5 px-2.5 rounded-lg text-xs leading-none font-mono font-medium transition-colors border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                settings.isZeroIndexed
                  ? isLight
                    ? 'bg-purple-100 border-purple-300 text-purple-800 font-bold'
                    : 'bg-purple-950/40 border-purple-500/40 text-purple-300'
                  : isLight
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-800 font-bold'
                  : 'bg-indigo-950/40 border-indigo-500/40 text-indigo-300'
              }`}
              title="Toggle 0-indexed / 1-indexed"
            >
              <Hash size={12} aria-hidden="true" />
              <span className="hidden sm:inline">{settings.isZeroIndexed ? '0-based' : '1-based'}</span>
              <span className="sm:hidden">{settings.isZeroIndexed ? '0b' : '1b'}</span>
            </button>

            {/* Directed vs Undirected toggle */}
            <button
              type="button"
              aria-pressed={settings.isDirected}
              onClick={() => onUpdateSettings({ isDirected: !settings.isDirected })}
              className={`min-h-8 flex items-center justify-center gap-1.5 px-2.5 rounded-lg text-xs leading-none font-medium transition-colors border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                settings.isDirected
                  ? isLight
                    ? 'bg-amber-100 border-amber-300 text-amber-800 font-bold'
                    : 'bg-amber-950/40 border-amber-500/40 text-amber-300'
                  : isLight
                  ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                  : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
              }`}
              title="Toggle Directed / Undirected (D)"
            >
              {settings.isDirected ? <ArrowRight size={12} aria-hidden="true" /> : <Minus size={12} aria-hidden="true" />}
              <span className="hidden xl:inline">{settings.isDirected ? 'Directed' : 'Undirected'}</span>
              <span className="xl:hidden">{settings.isDirected ? 'Dir' : 'Undir'}</span>
            </button>

            {/* Weighted vs Unweighted toggle */}
            <button
              type="button"
              aria-pressed={settings.isWeighted}
              onClick={() => onUpdateSettings({ isWeighted: !settings.isWeighted })}
              className={`min-h-8 flex items-center justify-center gap-1.5 px-2.5 rounded-lg text-xs leading-none font-medium transition-colors border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                settings.isWeighted
                  ? isLight
                    ? 'bg-emerald-100 border-emerald-300 text-emerald-800 font-bold'
                    : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                  : isLight
                  ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                  : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
              }`}
              title="Toggle Edge Weights (W)"
            >
              <span className="font-mono text-xs font-bold leading-none" aria-hidden="true">W</span>
              <span className="hidden xl:inline">{settings.isWeighted ? 'Weighted' : 'Unweighted'}</span>
              <span className="xl:hidden">{settings.isWeighted ? 'W' : 'Unw'}</span>
            </button>

            {/* Custom Sleek Layout Dropdown Popover */}
            <div className="relative flex items-center">
              <button
                ref={triggerButtonRef}
                type="button"
                onClick={toggleDropdown}
                aria-expanded={isLayoutDropdownOpen}
                className={`min-h-8 flex items-center justify-center gap-1.5 text-xs leading-none font-medium rounded-lg border px-2.5 transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200 hover:border-slate-300'
                    : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border-neutral-800 hover:border-neutral-700'
                }`}
                title="Auto-organize graph layout"
              >
                <span aria-hidden="true" className="flex items-center">{activeLayout.icon}</span>
                <span className="max-w-[78px] sm:max-w-[100px] xl:max-w-none truncate">{activeLayout.label}</span>
                <ChevronDown
                  size={11}
                  aria-hidden="true"
                  className={`transition-transform shrink-0 ${isLayoutDropdownOpen ? 'rotate-180 text-blue-500' : isLight ? 'text-slate-500' : 'text-neutral-400'}`}
                />
              </button>

              {isLayoutDropdownOpen && dropdownPos && createPortal(
                <div
                  ref={dropdownMenuRef}
                  style={{
                    position: 'fixed',
                    ...(dropdownPos.top !== undefined ? { top: `${dropdownPos.top}px` } : {}),
                    ...(dropdownPos.bottom !== undefined ? { bottom: `${dropdownPos.bottom}px` } : {}),
                    left: `${dropdownPos.left}px`,
                    width: 'min(224px, calc(100vw - 16px))',
                    maxHeight: `${dropdownPos.maxHeight}px`,
                    zIndex: 9999,
                  }}
                  className={`backdrop-blur-xl border rounded-xl shadow-2xl p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 pointer-events-auto overflow-y-auto overscroll-contain ${
                    isLight ? 'bg-white/95 border-slate-200 text-slate-900' : 'bg-neutral-950/95 border-neutral-800 text-white'
                  }`}
                >
                  <div className={`px-2 py-1 text-[10px] font-semibold uppercase tracking-wider border-b mb-1 flex items-center justify-between ${
                    isLight ? 'text-slate-500 border-slate-100' : 'text-neutral-400 border-neutral-800/80'
                  }`}>
                    <span>Graph Layouts</span>
                    <span className={`text-[9px] font-normal ${isLight ? 'text-slate-600' : 'text-neutral-400'}`}>Auto-arrange</span>
                  </div>
                  {LAYOUT_OPTIONS.map(opt => {
                    const isSelected = settings.layout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onApplyLayout(opt.id);
                          setIsLayoutDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? isLight
                              ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-200'
                              : 'bg-blue-600/20 text-blue-300 font-semibold border border-blue-500/30'
                            : isLight
                            ? 'text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                            : 'text-neutral-300 hover:text-white hover:bg-neutral-900 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {opt.icon}
                          <div className="text-left">
                            <div className="leading-tight">{opt.label}</div>
                            <div className={`text-[9.5px] ${isLight ? 'text-slate-600' : 'text-neutral-400'}`}>{opt.desc}</div>
                          </div>
                        </div>
                        {isSelected && <Check size={13} className="text-blue-500 shrink-0 ml-1" />}
                      </button>
                    );
                  })}
                </div>,
                document.body
              )}
            </div>

            {/* Theme Switcher: Dark Black & Clean White */}
            {onToggleTheme && (
              <button
                type="button"
                aria-pressed={isLight}
                onClick={onToggleTheme}
                aria-label={isLight ? 'Dark Black theme' : 'Clean White theme'}
                className={`min-h-8 min-w-8 flex items-center justify-center gap-1.5 px-2 sm:px-2.5 rounded-lg text-xs leading-none font-medium transition-all border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800 shadow-2xs'
                    : 'bg-neutral-900 hover:bg-neutral-800 border-neutral-800 text-neutral-200 shadow-2xs'
                }`}
                title={isLight ? 'Switch to Dark Black Theme' : 'Switch to Clean White Theme'}
              >
                {isLight ? (
                  <>
                    <Moon size={13} className="text-indigo-600 shrink-0" aria-hidden="true" />
                    <span className="hidden xl:inline font-medium">Dark Black</span>
                  </>
                ) : (
                  <>
                    <Sun size={13} className="text-amber-400 shrink-0" aria-hidden="true" />
                    <span className="hidden xl:inline font-medium">Clean White</span>
                  </>
                )}
              </button>
            )}
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className={`w-[1px] h-5 shrink-0 hidden sm:block ${isLight ? 'bg-slate-200' : 'bg-neutral-800'}`}
          />

          <div role="group" aria-label="Share, export, and inspector controls" className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Share Link Button */}
            {onOpenShareModal && (
              <button
                type="button"
                onClick={onOpenShareModal}
                aria-label="Share graph link"
                className={`min-h-8 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 rounded-lg text-xs leading-none font-medium transition-all border shadow-xs cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                  isLight
                    ? 'bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700'
                    : 'bg-blue-950/40 hover:bg-blue-900/50 border-blue-500/30 text-blue-300'
                }`}
                title="Share Graph via Compressed URL Link"
              >
                <Link2 size={13} aria-hidden="true" />
                <span className="hidden sm:inline">Share</span>
              </button>
            )}

            {/* Export & Actions */}
            <button
              type="button"
              onClick={onOpenExportModal}
              aria-label="Export graph and code"
              className="min-h-8 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 bg-blue-600 hover:bg-blue-500 border border-blue-500/70 text-white text-xs leading-none font-medium rounded-lg shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0 toolbar-focus"
              title="Export C++, Python, Text, Image"
            >
              <Download size={13} aria-hidden="true" />
              <span className="hidden sm:inline">Export</span>
            </button>

            <button
              type="button"
              onClick={onClearGraph}
              className={`min-h-8 min-w-8 flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 toolbar-focus toolbar-hit ${
                isLight
                  ? 'border-slate-200 bg-slate-50 text-slate-600 hover:text-red-700 hover:bg-red-50 hover:border-red-200'
                  : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-red-400 hover:bg-red-950/30 hover:border-red-500/30'
              }`}
              title="Clear Graph"
              aria-label="Clear Graph"
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>

            <div
              role="group"
              aria-label="Tracer panel controls"
              className={`min-h-8 p-[3px] flex items-center gap-0.5 rounded-lg border shrink-0 ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-neutral-900 border-neutral-800'
              }`}
            >
              <button
                type="button"
                aria-pressed={isInspectorOpen}
                onClick={onToggleInspector}
                className={`min-h-[24px] min-w-[26px] flex items-center justify-center rounded-[5px] border transition-colors cursor-pointer toolbar-focus ${
                  isInspectorOpen
                    ? isLight
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-blue-600/20 text-blue-400 border-blue-500/30'
                    : isLight
                    ? 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                    : 'border-transparent text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800'
                }`}
                title={`Toggle Node Tracer (${tracerPosition === 'bottom' ? 'Bottom Dock' : 'Side Dock'})`}
                aria-label="Toggle Node Tracer"
              >
                <Sliders size={14} aria-hidden="true" />
              </button>
              {onToggleTracerPosition && (
                <button
                  type="button"
                  onClick={onToggleTracerPosition}
                  className={`min-h-[24px] min-w-[26px] flex items-center justify-center rounded-[5px] border border-transparent transition-colors cursor-pointer toolbar-focus ${
                    isLight ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200' : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800'
                  }`}
                  title={`Switch Tracer to ${tracerPosition === 'bottom' ? 'Side Dock' : 'Bottom Dock'}`}
                  aria-label="Switch Tracer Position"
                >
                  {tracerPosition === 'bottom' ? (
                    <PanelBottom size={14} className="text-blue-500" aria-hidden="true" />
                  ) : (
                    <PanelRight size={14} className="text-blue-500" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenShortcutsModal}
              className={`min-h-8 min-w-8 flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 toolbar-focus toolbar-hit ${
                isLight
                  ? 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800'
              }`}
              title="Keyboard & Mouse Shortcuts"
              aria-label="Keyboard and touch shortcuts"
            >
              <HelpCircle size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
