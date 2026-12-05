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

  const focusRing = isLight
    ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/60 focus-visible:ring-offset-1 focus-visible:ring-offset-[#C5CBD3]'
    : 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]/60 focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--bg-surface)]';

  const zoomActionClass = `inline-flex items-center justify-center min-h-[26px] min-w-[26px] sm:min-h-[28px] sm:min-w-[28px] rounded-md transition-colors ${focusRing} ${
    isZoomLocked
      ? isLight
        ? 'text-[#6D7787]/65 hover:bg-[#AFB6C1]/60'
        : 'text-[var(--text-muted)]/55 hover:bg-white/[0.04]'
      : isLight
        ? 'text-[#2D3644] hover:text-[#111318] hover:bg-[#AEB6C2]/80 active:scale-95'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.08] active:scale-95'
  }`;

  return (
    <footer
      className={`min-h-[38px] sm:min-h-[42px] border-t safe-x safe-bottom px-2.5 sm:px-3.5 py-1 flex items-center justify-between gap-2 text-[11px] font-mono select-none z-20 shrink-0 transition-colors ${
        isLight
          ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#2D3644]'
          : 'bg-[var(--bg-surface)]/95 backdrop-blur-md border-[var(--border-color)] text-[var(--text-muted)]'
      }`}
    >
      {/* Left: Graph Metrics & Structure Badges */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <div
          className={`inline-flex items-center gap-1.5 sm:gap-2 px-2 py-0.5 rounded-lg border tabular-nums shrink-0 ${
            isLight
              ? 'bg-[#BAC1CA] border-[#8E97A4] text-[#2D3644]'
              : 'bg-[var(--bg-main)]/85 border-[var(--border-color)] text-[var(--text-muted)]'
          }`}
        >
          <span>
            V
            <strong className={`ml-1 font-semibold ${isLight ? 'text-[#111318]' : 'text-blue-400'}`}>
              {stats.nodeCount}
            </strong>
          </span>
          <span className={isLight ? 'text-[#8E97A4]' : 'text-neutral-700'} aria-hidden="true">
            /
          </span>
          <span>
            E
            <strong className={`ml-1 font-semibold ${isLight ? 'text-[#111318]' : 'text-indigo-400'}`}>
              {stats.edgeCount}
            </strong>
          </span>
          <span className={`hidden sm:inline ${isLight ? 'text-[#8E97A4]' : 'text-neutral-700'}`} aria-hidden="true">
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
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-sans font-semibold border whitespace-nowrap ${
                isLight
                  ? 'bg-[#9DBDF0] border-[#5E8FE0] text-[#1D4ED8]'
                  : 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300'
              }`}
            >
              Tree
            </span>
          )}
          {stats.isDAG && !stats.isTree && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-sans font-semibold border whitespace-nowrap ${
                isLight
                  ? 'bg-[#9DBDF0] border-[#5E8FE0] text-[#1D4ED8]'
                  : 'bg-blue-950/60 border-blue-500/35 text-blue-300'
              }`}
            >
              DAG
            </span>
          )}
          {stats.isBipartite && !stats.isTree && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-sans font-semibold border whitespace-nowrap ${
                isLight
                  ? 'bg-[#9DBDF0] border-[#5E8FE0] text-[#1D4ED8]'
                  : 'bg-purple-950/60 border-purple-500/35 text-purple-300'
              }`}
            >
              Bipartite
            </span>
          )}
          {stats.hasSelfLoops && (
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-sans font-semibold border whitespace-nowrap ${
                isLight
                  ? 'bg-[#DFCAA6] border-[#B45309]/45 text-[#7C2D12]'
                  : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
              }`}
              title="Warning: Self-loops detected"
            >
              <AlertTriangle size={10} aria-hidden="true" />
              <span>Self-Loop</span>
            </span>
          )}
          {stats.hasMultiEdges && (
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-sans font-semibold border whitespace-nowrap ${
                isLight
                  ? 'bg-[#DFCAA6] border-[#B45309]/45 text-[#7C2D12]'
                  : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
              }`}
              title="Warning: Multi-edges between same node pair"
            >
              <AlertTriangle size={10} aria-hidden="true" />
              <span>Multi-Edge</span>
            </span>
          )}
        </div>
      </div>

      {/* Center: Clean Mode & Active Axis/Zoom Lock Status */}
      <div
        className={`hidden md:inline-flex items-center gap-2 px-2.5 py-0.5 rounded-lg border font-sans whitespace-nowrap shrink-0 ${
          isLight
            ? 'bg-[#BAC1CA] border-[#8E97A4] text-[#2D3644]'
            : 'bg-[var(--bg-main)]/75 border-[var(--border-color)] text-[var(--text-secondary)]'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <ToolIcon
            size={12}
            className={`${isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'} shrink-0`}
          />
          <span className={`font-medium ${isLight ? 'text-[#111318]' : 'text-[var(--text-primary)]'}`}>
            {toolMeta.label}
          </span>
        </span>
        <span className={`hidden xl:inline text-[10.5px] ${isLight ? 'text-[#4E5969]' : 'text-[var(--text-muted)]'}`}>
          · {activeTool === 'select' && isHorizontalPanLocked ? 'Vertical pan only (Up/Down)' : toolMeta.hint}
        </span>
      </div>

      {/* Right: Unified Zoom, Lock Controls & Fit View Dock */}
      <div
        role="toolbar"
        aria-label="Canvas zoom and movement locks"
        className="flex items-center gap-1.5 shrink-0"
      >
        <div
          className={`inline-flex items-center rounded-lg border p-0.5 transition-colors ${
            isLight
              ? 'bg-[#BAC1CA] border-[#8E97A4] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
              : 'bg-[var(--bg-main)]/90 border-[var(--border-color)] shadow-sm'
          }`}
        >
          {/* Zoom Controls Group */}
          <div role="group" aria-label="Zoom controls" className="inline-flex items-center gap-0.5">
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Zoom Out"
              aria-disabled={isZoomLocked}
              title={isZoomLocked ? 'Zoom locked (Z) — unlock to zoom out' : 'Zoom Out'}
              className={zoomActionClass}
            >
              <ZoomOut size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onResetZoom}
              aria-label="Reset zoom to 100%"
              aria-disabled={isZoomLocked}
              title={isZoomLocked ? 'Zoom locked (Z) — unlock to reset' : 'Reset Zoom to 100%'}
              className={`min-h-[26px] sm:min-h-[28px] min-w-[38px] sm:min-w-[44px] px-1 text-center font-mono text-[10.5px] sm:text-[11px] font-medium tabular-nums rounded-md transition-colors ${focusRing} ${
                isZoomLocked
                  ? isLight
                    ? 'text-[#6D7787] hover:bg-[#AFB6C1]/60'
                    : 'text-[var(--text-muted)] hover:bg-white/[0.04]'
                  : isLight
                    ? 'text-[#111318] hover:bg-[#AEB6C2]/80'
                    : 'text-[var(--text-primary)] hover:bg-white/[0.08]'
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
              className={zoomActionClass}
            >
              <ZoomIn size={13} aria-hidden="true" />
            </button>
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className={`h-4 mx-0.5 sm:mx-1 border-l ${isLight ? 'border-[#8E97A4]' : 'border-[var(--border-color)]'}`}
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
                className={`inline-flex items-center justify-center gap-1 min-h-[26px] min-w-[26px] sm:min-h-[28px] sm:min-w-[28px] px-1.5 lg:px-2 rounded-md border font-sans text-[10.5px] font-medium transition-colors ${focusRing} ${
                  isZoomLocked
                    ? isLight
                      ? 'bg-[#DFCAA6] border-[#B45309]/55 text-[#7C2D12] font-semibold'
                      : 'bg-amber-500/18 border-amber-500/50 text-amber-300 font-semibold'
                    : isLight
                      ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#AEB6C2]/80'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.08]'
                }`}
              >
                {isZoomLocked ? (
                  <Lock size={12} aria-hidden="true" />
                ) : (
                  <Unlock size={12} aria-hidden="true" />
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
                className={`inline-flex items-center justify-center gap-1 min-h-[26px] min-w-[26px] sm:min-h-[28px] sm:min-w-[28px] px-1.5 lg:px-2 rounded-md border font-sans text-[10.5px] font-medium transition-colors ${focusRing} ${
                  isHorizontalPanLocked
                    ? isLight
                      ? 'bg-[#9DBDF0] border-[#1D4ED8]/55 text-[#1E3A8A] font-semibold'
                      : 'bg-[var(--color-accent)]/20 border-[var(--color-accent)]/55 text-[var(--color-accent)] font-semibold'
                    : isLight
                      ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#AEB6C2]/80'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.08]'
                }`}
              >
                <ArrowUpDown size={12} aria-hidden="true" />
                {isHorizontalPanLocked && (
                  <Lock size={10} aria-hidden="true" className="hidden sm:inline opacity-85" />
                )}
                <span className="hidden lg:inline">Up/Down</span>
              </button>
            )}
          </div>
        </div>

        {/* Standalone Fit View Action Button */}
        <button
          type="button"
          onClick={onFitView}
          aria-label="Fit graph to view"
          title="Fit Graph to View (F)"
          className={`inline-flex items-center justify-center gap-1.5 min-h-[28px] min-w-[28px] sm:min-h-[30px] sm:min-w-[30px] px-2 sm:px-2.5 rounded-lg border font-sans text-[11px] font-medium transition-colors ${focusRing} ${
            isLight
              ? 'bg-[#BAC1CA] hover:bg-[#AEB6C2] text-[#111318] border-[#8E97A4] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
              : 'bg-[var(--bg-main)]/90 hover:bg-white/[0.08] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-color)] shadow-sm'
          }`}
        >
          <Maximize2 size={12} aria-hidden="true" />
          <span className="hidden sm:inline">Fit</span>
        </button>
      </div>
    </footer>
  );
};
