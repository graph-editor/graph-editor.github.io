import React from 'react';
import { CanvasTool, GraphStats, ThemeMode } from '../types/graph';
import {
  ZoomIn,
  ZoomOut,
  Lock,
  Unlock,
  Maximize2,
  Play,
  Pause,
  Pin,
  AlertTriangle,
  Layers,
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
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitView: () => void;
  isPhysicsActive: boolean;
  onTogglePhysics: () => void;
  theme?: ThemeMode;
  saveStatus?: 'saved' | 'saving';
}

export const BottomStatusBar: React.FC<BottomStatusBarProps> = ({
  stats,
  activeTool,
  zoomScale,
  isZoomLocked = false,
  onToggleZoomLock,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitView,
  isPhysicsActive,
  onTogglePhysics,
  theme = 'dark',
  saveStatus,
}) => {
  const isLight = theme === 'light';
  return (
    <footer className={`min-h-8 sm:min-h-9 border-t safe-x safe-bottom flex items-center justify-between text-[11px] font-mono select-none z-20 shrink-0 overflow-x-auto no-scrollbar gap-1 sm:gap-2 2xl:gap-3 transition-colors ${
      isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#2D3644]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)]'
    }`}>
      {/* Left: Live Graph Statistics */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        <div className="flex items-center gap-1 sm:gap-2">
          <span>V:<strong className={`${isLight ? 'text-[#111318]' : 'text-blue-500'} font-semibold ml-0.5`}>{stats.nodeCount}</strong></span>
          <span className={isLight ? 'text-[#8E97A4]' : 'text-neutral-700'}>|</span>
          <span>E:<strong className={`${isLight ? 'text-[#111318]' : 'text-indigo-500'} font-semibold ml-0.5`}>{stats.edgeCount}</strong></span>
          <span className={`hidden xs:inline ${isLight ? 'text-[#8E97A4]' : 'text-neutral-700'}`}>|</span>
          <span className="hidden xs:inline">Comp: <strong className={`${isLight ? 'text-[#111318]' : 'text-emerald-500'} font-semibold`}>{stats.componentCount}</strong></span>
          <span className={`lg:hidden ${isLight ? 'text-[#8E97A4]' : 'text-neutral-700'}`}>|</span>
          <a
            href="./guides.html"
            className={`lg:hidden inline-flex items-center min-h-[24px] px-0.5 sm:px-1 text-[10.5px] font-sans font-medium transition-colors hover:underline ${
              isLight ? 'text-[#2D3644] hover:text-[#111318]' : 'text-neutral-300 hover:text-white'
            }`}
            title="Graph Editor & Algorithm Guides"
          >
            Guides
          </a>
        </div>

        {/* Status badges */}
        <div className="hidden sm:flex items-center gap-1.5 ml-2">
          {stats.isTree && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-medium border ${
              isLight ? 'bg-[#9DBDF0] border-[#5E8FE0] text-[#1D4ED8] font-semibold' : 'bg-emerald-950/60 border-emerald-500/30 text-emerald-400'
            }`}>
              Tree
            </span>
          )}
          {stats.isDAG && !stats.isTree && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-medium border ${
              isLight ? 'bg-[#9DBDF0] border-[#5E8FE0] text-[#1D4ED8] font-semibold' : 'bg-blue-950/60 border-blue-500/30 text-blue-400'
            }`}>
              DAG
            </span>
          )}
          {stats.isBipartite && !stats.isTree && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-medium border ${
              isLight ? 'bg-[#9DBDF0] border-[#5E8FE0] text-[#1D4ED8] font-semibold' : 'bg-purple-950/60 border-purple-500/30 text-purple-400'
            }`}>
              Bipartite
            </span>
          )}
          {stats.hasSelfLoops && (
            <span
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-sans font-medium border ${
                isLight ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#D97706] font-semibold' : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
              }`}
              title="Warning: Self-loops detected"
            >
              <AlertTriangle size={10} />
              <span>Self-Loop</span>
            </span>
          )}
          {stats.hasMultiEdges && (
            <span
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-sans font-medium border ${
                isLight ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#D97706] font-semibold' : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
              }`}
              title="Warning: Multi-edges between same node pair"
            >
              <AlertTriangle size={10} />
              <span>Multi-Edge</span>
            </span>
          )}
        </div>
      </div>

      {/* Center: Active Tool & Mode Hint */}
      <div className={`hidden md:flex items-center gap-2 font-sans whitespace-nowrap shrink-0 ${isLight ? 'text-[#2D3644]' : 'text-neutral-300'}`}>
        {activeTool === 'select' && (
          <span className="flex items-center gap-1.5">
            <MousePointer size={12} className={`${isLight ? 'text-[#1D4ED8]' : 'text-blue-500'} shrink-0`} />
            <span className={isLight ? 'text-[#111318] font-medium' : ''}>Move Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-[#9199A6]' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Drag to reposition freely</span>
          </span>
        )}
        {activeTool === 'lasso' && (
          <span className="flex items-center gap-1.5">
            <Share2 size={12} className={`${isLight ? 'text-[#1D4ED8]' : 'text-blue-500'} shrink-0`} />
            <span className={isLight ? 'text-[#111318] font-medium' : ''}>Lasso Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-[#9199A6]' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Draw freehand loop to multi-select</span>
          </span>
        )}
        {activeTool === 'node' && (
          <span className="flex items-center gap-1.5">
            <CircleDot size={12} className={`${isLight ? 'text-[#1D4ED8]' : 'text-blue-500'} shrink-0`} />
            <span className={isLight ? 'text-[#111318] font-medium' : ''}>Add Node Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-[#9199A6]' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Click canvas to drop node • Esc to cancel</span>
          </span>
        )}
        {activeTool === 'edge' && (
          <span className="flex items-center gap-1.5">
            <Share2 size={12} className={`${isLight ? 'text-[#1D4ED8]' : 'text-blue-500'} shrink-0`} />
            <span className={isLight ? 'text-[#111318] font-medium' : ''}>Connect Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-[#9199A6]' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Click source, then target • Esc to cancel</span>
          </span>
        )}
        {activeTool === 'pen' && (
          <span className="flex items-center gap-1.5">
            <Pencil size={12} className={`${isLight ? 'text-[#1D4ED8]' : 'text-blue-500'} shrink-0`} />
            <span className={isLight ? 'text-[#111318] font-medium' : ''}>Pen Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-[#9199A6]' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Draw freehand ink • X for Eraser · Esc to exit</span>
          </span>
        )}
        {activeTool === 'eraser' && (
          <span className="flex items-center gap-1.5">
            <Eraser size={12} className={`${isLight ? 'text-[#DC2626]' : 'text-rose-500'} shrink-0`} />
            <span className={isLight ? 'text-[#111318] font-medium' : ''}>Eraser Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-[#9199A6]' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Drag across ink strokes to erase • Esc to exit</span>
          </span>
        )}
        {activeTool === 'laser' && (
          <span className="flex items-center gap-1.5">
            <Sparkles size={12} className={`${isLight ? 'text-[#DC2626]' : 'text-rose-500'} shrink-0`} />
            <span className={isLight ? 'text-[#111318] font-medium' : ''}>Laser Pointer</span>
            <span className={`hidden xl:inline ${isLight ? 'text-[#9199A6]' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Hold &amp; point temporarily • Esc to exit</span>
          </span>
        )}

        <span className={`hidden lg:inline ${isLight ? 'text-[#9199A6]' : 'text-neutral-700'}`}>|</span>

        {/* Nodes & Edges, Guides, About & Authorship */}
        <a
          href="./node-edge-graph-editor.html"
          className={`hidden xl:inline text-[11px] font-medium transition-colors hover:underline ${
            isLight ? 'text-[#2D3644] hover:text-[#111318]' : 'text-neutral-300 hover:text-white'
          }`}
          title="Nodes & Edges Graph Editor Guide"
        >
          Nodes &amp; Edges
        </a>
        <span className={`hidden xl:inline ${isLight ? 'text-[#9199A6]' : 'text-neutral-700'}`}>•</span>
        <a
          href="./about.html"
          className={`hidden lg:inline text-[11px] font-medium transition-colors hover:underline ${
            isLight ? 'text-[#2D3644] hover:text-[#111318]' : 'text-neutral-300 hover:text-white'
          }`}
          title="About CP Graph Visualizer & Editor"
        >
          About
        </a>
        <span className={`hidden lg:inline ${isLight ? 'text-[#9199A6]' : 'text-neutral-700'}`}>•</span>
        <a
          href="./guides.html"
          className={`hidden lg:inline text-[11px] font-medium transition-colors hover:underline ${
            isLight ? 'text-[#2D3644] hover:text-[#111318]' : 'text-neutral-300 hover:text-white'
          }`}
          title="Graph Algorithm & Input Format Guides"
        >
          Guides
        </a>
        <span className={`hidden lg:inline ${isLight ? 'text-[#9199A6]' : 'text-neutral-700'}`}>•</span>
        <a
          href="https://github.com/mostafa-cse"
          target="_blank"
          rel="noreferrer"
          className={`hidden lg:flex items-center gap-1 text-[11px] font-medium transition-colors hover:underline ${
            isLight ? 'text-[#1D4ED8] hover:text-[#1D4ED8]' : 'text-blue-400 hover:text-blue-300'
          }`}
          title="Author: Mostafa (https://github.com/mostafa-cse)"
        >
          <span className={isLight ? 'text-[#2D3644]' : 'text-neutral-300'}>by</span>
          <span className="font-semibold">@mostafa-cse</span>
        </a>
      </div>

      {/* Right: Auto-Save Status, Zoom, Fit & Physics */}
      <div data-tour="physics-zoom" className="flex items-center gap-1 sm:gap-2 shrink-0">
        {saveStatus && (
          <div
            className={`hidden sm:flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-sans transition-all border ${
              isLight
                ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#2D3644]'
                : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-secondary)]'
            }`}
            title="Auto-saved to browser local storage. Your graphs persist across page refreshes."
          >
            {saveStatus === 'saved' ? (
              <>
                <span className={`w-1.5 h-1.5 rounded-full ${isLight ? 'bg-[#059669]' : 'bg-emerald-500'}`} />
                <span className={`font-medium ${isLight ? 'text-[#111318]' : 'text-emerald-700 dark:text-emerald-400'}`}>Saved</span>
              </>
            ) : (
              <>
                <span className={`w-1.5 h-1.5 rounded-full ${isLight ? 'bg-[#1D4ED8]' : 'bg-amber-500'} animate-pulse`} />
                <span className={`font-medium ${isLight ? 'text-[#1D4ED8]' : 'text-amber-700 dark:text-[var(--color-accent-strong)]'}`}>Saving...</span>
              </>
            )}
          </div>
        )}

        {/* Zoom Controls & Lock Toggle */}
        <div className={`flex items-center gap-0 sm:gap-1 px-0.5 sm:px-1 py-0.5 rounded border transition-colors ${
          isZoomLocked
            ? isLight
              ? 'bg-[#AAB1BC] border-[#5E8FE0] text-[#111318]'
              : 'bg-[var(--bg-surface-elevated)] border-[var(--color-accent)]/55 text-[var(--text-primary)]'
            : isLight
            ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#111318]'
            : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-primary)]'
        }`}>
          <button
            type="button"
            onClick={onZoomOut}
            disabled={isZoomLocked}
            aria-disabled={isZoomLocked}
            className={`p-0.5 sm:p-1 touch-target-compact flex items-center justify-center rounded transition-colors ${
              isZoomLocked
                ? 'opacity-40 cursor-not-allowed'
                : isLight
                ? 'cursor-pointer hover:text-[#111318] hover:bg-[#9DA5B1] text-[#2D3644]'
                : 'cursor-pointer hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
            title={isZoomLocked ? 'Zoom locked (press Z to unlock)' : 'Zoom Out (-)'}
            aria-label="Zoom out"
          >
            <ZoomOut size={12} />
          </button>
          <button
            type="button"
            onClick={onResetZoom}
            disabled={isZoomLocked}
            aria-disabled={isZoomLocked}
            className={`px-0.5 sm:px-1.5 py-0.5 touch-target-compact flex items-center justify-center text-[10px] font-mono font-medium ${
              isZoomLocked
                ? 'opacity-70 cursor-not-allowed'
                : isLight
                ? 'cursor-pointer text-[#111318] hover:text-[#1D4ED8]'
                : 'cursor-pointer text-[var(--text-primary)] hover:text-white'
            }`}
            title={isZoomLocked ? 'Zoom locked (press Z to unlock)' : 'Reset Zoom to 100%'}
            aria-label={`${Math.round(zoomScale * 100)}% — Reset zoom to 100%`}
          >
            {Math.round(zoomScale * 100)}%
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            disabled={isZoomLocked}
            aria-disabled={isZoomLocked}
            className={`p-0.5 sm:p-1 touch-target-compact flex items-center justify-center rounded transition-colors ${
              isZoomLocked
                ? 'opacity-40 cursor-not-allowed'
                : isLight
                ? 'cursor-pointer hover:text-[#111318] hover:bg-[#9DA5B1] text-[#2D3644]'
                : 'cursor-pointer hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
            title={isZoomLocked ? 'Zoom locked (press Z to unlock)' : 'Zoom In (+)'}
            aria-label="Zoom in"
          >
            <ZoomIn size={12} />
          </button>
          {onToggleZoomLock && (
            <>
              <span className={`w-px h-3 mx-0.5 ${isLight ? 'bg-[#8E97A4]' : 'bg-[var(--border-color)]'}`} aria-hidden="true" />
              <button
                type="button"
                onClick={onToggleZoomLock}
                aria-pressed={isZoomLocked}
                aria-label={isZoomLocked ? 'Unlock canvas zoom' : 'Lock canvas zoom'}
                title={isZoomLocked ? 'Unlock canvas zoom (Z)' : 'Lock canvas zoom (Z)'}
                className={`p-0.5 sm:p-1 touch-target-compact flex items-center justify-center rounded transition-colors cursor-pointer ${
                  isZoomLocked
                    ? isLight
                      ? 'bg-[#9DBDF0] text-[#1D4ED8]'
                      : 'bg-[var(--accent-soft-bg)] text-[var(--accent-soft-text)]'
                    : isLight
                    ? 'text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {isZoomLocked ? <Lock size={11} /> : <Unlock size={11} />}
              </button>
            </>
          )}
        </div>

        <button
          onClick={onFitView}
          className={`p-1 touch-target-compact flex items-center justify-center rounded transition-colors cursor-pointer border ${isLight ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#2D3644] hover:text-[#111318] hover:bg-[#9DA5B1]' : 'border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'}`}
          title={isZoomLocked ? 'Center graph at locked zoom (F)' : 'Fit Graph to View (F)'}
          aria-label="Fit graph to view"
        >
          <Maximize2 size={13} />
        </button>

        <div className={`w-[1px] h-3 hidden min-[375px]:block ${isLight ? 'bg-[#9DA5B1]' : 'bg-[var(--border-color)]'}`} />

        {/* Physics Simulation Toggle */}
        <button
          onClick={onTogglePhysics}
          aria-label={isPhysicsActive ? 'Pause organic physics simulation' : 'Start organic physics simulation'}
          className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 touch-target-compact rounded text-[11px] font-medium transition-colors cursor-pointer border ${
            isPhysicsActive
              ? isLight
                ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8] font-semibold'
                : 'bg-[var(--accent-soft-bg)] text-[var(--accent-soft-text)] border-[var(--color-accent)]/55 font-semibold'
              : isLight
              ? 'bg-[#AAB1BC] hover:bg-[#9DA5B1] border-[#8E97A4] text-[#111318]'
              : 'border-transparent hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
          title="Toggle Organic Physics Simulation (Space)"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isPhysicsActive ? (isLight ? 'bg-[#1D4ED8] animate-pulse' : 'bg-[var(--color-accent)] animate-pulse') : isLight ? 'bg-[#2D3644]' : 'bg-[var(--text-disabled)]'}`} />
          <span className="hidden xs:inline">Physics</span>
          <span className="xs:hidden text-[10px]">Phy</span>
        </button>
      </div>
    </footer>
  );
};
