import React, { useEffect, useRef } from 'react';
import { Pencil, Highlighter, Eraser, Trash2, Check } from 'lucide-react';
import { CanvasTool, InkColor, InkMode, InkSizePreset, LaserColor, ThemeMode } from '../types/graph';
import {
  INK_COLOR_ORDER,
  LASER_COLOR_ORDER,
  getInkColorLabel,
  resolveInkStrokeColor,
  resolveLaserPalette,
} from '../utils/ink';
import { attachToolbarRovingFocusFallback } from '../utils/toolbarRovingFocus';

interface WhiteboardToolbarProps {
  activeTool: CanvasTool;
  penMode: InkMode;
  penColor: InkColor;
  penSize: InkSizePreset;
  laserColor: LaserColor;
  strokeCount: number;
  theme?: ThemeMode;
  onSelectPenMode: (mode: InkMode) => void;
  onSelectEraser: () => void;
  onSelectPenColor: (color: InkColor) => void;
  onSelectPenSize: (size: InkSizePreset) => void;
  onSelectLaserColor: (color: LaserColor) => void;
  onClearInk: () => void;
  onExitTool: () => void;
}

const SIZE_LABELS: { id: InkSizePreset; label: string; dotPx: number }[] = [
  { id: 'sm', label: 'Thin', dotPx: 4 },
  { id: 'md', label: 'Medium', dotPx: 7 },
  { id: 'lg', label: 'Thick', dotPx: 11 },
];

