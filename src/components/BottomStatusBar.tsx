import React from 'react';
import { CanvasTool, GraphStats, ThemeMode } from '../types/graph';
import {
  ZoomIn,
  ZoomOut,
  Lock,
  Unlock,
  Maximize2,
  ArrowUpDown,
  AlertTriangle,
  MousePointer,
  CircleDot,
  Share2,
  Pencil,
  Eraser,
  Sparkles,
} from 'lucide-react';

interface BottomStatusBarProps {
  stats: GraphStats;
  activeTool: CanvasTool;
  zoomScale: number;
  isZoomLocked?: boolean;
  onToggleZoomLock?: () => void;
  isHorizontalPanLocked?: boolean;
  onToggleHorizontalPanLock?: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitView: () => void;
  theme?: ThemeMode;
}

const TOOL_META: Record<
  CanvasTool,
  { label: string; hint: string; Icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  select: { label: 'Move Mode', hint: 'Drag canvas or nodes', Icon: MousePointer },
  lasso: { label: 'Lasso Mode', hint: 'Draw loop to multi-select', Icon: Share2 },
  node: { label: 'Add Node', hint: 'Click canvas to drop node', Icon: CircleDot },
  edge: { label: 'Connect Mode', hint: 'Click source, then target', Icon: Share2 },
  pen: { label: 'Pen Ink', hint: 'Draw freehand on canvas', Icon: Pencil },
  eraser: { label: 'Stroke Eraser', hint: 'Sweep ink to erase', Icon: Eraser },
  laser: { label: 'Laser Pointer', hint: 'Fades 3s after release', Icon: Sparkles },
};

