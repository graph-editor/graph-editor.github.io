import React, { useState, useRef, useEffect, useId, useCallback } from 'react';
import {
  GripVertical,
  Bold,
  Code2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Copy,
  Trash2,
  Minus,
  Plus,
  Highlighter,
} from 'lucide-react';
import { GraphTextItem, NoteColor, CanvasTextAlign, ThemeMode } from '../types/graph';
import {
  CANVAS_TEXT_COLORS,
  CANVAS_TEXT_MONO_STACK,
  CANVAS_TEXT_SANS_STACK,
  resolveCanvasTextBackdropColor,
  resolveCanvasTextInkColor,
} from '../utils/canvasTextTheme';

interface CanvasTextItemProps {
  item: GraphTextItem;
  viewScale: number;
  theme?: ThemeMode;
  isSelected?: boolean;
  autoFocus?: boolean;
  onSelect?: (id: string | null) => void;
  onUpdateText: (id: string, updates: Partial<GraphTextItem>) => void;
  onCommitHistory?: () => void;
  onDeleteText: (id: string) => void;
  onDuplicateText?: (id: string) => void;
  onBringToFront?: (id: string) => void;
  onAnnounceStatus?: (message: string) => void;
}

const DEFAULT_FONT_SIZE = 16;
const MIN_FONT_SIZE = 10;
const MAX_FONT_SIZE = 56;
const MIN_WIDTH = 90;
const MAX_WIDTH = 640;
const DEFAULT_MAX_AUTO_WIDTH = 420;
const LINE_HEIGHT = 1.35;

const SIZE_PRESETS: { label: string; size: number }[] = [
  { label: 'S', size: 13 },
  { label: 'M', size: 16 },
  { label: 'L', size: 22 },
  { label: 'XL', size: 30 },
];

