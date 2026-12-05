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

  const dividerClass = `w-[1px] h-3.5 shrink-0 ${
    isLight ? 'bg-[#cfcfd4]' : 'bg-[var(--border-color)]'
  }`;
  const defaultTextHoverClass =
    'text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]';
  const activeTextClass =
    'text-[var(--ui-text-active)] font-semibold';

  const zoomIconBtnClass = `min-h-[22px] min-w-[22px] flex items-center justify-center rounded-[4px] border border-transparent bg-transparent text-[11px] leading-none font-medium transition-colors toolbar-focus toolbar-hit ${
    isZoomLocked
      ? 'text-[var(--text-disabled)] opacity-55 cursor-not-allowed'
      : `${defaultTextHoverClass} cursor-pointer active:scale-95`
  }`;

  const propertyBadges: Array<{
    key: string;
    label: string;
    toneClass: string;
    title?: string;
    warning?: boolean;
  }> = [
    ...(stats.isTree
      ? [{
          key: 'tree',
          label: 'Tree',
          toneClass: isLight ? 'bg-[#dbeafe] border-[#60a5fa]' : 'bg-emerald-950/50 border-emerald-500/35',
        }]
      : []),
    ...(!stats.isTree && stats.isDAG
      ? [{
          key: 'dag',
          label: 'DAG',
          toneClass: isLight ? 'bg-[#dbeafe] border-[#60a5fa]' : 'bg-blue-950/50 border-blue-500/35',
        }]
      : []),
    ...(!stats.isTree && stats.isBipartite
      ? [{
          key: 'bipartite',
          label: 'Bipartite',
          toneClass: isLight ? 'bg-[#dbeafe] border-[#60a5fa]' : 'bg-purple-950/50 border-purple-500/35',
        }]
      : []),
    ...(stats.hasSelfLoops
      ? [{
          key: 'self-loop',
          label: 'Self-Loop',
          toneClass: isLight ? 'bg-[#fef3c7] border-[#B45309]/55' : 'bg-amber-950/50 border-amber-500/40',
          title: 'Warning: Self-loops detected',
          warning: true,
        }]
      : []),
    ...(stats.hasMultiEdges
      ? [{
          key: 'multi-edge',
          label: 'Multi-Edge',
          toneClass: isLight ? 'bg-[#fef3c7] border-[#B45309]/55' : 'bg-amber-950/50 border-amber-500/40',
          title: 'Warning: Multi-edges between same node pair',
          warning: true,
        }]
      : []),
  ];

  return (
    <footer
      data-tour="footer-status"
      className={`min-h-[30px] border-t safe-x safe-bottom flex items-center justify-between gap-2 text-[11px] font-sans select-none z-20 shrink-0 transition-colors text-[var(--text-primary)] ${
        isLight
          ? 'bg-[#f2f2f2] border-[#cfcfd4]'
          : 'bg-[var(--bg-surface)] border-[var(--border-color)]'
      }`}
    >
      {/* Left: Graph Metrics & Structure Tags */}
      <div className="flex items-center gap-2 min-w-0">
        <div
          className="flex items-center gap-1.5 font-mono text-[11px] leading-none tabular-nums shrink-0 text-[var(--text-primary)]"
        >
          <span>
            V<strong className="ml-1 font-semibold">{stats.nodeCount}</strong>
          </span>
          <span className="opacity-50" aria-hidden="true">
            /
          </span>
          <span>
            E<strong className="ml-1 font-semibold">{stats.edgeCount}</strong>
          </span>
          <span className="hidden sm:inline opacity-50" aria-hidden="true">
            /
          </span>
          <span className="hidden sm:inline">
            Comp<strong className="ml-1 font-semibold">{stats.componentCount}</strong>
          </span>
        </div>

        {propertyBadges.length > 0 && (
          <>
            <span
              role="separator"
              aria-orientation="vertical"
              className={`hidden sm:inline-block ${dividerClass}`}
            />
            <div className="hidden sm:flex items-center gap-1 overflow-hidden">
              {propertyBadges.map(badge => (
                <span
                  key={badge.key}
                  title={badge.title}
                  className={`h-[18px] inline-flex items-center gap-1 px-1.5 rounded-[4px] border text-[10px] leading-none font-medium tracking-wide whitespace-nowrap text-[var(--text-primary)] ${badge.toneClass}`}
                >
                  {badge.warning && <AlertTriangle size={10} aria-hidden="true" />}
                  <span>{badge.label}</span>
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Center: Active Mode & Hint */}
      <div
        className="hidden md:inline-flex items-center gap-1.5 text-[11px] leading-none font-sans whitespace-nowrap shrink-0 text-[var(--text-primary)]"
      >
        <span className="inline-flex items-center gap-1.5">
          <ToolIcon size={12} className="shrink-0" aria-hidden="true" />
          <span className="font-medium">{toolMeta.label}</span>
        </span>
        <span className="hidden xl:inline text-[11px]">
          · {activeTool === 'select' && isHorizontalPanLocked ? 'Vertical pan only (Up/Down)' : toolMeta.hint}
        </span>
      </div>

      {/* Right: Integrated Zoom, Lock Controls & Fit View */}
      <div
        role="toolbar"
        aria-label="Canvas zoom and movement locks"
        className="flex items-center shrink-0"
      >
        <div
          data-testid="footer-zoom-lock-box"
          className="flex items-center shrink-0"
        >
          {/* Zoom Controls Group */}
          <div role="group" aria-label="Zoom controls" className="inline-flex items-center">
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Zoom Out"
              aria-disabled={isZoomLocked}
              title={isZoomLocked ? 'Zoom locked (Z) — unlock to zoom out' : 'Zoom Out'}
              className={zoomIconBtnClass}
            >
              <ZoomOut size={12} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onResetZoom}
              aria-label="Reset zoom to 100%"
              aria-disabled={isZoomLocked}
              title={isZoomLocked ? 'Zoom locked (Z) — unlock to reset' : 'Reset Zoom to 100%'}
              className={`min-h-[22px] min-w-[38px] px-1 flex items-center justify-center rounded-[4px] border border-transparent bg-transparent font-mono text-[11px] leading-none font-medium tabular-nums transition-colors toolbar-focus ${
                isZoomLocked
                  ? 'text-[var(--text-disabled)] opacity-55 cursor-not-allowed'
                  : `${defaultTextHoverClass} cursor-pointer`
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
              <ZoomIn size={12} aria-hidden="true" />
            </button>
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className={`${dividerClass} mx-1.5`}
          />

          {/* Locks Group: Zoom Lock + Horizontal Pan Lock */}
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
                className={`min-h-[22px] min-w-[22px] flex items-center justify-center gap-1 px-1.5 rounded-[4px] border border-transparent bg-transparent text-[11px] leading-none font-sans font-medium transition-colors cursor-pointer toolbar-focus toolbar-hit ${
                  isZoomLocked ? activeTextClass : defaultTextHoverClass
                }`}
              >
                {isZoomLocked ? (
                  <Lock size={11} aria-hidden="true" />
                ) : (
                  <Unlock size={11} aria-hidden="true" />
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
                className={`min-h-[22px] min-w-[22px] flex items-center justify-center gap-1 px-1.5 rounded-[4px] border border-transparent bg-transparent text-[11px] leading-none font-sans font-medium transition-colors cursor-pointer toolbar-focus toolbar-hit ${
                  isHorizontalPanLocked ? activeTextClass : defaultTextHoverClass
                }`}
              >
                <ArrowUpDown size={11} aria-hidden="true" />
                {isHorizontalPanLocked && (
                  <Lock size={10} aria-hidden="true" className="hidden sm:inline opacity-90" />
                )}
                <span className="hidden lg:inline">Up/Down</span>
              </button>
            )}
          </div>
        </div>

        <span
          role="separator"
          aria-orientation="vertical"
          className={`${dividerClass} mx-1.5`}
        />

        {/* Fit View Action */}
        <button
          type="button"
          data-testid="footer-fit-btn"
          onClick={onFitView}
          aria-label="Fit graph to view"
          title="Fit Graph to View (F)"
          className={`min-h-[22px] min-w-[22px] flex items-center justify-center gap-1 px-1.5 rounded-[4px] border border-transparent bg-transparent text-[11px] leading-none font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 toolbar-focus toolbar-hit ${defaultTextHoverClass} active:scale-95`}
        >
          <Maximize2 size={11} aria-hidden="true" />
          <span className="hidden sm:inline">Fit</span>
        </button>
      </div>
    </footer>
  );
};