export const WhiteboardToolbar: React.FC<WhiteboardToolbarProps> = ({
  activeTool,
  penMode,
  penColor,
  penSize,
  laserColor,
  strokeCount,
  theme = 'dark',
  onSelectPenMode,
  onSelectEraser,
  onSelectPenColor,
  onSelectPenSize,
  onSelectLaserColor,
  onClearInk,
  onExitTool,
}) => {
  const barRef = useRef<HTMLDivElement>(null);
  const isLight = theme === 'light';
  const isInkContext = activeTool === 'pen' || activeTool === 'eraser';
  const isLaserContext = activeTool === 'laser';

  useEffect(() => {
    if (!isInkContext && !isLaserContext) return;
    return attachToolbarRovingFocusFallback(barRef.current);
  }, [isInkContext, isLaserContext]);

  if (!isInkContext && !isLaserContext) return null;

  const surfaceCls = isLight
    ? 'bg-[#C5CBD3]/95 border-[#8E97A4] text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.06)]'
    : 'bg-[var(--bg-surface)]/95 border-[var(--border-color)] text-[var(--text-primary)] shadow-2xl';
  const sepCls = `w-px h-4 border-l shrink-0 ${isLight ? 'border-[#8E97A4]' : 'border-[var(--border-color)]'}`;
  const btnBaseCls =
    'min-h-[26px] min-w-[26px] flex items-center justify-center gap-1 px-2 rounded-md text-xs font-medium border transition-colors cursor-pointer toolbar-focus';

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label={isLaserContext ? 'Laser pointer options' : 'Whiteboard pen and eraser options'}
      {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
      className={`absolute top-2.5 inset-x-0 mx-auto w-fit z-30 max-w-[calc(100%-1rem)] backdrop-blur-xl border rounded-xl px-2 py-1.5 flex flex-wrap items-center justify-center gap-1.5 select-none ${surfaceCls}`}
      onPointerDown={e => e.stopPropagation()}
      onMouseDown={e => e.stopPropagation()}
      onTouchStart={e => e.stopPropagation()}
    >
      {isInkContext ? (
        <>
          {/* Pen / Highlighter / Eraser Mode Selector */}
          <div role="group" aria-label="Drawing instrument" className="flex items-center gap-0.5">
            <button
              type="button"
              aria-pressed={activeTool === 'pen' && penMode === 'pen'}
              aria-label="Pen ink"
              title="Pen (P)"
              onClick={() => onSelectPenMode('pen')}
              className={`${btnBaseCls} ${
                activeTool === 'pen' && penMode === 'pen'
                  ? isLight
                    ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8] font-semibold'
                    : 'bg-blue-600 border-transparent text-white shadow-xs'
                  : isLight
                  ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#AAB1BC]'
                  : 'border-transparent text-neutral-300 hover:text-white hover:bg-neutral-800'
              }`}
            >
              <Pencil size={13} aria-hidden="true" />
              <span className="hidden sm:inline">Pen</span>
            </button>

            <button
              type="button"
              aria-pressed={activeTool === 'pen' && penMode === 'highlighter'}
              aria-label="Highlighter marker"
              title="Translucent Highlighter"
              onClick={() => onSelectPenMode('highlighter')}
              className={`${btnBaseCls} ${
                activeTool === 'pen' && penMode === 'highlighter'
                  ? isLight
                    ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8] font-semibold'
                    : 'bg-amber-500 border-transparent text-slate-950 font-semibold shadow-xs'
                  : isLight
                  ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#AAB1BC]'
                  : 'border-transparent text-neutral-300 hover:text-white hover:bg-neutral-800'
              }`}
            >
              <Highlighter size={13} aria-hidden="true" />
              <span className="hidden sm:inline">Highlight</span>
            </button>

            <button
              type="button"
              aria-pressed={activeTool === 'eraser'}
              aria-label="Stroke eraser"
              title="Eraser — drag over strokes to erase (X)"
              onClick={onSelectEraser}
              className={`${btnBaseCls} ${
                activeTool === 'eraser'
                  ? isLight
                    ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8] font-semibold'
                    : 'bg-rose-600 border-transparent text-white shadow-xs'
                  : isLight
                  ? 'border-transparent text-[#2D3644] hover:text-[#111318] hover:bg-[#AAB1BC]'
                  : 'border-transparent text-neutral-300 hover:text-white hover:bg-neutral-800'
              }`}
            >
              <Eraser size={13} aria-hidden="true" />
              <span className="hidden sm:inline">Eraser</span>
            </button>
          </div>

          <span role="separator" aria-orientation="vertical" className={sepCls} />

          {/* Ink Color Swatches */}
          <div role="group" aria-label="Ink color" className="flex items-center gap-1 px-0.5">
            {INK_COLOR_ORDER.map(color => {
              const hex = resolveInkStrokeColor(color, theme);
              const selected = activeTool === 'pen' && penColor === color;
              return (
                <button
                  key={color}
                  type="button"
                  aria-label={getInkColorLabel(color)}
                  aria-pressed={selected}
                  title={getInkColorLabel(color)}
                  onClick={() => onSelectPenColor(color)}
                  className={`min-h-[24px] min-w-[24px] rounded-full flex items-center justify-center transition-transform cursor-pointer toolbar-focus ${
                    selected
                      ? isLight
                        ? 'ring-2 ring-[#1D4ED8] ring-offset-2 ring-offset-[#C5CBD3] scale-105'
                        : 'ring-2 ring-white ring-offset-2 ring-offset-neutral-950 scale-105'
                      : 'hover:scale-110 opacity-85 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border ${
                      isLight ? 'border-[#9199A6]' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <span role="separator" aria-orientation="vertical" className={sepCls} />

          {/* Stroke Width Presets */}
          <div role="group" aria-label="Stroke size" className="flex items-center gap-0.5">
            {SIZE_LABELS.map(sz => {
              const active = activeTool === 'pen' && penSize === sz.id;
              return (
                <button
                  key={sz.id}
                  type="button"
                  aria-pressed={active}
                  aria-label={`${sz.label} stroke`}
                  title={`${sz.label} stroke`}
                  onClick={() => onSelectPenSize(sz.id)}
                  className={`min-h-[26px] min-w-[26px] px-1.5 rounded-md border flex items-center justify-center transition-colors cursor-pointer toolbar-focus ${
                    active
                      ? isLight
                        ? 'bg-[#9DBDF0] text-[#1D4ED8] border-[#1D4ED8]'
                        : 'bg-neutral-800 border-neutral-500 text-white'
                      : isLight
                      ? 'border-transparent text-[#2D3644] hover:bg-[#AAB1BC] hover:text-[#111318]'
                      : 'border-transparent text-neutral-400 hover:bg-neutral-800/80'
                  }`}
                >
                  <span
                    className="rounded-full bg-current"
                    style={{ width: `${sz.dotPx}px`, height: `${sz.dotPx}px` }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <span role="separator" aria-orientation="vertical" className={sepCls} />

          {/* Clear Tab Ink & Done */}
          <button
            type="button"
            aria-label="Clear all pen strokes on current graph"
            aria-disabled={strokeCount === 0}
            title={strokeCount > 0 ? `Clear ${strokeCount} stroke(s) on current graph` : 'No ink strokes to clear'}
            onClick={() => {
              if (strokeCount > 0) onClearInk();
            }}
            className={`${btnBaseCls} border-transparent ${
              strokeCount === 0
                ? 'opacity-40 cursor-not-allowed'
                : isLight
                ? 'text-[#2D3644] hover:text-[#DC2626] hover:bg-[#FEF2F2]'
                : 'text-rose-400 hover:bg-rose-950/50'
            }`}
          >
            <Trash2 size={13} aria-hidden="true" />
            <span className="hidden md:inline">Clear Ink</span>
          </button>

          <button
            type="button"
            aria-label="Done drawing"
            title="Exit drawing mode (Esc)"
            onClick={onExitTool}
            className={`${btnBaseCls} border-transparent ${
              isLight
                ? 'bg-[#1D4ED8] text-[#E2E8F0] hover:bg-[#1E40AF]'
                : 'bg-neutral-100 text-neutral-950 hover:bg-white'
            }`}
          >
            <Check size={13} aria-hidden="true" />
            <span>Done</span>
          </button>
        </>
      ) : (
        <>
          {/* Laser Pointer Beam Colors */}
          <div role="group" aria-label="Laser color" className="flex items-center gap-1.5 px-1">
            {LASER_COLOR_ORDER.map(lc => {
              const pal = resolveLaserPalette(lc);
              const selected = laserColor === lc;
              return (
                <button
                  key={lc}
                  type="button"
                  aria-label={pal.label}
                  aria-pressed={selected}
                  title={pal.label}
                  onClick={() => onSelectLaserColor(lc)}
                  className={`min-h-[24px] min-w-[24px] rounded-full flex items-center justify-center cursor-pointer toolbar-focus transition-transform ${
                    selected
                      ? isLight
                        ? 'ring-2 ring-[#1D4ED8] ring-offset-2 ring-offset-[#C5CBD3] scale-105'
                        : 'ring-2 ring-white ring-offset-2 ring-offset-neutral-950 scale-105'
                      : 'opacity-80 hover:opacity-100 hover:scale-110'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: pal.swatch, boxShadow: `0 0 8px ${pal.halo}` }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <span role="separator" aria-orientation="vertical" className={sepCls} />

          <span className={`hidden sm:inline text-[11px] font-medium px-1 ${isLight ? 'text-[#2D3644]' : 'text-neutral-300'}`}>
            Draw like a pen · fades gradually on release
          </span>

          <button
            type="button"
            aria-label="Exit laser pointer"
            title="Exit laser mode (Esc)"
            onClick={onExitTool}
            className={`${btnBaseCls} border-transparent ${
              isLight
                ? 'bg-[#1D4ED8] text-[#E2E8F0] hover:bg-[#1E40AF]'
                : 'bg-neutral-100 text-neutral-950 hover:bg-white'
            }`}
          >
            <Check size={13} aria-hidden="true" />
            <span>Done</span>
          </button>
        </>
      )}
    </div>
  );
};
