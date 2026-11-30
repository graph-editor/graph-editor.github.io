import React from 'react';
import { CanvasTool, GraphStats, ThemeMode } from '../types/graph';
import {
  ZoomIn,
  ZoomOut,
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
      isLight ? 'bg-[#eaedf1] border-[#cdd5df] text-[#3f4752]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)]'
    }`}>
      {/* Left: Live Graph Statistics */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        <div className="flex items-center gap-1 sm:gap-2">
          <span>V:<strong className="text-blue-500 font-semibold ml-0.5">{stats.nodeCount}</strong></span>
          <span className={isLight ? 'text-slate-300' : 'text-neutral-700'}>|</span>
          <span>E:<strong className="text-indigo-500 font-semibold ml-0.5">{stats.edgeCount}</strong></span>
          <span className={`hidden xs:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>|</span>
          <span className="hidden xs:inline">Comp: <strong className="text-emerald-500 font-semibold">{stats.componentCount}</strong></span>
          <span className={`lg:hidden ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>|</span>
          <a
            href="./guides.html"
            className={`lg:hidden inline-flex items-center min-h-[24px] px-0.5 sm:px-1 text-[10.5px] font-sans font-medium transition-colors hover:underline ${
              isLight ? 'text-slate-600 hover:text-slate-900' : 'text-neutral-300 hover:text-white'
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
              isLight ? 'bg-emerald-100 border-emerald-300 text-emerald-800 font-semibold' : 'bg-emerald-950/60 border-emerald-500/30 text-emerald-400'
            }`}>
              Tree
            </span>
          )}
          {stats.isDAG && !stats.isTree && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-medium border ${
              isLight ? 'bg-blue-100 border-blue-300 text-blue-800 font-semibold' : 'bg-blue-950/60 border-blue-500/30 text-blue-400'
            }`}>
              DAG
            </span>
          )}
          {stats.isBipartite && !stats.isTree && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-medium border ${
              isLight ? 'bg-purple-100 border-purple-300 text-purple-800 font-semibold' : 'bg-purple-950/60 border-purple-500/30 text-purple-400'
            }`}>
              Bipartite
            </span>
          )}
          {stats.hasSelfLoops && (
            <span
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-sans font-medium border ${
                isLight ? 'bg-amber-100 border-amber-300 text-amber-900 font-semibold' : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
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
                isLight ? 'bg-amber-100 border-amber-300 text-amber-900 font-semibold' : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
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
      <div className={`hidden md:flex items-center gap-2 font-sans whitespace-nowrap shrink-0 ${isLight ? 'text-slate-600' : 'text-neutral-300'}`}>
        {activeTool === 'select' && (
          <span className="flex items-center gap-1.5">
            <MousePointer size={12} className="text-blue-500 shrink-0" />
            <span>Move Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Drag to reposition freely</span>
          </span>
        )}
        {activeTool === 'lasso' && (
          <span className="flex items-center gap-1.5">
            <Share2 size={12} className="text-blue-500 shrink-0" />
            <span>Lasso Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Draw freehand loop to multi-select</span>
          </span>
        )}
        {activeTool === 'node' && (
          <span className="flex items-center gap-1.5">
            <CircleDot size={12} className="text-blue-500 shrink-0" />
            <span>Add Node Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Click canvas to drop node • Esc to cancel</span>
          </span>
        )}
        {activeTool === 'edge' && (
          <span className="flex items-center gap-1.5">
            <Share2 size={12} className="text-blue-500 shrink-0" />
            <span>Connect Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Click source, then target • Esc to cancel</span>
          </span>
        )}
        {activeTool === 'pen' && (
          <span className="flex items-center gap-1.5">
            <Pencil size={12} className="text-blue-500 shrink-0" />
            <span>Pen Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Draw freehand ink • X for Eraser · Esc to exit</span>
          </span>
        )}
        {activeTool === 'eraser' && (
          <span className="flex items-center gap-1.5">
            <Eraser size={12} className="text-rose-500 shrink-0" />
            <span>Eraser Mode</span>
            <span className={`hidden xl:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Drag across ink strokes to erase • Esc to exit</span>
          </span>
        )}
        {activeTool === 'laser' && (
          <span className="flex items-center gap-1.5">
            <Sparkles size={12} className="text-rose-500 shrink-0" />
            <span>Laser Pointer</span>
            <span className={`hidden xl:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>•</span>
            <span className="hidden xl:inline text-[10.5px]">Hold &amp; point temporarily • Esc to exit</span>
          </span>
        )}

        <span className={`hidden lg:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>|</span>

        {/* Nodes & Edges, Guides, About & Authorship */}
        <a
          href="./node-edge-graph-editor.html"
          className={`hidden xl:inline text-[11px] font-medium transition-colors hover:underline ${
            isLight ? 'text-slate-600 hover:text-slate-900' : 'text-neutral-300 hover:text-white'
          }`}
          title="Nodes & Edges Graph Editor Guide"
        >
          Nodes &amp; Edges
        </a>
        <span className={`hidden xl:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>•</span>
        <a
          href="./about.html"
          className={`hidden lg:inline text-[11px] font-medium transition-colors hover:underline ${
            isLight ? 'text-slate-600 hover:text-slate-900' : 'text-neutral-300 hover:text-white'
          }`}
          title="About CP Graph Visualizer & Editor"
        >
          About
        </a>
        <span className={`hidden lg:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>•</span>
        <a
          href="./guides.html"
          className={`hidden lg:inline text-[11px] font-medium transition-colors hover:underline ${
            isLight ? 'text-slate-600 hover:text-slate-900' : 'text-neutral-300 hover:text-white'
          }`}
          title="Graph Algorithm & Input Format Guides"
        >
          Guides
        </a>
        <span className={`hidden lg:inline ${isLight ? 'text-slate-300' : 'text-neutral-700'}`}>•</span>
        <a
          href="https://github.com/mostafa-cse"
          target="_blank"
          rel="noreferrer"
          className={`hidden lg:flex items-center gap-1 text-[11px] font-medium transition-colors hover:underline ${
            isLight ? 'text-blue-600 hover:text-blue-700' : 'text-blue-400 hover:text-blue-300'
          }`}
          title="Author: Mostafa (https://github.com/mostafa-cse)"
        >
          <span className={isLight ? 'text-slate-600' : 'text-neutral-300'}>by</span>
          <span className="font-semibold">@mostafa-cse</span>
        </a>
      </div>

      {/* Right: Auto-Save Status, Zoom, Fit & Physics */}
      <div data-tour="physics-zoom" className="flex items-center gap-1 sm:gap-2 shrink-0">
        {saveStatus && (
          <div
            className={`hidden sm:flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-sans transition-all border ${
              isLight
                ? 'bg-[#f8f9fb] border-[#cdd5df] text-[#3f4752]'
                : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-secondary)]'
            }`}
            title="Auto-saved to browser local storage. Your graphs persist across page refreshes."
          >
            {saveStatus === 'saved' ? (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="font-medium text-emerald-700 dark:text-emerald-400">Saved</span>
              </>
            ) : (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span className="font-medium text-amber-700 dark:text-[var(--color-accent-strong)]">Saving...</span>
              </>
            )}
          </div>
        )}

        {/* Zoom Controls */}
        <div className={`flex items-center gap-0 sm:gap-1 px-0.5 sm:px-1 py-0.5 rounded border ${
          isLight ? 'bg-[#f8f9fb] border-[#cdd5df] text-[#1f2328] shadow-2xs' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-primary)]'
        }`}>
          <button
            onClick={onZoomOut}
            className={`p-0.5 sm:p-1 touch-target-compact flex items-center justify-center rounded transition-colors cursor-pointer ${isLight ? 'hover:text-[#1f2328] hover:bg-[#eaedf1] text-[#3f4752]' : 'hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'}`}
            title="Zoom Out (-)"
            aria-label="Zoom out"
          >
            <ZoomOut size={12} />
          </button>
          <button
            onClick={onResetZoom}
            className={`px-0.5 sm:px-1.5 py-0.5 touch-target-compact flex items-center justify-center text-[10px] font-mono cursor-pointer font-medium ${isLight ? 'text-[#1f2328] hover:text-black' : 'text-[var(--text-primary)] hover:text-white'}`}
            title="Reset Zoom to 100%"
            aria-label={`${Math.round(zoomScale * 100)}% — Reset zoom to 100%`}
          >
            {Math.round(zoomScale * 100)}%
          </button>
          <button
            onClick={onZoomIn}
            className={`p-0.5 sm:p-1 touch-target-compact flex items-center justify-center rounded transition-colors cursor-pointer ${isLight ? 'hover:text-[#1f2328] hover:bg-[#eaedf1] text-[#3f4752]' : 'hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'}`}
            title="Zoom In (+)"
            aria-label="Zoom in"
          >
            <ZoomIn size={12} />
          </button>
        </div>

        <button
          onClick={onFitView}
          className={`p-1 touch-target-compact flex items-center justify-center rounded transition-colors cursor-pointer border ${isLight ? 'bg-[#f8f9fb] border-[#cdd5df] text-[#3f4752] hover:text-[#1f2328] hover:bg-white shadow-2xs' : 'border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'}`}
          title="Fit Graph to View (F)"
          aria-label="Fit graph to view"
        >
          <Maximize2 size={13} />
        </button>

        <div className={`w-[1px] h-3 hidden min-[375px]:block ${isLight ? 'bg-[#cdd5df]' : 'bg-[var(--border-color)]'}`} />

        {/* Physics Simulation Toggle */}
        <button
          onClick={onTogglePhysics}
          aria-label={isPhysicsActive ? 'Pause organic physics simulation' : 'Start organic physics simulation'}
          className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 touch-target-compact rounded text-[11px] font-medium transition-colors cursor-pointer border ${
            isPhysicsActive
              ? isLight
                ? 'bg-blue-100 text-blue-800 border-blue-300 font-semibold shadow-2xs'
                : 'bg-[var(--accent-soft-bg)] text-[var(--accent-soft-text)] border-[var(--color-accent)]/55 font-semibold'
              : isLight
              ? 'bg-[#f8f9fb] hover:bg-white border-[#cdd5df] text-[#3f4752] hover:text-[#1f2328] shadow-2xs'
              : 'border-transparent hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
          title="Toggle Organic Physics Simulation (Space)"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isPhysicsActive ? (isLight ? 'bg-blue-500 animate-pulse' : 'bg-[var(--color-accent)] animate-pulse') : isLight ? 'bg-slate-400' : 'bg-[var(--text-disabled)]'}`} />
          <span className="hidden xs:inline">Physics</span>
          <span className="xs:hidden text-[10px]">Phy</span>
        </button>
      </div>
    </footer>
  );
};
