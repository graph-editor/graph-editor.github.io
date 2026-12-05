import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Keyboard, Compass } from 'lucide-react';
import { ThemeMode } from '../types/graph';

interface ShortcutsModalProps {
  onClose: () => void;
  theme?: ThemeMode;
  onReplayTour?: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ onClose, theme = 'dark', onReplayTour }) => {
  const isLight = theme === 'light';

  // Body scroll lock & Escape listener
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [onClose]);

  const shortcuts = [
    { key: 'Ctrl + Z', desc: 'Undo last graph change' },
    { key: 'Ctrl + Y / ⇧⌘Z', desc: 'Redo previously undone change' },
    { key: 'V / S', desc: 'Select & Move tool (drag nodes freely)' },
    { key: 'Ctrl / Shift + Click', desc: 'Multi-select nodes & edges (color, move)' },
    { key: 'L', desc: 'Lasso tool (draw loop to select nodes & edges)' },
    { key: 'P', desc: 'Whiteboard Pen tool (draw freehand ink & highlighter)' },
    { key: 'X', desc: 'Stroke Eraser tool (sweep across ink strokes to erase)' },
    { key: 'K', desc: 'Laser pointer tool (draws like pen, vanishes 3s after release)' },
    { key: 'Shift + Drag', desc: 'Quick Lasso select in any tool' },
    { key: 'Double-click Canvas', desc: 'Quickly add a new node' },
    { key: 'Double-click Node', desc: 'Connect to another node (create edge)' },
    { key: 'Drag Canvas', desc: 'Pan graph view' },
    { key: 'N', desc: 'Add Node tool' },
    { key: 'E', desc: 'Connect / Add Edge tool' },
    { key: 'T', desc: 'Add floating canvas Text label' },
    { key: 'Del / Backspace', desc: 'Delete selected node, edge, or canvas text' },
    { key: 'Space', desc: 'Toggle force physics play/pause' },
    { key: 'F', desc: 'Fit graph to view / center' },
    { key: 'Z', desc: 'Lock / unlock canvas zoom' },
    { key: 'H', desc: 'Lock left/right pan (up/down move only)' },
    { key: 'D', desc: 'Toggle Directed / Undirected' },
    { key: 'W', desc: 'Toggle Weighted / Unweighted' },
    { key: 'Pinch (Touch)', desc: '2-finger pinch to zoom & pan canvas' },
    { key: '1-Finger Drag', desc: 'Pan canvas, drag nodes, or draw Lasso loop' },
    { key: 'Esc', desc: 'Cancel all actions (tools, connect, selection, algorithms, modals)' },
  ];

  return createPortal(
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-[100] p-3 sm:p-4 select-none animate-fade-in"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
    >
      <div
        className={`border rounded-2xl w-full max-w-md max-h-shortcuts-viewport flex flex-col overflow-hidden transition-colors ${
          isLight ? 'bg-[#C5CBD3] border-[#8E97A4] text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.06)]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] shadow-2xl'
        }`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-5 py-3.5 border-b shrink-0 ${
            isLight ? 'border-[#8E97A4] bg-[#C5CBD3]' : 'border-[var(--border-color)] bg-[var(--bg-main)]'
          }`}
        >
          <div className="flex items-center gap-2">
            <Keyboard size={18} className={isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'} />
            <h3 id="shortcuts-modal-title" className={`text-sm font-semibold ${isLight ? 'text-[#111318]' : 'text-[var(--text-primary)]'}`}>
              Keyboard &amp; Mouse Shortcuts
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts modal"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isLight ? 'text-[#2D3644] hover:text-[#111318] hover:bg-[#AAB1BC]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
            title="Close shortcuts"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 space-y-2 flex-1 overflow-y-auto overscroll-contain">
          {shortcuts.map(s => (
            <div
              key={s.key}
              className={`flex items-center justify-between py-1.5 border-b text-xs ${
                isLight ? 'border-[#8E97A4]' : 'border-[var(--border-subtle)]'
              }`}
            >
              <span className={isLight ? 'text-[#111318]' : 'text-[var(--text-secondary)]'}>{s.desc}</span>
              <kbd
                className={`px-2 py-1 border rounded-md font-mono text-[11px] font-semibold shrink-0 ml-2 ${
                  isLight ? 'bg-[#AAB1BC] border-[#8E97A4] text-[#1D4ED8]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--color-accent-strong)]'
                }`}
              >
                {s.key}
              </kbd>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div
          className={`px-5 py-3 border-t text-xs flex items-center justify-between shrink-0 ${
            isLight ? 'border-[#8E97A4] bg-[#C5CBD3] text-[#2D3644]' : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-muted)]'
          }`}
        >
          <span className="font-medium">CP Graph Editor v2.2</span>
          <div className="flex items-center gap-3">
            {onReplayTour && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReplayTour();
                }}
                className={`inline-flex items-center gap-1 font-semibold cursor-pointer hover:underline ${
                  isLight ? 'text-[#1D4ED8]' : 'text-[var(--color-accent)]'
                }`}
              >
                <Compass size={12} aria-hidden="true" />
                <span>Replay Tour</span>
              </button>
            )}
            <a
              href="https://github.com/mostafa-cse"
              target="_blank"
              rel="noreferrer"
              className="text-blue-500 hover:underline font-semibold flex items-center gap-1"
            >
              <span>Author: @mostafa-cse</span>
            </a>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