export const CanvasTextItem: React.FC<CanvasTextItemProps> = ({
  item,
  viewScale,
  theme = 'dark',
  isSelected = false,
  autoFocus = false,
  onSelect,
  onUpdateText,
  onCommitHistory,
  onDeleteText,
  onDuplicateText,
  onBringToFront,
  onAnnounceStatus,
}) => {
  const isLight = theme === 'light';
  const rootRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const textareaId = useId();

  const [isEditing, setIsEditing] = useState(Boolean(autoFocus));
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [toolbarPlacement, setToolbarPlacement] = useState<{
    below: boolean;
    alignRight: boolean;
    maxToolbarW: number;
  }>({ below: false, alignRight: false, maxToolbarW: 720 });

  const fontSize = item.fontSize ?? DEFAULT_FONT_SIZE;
  const isBold = item.fontWeight === 'bold';
  const isMono = item.fontFamily === 'mono';
  const textAlign: CanvasTextAlign = item.textAlign ?? 'left';
  const colorKey: NoteColor = item.color ?? 'neutral';
  const isSoftBackdrop = item.backdrop === 'soft';

  const inkColor = resolveCanvasTextInkColor(colorKey, isLight);
  const backdropBg = resolveCanvasTextBackdropColor(isLight);
  const safeScale = viewScale || 1;
  const toolbarScale = Math.max(0.75, Math.min(1.4, 1 / safeScale));

  const dragStateRef = useRef<{
    pointerStartX: number;
    pointerStartY: number;
    itemStartX: number;
    itemStartY: number;
    moved: boolean;
  } | null>(null);

  const resizeStateRef = useRef<{
    startX: number;
    startWidth: number;
  } | null>(null);
  const toolbarInteractingRef = useRef(false);

  // Sync newly added auto-focus state cleanly
  useEffect(() => {
    if (autoFocus) {
      setIsEditing(true);
    }
  }, [autoFocus]);

  const showToolbar = isSelected || isEditing;

  // Edge-aware toolbar placement: flip below if near top canvas edge, align right if near right edge
  useEffect(() => {
    if (!showToolbar) return;
    const updatePlacement = () => {
      const rootEl = rootRef.current;
      if (!rootEl) return;
      const rr = rootEl.getBoundingClientRect();
      const canvasEl = rootEl.closest('main');
      const cr = canvasEl ? canvasEl.getBoundingClientRect() : new DOMRect(0, 0, window.innerWidth, window.innerHeight);
      const barRect = toolbarRef.current?.getBoundingClientRect();
      const barH = barRect?.height && barRect.height > 0 ? barRect.height : 44;
      const barW = barRect?.width && barRect.width > 0 ? barRect.width : 580;

      const below = rr.top - barH - 12 < cr.top && rr.bottom + barH + 12 <= cr.bottom;
      const alignRight = rr.left + barW > cr.right - 8 && rr.right - barW >= cr.left + 8;
      const maxToolbarW = Math.max(240, Math.floor((cr.width - 16) / toolbarScale));

      setToolbarPlacement(prev =>
        prev.below === below && prev.alignRight === alignRight && prev.maxToolbarW === maxToolbarW
          ? prev
          : { below, alignRight, maxToolbarW }
      );
    };
    updatePlacement();
    window.addEventListener('resize', updatePlacement);
    return () => window.removeEventListener('resize', updatePlacement);
  }, [showToolbar, item.x, item.y, item.width, item.text, fontSize, toolbarScale]);

  // Focus textarea reliably when entering edit mode
  useEffect(() => {
    if (!isEditing) return;
    const focusNow = () => {
      const el = textareaRef.current;
      if (!el) return;
      if (document.activeElement !== el) {
        el.focus({ preventScroll: true });
      }
      const len = el.value.length;
      el.setSelectionRange(len, len);
    };
    focusNow();
    const timer = setTimeout(focusNow, 30);
    return () => clearTimeout(timer);
  }, [isEditing]);

  // If external selection drops (e.g., user clicked empty canvas or switched tabs), leave edit mode
  useEffect(() => {
    if (!isSelected && isEditing && !autoFocus) {
      setIsEditing(false);
    }
  }, [isSelected, isEditing, autoFocus]);

  // Toolbar keyboard navigation fallback ONLY when native focusgroup is unavailable
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar || 'focusGroup' in HTMLElement.prototype) return;

    const getButtons = () => Array.from(bar.querySelectorAll<HTMLButtonElement>('button'));
    const initButtons = getButtons();
    if (initButtons.length === 0) return;

    initButtons.forEach((btn, idx) => {
      btn.tabIndex = idx === 0 ? 0 : -1;
    });

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLButtonElement | null;
      const items = getButtons();
      if (target && items.includes(target)) {
        items.forEach(b => {
          b.tabIndex = b === target ? 0 : -1;
        });
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const items = getButtons();
      if (items.length === 0) return;
      const currentIdx = items.indexOf(document.activeElement as HTMLButtonElement);
      if (currentIdx === -1) return;

      const rtl = getComputedStyle(bar).direction === 'rtl';
      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') {
        nextIdx = (currentIdx + (rtl ? -1 : 1) + items.length) % items.length;
      } else if (e.key === 'ArrowLeft') {
        nextIdx = (currentIdx + (rtl ? 1 : -1) + items.length) % items.length;
      } else if (e.key === 'Home') {
        nextIdx = 0;
      } else if (e.key === 'End') {
        nextIdx = items.length - 1;
      }

      if (nextIdx !== null) {
        e.preventDefault();
        items[nextIdx]?.focus();
      }
    };

    bar.addEventListener('focusin', handleFocusIn);
    bar.addEventListener('keydown', handleKeyDown);
    return () => {
      bar.removeEventListener('focusin', handleFocusIn);
      bar.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSelected, isEditing]);

  // Begin world-space drag from either the dedicated grip handle or non-editing body
  const beginDrag = useCallback(
    (clientX: number, clientY: number, immediateEditOnTap: boolean) => {
      onBringToFront?.(item.id);
      onSelect?.(item.id);

      dragStateRef.current = {
        pointerStartX: clientX,
        pointerStartY: clientY,
        itemStartX: item.x,
        itemStartY: item.y,
        moved: false,
      };

      const handleMove = (moveX: number, moveY: number) => {
        if (!dragStateRef.current) return;
        const dist = Math.hypot(
          moveX - dragStateRef.current.pointerStartX,
          moveY - dragStateRef.current.pointerStartY
        );
        if (dist >= 4) {
          dragStateRef.current.moved = true;
          setIsDragging(true);
        }
        if (dragStateRef.current.moved) {
          const dx = (moveX - dragStateRef.current.pointerStartX) / safeScale;
          const dy = (moveY - dragStateRef.current.pointerStartY) / safeScale;
          onUpdateText(item.id, {
            x: dragStateRef.current.itemStartX + dx,
            y: dragStateRef.current.itemStartY + dy,
          });
        }
      };

      const handleEnd = () => {
        const wasMoved = dragStateRef.current?.moved ?? false;
        dragStateRef.current = null;
        setIsDragging(false);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('touchend', onTouchEnd);
        window.removeEventListener('touchcancel', onTouchEnd);

        if (wasMoved) {
          onCommitHistory?.();
        } else if (immediateEditOnTap) {
          setIsEditing(true);
        }
      };

      const onMouseMove = (ev: MouseEvent) => handleMove(ev.clientX, ev.clientY);
      const onMouseUp = () => handleEnd();
      const onTouchMove = (ev: TouchEvent) => {
        if (ev.touches[0]) {
          ev.preventDefault();
          handleMove(ev.touches[0].clientX, ev.touches[0].clientY);
        }
      };
      const onTouchEnd = () => handleEnd();

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('touchmove', onTouchMove, { passive: false });
      window.addEventListener('touchend', onTouchEnd);
      window.addEventListener('touchcancel', onTouchEnd);
    },
    [item.id, item.x, item.y, safeScale, onBringToFront, onSelect, onUpdateText, onCommitHistory]
  );

  // Width resize handle drag
  const startWidthResize = useCallback(
    (clientX: number) => {
      const measuredWidth = rootRef.current?.getBoundingClientRect().width
        ? rootRef.current.getBoundingClientRect().width / safeScale
        : DEFAULT_MAX_AUTO_WIDTH;

      resizeStateRef.current = {
        startX: clientX,
        startWidth: item.width ?? Math.max(MIN_WIDTH, Math.round(measuredWidth)),
      };
      setIsResizing(true);

      const handleMove = (moveX: number) => {
        if (!resizeStateRef.current) return;
        const dx = (moveX - resizeStateRef.current.startX) / safeScale;
        const nextWidth = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, resizeStateRef.current.startWidth + dx));
        onUpdateText(item.id, { width: Math.round(nextWidth) });
      };

      const handleEnd = () => {
        resizeStateRef.current = null;
        setIsResizing(false);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('touchend', onTouchEnd);
        onCommitHistory?.();
      };

      const onMouseMove = (ev: MouseEvent) => handleMove(ev.clientX);
      const onMouseUp = () => handleEnd();
      const onTouchMove = (ev: TouchEvent) => {
        if (ev.touches[0]) {
          ev.preventDefault();
          handleMove(ev.touches[0].clientX);
        }
      };
      const onTouchEnd = () => handleEnd();

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('touchmove', onTouchMove, { passive: false });
      window.addEventListener('touchend', onTouchEnd);
    },
    [item.id, item.width, safeScale, onUpdateText, onCommitHistory]
  );

  // Keyboard repositioning from the accessible drag grip button
  const handleGripKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 36 : 12;
    let dx = 0;
    let dy = 0;
    let directionLabel = '';

    if (e.key === 'ArrowLeft') {
      dx = -step;
      directionLabel = 'left';
    } else if (e.key === 'ArrowRight') {
      dx = step;
      directionLabel = 'right';
    } else if (e.key === 'ArrowUp') {
      dy = -step;
      directionLabel = 'up';
    } else if (e.key === 'ArrowDown') {
      dy = step;
      directionLabel = 'down';
    } else {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    onUpdateText(item.id, { x: item.x + dx, y: item.y + dy });
    onCommitHistory?.();
    onAnnounceStatus?.(`Moved text label ${directionLabel}`);
  };

  const applyImmediateStyle = (updates: Partial<GraphTextItem>) => {
    onUpdateText(item.id, updates);
    onCommitHistory?.();
  };

  const stepFontSize = (delta: number) => {
    const nextSize = Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, fontSize + delta));
    applyImmediateStyle({ fontSize: nextSize });
  };

  const isEmptyText = item.text.trim().length === 0;
  const hasFixedWidth = typeof item.width === 'number';
  const fontFamilyValue = isMono ? CANVAS_TEXT_MONO_STACK : CANVAS_TEXT_SANS_STACK;

  return (
    <div
      ref={rootRef}
      data-canvas-text-root={item.id}
      onMouseDown={e => {
        e.stopPropagation();
        if (e.button !== 0) return;
        const target = e.target as HTMLElement;
        if (target.closest('[data-canvas-text-toolbar]') || target.closest('[data-canvas-text-resize]')) {
          return;
        }
        onSelect?.(item.id);
        onBringToFront?.(item.id);
        if (!isEditing) {
          beginDrag(e.clientX, e.clientY, true);
        }
      }}
      onTouchStart={e => {
        e.stopPropagation();
        if (e.touches.length !== 1) return;
        const target = e.target as HTMLElement;
        if (target.closest('[data-canvas-text-toolbar]') || target.closest('[data-canvas-text-resize]')) {
          return;
        }
        onSelect?.(item.id);
        onBringToFront?.(item.id);
        if (!isEditing) {
          beginDrag(e.touches[0].clientX, e.touches[0].clientY, true);
        }
      }}
      onClick={e => {
        e.stopPropagation();
        onSelect?.(item.id);
        onBringToFront?.(item.id);
      }}
      onDoubleClick={e => {
        e.stopPropagation();
        setIsEditing(true);
      }}
      onWheel={e => e.stopPropagation()}
      onBlur={e => {
        if (toolbarInteractingRef.current) return;
        const nextFocused = e.relatedTarget as Node | null;
        if (nextFocused && rootRef.current?.contains(nextFocused)) {
          return;
        }
        setIsEditing(false);
        onCommitHistory?.();
      }}
      style={{
        transform: `translate(${item.x}px, ${item.y}px)`,
        width: hasFixedWidth ? `${item.width}px` : 'max-content',
        maxWidth: hasFixedWidth ? undefined : `${DEFAULT_MAX_AUTO_WIDTH}px`,
      }}
      className={`group absolute top-0 left-0 pointer-events-auto rounded-md transition-shadow ${
        isDragging ? 'cursor-grabbing z-30' : isEditing ? 'cursor-text z-30' : 'cursor-grab'
      } ${
        showToolbar
          ? isLight
            ? 'ring-1 ring-dashed ring-blue-500/70'
            : 'ring-1 ring-dashed ring-blue-400/70'
          : isEmptyText
          ? isLight
            ? 'ring-1 ring-dashed ring-slate-300'
            : 'ring-1 ring-dashed ring-neutral-700'
          : isLight
          ? 'hover:ring-1 hover:ring-dashed hover:ring-slate-300/80'
          : 'hover:ring-1 hover:ring-dashed hover:ring-neutral-700/80'
      }`}
    >
      {/* Floating Contextual Formatting Toolbar (shown ONLY while selected or actively editing) */}
      {showToolbar && (
        <div
          ref={toolbarRef}
          data-canvas-text-toolbar="true"
          role="toolbar"
          aria-label="Canvas text formatting"
          aria-controls={textareaId}
          {...({ focusgroup: 'toolbar wrap' } as React.HTMLAttributes<HTMLDivElement>)}
          onMouseDown={e => {
            e.stopPropagation();
            toolbarInteractingRef.current = true;
            setTimeout(() => {
              toolbarInteractingRef.current = false;
            }, 0);
          }}
          onTouchStart={e => {
            e.stopPropagation();
            toolbarInteractingRef.current = true;
            setTimeout(() => {
              toolbarInteractingRef.current = false;
            }, 0);
          }}
          style={{
            transform: `scale(${toolbarScale})`,
            transformOrigin: `${toolbarPlacement.below ? 'top' : 'bottom'} ${toolbarPlacement.alignRight ? 'right' : 'left'}`,
            maxWidth: `${toolbarPlacement.maxToolbarW}px`,
          }}
          className={`absolute ${toolbarPlacement.below ? 'top-full mt-2' : 'bottom-full mb-2'} ${
            toolbarPlacement.alignRight ? 'right-0' : 'left-0'
          } flex flex-wrap items-center gap-0.5 p-1 rounded-lg border whitespace-nowrap z-40 ${
            isLight
              ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.06)]'
              : 'bg-neutral-950/95 border-neutral-800 text-neutral-200 shadow-xl backdrop-blur-md'
          }`}
        >
          {/* Accessible Drag & Arrow-Key Reposition Handle */}
          <button
            type="button"
            aria-label="Move text label. Use arrow keys to move."
            title="Drag or use arrow keys to move (Shift for larger step)"
            onKeyDown={handleGripKeyDown}
            onMouseDown={e => {
              e.stopPropagation();
              if (e.button === 0) beginDrag(e.clientX, e.clientY, false);
            }}
            onTouchStart={e => {
              e.stopPropagation();
              if (e.touches[0]) beginDrag(e.touches[0].clientX, e.touches[0].clientY, false);
            }}
            className={`min-h-[24px] min-w-[24px] px-1 flex items-center justify-center rounded transition-colors toolbar-focus select-none touch-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            } ${
              isLight ? 'hover:bg-[#9DA5B1] text-[#2D3644] hover:text-[#111318]' : 'hover:bg-neutral-800 text-neutral-400 hover:text-white'
            }`}
            style={{ WebkitUserSelect: 'none', userSelect: 'none' }}
          >
            <GripVertical size={13} aria-hidden="true" />
          </button>

          <span
            role="separator"
            aria-orientation="vertical"
            className={`h-4 border-l mx-0.5 ${isLight ? 'border-[#8E97A4]' : 'border-neutral-800'}`}
          />

          {/* Font Size Group */}
          <div role="group" aria-label="Text size" className="flex items-center gap-0.5">
            {SIZE_PRESETS.map(preset => (
              <button
                key={preset.label}
                type="button"
                aria-label={`${preset.label} text size (${preset.size}px)`}
                aria-pressed={fontSize === preset.size}
                onClick={() => applyImmediateStyle({ fontSize: preset.size })}
                className={`min-h-[24px] min-w-[24px] px-1.5 rounded text-[11px] font-semibold transition-colors cursor-pointer toolbar-focus ${
                  fontSize === preset.size
                    ? isLight
                      ? 'bg-[#9DBDF0] text-[#1D4ED8] ring-1 ring-[#1D4ED8]/25'
                      : 'bg-blue-600 text-white'
                    : isLight
                    ? 'text-[#2D3644] hover:bg-[#AAB1BC] hover:text-[#111318]'
                    : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
                }`}
                title={`${preset.label} (${preset.size}px)`}
              >
                {preset.label}
              </button>
            ))}

            <button
              type="button"
              aria-label="Decrease font size"
              aria-disabled={fontSize <= MIN_FONT_SIZE}
              onClick={() => fontSize > MIN_FONT_SIZE && stepFontSize(-2)}
              className={`min-h-[24px] min-w-[24px] flex items-center justify-center rounded transition-colors cursor-pointer toolbar-focus ${
                fontSize <= MIN_FONT_SIZE
                  ? 'opacity-40 cursor-not-allowed'
                  : isLight
                  ? 'hover:bg-[#9DA5B1] text-[#2D3644]'
                  : 'hover:bg-neutral-800 text-neutral-300'
              }`}
              title="Decrease size"
            >
              <Minus size={12} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Increase font size"
              aria-disabled={fontSize >= MAX_FONT_SIZE}
              onClick={() => fontSize < MAX_FONT_SIZE && stepFontSize(2)}
              className={`min-h-[24px] min-w-[24px] flex items-center justify-center rounded transition-colors cursor-pointer toolbar-focus ${
                fontSize >= MAX_FONT_SIZE
                  ? 'opacity-40 cursor-not-allowed'
                  : isLight
                  ? 'hover:bg-[#9DA5B1] text-[#2D3644]'
                  : 'hover:bg-neutral-800 text-neutral-300'
              }`}
              title="Increase size"
            >
              <Plus size={12} aria-hidden="true" />
            </button>
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className={`h-4 border-l mx-0.5 ${isLight ? 'border-[#8E97A4]' : 'border-neutral-800'}`}
          />

          {/* Typography & Backdrop Group */}
          <div role="group" aria-label="Typography style" className="flex items-center gap-0.5">
            <button
              type="button"
              aria-label="Bold"
              aria-pressed={isBold}
              onClick={() => applyImmediateStyle({ fontWeight: isBold ? 'normal' : 'bold' })}
              className={`min-h-[24px] min-w-[24px] flex items-center justify-center rounded transition-colors cursor-pointer toolbar-focus ${
                isBold
                  ? isLight
                    ? 'bg-[#9DBDF0] text-[#1D4ED8] ring-1 ring-[#1D4ED8]/25'
                    : 'bg-blue-600 text-white'
                  : isLight
                  ? 'text-[#2D3644] hover:bg-[#AAB1BC] hover:text-[#111318]'
                  : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
              }`}
              title="Toggle Bold"
            >
              <Bold size={13} aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label="Monospace font"
              aria-pressed={isMono}
              onClick={() => applyImmediateStyle({ fontFamily: isMono ? 'sans' : 'mono' })}
              className={`min-h-[24px] min-w-[24px] px-1 flex items-center justify-center gap-1 rounded text-[11px] font-medium transition-colors cursor-pointer toolbar-focus ${
                isMono
                  ? isLight
                    ? 'bg-[#9DBDF0] text-[#1D4ED8] ring-1 ring-[#1D4ED8]/25'
                    : 'bg-blue-600 text-white'
                  : isLight
                  ? 'text-[#2D3644] hover:bg-[#AAB1BC] hover:text-[#111318]'
                  : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
              }`}
              title="Toggle Sans / Monospace font (great for recurrences & O(n) notation)"
            >
              <Code2 size={13} aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label="Soft readability backdrop"
              aria-pressed={isSoftBackdrop}
              onClick={() => applyImmediateStyle({ backdrop: isSoftBackdrop ? 'none' : 'soft' })}
              className={`min-h-[24px] min-w-[24px] px-1 flex items-center justify-center rounded transition-colors cursor-pointer toolbar-focus ${
                isSoftBackdrop
                  ? isLight
                    ? 'bg-[#9DBDF0] text-[#1D4ED8] ring-1 ring-[#1D4ED8]/25'
                    : 'bg-blue-600 text-white'
                  : isLight
                  ? 'text-[#2D3644] hover:bg-[#AAB1BC] hover:text-[#111318]'
                  : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
              }`}
              title="Toggle soft translucent backdrop over edges"
            >
              <Highlighter size={13} aria-hidden="true" />
            </button>
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className={`h-4 border-l mx-0.5 ${isLight ? 'border-[#8E97A4]' : 'border-neutral-800'}`}
          />

          {/* Text Alignment Group */}
          <div role="group" aria-label="Text alignment" className="flex items-center gap-0.5">
            {(
              [
                { value: 'left', icon: AlignLeft, label: 'Align left' },
                { value: 'center', icon: AlignCenter, label: 'Align center' },
                { value: 'right', icon: AlignRight, label: 'Align right' },
              ] as const
            ).map(({ value, icon: Icon, label }) => (
              <button
                key={value}
                type="button"
                aria-label={label}
                aria-pressed={textAlign === value}
                onClick={() => applyImmediateStyle({ textAlign: value })}
                className={`min-h-[24px] min-w-[24px] flex items-center justify-center rounded transition-colors cursor-pointer toolbar-focus ${
                  textAlign === value
                    ? isLight
                      ? 'bg-[#9DBDF0] text-[#1D4ED8] ring-1 ring-[#1D4ED8]/25'
                      : 'bg-blue-600 text-white'
                    : isLight
                    ? 'text-[#2D3644] hover:bg-[#AAB1BC] hover:text-[#111318]'
                    : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
                }`}
                title={label}
              >
                <Icon size={12} aria-hidden="true" />
              </button>
            ))}
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className={`h-4 border-l mx-0.5 ${isLight ? 'border-[#8E97A4]' : 'border-neutral-800'}`}
          />

          {/* Ink Color Swatches */}
          <div role="group" aria-label="Text color" className="flex items-center gap-1 px-0.5">
            {CANVAS_TEXT_COLORS.map(colorSpec => {
              const active = colorKey === colorSpec.id;
              return (
                <button
                  key={colorSpec.id}
                  type="button"
                  aria-label={`${colorSpec.label} text color`}
                  aria-pressed={active}
                  onClick={() => applyImmediateStyle({ color: colorSpec.id })}
                  className={`min-h-[24px] min-w-[24px] flex items-center justify-center rounded-full transition-transform cursor-pointer toolbar-focus ${
                    active
                      ? isLight
                        ? 'ring-2 ring-slate-900 bg-slate-100'
                        : 'ring-2 ring-white bg-neutral-800'
                      : 'hover:scale-110'
                  }`}
                  title={colorSpec.label}
                >
                  <span
                    aria-hidden="true"
                    className="w-3.5 h-3.5 rounded-full border border-black/20 dark:border-white/25 canvas-text-swatch"
                    style={{ backgroundColor: isLight ? colorSpec.lightInk : colorSpec.darkInk }}
                  />
                </button>
              );
            })}
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className={`h-4 border-l mx-0.5 ${isLight ? 'border-[#8E97A4]' : 'border-neutral-800'}`}
          />

          {/* One-Shot Actions (no aria-pressed on actions) */}
          <div role="group" aria-label="Text actions" className="flex items-center gap-0.5">
            {onDuplicateText && (
              <button
                type="button"
                aria-label="Duplicate text label"
                onClick={() => onDuplicateText(item.id)}
                className={`min-h-[24px] min-w-[24px] flex items-center justify-center rounded transition-colors cursor-pointer toolbar-focus ${
                  isLight ? 'hover:bg-[#9DA5B1] text-[#2D3644] hover:text-[#111318]' : 'hover:bg-neutral-800 text-neutral-300 hover:text-white'
                }`}
                title="Duplicate text"
              >
                <Copy size={12} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-label="Delete text label"
              onClick={() => onDeleteText(item.id)}
              className={`min-h-[24px] min-w-[24px] flex items-center justify-center rounded transition-colors cursor-pointer toolbar-focus ${
                isLight ? 'hover:bg-rose-50 text-[#2D3644] hover:text-rose-600' : 'hover:bg-rose-500/15 text-neutral-300 hover:text-rose-400'
              }`}
              title="Delete text (Del)"
            >
              <Trash2 size={12} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Borderless Floating Text Content / Auto-Growing Inline Editor */}
      <div
        className={`canvas-text-autogrow rounded-md ${isSoftBackdrop ? 'backdrop-blur-xs' : ''}`}
        data-replicated-value={item.text || 'Type text...'}
        style={{
          padding: isSoftBackdrop ? '4px 10px' : '2px 4px',
          backgroundColor: isSoftBackdrop ? backdropBg : 'transparent',
          color: inkColor,
          fontSize: `${fontSize}px`,
          fontWeight: isBold ? 700 : 400,
          fontFamily: fontFamilyValue,
          lineHeight: LINE_HEIGHT,
          textAlign,
          width: hasFixedWidth ? '100%' : undefined,
          minWidth: hasFixedWidth ? '100%' : '8ch',
        }}
      >
        {isEditing ? (
          <textarea
            id={textareaId}
            ref={textareaRef}
            aria-label="Canvas teaching text"
            data-history-input="true"
            data-history-role="canvas-text"
            value={item.text}
            onChange={e => onUpdateText(item.id, { text: e.target.value })}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setIsEditing(false);
                onCommitHistory?.();
                onSelect?.(null);
                textareaRef.current?.blur();
                return;
              }
              if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
                return;
              }
              e.stopPropagation();
            }}
            placeholder="Type explanation..."
            rows={1}
            style={{
              fieldSizing: 'content',
              width: hasFixedWidth ? '100%' : 'auto',
              height: 'auto',
              minInlineSize: hasFixedWidth ? '100%' : '8ch',
              maxInlineSize: hasFixedWidth ? '100%' : `${DEFAULT_MAX_AUTO_WIDTH - 12}px`,
              fontSize: 'inherit',
              fontWeight: 'inherit',
              fontFamily: 'inherit',
              lineHeight: 'inherit',
              textAlign,
              color: inkColor,
            }}
            className={`bg-transparent border-none outline-none resize-none overflow-hidden block ${
              isLight ? 'placeholder:text-[#4B5563]' : 'placeholder:text-neutral-500'
            }`}
          />
        ) : (
          <div
            style={{
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              overflowWrap: 'anywhere',
            }}
            className="select-none"
          >
            {isEmptyText ? (
              <span className={`italic text-sm ${isLight ? 'text-[#4B5563]' : 'text-neutral-500'}`}>
                Click to edit text
              </span>
            ) : (
              item.text
            )}
          </div>
        )}
      </div>

      {/* Subtle Right-Edge Width Resize Handle (shown only on selection or hover) */}
      {(showToolbar || isResizing) && (
        <div
          data-canvas-text-resize="true"
          role="presentation"
          onMouseDown={e => {
            e.stopPropagation();
            if (e.button === 0) startWidthResize(e.clientX);
          }}
          onTouchStart={e => {
            e.stopPropagation();
            if (e.touches[0]) startWidthResize(e.touches[0].clientX);
          }}
          className="absolute top-1/2 -right-2 -translate-y-1/2 w-3 h-6 flex items-center justify-center cursor-ew-resize z-30"
          title="Drag horizontally to adjust wrap width"
        >
          <span
            className={`w-1 h-4 rounded-full transition-colors ${
              isLight ? 'bg-blue-500/80 hover:bg-blue-600' : 'bg-blue-400/80 hover:bg-blue-300'
            }`}
          />
        </div>
      )}
    </div>
  );
};
