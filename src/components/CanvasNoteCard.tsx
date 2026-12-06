import React, { useState, useRef, useEffect } from 'react';
import { Move, X, Plus, Minus, ChevronUp, ChevronDown } from 'lucide-react';
import { GraphNote, ThemeMode } from '../types/graph';

const DEFAULT_FONT_SIZE = 13;
const MIN_FONT_SIZE = 10;
const MAX_FONT_SIZE = 28;

interface CanvasNoteCardProps {
  note: GraphNote;
  viewScale: number;
  theme?: ThemeMode;
  isSelected?: boolean;
  autoFocus?: boolean;
  onUpdateNote: (id: string, updates: Partial<GraphNote>) => void;
  onCommitHistory?: () => void;
  onDeleteNote: (id: string) => void;
  onBringToFront?: (id: string) => void;
}

export const CanvasNoteCard: React.FC<CanvasNoteCardProps> = ({
  note,
  viewScale,
  theme = 'dark',
  isSelected = false,
  autoFocus = false,
  onUpdateNote,
  onCommitHistory,
  onDeleteNote,
  onBringToFront,
}) => {
  const isLight = theme === 'light';
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const width = note.width ?? 236;
  const fontSize = note.fontSize ?? DEFAULT_FONT_SIZE;
  const isMinimized = Boolean(note.isMinimized);

  const handleToggleMinimize = () => {
    onUpdateNote(note.id, { isMinimized: !isMinimized });
    onCommitHistory?.();
  };

  const handleChangeFontSize = (delta: number) => {
    const nextSize = Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, fontSize + delta));
    if (nextSize === fontSize) return;
    onUpdateNote(note.id, { fontSize: nextSize });
    onCommitHistory?.();
  };

  // Auto-focus newly created note
  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      const timer = setTimeout(() => {
        textareaRef.current?.focus();
      }, 30);
      return () => clearTimeout(timer);
    }
  }, [autoFocus]);

  // Fallback vertical auto-fit for browsers without CSS field-sizing: content
  useEffect(() => {
    const el = textareaRef.current;
    if (!el || note.height !== undefined) return;
    if (typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content')) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(82, Math.min(380, el.scrollHeight))}px`;
  }, [note.text, note.height, width, fontSize]);

  // Dragging handler
  const handleStartDrag = (clientX: number, clientY: number) => {
    onBringToFront?.(note.id);
    setIsDragging(true);
    const startX = clientX;
    const startY = clientY;
    const initialNoteX = note.x;
    const initialNoteY = note.y;

    const handleMove = (moveX: number, moveY: number) => {
      const dx = (moveX - startX) / viewScale;
      const dy = (moveY - startY) / viewScale;
      onUpdateNote(note.id, {
        x: initialNoteX + dx,
        y: initialNoteY + dy,
      });
    };

    const onMouseMove = (ev: MouseEvent) => handleMove(ev.clientX, ev.clientY);
    const onTouchMove = (ev: TouchEvent) => {
      if (ev.touches.length === 1) {
        ev.preventDefault();
        handleMove(ev.touches[0].clientX, ev.touches[0].clientY);
      }
    };

    const onEnd = () => {
      setIsDragging(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onEnd);
      onCommitHistory?.();
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onEnd);
  };

  // Resizing handler (bottom-right corner)
  const startResize = (clientX: number, clientY: number) => {
    onBringToFront?.(note.id);
    setIsResizing(true);

    const startX = clientX;
    const startY = clientY;
    const startWidth = width;
    const currentTextareaHeight = textareaRef.current?.offsetHeight ?? 92;
    const startHeight = note.height ?? currentTextareaHeight;

    const handleMove = (moveX: number, moveY: number) => {
      const dx = (moveX - startX) / viewScale;
      const dy = (moveY - startY) / viewScale;
      onUpdateNote(note.id, {
        width: Math.max(185, Math.min(540, Math.round(startWidth + dx))),
        height: Math.max(76, Math.min(480, Math.round(startHeight + dy))),
      });
    };

    const onMouseMove = (ev: MouseEvent) => handleMove(ev.clientX, ev.clientY);
    const onTouchMove = (ev: TouchEvent) => {
      if (ev.touches.length === 1) {
        ev.preventDefault();
        handleMove(ev.touches[0].clientX, ev.touches[0].clientY);
      }
    };

    const onEnd = () => {
      setIsResizing(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onEnd);
      onCommitHistory?.();
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onEnd);
  };

  const handleStartResize = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    startResize(e.clientX, e.clientY);
  };

  const handleStartResizeTouch = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    e.stopPropagation();
    startResize(e.touches[0].clientX, e.touches[0].clientY);
  };

  return (
    <div
      data-canvas-note-root={note.id}
      style={{
        left: `${note.x}px`,
        top: `${note.y}px`,
        width: `${width}px`,
      }}
      onMouseDown={e => {
        e.stopPropagation();
        onBringToFront?.(note.id);
      }}
      onDoubleClick={e => e.stopPropagation()}
      onTouchStart={e => e.stopPropagation()}
        className={`group pointer-events-auto absolute rounded-lg border backdrop-blur-md transition-shadow flex flex-col overflow-hidden text-[var(--text-primary)] ${
        isLight
          ? 'bg-[#f2f2f2]/96 border-[#cfcfd4] shadow-[0_1px_3px_rgba(15,23,42,0.08)] focus-within:border-[#1D4ED8] focus-within:ring-1 focus-within:ring-[#1D4ED8]/20'
          : 'bg-[var(--bg-surface)]/94 border-[var(--border-color)] shadow-[0_14px_38px_rgba(0,0,0,0.75)] ring-1 ring-white/5 focus-within:border-[var(--color-accent)]/70 focus-within:ring-[var(--color-accent)]/30'
      } ${
        isDragging || isResizing
          ? isLight
            ? 'shadow-[0_4px_12px_rgba(15,23,42,0.08)] border-[#1D4ED8] z-30'
            : 'shadow-[0_20px_50px_rgba(0,0,0,0.9)] border-[var(--color-accent)] z-30'
          : isSelected
            ? isLight
              ? 'ring-2 ring-[#1D4ED8] border-[#1D4ED8] z-20'
              : 'ring-2 ring-[var(--color-accent)] border-[var(--color-accent)] z-20'
            : 'z-10'
      }`}
    >
      {/* Minimal Classic Header / Drag Handle */}
      <div
        onMouseDown={e => {
          if (e.button !== 0) return;
          e.stopPropagation();
          handleStartDrag(e.clientX, e.clientY);
        }}
        onTouchStart={e => {
          if (e.touches.length !== 1) return;
          e.stopPropagation();
          handleStartDrag(e.touches[0].clientX, e.touches[0].clientY);
        }}
        className={`flex items-center justify-between px-2.5 py-1.5 select-none cursor-grab active:cursor-grabbing ${
          isLight ? 'bg-[#e6e6e8]/95' : 'bg-[var(--bg-surface-elevated)]/95'
        } ${
          isMinimized ? '' : isLight ? 'border-b border-[#cfcfd4]' : 'border-b border-[var(--border-subtle)]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span
            className="p-0.5 rounded transition-colors shrink-0 text-[var(--text-primary)]"
            title="Drag to move note"
          >
            <Move size={13} strokeWidth={2} />
          </span>
          <input
            type="text"
            aria-label="Note title"
            data-history-input="true"
            data-history-role="note-title"
            data-note-id={note.id}
            value={note.title ?? ''}
            placeholder="Note"
            onChange={e => onUpdateNote(note.id, { title: e.target.value })}
            onBlur={() => onCommitHistory?.()}
            onMouseDown={e => e.stopPropagation()}
            onClick={e => e.stopPropagation()}
            spellCheck={false}
            className="w-full min-w-0 bg-transparent text-[11px] font-medium tracking-wide focus:outline-none select-text text-[var(--text-primary)] placeholder:text-[var(--text-disabled)]"
          />
        </div>

        <div
          className="flex items-center gap-0.5 shrink-0 ml-1"
          onMouseDown={e => e.stopPropagation()}
        >
          {!isMinimized && (
            <div className={`flex items-center rounded-md border overflow-hidden mr-1 ${
              isLight ? 'border-[#cfcfd4] bg-[#f2f2f2]' : 'border-neutral-800/90 bg-black/60'
            }`}>
              <button
                type="button"
                onClick={() => handleChangeFontSize(-2)}
                disabled={fontSize <= MIN_FONT_SIZE}
                className="px-1.5 py-0.5 disabled:opacity-30 bg-transparent transition-colors cursor-pointer text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]"
                title="Decrease text size (-)"
                aria-label="Decrease note text size"
              >
                <Minus size={11} strokeWidth={2.5} />
              </button>
              <span className="px-1 text-[10px] font-mono select-none min-w-[20px] text-center text-[var(--text-primary)]">
                {fontSize}
              </span>
              <button
                type="button"
                onClick={() => handleChangeFontSize(2)}
                disabled={fontSize >= MAX_FONT_SIZE}
                className="px-1.5 py-0.5 disabled:opacity-30 bg-transparent transition-colors cursor-pointer text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]"
                title="Increase text size (+)"
                aria-label="Increase note text size"
              >
                <Plus size={11} strokeWidth={2.5} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleToggleMinimize}
            className="p-1 touch-target-compact flex items-center justify-center rounded-md border border-transparent bg-transparent transition-colors cursor-pointer shrink-0 text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]"
            title={isMinimized ? 'Restore Note' : 'Minimize Note'}
            aria-label={isMinimized ? 'Restore Note' : 'Minimize Note'}
          >
            {isMinimized ? <ChevronDown size={14} strokeWidth={2.25} /> : <ChevronUp size={14} strokeWidth={2.25} />}
          </button>

          <button
            type="button"
            onClick={() => onDeleteNote(note.id)}
            className="p-1 touch-target-compact flex items-center justify-center rounded-md border border-transparent bg-transparent transition-colors cursor-pointer shrink-0 text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]"
            title="Delete Note"
            aria-label="Delete Note"
          >
            <X size={14} strokeWidth={2.25} />
          </button>
        </div>
      </div>

      {/* Note Body Textbox */}
      {!isMinimized && (
        <div className="relative flex-1 flex flex-col bg-transparent">
          <textarea
            ref={textareaRef}
            aria-label="Note content"
            data-history-input="true"
            data-history-role="note-text"
            data-note-id={note.id}
            value={note.text}
            onChange={e => onUpdateNote(note.id, { text: e.target.value })}
            onBlur={() => onCommitHistory?.()}
            onMouseDown={e => e.stopPropagation()}
            onWheel={e => {
              if (e.currentTarget.scrollHeight > e.currentTarget.clientHeight) {
                e.stopPropagation();
              }
            }}
            placeholder="Write a note..."
            spellCheck={false}
            style={{
              fontSize: `${fontSize}px`,
              ...(note.height !== undefined
                ? { height: `${note.height}px` }
                : { fieldSizing: 'content' as any, minHeight: '82px', maxHeight: '380px' }),
            }}
            className="w-full px-3 pt-2.5 pb-4 pr-5 bg-transparent leading-relaxed font-mono focus:outline-none resize-none select-text overflow-y-auto text-[var(--text-primary)] placeholder:text-[var(--text-disabled)]"
          />

          {/* Corner Resize Grip */}
          <div
            onMouseDown={handleStartResize}
            onTouchStart={handleStartResizeTouch}
            className="absolute bottom-0 right-0 w-7 h-7 sm:w-5 sm:h-5 touch-none cursor-nwse-resize rounded-tl-md bg-transparent transition-colors flex items-end justify-end p-1 text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]"
            title="Drag to resize note"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M10.5 2.5L2.5 10.5" />
              <path d="M10.5 6.5L6.5 10.5" />
              <path d="M10.5 10L10 10.5" />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
};