export const BottomStatusBar: React.FC<BottomStatusBarProps> = ({
  stats,
  activeTool,
  zoomScale,
  isZoomLocked = false,
  onToggleZoomLock,
  isHorizontalPanLocked = false,
  onToggleHorizontalPanLock,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitView,
  theme = 'dark',
}) => {
  const isLight = theme === 'light';
  const toolMeta = TOOL_META[activeTool] ?? TOOL_META.select;
  const ToolIcon = toolMeta.Icon;

  const boxSurfaceClass = isLight
    ? 'bg-[#AAB1BC] border-[#8E97A4]'
    : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]';

  const zoomIconBtnClass = `min-h-[24px] min-w-[26px] flex items-center justify-center rounded-[5px] border border-transparent text-xs leading-none font-medium transition-all cursor-pointer toolbar-focus toolbar-hit ${
    isZoomLocked
      ? isLight
        ? 'text-[#2D3644]/55 hover:bg-[#9DA5B1]/70'
        : 'text-[var(--text-disabled)] hover:bg-[var(--bg-hover)]/60'
      : isLight
        ? 'text-[#111318] hover:bg-[#9DA5B1] active:scale-95'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] active:scale-95'
  }`;

  return (
    <footer
      className={`min-h-12 sm:min-h-13 border-t safe-x safe-bottom flex items-center justify-between gap-1.5 sm:gap-2 text-xs font-mono select-none z-20 shrink-0 transition-colors ${
        isLight
          ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318]'
          : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-secondary)]'
      }`}
    >
      {/* Left: Graph Metrics & Structure Badges */}
      <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
        <div
          className={`min-h-8 px-2 sm:px-2.5 flex items-center gap-1.5 sm:gap-2 rounded-lg border text-xs leading-none tabular-nums transition-colors shrink-0 ${boxSurfaceClass} ${
            isLight ? 'text-[#2D3644]' : 'text-[var(--text-secondary)]'
          }`}
        >
          <span>
            V
            <strong className={`ml-1 font-semibold ${isLight ? 'text-[#111318]' : 'text-blue-400'}`}>
              {stats.nodeCount}
            </strong>
          </span>
          <span className={isLight ? 'text-[#6E7785]' : 'text-neutral-600'} aria-hidden="true">
            /
          </span>
          <span>
            E
            <strong className={`ml-1 font-semibold ${isLight ? 'text-[#111318]' : 'text-indigo-400'}`}>
              {stats.edgeCount}
            </strong>
          </span>
          <span className={`hidden sm:inline ${isLight ? 'text-[#6E7785]' : 'text-neutral-600'}`} aria-hidden="true">
            /
          </span>
          <span className="hidden sm:inline">
            Comp
            <strong className={`ml-1 font-semibold ${isLight ? 'text-[#111318]' : 'text-emerald-400'}`}>
              {stats.componentCount}
            </strong>
          </span>
        </div>

        {/* Compact Graph Property Pills */}
        <div className="hidden sm:flex items-center gap-1.5 overflow-hidden">
          {stats.isTree && (
            <span
              className={`min-h-8 px-2.5 flex items-center rounded-lg text-xs leading-none font-sans font-semibold border whitespace-nowrap ${
                isLight
                  ? 'bg-[#9DBDF0] border-[#5E8FE0] text-[#1D4ED8]'
                  : 'bg-emerald-950/50 border-emerald-500/35 text-emerald-300'
              }`}
            >
              Tree
            </span>
          )}
          {stats.isDAG && !stats.isTree && (
            <span
              className={`min-h-8 px-2.5 flex items-center rounded-lg text-xs leading-none font-sans font-semibold border whitespace-nowrap ${
                isLight
                  ? 'bg-[#9DBDF0] border-[#5E8FE0] text-[#1D4ED8]'
                  : 'bg-blue-950/50 border-blue-500/35 text-blue-300'
              }`}
            >
              DAG
            </span>
          )}
          {stats.isBipartite && !stats.isTree && (
            <span
              className={`min-h-8 px-2.5 flex items-center rounded-lg text-xs leading-none font-sans font-semibold border whitespace-nowrap ${
                isLight
                  ? 'bg-[#9DBDF0] border-[#5E8FE0] text-[#1D4ED8]'
                  : 'bg-purple-950/50 border-purple-500/35 text-purple-300'
              }`}
            >
              Bipartite
            </span>
          )}
          {stats.hasSelfLoops && (
            <span
              className={`min-h-8 inline-flex items-center gap-1 px-2.5 rounded-lg text-xs leading-none font-sans font-semibold border whitespace-nowrap ${
                isLight
                  ? 'bg-[#DFCAA6] border-[#B45309]/55 text-[#7C2D12]'
                  : 'bg-amber-950/50 border-amber-500/40 text-amber-300'
              }`}
              title="Warning: Self-loops detected"
            >
              <AlertTriangle size={12} aria-hidden="true" />
              <span>Self-Loop</span>
            </span>
          )}
          {stats.hasMultiEdges && (
            <span
              className={`min-h-8 inline-flex items-center gap-1 px-2.5 rounded-lg text-xs leading-none font-sans font-semibold border whitespace-nowrap ${
                isLight
                  ? 'bg-[#DFCAA6] border-[#B45309]/55 text-[#7C2D12]'
                  : 'bg-amber-950/50 border-amber-500/40 text-amber-300'
              }`}
              title="Warning: Multi-edges between same node pair"
            >
              <AlertTriangle size={12} aria-hidden="true" />
              <span>Multi-Edge</span>
            </span>
          )}
        </div>
      </div>

      {/* Center: Clean Mode & Active Axis/Zoom Lock Status */}
      <div
        className={`hidden md:inline-flex min-h-8 items-center gap-2 px-2.5 rounded-lg border text-xs leading-none font-sans whitespace-nowrap shrink-0 transition-colors ${boxSurfaceClass} ${
          isLight ? 'text-[#2D3644]' : 'text-[var(--text-secondary)]'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <ToolIcon
            size={13}
            className={`${isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'} shrink-0`}
          />
          <span className={`font-medium ${isLight ? 'text-[#111318]' : 'text-[var(--text-primary)]'}`}>
            {toolMeta.label}
          </span>
        </span>
        <span className={`hidden xl:inline text-[11px] ${isLight ? 'text-[#4E5969]' : 'text-[var(--text-muted)]'}`}>
          · {activeTool === 'select' && isHorizontalPanLocked ? 'Vertical pan only (Up/Down)' : toolMeta.hint}
        </span>
      </div>

      {/* Right: Unified Zoom, Lock Controls & Fit View Dock — matched to TopBar 32px (min-h-8) boxes */}
      <div
        role="toolbar"
        aria-label="Canvas zoom and movement locks"
        className="flex items-center gap-1 sm:gap-1.5 shrink-0"
      >
        <div
          data-testid="footer-zoom-lock-box"
          className={`min-h-8 p-[3px] flex items-center gap-0.5 rounded-lg border transition-colors shrink-0 ${boxSurfaceClass}`}
        >
          {/* Zoom Controls Group */}
          <div role="group" aria-label="Zoom controls" className="inline-flex items-center gap-0.5">
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Zoom Out"
              aria-disabled={isZoomLocked}
              title={isZoomLocked ? 'Zoom locked (Z) — unlock to zoom out' : 'Zoom Out'}
              className={zoomIconBtnClass}
            >
              <ZoomOut size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onResetZoom}
              aria-label="Reset zoom to 100%"
              aria-disabled={isZoomLocked}
              title={isZoomLocked ? 'Zoom locked (Z) — unlock to reset' : 'Reset Zoom to 100%'}
              className={`min-h-[24px] min-w-[38px] sm:min-w-[44px] px-1.5 flex items-center justify-center rounded-[5px] border border-transparent font-mono text-xs leading-none font-medium tabular-nums transition-all cursor-pointer toolbar-focus ${
                isZoomLocked
                  ? isLight
                    ? 'text-[#2D3644]/60 hover:bg-[#9DA5B1]/70'
                    : 'text-[var(--text-disabled)] hover:bg-[var(--bg-hover)]/60'
                  : isLight
                    ? 'text-[#111318] hover:bg-[#9DA5B1]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {Math.round(zoomScale * 100)}%
            </button>
            <button
              type="button"
              onClick={onZoomIn}
              aria-label="Zoom In"
              aria-disabled={isZoomLocked}
              title={isZoomLocked ? 'Zoom locked (Z) — unlock to zoom in' : 'Zoom In'}
              className={zoomIconBtnClass}
            >
              <ZoomIn size={13} aria-hidden="true" />
            </button>
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className={`w-[1px] h-4 mx-0.5 shrink-0 ${isLight ? 'bg-[#8E97A4]' : 'bg-[var(--border-color)]'}`}
          />

          {/* Locks Group: Zoom Lock + Horizontal Pan Lock (Up/Down Only) side by side */}
          <div role="group" aria-label="Canvas lock controls" className="inline-flex items-center gap-0.5">
            {onToggleZoomLock && (
              <button
                type="button"
                data-testid="toggle-zoom-lock"
                onClick={onToggleZoomLock}
                aria-pressed={isZoomLocked}
                aria-label="Lock canvas zoom"
                title={
                  isZoomLocked
                    ? 'Canvas zoom locked (Z) — click to unlock'
                    : 'Lock canvas zoom (Z)'
                }
                className={`min-h-[24px] min-w-[26px] flex items-center justify-center gap-1.5 px-1.5 lg:px-2.5 rounded-[5px] border text-xs leading-none font-sans font-medium transition-all cursor-pointer toolbar-focus toolbar-hit ${
                  isZoomLocked
                    ? isLight
                      ? 'bg-[#DFCAA6] border-[#B45309] text-[#7C2D12] font-semibold'
                      : 'bg-amber-500/20 border-amber-500/55 text-amber-300 font-semibold shadow-sm'
                    : isLight
                      ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {isZoomLocked ? (
                  <Lock size={13} aria-hidden="true" />
                ) : (
                  <Unlock size={13} aria-hidden="true" />
                )}
                <span className="hidden lg:inline">Zoom</span>
              </button>
            )}

            {onToggleHorizontalPanLock && (
              <button
                type="button"
                data-testid="toggle-pan-x-lock"
                onClick={onToggleHorizontalPanLock}
                aria-pressed={isHorizontalPanLocked}
                aria-label="Lock left and right pan (up and down move only)"
                title={
                  isHorizontalPanLocked
                    ? 'Left/Right pan locked — Up/Down only (H) • Click to unlock'
                    : 'Lock left/right pan — Up/Down only (H)'
                }
                className={`min-h-[24px] min-w-[26px] flex items-center justify-center gap-1.5 px-1.5 lg:px-2.5 rounded-[5px] border text-xs leading-none font-sans font-medium transition-all cursor-pointer toolbar-focus toolbar-hit ${
                  isHorizontalPanLocked
                    ? isLight
                      ? 'bg-[#9DBDF0] border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                      : 'bg-[var(--color-accent)] border-transparent text-[var(--color-accent-ink)] font-semibold shadow-sm'
                    : isLight
                      ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <ArrowUpDown size={13} aria-hidden="true" />
                {isHorizontalPanLocked && (
                  <Lock size={11} aria-hidden="true" className="hidden sm:inline opacity-90" />
                )}
                <span className="hidden lg:inline">Up/Down</span>
              </button>
            )}
          </div>
        </div>

        {/* Standalone Fit View Action Button — exact 32px (min-h-8) TopBar standalone button size */}
        <button
          type="button"
          data-testid="footer-fit-btn"
          onClick={onFitView}
          aria-label="Fit graph to view"
          title="Fit Graph to View (F)"
          className={`min-h-8 min-w-8 flex items-center justify-center gap-1.5 px-2 sm:px-2.5 rounded-lg border text-xs leading-none font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 toolbar-focus toolbar-hit ${
            isLight
              ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318] hover:bg-[#9DA5B1]'
              : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <Maximize2 size={13} aria-hidden="true" />
          <span className="hidden sm:inline">Fit</span>
        </button>
      </div>
    </footer>
  );
};
