import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import {
  MousePointer,
  GitBranch,
  ArrowRight,
  Minus,
  Hash,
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
  Pencil,
  Compass,
} from 'lucide-react';
import { CanvasTool, GraphSettings, LayoutMode, ThemeMode } from '../types/graph';
import { BrandMark } from './BrandLogo';
import { attachToolbarRovingFocusFallback } from '../utils/toolbarRovingFocus';

const LaserPointerIcon: React.FC<{ size?: number }> = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 19 14.5 9.5" />
    <circle cx="17.5" cy="6.5" r="2.2" fill="currentColor" />
    <path d="M17.5 1.5v1.6M22.5 6.5h-1.6M21 3l-1.1 1.1M14 3l1.1 1.1M21 10l-1.1-1.1" />
  </svg>
);

const LAYOUT_OPTIONS: { id: LayoutMode; label: string; iconClass: string; lightIconClass: string; Icon: React.ComponentType<{ size?: number; className?: string }>; desc: string }[] = [
  { id: 'force', label: 'Organic Force', Icon: Sparkles, iconClass: 'text-blue-400', lightIconClass: 'text-[#2D3644]', desc: 'Physics simulation' },
  { id: 'tree', label: 'Hierarchical Tree', Icon: GitBranch, iconClass: 'text-emerald-400', lightIconClass: 'text-[#2D3644]', desc: 'Rooted tree layers' },
  { id: 'dag', label: 'Topological DAG', Icon: Workflow, iconClass: 'text-indigo-400', lightIconClass: 'text-[#2D3644]', desc: 'Dependency hierarchy' },
  { id: 'bipartite', label: 'Bipartite Columns', Icon: Columns, iconClass: 'text-amber-400', lightIconClass: 'text-[#2D3644]', desc: 'Two partitioned sets' },
  { id: 'circular', label: 'Circular Ring', Icon: Circle, iconClass: 'text-purple-400', lightIconClass: 'text-[#2D3644]', desc: 'Radial chord ring' },
  { id: 'grid', label: 'Grid Lattice', Icon: LayoutGrid, iconClass: 'text-cyan-400', lightIconClass: 'text-[#2D3644]', desc: 'Row-column matrix' },
];

