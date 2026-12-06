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
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { CanvasTool, GraphSettings, LayoutMode, ThemeMode } from '../types/graph';
import { BrandMark } from './BrandLogo';
import { attachToolbarRovingFocusFallback } from '../utils/toolbarRovingFocus';
import { THEME_CONFIGS, THEME_ORDER, getThemeMeta } from '../utils/themes';

const LaserPointerIcon: React.FC<{ size?: number }> = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 19 14.5 9.5" />
    <circle cx="17.5" cy="6.5" r="2.2" fill="currentColor" />
    <path d="M17.5 1.5v1.6M22.5 6.5h-1.6M21 3l-1.1 1.1M14 3l1.1 1.1M21 10l-1.1-1.1" />
  </svg>
);

const LAYOUT_OPTIONS: { id: LayoutMode; label: string; Icon: React.ComponentType<{ size?: number; className?: string }>; desc: string }[] = [
  { id: 'force', label: 'Organic Force', Icon: Sparkles, desc: 'Physics simulation' },
  { id: 'tree', label: 'Hierarchical Tree', Icon: GitBranch, desc: 'Rooted tree layers' },
  { id: 'dag', label: 'Topological DAG', Icon: Workflow, desc: 'Dependency hierarchy' },
  { id: 'bipartite', label: 'Bipartite Columns', Icon: Columns, desc: 'Two partitioned sets' },
  { id: 'circular', label: 'Circular Ring', Icon: Circle, desc: 'Radial chord ring' },
  { id: 'grid', label: 'Grid Lattice', Icon: LayoutGrid, desc: 'Row-column matrix' },
];