interface TopBarProps {
  activeTool: CanvasTool;
  onSelectTool: (tool: CanvasTool) => void;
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
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  isLeftPanelCollapsed?: boolean;
  onToggleLeftPanel?: () => void;
  onStartTour?: () => void;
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
  onStartTour,
}) => {
  const isLight = theme === 'light';
  const layoutUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const layoutTriggerId = `layout-trigger-${layoutUid}`;
  const layoutMenuId = `layout-menu-${layoutUid}`;
  const [isLayoutDropdownOpen, setIsLayoutDropdownOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{ top?: number; bottom?: number; left: number; maxHeight: number } | null>(null);
  const [scrollCue, setScrollCue] = useState<{ left: boolean; right: boolean }>({ left: false, right: false });
  const triggerButtonRef = useRef<HTMLButtonElement>(null);
  const dropdownMenuRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const focusFirstMenuItemRef = useRef(false);

  const updateScrollCue = useCallback(() => {
    const el = headerRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setScrollCue(prev => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);

  useEffect(() => {
    updateScrollCue();
    const el = headerRef.current;
    if (!el) return;
    el.addEventListener('scroll', updateScrollCue, { passive: true });
    window.addEventListener('resize', updateScrollCue);
    return () => {
      el.removeEventListener('scroll', updateScrollCue);
      window.removeEventListener('resize', updateScrollCue);
    };
  }, [updateScrollCue]);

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
      focusFirstMenuItemRef.current = false;
      setIsLayoutDropdownOpen(false);
    }
  };

  useEffect(() => {
    if (!isLayoutDropdownOpen) return;
    const menuEl = dropdownMenuRef.current;

    if (focusFirstMenuItemRef.current && menuEl) {
      focusFirstMenuItemRef.current = false;
      const firstBtn = menuEl.querySelector<HTMLButtonElement>('button');
      firstBtn?.focus();
    }

    const supportsNativeFocusGroup =
      typeof HTMLElement !== 'undefined' && 'focusGroup' in HTMLElement.prototype;
    if (menuEl && !supportsNativeFocusGroup) {
      menuEl.setAttribute('role', 'menu');
    }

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
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setIsLayoutDropdownOpen(false);
        triggerButtonRef.current?.focus();
        return;
      }
      if (e.key === 'Tab') {
        setIsLayoutDropdownOpen(false);
        return;
      }
      if (!supportsNativeFocusGroup && menuEl && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
        const items = Array.from(menuEl.querySelectorAll<HTMLButtonElement>('button'));
        if (items.length === 0) return;
        const curr = items.indexOf(document.activeElement as HTMLButtonElement);
        let next = 0;
        if (e.key === 'End') next = items.length - 1;
        else if (e.key === 'ArrowDown') next = curr >= 0 ? (curr + 1) % items.length : 0;
        else if (e.key === 'ArrowUp') next = curr >= 0 ? (curr - 1 + items.length) % items.length : items.length - 1;
        e.preventDefault();
        e.stopPropagation();
        items[next]?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      if (menuEl && !supportsNativeFocusGroup) {
        menuEl.removeAttribute('role');
      }
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [isLayoutDropdownOpen, updateDropdownPos]);

  // Fallback roving tabindex + ArrowLeft/ArrowRight navigation when native focusgroup is unsupported
  useEffect(() => {
    return attachToolbarRovingFocusFallback(toolbarRef.current);
  }, [isLeftPanelCollapsed, isInspectorOpen, activeTool, onToggleLeftPanel, onToggleTracerPosition, onOpenShareModal, onToggleTheme]);

  const activeLayout = LAYOUT_OPTIONS.find(l => l.id === settings.layout) || LAYOUT_OPTIONS[0];
  return (
    <div className="relative shrink-0 z-30">
    <header
      ref={headerRef}
      className={`min-h-13 border-b safe-x safe-top flex items-center justify-between select-none shrink-0 gap-1.5 sm:gap-2 relative transition-colors overflow-x-auto no-scrollbar scroll-smooth ${
        isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)]'
      }`}
    >
      <h1 className="sr-only">Graph Editor — Online Node &amp; Edge Graph Visualizer</h1>

      {/* Brand anchor + Primary Workspace Toolbar */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {onToggleLeftPanel && (
          <button
            type="button"
            onClick={onToggleLeftPanel}
            aria-label="Toggle editor and algorithm panel"
            aria-expanded={!isLeftPanelCollapsed}
            className={`sm:hidden flex items-center justify-center min-h-8 min-w-8 rounded-lg border transition-colors cursor-pointer toolbar-focus toolbar-hit shrink-0 ${
              !isLeftPanelCollapsed
                ? isLight
                  ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8]'
                  : 'bg-blue-600 text-white border-blue-500 shadow-xs'
                : isLight
                ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318] hover:bg-[#9DA5B1]'
                : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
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
          className={`flex items-center gap-1.5 sm:gap-2 min-h-8 toolbar-focus rounded-lg shrink-0 ${onGoHome ? 'cursor-pointer hover:opacity-85 transition-opacity' : ''}`}
          title={onGoHome ? 'About CP Graph & Desktop Downloads' : 'CP Graph Editor'}
        >
          <span className="sr-only">About CP Graph Visualizer &amp; Editor</span>
          <BrandMark size={32} className={`${isLight ? '' : 'shadow-md shadow-black/25'} rounded-lg`} />
          <div className="flex items-center gap-1.5">
            <span className={`font-bold text-sm tracking-tight font-sans hidden sm:inline leading-none ${isLight ? 'text-[#111318]' : 'text-[var(--text-primary)]'}`}>CP Graph</span>
            <span className={`text-[9.5px] leading-none border font-mono font-medium px-1.5 py-1 rounded hidden md:inline ${
              isLight
                ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#5E8FE0]'
                : 'bg-[var(--accent-soft-bg)] text-[var(--color-accent-strong)] border-[var(--color-accent)]/35'
            }`}>
              PRO
            </span>
          </div>
        </a>

        <span
          role="separator"
          aria-orientation="vertical"
          className={`w-[1px] h-5 shrink-0 hidden sm:block ${isLight ? 'bg-[#9DA5B1]' : 'bg-[var(--border-color)]'}`}
        />
      </div>

      {/* Unified Horizontal Toolbar: every standalone button & segmented group shares uniform 32px (min-h-8) height */}
      <div
        ref={toolbarRef}
        role="toolbar"
        {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
        aria-label="Graph editor toolbar"
        className="flex-1 flex items-center justify-between gap-1.5 sm:gap-2 min-w-max"
      >
        {/* Left Tools & History */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Canvas Tool Segmented Pill (Move, Lasso, Pen, Laser) */}
          <div
            data-tour="tools-cluster"
            role="group"
            aria-label="Canvas pointer mode"
            className={`min-h-8 p-[3px] flex items-center gap-0.5 rounded-lg border transition-colors shrink-0 ${
              isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}
          >
            <button
              type="button"
              aria-pressed={activeTool === 'select'}
              aria-label="Move tool"
              onClick={() => onSelectTool('select')}
              className={`min-h-[24px] flex items-center justify-center gap-1.5 px-2 sm:px-2.5 rounded-[5px] text-xs leading-none font-medium border transition-all cursor-pointer toolbar-focus ${
                activeTool === 'select'
                  ? isLight
                    ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8] font-semibold'
                    : 'bg-[var(--color-accent)] border-transparent text-[var(--color-accent-ink)] font-semibold shadow-sm'
                  : isLight
                  ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Move & Drag Nodes (V)"
            >
              <MousePointer size={13} aria-hidden="true" />
              <span className="hidden lg:inline">Move</span>
            </button>

            <button
              type="button"
              aria-pressed={activeTool === 'lasso'}
              aria-label="Lasso selection tool"
              onClick={() => onSelectTool('lasso')}
              className={`min-h-[24px] flex items-center justify-center gap-1.5 px-2 sm:px-2.5 rounded-[5px] text-xs leading-none font-medium border transition-all cursor-pointer toolbar-focus ${
                activeTool === 'lasso'
                  ? isLight
                    ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8] font-semibold'
                    : 'bg-[var(--color-accent)] border-transparent text-[var(--color-accent-ink)] shadow-sm font-semibold'
                  : isLight
                  ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Lasso Select Nodes & Edges (L or Shift+Drag)"
            >
              <LassoSelect size={13} aria-hidden="true" />
              <span className="hidden lg:inline">Lasso</span>
            </button>

            <button
              type="button"
              aria-pressed={activeTool === 'pen' || activeTool === 'eraser'}
              aria-label="Pen drawing tool"
              onClick={() => onSelectTool(activeTool === 'pen' || activeTool === 'eraser' ? 'select' : 'pen')}
              className={`min-h-[24px] flex items-center justify-center gap-1.5 px-2 sm:px-2 rounded-[5px] text-xs leading-none font-medium border transition-all cursor-pointer toolbar-focus ${
                activeTool === 'pen' || activeTool === 'eraser'
                  ? isLight
                    ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8] font-semibold'
                    : 'bg-[var(--color-accent)] border-transparent text-[var(--color-accent-ink)] shadow-sm font-semibold'
                  : isLight
                  ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Whiteboard Pen, Highlighter & Eraser (P)"
            >
              <Pencil size={13} aria-hidden="true" />
              <span className="hidden min-[1400px]:inline">Pen</span>
            </button>

            <button
              type="button"
              aria-pressed={activeTool === 'laser'}
              aria-label="Laser pointer tool"
              onClick={() => onSelectTool(activeTool === 'laser' ? 'select' : 'laser')}
              className={`min-h-[24px] flex items-center justify-center gap-1.5 px-2 sm:px-2 rounded-[5px] text-xs leading-none font-medium border transition-all cursor-pointer toolbar-focus ${
                activeTool === 'laser'
                  ? isLight
                    ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8] font-semibold'
                    : 'bg-rose-600 border-transparent text-white shadow-sm font-semibold'
                  : isLight
                  ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Laser Pointer (K) — draws like a pen, vanishes 3s after release"
            >
              <LaserPointerIcon size={13} />
              <span className="hidden min-[1400px]:inline">Laser</span>
            </button>
          </div>

          {/* Undo & Redo History Controls */}
          <div
            role="group"
            aria-label="History controls"
            className={`min-h-8 p-[3px] flex items-center gap-0.5 rounded-lg border transition-colors shrink-0 ${
              isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}
          >
            <button
              type="button"
              onClick={() => canUndo && onUndo?.()}
              aria-disabled={!canUndo}
              className={`min-h-[24px] min-w-[26px] flex items-center justify-center rounded-[5px] text-xs font-medium transition-all toolbar-focus toolbar-hit ${
                !canUndo
                  ? isLight
                    ? 'text-[#2D3644] cursor-not-allowed opacity-50'
                    : 'text-[var(--text-disabled)] cursor-not-allowed opacity-45'
                  : isLight
                  ? 'text-[#111318] hover:bg-[#9DA5B1] cursor-pointer active:scale-95'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer active:scale-95'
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
                    ? 'text-[#2D3644] cursor-not-allowed opacity-50'
                    : 'text-[var(--text-disabled)] cursor-not-allowed opacity-45'
                  : isLight
                  ? 'text-[#111318] hover:bg-[#9DA5B1] cursor-pointer active:scale-95'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer active:scale-95'
              }`}
              title="Redo (Ctrl+Y or Ctrl+Shift+Z)"
              aria-label="Redo"
            >
              <Redo2 size={14} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right: CP Configuration Toggles, Theme Switcher & Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div data-tour="graph-config" role="group" aria-label="Graph configuration" className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* 1-indexed vs 0-indexed toggle */}
            <button
              type="button"
              aria-pressed={settings.isZeroIndexed}
              onClick={onToggleIndexMode}
              className={`min-h-8 flex items-center justify-center gap-1 px-2 sm:px-2.5 rounded-lg text-xs leading-none font-mono font-medium transition-colors border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                settings.isZeroIndexed
                  ? isLight
                    ? 'bg-[#9DBDF0] border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                    : 'bg-purple-950/40 border-purple-500/40 text-purple-300'
                  : isLight
                  ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318] hover:bg-[#9DA5B1]'
                  : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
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
              className={`min-h-8 flex items-center justify-center gap-1 px-2 sm:px-2.5 rounded-lg text-xs leading-none font-medium transition-colors border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                settings.isDirected
                  ? isLight
                    ? 'bg-[#9DBDF0] border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                    : 'bg-[var(--accent-soft-bg)] border-[var(--color-accent)]/55 text-[var(--accent-soft-text)]'
                  : isLight
                  ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318] hover:bg-[#9DA5B1]'
                  : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Toggle Directed / Undirected (D)"
            >
              {settings.isDirected ? <ArrowRight size={12} aria-hidden="true" /> : <Minus size={12} aria-hidden="true" />}
              <span className="hidden 2xl:inline">{settings.isDirected ? 'Directed' : 'Undirected'}</span>
              <span className="2xl:hidden">{settings.isDirected ? 'Dir' : 'Undir'}</span>
            </button>

            {/* Weighted vs Unweighted toggle */}
            <button
              type="button"
              aria-pressed={settings.isWeighted}
              onClick={() => onUpdateSettings({ isWeighted: !settings.isWeighted })}
              className={`min-h-8 flex items-center justify-center gap-1 px-2 sm:px-2.5 rounded-lg text-xs leading-none font-medium transition-colors border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                settings.isWeighted
                  ? isLight
                    ? 'bg-[#9DBDF0] border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                    : 'bg-[var(--badge-ok-bg)] border-[var(--badge-ok-border)] text-[var(--badge-ok-text)]'
                  : isLight
                  ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318] hover:bg-[#9DA5B1]'
                  : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Toggle Edge Weights (W)"
            >
              <span className="font-mono text-xs font-bold leading-none" aria-hidden="true">W</span>
              <span className="hidden 2xl:inline">{settings.isWeighted ? 'Weighted' : 'Unweighted'}</span>
              <span className="2xl:hidden">{settings.isWeighted ? 'W' : 'Unw'}</span>
            </button>

            {/* Custom Sleek Layout Dropdown Popover */}
            <div className="relative flex items-center">
              <button
                ref={triggerButtonRef}
                id={layoutTriggerId}
                type="button"
                onClick={toggleDropdown}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    focusFirstMenuItemRef.current = true;
                    if (!isLayoutDropdownOpen) {
                      updateDropdownPos();
                      setIsLayoutDropdownOpen(true);
                    } else {
                      dropdownMenuRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
                    }
                  }
                }}
                aria-haspopup="menu"
                aria-expanded={isLayoutDropdownOpen}
                aria-controls={isLayoutDropdownOpen ? layoutMenuId : undefined}
                className={`min-h-8 flex items-center justify-center gap-1 text-xs leading-none font-medium rounded-lg border px-2 sm:px-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                  isLight
                    ? 'bg-[#AAB1BC] hover:bg-[#9DA5B1] text-[#111318] border-[#8E97A4]'
                    : 'bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border-[var(--border-color)] hover:border-[var(--text-disabled)] shadow-sm'
                }`}
                title="Auto-organize graph layout"
              >
                <span aria-hidden="true" className="flex items-center">
                  <activeLayout.Icon size={13} className={`${isLight ? activeLayout.lightIconClass : activeLayout.iconClass} shrink-0`} />
                </span>
                <span className="max-w-[70px] sm:max-w-[88px] 2xl:max-w-none truncate">{activeLayout.label}</span>
                <ChevronDown
                  size={11}
                  aria-hidden="true"
                  className={`transition-transform shrink-0 ${isLayoutDropdownOpen ? (isLight ? 'rotate-180 text-[#1D4ED8]' : 'rotate-180 text-[var(--color-accent)]') : isLight ? 'text-[#2D3644]' : 'text-[var(--text-muted)]'}`}
                />
              </button>

              {isLayoutDropdownOpen && dropdownPos && createPortal(
                <div
                  ref={dropdownMenuRef}
                  id={layoutMenuId}
                  aria-labelledby={layoutTriggerId}
                  {...({ focusgroup: 'menu nomemory' } as Record<string, string>)}
                  style={{
                    position: 'fixed',
                    ...(dropdownPos.top !== undefined ? { top: `${dropdownPos.top}px` } : {}),
                    ...(dropdownPos.bottom !== undefined ? { bottom: `${dropdownPos.bottom}px` } : {}),
                    left: `${dropdownPos.left}px`,
                    width: 'min(224px, calc(100vw - 16px))',
                    maxHeight: `${dropdownPos.maxHeight}px`,
                    zIndex: 9999,
                  }}
                  className={`backdrop-blur-xl border rounded-xl p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 pointer-events-auto overflow-y-auto overscroll-contain ${
                    isLight
                      ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.06)]'
                      : 'bg-[var(--bg-surface)]/98 border-[var(--border-color)] text-[var(--text-primary)] shadow-2xl'
                  }`}
                >
                  <div className={`px-2 py-1 text-[10px] font-semibold uppercase tracking-wider border-b mb-1 flex items-center justify-between ${
                    isLight ? 'text-[#2D3644] border-[#8E97A4]' : 'text-[var(--color-accent)] border-[var(--border-subtle)]'
                  }`}>
                    <span>Graph Layouts</span>
                    <span className={`text-[9px] font-normal ${isLight ? 'text-[#2D3644]' : 'text-[var(--text-muted)]'}`}>Auto-arrange</span>
                  </div>
                  <div role="group" aria-label="Graph layout options" className="space-y-0.5">
                    {LAYOUT_OPTIONS.map(opt => {
                      const isSelected = settings.layout === opt.id;
                      const OptIcon = opt.Icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={isSelected}
                          onClick={() => {
                            onApplyLayout(opt.id);
                            setIsLayoutDropdownOpen(false);
                            triggerButtonRef.current?.focus();
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer toolbar-focus ${
                            isSelected
                              ? isLight
                                ? 'bg-[#9DBDF0] text-[#1D4ED8] font-semibold border border-[#1D4ED8]'
                                : 'bg-[var(--accent-soft-bg)] text-[var(--accent-soft-text)] font-semibold border border-[var(--color-accent)]/45'
                              : isLight
                              ? 'text-[#111318] hover:bg-[#AAB1BC] border border-transparent'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <OptIcon
                              size={13}
                              className={`${isLight ? (isSelected ? 'text-[#1D4ED8]' : opt.lightIconClass) : opt.iconClass} shrink-0`}
                            />
                            <div className="text-left">
                              <div className="leading-tight">{opt.label}</div>
                              <div className={`text-[9.5px] ${isLight ? 'text-[#2D3644]' : 'text-[var(--text-muted)]'}`}>{opt.desc}</div>
                            </div>
                          </div>
                          {isSelected && <Check size={13} aria-hidden="true" className={`${isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'} shrink-0 ml-1`} />}
                        </button>
                      );
                    })}
                  </div>
                </div>,
                document.body
              )}
            </div>

            {/* Theme Switcher: Charcoal Dark, Dark Black OLED & Soft Off-White */}
            {onToggleTheme && (
              <button
                data-tour="theme-toggle"
                type="button"
                aria-pressed={theme !== 'dark'}
                onClick={onToggleTheme}
                aria-label={
                  theme === 'dark'
                    ? 'Theme: Charcoal Studio. Switch to Dark Black OLED theme'
                    : theme === 'black'
                    ? 'Theme: Dark Black OLED. Switch to Soft White theme'
                    : 'Theme: Soft Off-White. Switch to Charcoal Studio theme'
                }
                className={`min-h-8 min-w-8 flex items-center justify-center gap-1.5 px-2 2xl:px-2.5 rounded-lg text-xs leading-none font-medium transition-all border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                  isLight
                    ? 'bg-[#AAB1BC] hover:bg-[#9DA5B1] border-[#8E97A4] text-[#111318]'
                    : 'bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-hover)] border-[var(--border-color)] text-[var(--text-primary)] shadow-2xs'
                }`}
                title={
                  theme === 'dark'
                    ? 'Theme: Charcoal Studio (Click for Dark Black OLED)'
                    : theme === 'black'
                    ? 'Theme: Dark Black OLED (Click for Paper & Ink Light)'
                    : 'Theme: Paper & Ink White (Click for Charcoal Studio)'
                }
              >
                {theme === 'light' ? (
                  <>
                    <Sun size={13} className="text-[#1D4ED8] shrink-0" aria-hidden="true" />
                    <span className="hidden 2xl:inline font-medium">Soft White</span>
                  </>
                ) : theme === 'black' ? (
                  <>
                    <Moon size={13} className="text-sky-400 fill-sky-400/25 shrink-0" aria-hidden="true" />
                    <span className="hidden 2xl:inline font-medium">Dark Black</span>
                  </>
                ) : (
                  <>
                    <Moon size={13} className="text-[var(--color-accent)] shrink-0" aria-hidden="true" />
                    <span className="hidden 2xl:inline font-medium">Charcoal</span>
                  </>
                )}
              </button>
            )}
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className={`w-[1px] h-5 shrink-0 hidden sm:block ${isLight ? 'bg-[#9DA5B1]' : 'bg-[var(--border-color)]'}`}
          />

          <div data-tour="actions-cluster" role="group" aria-label="Share, export, and inspector controls" className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Share Link Button */}
            {onOpenShareModal && (
              <button
                type="button"
                onClick={onOpenShareModal}
                aria-label="Share graph link"
                className={`min-h-8 flex items-center justify-center gap-1.5 px-2 xl:px-2.5 rounded-lg text-xs leading-none font-medium transition-all border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                  isLight
                    ? 'bg-[#9DBDF0] hover:bg-[#8EB2EC] border-[#5E8FE0] text-[#1D4ED8]'
                    : 'bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-hover)] border-[var(--border-color)] text-[var(--accent-soft-text)] shadow-xs'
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
              className={`min-h-8 flex items-center justify-center gap-1.5 px-2 xl:px-2.5 border text-xs leading-none font-medium rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${
                isLight
                  ? 'bg-[#1D4ED8] hover:bg-[#1E40AF] border-[#1D4ED8] text-[#E2E8F0]'
                  : 'bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] border-[var(--action-primary-border)] text-[var(--action-primary-text)] shadow-sm'
              }`}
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
                  ? 'border-[#8E97A4] bg-[#AAB1BC] text-[#2D3644] hover:text-[#DC2626] hover:bg-[#FEF2F2] hover:border-[#FECACA]'
                  : 'border-[var(--clear-border)] bg-[var(--clear-bg)] text-[var(--clear-text)] hover:text-[var(--text-primary)] hover:bg-[var(--clear-hover-bg)] hover:border-[var(--color-accent)]/60'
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
                isLight ? 'bg-[#AAB1BC] border-[#8E97A4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
              }`}
            >
              <button
                type="button"
                aria-pressed={isInspectorOpen}
                onClick={onToggleInspector}
                className={`min-h-[24px] min-w-[26px] flex items-center justify-center rounded-[5px] border transition-colors cursor-pointer toolbar-focus ${
                  isInspectorOpen
                    ? isLight
                      ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8]'
                      : 'bg-[var(--color-accent)]/20 text-[var(--accent-soft-text)] border-[var(--color-accent)]/45'
                    : isLight
                    ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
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
                    isLight ? 'text-[#1D4ED8] hover:bg-[#9DA5B1]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                  title={`Switch Tracer to ${tracerPosition === 'bottom' ? 'Side Dock' : 'Bottom Dock'}`}
                  aria-label="Switch Tracer Position"
                >
                  {tracerPosition === 'bottom' ? (
                    <PanelBottom size={14} className={isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'} aria-hidden="true" />
                  ) : (
                    <PanelRight size={14} className={isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'} aria-hidden="true" />
                  )}
                </button>
              )}
            </div>

            {onStartTour && (
              <button
                type="button"
                data-tour-replay="true"
                onClick={onStartTour}
                className={`min-h-8 flex items-center justify-center gap-1 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer shrink-0 toolbar-focus toolbar-hit ${
                  isLight
                    ? 'border-[#8E97A4] bg-[#AAB1BC] text-[#111318] hover:bg-[#9DA5B1]'
                    : 'border-[var(--border-color)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
                title="Take Interactive Guided Tour"
                aria-label="Take interactive virtual tour"
              >
                <Compass size={13} className={isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'} aria-hidden="true" />
                <span className="hidden xl:inline">Tour</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenShortcutsModal}
              className={`min-h-8 min-w-8 flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 toolbar-focus toolbar-hit ${
                isLight
                  ? 'border-[#8E97A4] bg-[#AAB1BC] text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]'
                  : 'border-[var(--border-color)] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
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
    {scrollCue.left && (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r to-transparent ${
          isLight ? 'from-[#C5CBD3]/95' : 'from-[var(--bg-surface)]/95'
        }`}
      />
    )}
    {scrollCue.right && (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l to-transparent ${
          isLight ? 'from-[#C5CBD3]/95' : 'from-[var(--bg-surface)]/95'
        }`}
      />
    )}
    </div>
  );
};