interface TopBarProps {
  activeTool: CanvasTool;
  onSelectTool: (tool: CanvasTool) => void;
  settings: GraphSettings;
  onUpdateSettings: (newSettings: Partial<GraphSettings>) => void;
  onApplyLayout: (layout: LayoutMode) => void;
  onClearGraph: () => void;
  onToggleIndexMode: () => void;
  onOpenShareModal?: () => void;
  onOpenShortcutsModal: () => void;
  isShareOpen?: boolean;
  isShortcutsOpen?: boolean;
  isInspectorOpen: boolean;
  onToggleInspector: () => void;
  tracerPosition?: 'right' | 'bottom';
  onToggleTracerPosition?: () => void;
  onGoHome?: () => void;
  onOpenDownloadModal?: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onSelectTheme?: (theme: ThemeMode) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  isLeftPanelCollapsed?: boolean;
  onToggleLeftPanel?: () => void;
  onStartTour?: () => void;
  isFullPageMode?: boolean;
  onToggleFullPageMode?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTool,
  onSelectTool,
  settings,
  onUpdateSettings,
  onApplyLayout,
  onClearGraph,
  onToggleIndexMode,
  onOpenShareModal,
  onOpenShortcutsModal,
  isShareOpen = false,
  isShortcutsOpen = false,
  isInspectorOpen,
  onToggleInspector,
  tracerPosition = 'right',
  onToggleTracerPosition,
  onGoHome,
  onOpenDownloadModal,
  theme = 'dark',
  onToggleTheme,
  onSelectTheme,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  isLeftPanelCollapsed = false,
  onToggleLeftPanel,
  onStartTour,
  isFullPageMode = false,
  onToggleFullPageMode,
}) => {
  const themeMeta = getThemeMeta(theme);
  const isLight = themeMeta.isLight;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const layoutTriggerId = `layout-trigger-${uid}`;
  const layoutMenuId = `layout-menu-${uid}`;
  const themeTriggerId = `theme-trigger-${uid}`;
  const themeMenuId = `theme-menu-${uid}`;
  const [openDropdown, setOpenDropdown] = useState<'layout' | 'theme' | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{ top?: number; bottom?: number; left: number; maxHeight: number } | null>(null);
  const [scrollCue, setScrollCue] = useState<{ left: boolean; right: boolean }>({ left: false, right: false });
  const triggerButtonRef = useRef<HTMLButtonElement>(null);
  const dropdownMenuRef = useRef<HTMLDivElement>(null);
  const themeTriggerRef = useRef<HTMLButtonElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const focusFirstMenuItemRef = useRef(false);

  const isLayoutDropdownOpen = openDropdown === 'layout';
  const isThemeDropdownOpen = openDropdown === 'theme';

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

  const computePopoverPosition = useCallback((triggerEl: HTMLButtonElement | null, maxMenuWidth: number, estMenuHeight: number) => {
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.visualViewport?.height || window.innerHeight;
    const menuWidth = Math.min(maxMenuWidth, vw - 16);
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
  }, []);

  const toggleMenu = (kind: 'layout' | 'theme') => {
    if (openDropdown !== kind) {
      const triggerEl = kind === 'layout' ? triggerButtonRef.current : themeTriggerRef.current;
      computePopoverPosition(
        triggerEl,
        kind === 'layout' ? 224 : 184,
        kind === 'layout' ? 290 : 280
      );
      setOpenDropdown(kind);
    } else {
      focusFirstMenuItemRef.current = false;
      setOpenDropdown(null);
    }
  };

  useEffect(() => {
    if (!openDropdown) return;
    const activeTriggerRef = openDropdown === 'layout' ? triggerButtonRef : themeTriggerRef;
    const activeMenuRef = openDropdown === 'layout' ? dropdownMenuRef : themeMenuRef;
    const menuEl = activeMenuRef.current;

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
        activeTriggerRef.current &&
        !activeTriggerRef.current.contains(target) &&
        activeMenuRef.current &&
        !activeMenuRef.current.contains(target)
      ) {
        setOpenDropdown(null);
      }
    };
    const handleResize = () => {
      setOpenDropdown(null);
    };
    const handleScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (target && activeMenuRef.current && activeMenuRef.current.contains(target)) {
        return;
      }
      if (target && headerRef.current && headerRef.current.contains(target)) {
        computePopoverPosition(
          activeTriggerRef.current,
          openDropdown === 'layout' ? 224 : 184,
          openDropdown === 'layout' ? 290 : 280
        );
        return;
      }
      setOpenDropdown(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setOpenDropdown(null);
        activeTriggerRef.current?.focus();
        return;
      }
      if (e.key === 'Tab') {
        setOpenDropdown(null);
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
  }, [openDropdown, computePopoverPosition]);

  // Fallback roving tabindex + ArrowLeft/ArrowRight navigation when native focusgroup is unsupported
  useEffect(() => {
    return attachToolbarRovingFocusFallback(toolbarRef.current);
  }, [isLeftPanelCollapsed, isInspectorOpen, activeTool, onToggleLeftPanel, onToggleTracerPosition, onOpenShareModal, onToggleTheme, onSelectTheme, isFullPageMode, onToggleFullPageMode]);

  const surfaceBoxClass = isLight
    ? 'bg-[#e6e6e8] border-[#cfcfd4]'
    : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]';
  const defaultTextHoverClass =
    'text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]';
  const activeTextClass =
    'text-[var(--ui-text-active)] font-semibold';

  const activeLayout = LAYOUT_OPTIONS.find(l => l.id === settings.layout) || LAYOUT_OPTIONS[0];

  const renderDropdownPortal = (params: {
    menuRef: React.RefObject<HTMLDivElement | null>;
    menuId: string;
    triggerId: string;
    title: string;
    subtitle?: string;
    maxWidth?: number;
    groupLabel: string;
    children: React.ReactNode;
  }) => {
    if (!dropdownPos) return null;
    const widthPx = params.maxWidth ?? 224;
    return createPortal(
      <div
        ref={params.menuRef}
        id={params.menuId}
        aria-labelledby={params.triggerId}
        {...({ focusgroup: 'menu nomemory' } as Record<string, string>)}
        style={{
          position: 'fixed',
          ...(dropdownPos.top !== undefined ? { top: `${dropdownPos.top}px` } : {}),
          ...(dropdownPos.bottom !== undefined ? { bottom: `${dropdownPos.bottom}px` } : {}),
          left: `${dropdownPos.left}px`,
          width: `min(${widthPx}px, calc(100vw - 16px))`,
          maxHeight: `${dropdownPos.maxHeight}px`,
          zIndex: 9999,
        }}
        className={`backdrop-blur-xl border rounded-xl p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 pointer-events-auto overflow-y-auto overscroll-contain text-[var(--text-primary)] ${
          isLight
            ? 'bg-[#f2f2f2] border-[#cfcfd4] shadow-[0_1px_3px_rgba(15,23,42,0.08)]'
            : 'bg-[var(--bg-surface)]/98 border-[var(--border-color)] shadow-2xl'
        }`}
      >
        <div
          className={`px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] border-b mb-1 flex items-center justify-between text-[var(--text-primary)] ${
            isLight ? 'border-[#cfcfd4]' : 'border-[var(--border-subtle)]'
          }`}
        >
          <span>{params.title}</span>
          {params.subtitle && (
            <span className="text-[9px] font-normal tracking-normal text-[var(--text-muted)]">{params.subtitle}</span>
          )}
        </div>
        <div role="group" aria-label={params.groupLabel} className="space-y-0.5">
          {params.children}
        </div>
      </div>,
      document.body
    );
  };

  const renderMenuOption = (params: {
    key: string;
    isSelected: boolean;
    leading: React.ReactNode;
    label: string;
    desc?: string;
    onSelect: () => void;
  }) => (
    <button
      key={params.key}
      type="button"
      role="menuitemradio"
      aria-checked={params.isSelected}
      onClick={params.onSelect}
      className={`group w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs border border-transparent bg-transparent transition-colors cursor-pointer toolbar-focus ${
        params.isSelected ? activeTextClass : defaultTextHoverClass
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {params.leading}
        <div className="text-left min-w-0">
          <div className="leading-tight truncate">{params.label}</div>
          {params.desc && (
            <div
              className={`text-[9.5px] transition-colors ${
                params.isSelected
                  ? 'text-[var(--ui-text-active)] opacity-85'
                  : 'text-[var(--text-muted)] group-hover:text-[var(--ui-text-active)]'
              }`}
            >
              {params.desc}
            </div>
          )}
        </div>
      </div>
      {params.isSelected && <Check size={13} aria-hidden="true" className="shrink-0 ml-2" />}
    </button>
  );
  return (
    <div className="relative shrink-0 z-30">
    <header
      ref={headerRef}
      className={`min-h-13 border-b safe-x safe-top flex items-center justify-between select-none shrink-0 gap-1.5 sm:gap-2 relative transition-colors overflow-x-auto no-scrollbar scroll-smooth text-[var(--text-primary)] ${
        isLight ? 'bg-[#f2f2f2] border-[#cfcfd4]' : 'bg-[var(--bg-surface)] border-[var(--border-color)]'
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
            className={`sm:hidden flex items-center justify-center min-h-8 min-w-8 rounded-lg border transition-colors cursor-pointer toolbar-focus toolbar-hit shrink-0 ${surfaceBoxClass} ${
              !isLeftPanelCollapsed ? activeTextClass : defaultTextHoverClass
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
          className={`group flex items-center gap-1.5 sm:gap-2 min-h-8 toolbar-focus rounded-lg shrink-0 ${onGoHome ? 'cursor-pointer' : ''}`}
          title={onGoHome ? 'About CP Graph & Desktop Downloads' : 'CP Graph Editor'}
        >
          <span className="sr-only">About CP Graph Visualizer &amp; Editor</span>
          <BrandMark size={32} className={`${isLight ? '' : 'shadow-md shadow-black/25'} rounded-lg`} />
          <span className="font-bold text-sm tracking-tight font-sans hidden sm:inline leading-none transition-colors text-[var(--text-primary)] group-hover:text-[var(--ui-text-active)]">
            CP Graph
          </span>
        </a>

        <span
          role="separator"
          aria-orientation="vertical"
          className={`w-[1px] h-5 shrink-0 hidden sm:block ${isLight ? 'bg-[#cfcfd4]' : 'bg-[var(--border-color)]'}`}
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
              isLight ? 'bg-[#e6e6e8] border-[#cfcfd4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}
          >
            <button
              type="button"
              aria-pressed={activeTool === 'select'}
              aria-label="Move tool"
              onClick={() => onSelectTool('select')}
              className={`min-h-[24px] flex items-center justify-center gap-1.5 px-2 sm:px-2.5 rounded-[5px] text-xs leading-none font-medium border border-transparent bg-transparent transition-colors cursor-pointer toolbar-focus ${
                activeTool === 'select' ? activeTextClass : defaultTextHoverClass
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
              className={`min-h-[24px] flex items-center justify-center gap-1.5 px-2 sm:px-2.5 rounded-[5px] text-xs leading-none font-medium border border-transparent bg-transparent transition-colors cursor-pointer toolbar-focus ${
                activeTool === 'lasso' ? activeTextClass : defaultTextHoverClass
              }`}
              title="Lasso Select Nodes, Ink, Notes & Text (L or Shift+Drag)"
            >
              <LassoSelect size={13} aria-hidden="true" />
              <span className="hidden lg:inline">Lasso</span>
            </button>

            <button
              type="button"
              aria-pressed={activeTool === 'pen' || activeTool === 'eraser'}
              aria-label="Pen drawing tool"
              onClick={() => onSelectTool(activeTool === 'pen' || activeTool === 'eraser' ? 'select' : 'pen')}
              className={`min-h-[24px] flex items-center justify-center gap-1.5 px-2 sm:px-2 rounded-[5px] text-xs leading-none font-medium border border-transparent bg-transparent transition-colors cursor-pointer toolbar-focus ${
                activeTool === 'pen' || activeTool === 'eraser' ? activeTextClass : defaultTextHoverClass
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
              className={`min-h-[24px] flex items-center justify-center gap-1.5 px-2 sm:px-2 rounded-[5px] text-xs leading-none font-medium border border-transparent bg-transparent transition-colors cursor-pointer toolbar-focus ${
                activeTool === 'laser' ? activeTextClass : defaultTextHoverClass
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
              isLight ? 'bg-[#e6e6e8] border-[#cfcfd4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}
          >
            <button
              type="button"
              onClick={() => canUndo && onUndo?.()}
              aria-disabled={!canUndo}
              className={`min-h-[24px] min-w-[26px] flex items-center justify-center rounded-[5px] text-xs font-medium bg-transparent transition-colors toolbar-focus toolbar-hit ${
                !canUndo
                  ? isLight
                    ? 'text-[#2D3644] cursor-not-allowed opacity-50'
                    : 'text-[var(--text-disabled)] cursor-not-allowed opacity-45'
                  : `${defaultTextHoverClass} cursor-pointer active:scale-95`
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
              className={`min-h-[24px] min-w-[26px] flex items-center justify-center rounded-[5px] text-xs font-medium bg-transparent transition-colors toolbar-focus toolbar-hit ${
                !canRedo
                  ? isLight
                    ? 'text-[#2D3644] cursor-not-allowed opacity-50'
                    : 'text-[var(--text-disabled)] cursor-not-allowed opacity-45'
                  : `${defaultTextHoverClass} cursor-pointer active:scale-95`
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
              className={`min-h-8 flex items-center justify-center gap-1 px-2 sm:px-2.5 rounded-lg text-xs leading-none font-mono font-medium transition-colors border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${surfaceBoxClass} ${
                settings.isZeroIndexed ? activeTextClass : defaultTextHoverClass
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
              className={`min-h-8 flex items-center justify-center gap-1 px-2 sm:px-2.5 rounded-lg text-xs leading-none font-medium transition-colors border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${surfaceBoxClass} ${
                settings.isDirected ? activeTextClass : defaultTextHoverClass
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
              className={`min-h-8 flex items-center justify-center gap-1 px-2 sm:px-2.5 rounded-lg text-xs leading-none font-medium transition-colors border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${surfaceBoxClass} ${
                settings.isWeighted ? activeTextClass : defaultTextHoverClass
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
                onClick={() => toggleMenu('layout')}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    focusFirstMenuItemRef.current = true;
                    if (!isLayoutDropdownOpen) {
                      computePopoverPosition(triggerButtonRef.current, 224, 290);
                      setOpenDropdown('layout');
                    } else {
                      dropdownMenuRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
                    }
                  }
                }}
                aria-haspopup="menu"
                aria-expanded={isLayoutDropdownOpen}
                aria-controls={isLayoutDropdownOpen ? layoutMenuId : undefined}
                className={`min-h-8 flex items-center justify-center gap-1 text-xs leading-none font-medium rounded-lg border px-2 sm:px-2.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${surfaceBoxClass} ${
                  isLayoutDropdownOpen ? activeTextClass : defaultTextHoverClass
                }`}
                title="Auto-organize graph layout"
              >
                <span aria-hidden="true" className="flex items-center">
                  <activeLayout.Icon size={13} className="shrink-0" />
                </span>
                <span className="max-w-[70px] sm:max-w-[88px] 2xl:max-w-none truncate">{activeLayout.label}</span>
                <ChevronDown
                  size={11}
                  aria-hidden="true"
                  className={`transition-transform shrink-0 ${isLayoutDropdownOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isLayoutDropdownOpen && renderDropdownPortal({
                menuRef: dropdownMenuRef,
                menuId: layoutMenuId,
                triggerId: layoutTriggerId,
                title: 'Graph Layouts',
                subtitle: 'Auto-arrange',
                groupLabel: 'Graph layout options',
                children: LAYOUT_OPTIONS.map(opt => {
                  const OptIcon = opt.Icon;
                  return renderMenuOption({
                    key: opt.id,
                    isSelected: settings.layout === opt.id,
                    leading: <OptIcon size={13} className="shrink-0" />,
                    label: opt.label,
                    desc: opt.desc,
                    onSelect: () => {
                      onApplyLayout(opt.id);
                      setOpenDropdown(null);
                      triggerButtonRef.current?.focus();
                    },
                  });
                }),
              })}
            </div>

            {/* Theme Selector Dropdown: Dark, Dark Black, Matt Black, Jet Black, Black, Onyx & Soft White */}
            {(onSelectTheme || onToggleTheme) && (
              <div className="relative flex items-center">
                <button
                  ref={themeTriggerRef}
                  id={themeTriggerId}
                  data-tour="theme-toggle"
                  type="button"
                  onClick={() => (onSelectTheme ? toggleMenu('theme') : onToggleTheme?.())}
                  onKeyDown={e => {
                    if (onSelectTheme && e.key === 'ArrowDown') {
                      e.preventDefault();
                      focusFirstMenuItemRef.current = true;
                      if (!isThemeDropdownOpen) {
                        computePopoverPosition(themeTriggerRef.current, 184, 280);
                        setOpenDropdown('theme');
                      } else {
                        themeMenuRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
                      }
                    }
                  }}
                  aria-haspopup={onSelectTheme ? 'menu' : undefined}
                  aria-expanded={onSelectTheme ? isThemeDropdownOpen : undefined}
                  aria-controls={onSelectTheme && isThemeDropdownOpen ? themeMenuId : undefined}
                  aria-label={`Theme: ${themeMeta.label} (${themeMeta.hex}). Select theme`}
                  className={`min-h-8 min-w-8 flex items-center justify-center gap-1.5 px-2 2xl:px-2.5 rounded-lg text-xs leading-none font-medium transition-colors border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${surfaceBoxClass} ${
                    isThemeDropdownOpen ? activeTextClass : defaultTextHoverClass
                  }`}
                  title={`Theme: ${themeMeta.label} (${themeMeta.hex})`}
                >
                  {themeMeta.isLight ? (
                    <Sun size={13} className="shrink-0" aria-hidden="true" />
                  ) : (
                    <Moon size={13} className="shrink-0" aria-hidden="true" />
                  )}
                  <span className="hidden 2xl:inline font-medium">{themeMeta.label}</span>
                  {onSelectTheme && (
                    <ChevronDown
                      size={11}
                      aria-hidden="true"
                      className={`transition-transform shrink-0 ${isThemeDropdownOpen ? 'rotate-180' : ''}`}
                    />
                  )}
                </button>

                {onSelectTheme && isThemeDropdownOpen && renderDropdownPortal({
                  menuRef: themeMenuRef,
                  menuId: themeMenuId,
                  triggerId: themeTriggerId,
                  title: 'Theme',
                  maxWidth: 184,
                  groupLabel: 'Theme options',
                  children: THEME_ORDER.map(id => {
                    const opt = THEME_CONFIGS[id];
                    const isSelected = theme === opt.id;
                    return (
                      <React.Fragment key={opt.id}>
                        {opt.id === 'light' && (
                          <div
                            role="separator"
                            className={`my-1 border-t ${isLight ? 'border-[#cfcfd4]' : 'border-[var(--border-subtle)]'}`}
                          />
                        )}
                        {renderMenuOption({
                          key: opt.id,
                          isSelected,
                          leading: (
                            <span
                              className="w-3 h-3 rounded-full shrink-0 border transition-colors"
                              style={{
                                backgroundColor: opt.hex,
                                borderColor: isSelected
                                  ? 'var(--ui-text-active)'
                                  : isLight
                                  ? 'rgba(0, 0, 0, 0.22)'
                                  : 'rgba(255, 255, 255, 0.24)',
                              }}
                              aria-hidden="true"
                            />
                          ),
                          label: opt.label,
                          onSelect: () => {
                            onSelectTheme(opt.id);
                            setOpenDropdown(null);
                            themeTriggerRef.current?.focus();
                          },
                        })}
                      </React.Fragment>
                    );
                  }),
                })}
              </div>
            )}
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className={`w-[1px] h-5 shrink-0 hidden sm:block ${isLight ? 'bg-[#cfcfd4]' : 'bg-[var(--border-color)]'}`}
          />

          <div data-tour="actions-cluster" role="group" aria-label="Share and inspector controls" className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Share Link Button */}
            {onOpenShareModal && (
              <button
                type="button"
                onClick={onOpenShareModal}
                aria-label="Share graph link"
                className={`min-h-8 flex items-center justify-center gap-1.5 px-2 xl:px-2.5 rounded-lg text-xs leading-none font-medium transition-colors border cursor-pointer whitespace-nowrap shrink-0 toolbar-focus ${surfaceBoxClass} ${
                  isShareOpen ? activeTextClass : defaultTextHoverClass
                }`}
                title="Share Graph via Compressed URL Link"
              >
                <Link2 size={13} aria-hidden="true" />
                <span className="hidden sm:inline">Share</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClearGraph}
              className={`min-h-8 min-w-8 flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 toolbar-focus toolbar-hit ${surfaceBoxClass} ${defaultTextHoverClass}`}
              title="Clear Graph"
              aria-label="Clear Graph"
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>

            <div
              role="group"
              aria-label="Tracer panel controls"
              className={`min-h-8 p-[3px] flex items-center gap-0.5 rounded-lg border shrink-0 ${surfaceBoxClass}`}
            >
              <button
                type="button"
                aria-pressed={isInspectorOpen}
                onClick={onToggleInspector}
                className={`min-h-[24px] min-w-[26px] flex items-center justify-center rounded-[5px] border border-transparent bg-transparent transition-colors cursor-pointer toolbar-focus ${
                  isInspectorOpen ? activeTextClass : defaultTextHoverClass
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
                  className={`min-h-[24px] min-w-[26px] flex items-center justify-center rounded-[5px] border border-transparent bg-transparent transition-colors cursor-pointer toolbar-focus ${defaultTextHoverClass}`}
                  title={`Switch Tracer to ${tracerPosition === 'bottom' ? 'Side Dock' : 'Bottom Dock'}`}
                  aria-label="Switch Tracer Position"
                >
                  {tracerPosition === 'bottom' ? (
                    <PanelBottom size={14} aria-hidden="true" />
                  ) : (
                    <PanelRight size={14} aria-hidden="true" />
                  )}
                </button>
              )}
            </div>

            {onStartTour && (
              <button
                type="button"
                data-tour-replay="true"
                onClick={onStartTour}
                className={`min-h-8 flex items-center justify-center gap-1 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer shrink-0 toolbar-focus toolbar-hit ${surfaceBoxClass} ${defaultTextHoverClass}`}
                title="Take Interactive Guided Tour"
                aria-label="Take interactive virtual tour"
              >
                <Compass size={13} aria-hidden="true" />
                <span className="hidden xl:inline">Tour</span>
              </button>
            )}

            {onToggleFullPageMode && (
              <button
                type="button"
                data-testid="topbar-fullpage-btn"
                aria-pressed={isFullPageMode}
                onClick={onToggleFullPageMode}
                className={`min-h-8 flex items-center justify-center gap-1 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer shrink-0 toolbar-focus toolbar-hit ${surfaceBoxClass} ${
                  isFullPageMode ? activeTextClass : defaultTextHoverClass
                }`}
                title={
                  isFullPageMode
                    ? 'Exit Full Page Mode (Shift+F / Esc)'
                    : 'Full Page Mode — Fullscreen & Collapse Sidebars (Shift+F)'
                }
                aria-label={isFullPageMode ? 'Exit full page mode' : 'Enter full page mode'}
              >
                {isFullPageMode ? (
                  <Minimize2 size={13} aria-hidden="true" />
                ) : (
                  <Maximize2 size={13} aria-hidden="true" />
                )}
                <span className="hidden xl:inline">{isFullPageMode ? 'Exit Full' : 'Full Page'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenShortcutsModal}
              className={`min-h-8 min-w-8 flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 toolbar-focus toolbar-hit ${surfaceBoxClass} ${
                isShortcutsOpen ? activeTextClass : defaultTextHoverClass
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
          isLight ? 'from-[#f2f2f2]/95' : 'from-[var(--bg-surface)]/95'
        }`}
      />
    )}
    {scrollCue.right && (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l to-transparent ${
          isLight ? 'from-[#f2f2f2]/95' : 'from-[var(--bg-surface)]/95'
        }`}
      />
    )}
    </div>
  );
};
