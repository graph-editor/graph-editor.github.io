import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, ArrowRight, Check } from 'lucide-react';
import { ThemeMode } from '../types/graph';
import {
  parseLeetCode2DArray,
  parseParentArrayFormat,
  parseParentChildArrays,
  detectMultiTestcases,
} from '../utils/contestParser';

interface ImportModalProps {
  onClose: () => void;
  onImportSingle: (text: string) => void;
  onImportMulti: (cases: { name: string; text: string }[]) => void;
  theme?: ThemeMode;
}

const SAMPLE_LEETCODE = `edges = [[0,1],[1,2],[2,0],[1,3]]`;
const SAMPLE_WEIGHTED_LEETCODE = `[[0,1,10],[1,2,5],[2,0,8],[1,3,15]]`;
const SAMPLE_PARENT_ARRAY = `parent = [-1, 0, 0, 1, 1, 2]`;
const SAMPLE_MULTI_TESTCASE = `2
3 2
1 2
2 3
4 3
1 2
2 3
3 4`;

export const ImportModal: React.FC<ImportModalProps> = ({
  onClose,
  onImportSingle,
  onImportMulti,
  theme = 'dark',
}) => {
  const isLight = theme === 'light';
  const [inputText, setInputText] = useState<string>('');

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

  // Live detection
  const detection = useMemo(() => {
    const trimmed = inputText.trim();
    if (!trimmed) return null;

    const multi = detectMultiTestcases(trimmed);
    if (multi) {
      return {
        type: 'multi' as const,
        count: multi.count,
        label: `Multi-Testcase CP Input (${multi.count} testcases)`,
        multi,
      };
    }

    const leetcode = parseLeetCode2DArray(trimmed);
    if (leetcode) {
      return {
        type: 'leetcode' as const,
        label: `LeetCode 2D Array (${leetcode.edgeCount} edges${leetcode.isWeighted ? ', Weighted' : ''})`,
        edgesText: leetcode.edgesText,
      };
    }

    const parentArr = parseParentArrayFormat(trimmed);
    if (parentArr) {
      return {
        type: 'parent' as const,
        label: `Tree Parent Array (${parentArr.nodeCount} nodes, root: ${parentArr.root ?? '0'})`,
        edgesText: parentArr.edgesText,
      };
    }

    const parentChild = parseParentChildArrays(trimmed);
    if (parentChild) {
      return {
        type: 'parentChild' as const,
        label: `Parent & Child Arrays (${parentChild.edgeCount} edges)`,
        edgesText: parentChild.edgesText,
      };
    }

    const lines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
    return {
      type: 'standard' as const,
      label: `Standard Edge List / Lines (${lines.length} lines)`,
      edgesText: trimmed,
    };
  }, [inputText]);

  const handleImport = () => {
    if (!detection) return;

    if (detection.type === 'multi') {
      onImportMulti(detection.multi.testcases);
      onClose();
      return;
    }

    onImportSingle(detection.edgesText);
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-[100] p-3 sm:p-4 select-none animate-fade-in"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div
        className={`border rounded-2xl w-full max-w-xl max-h-modal-viewport overflow-hidden flex flex-col transition-colors text-[var(--text-primary)] ${
          isLight ? 'bg-[#f2f2f2] border-[#cfcfd4] shadow-[0_1px_3px_rgba(15,23,42,0.08)]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] shadow-2xl'
        }`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b shrink-0 ${
            isLight ? 'border-[#cfcfd4] bg-[#f2f2f2]' : 'border-[var(--border-color)] bg-[var(--bg-main)]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles size={18} className="text-[var(--text-primary)] shrink-0" />
            <h3 id="import-modal-title" className="text-sm font-semibold truncate text-[var(--text-primary)]">
              Import LeetCode &amp; Multi-Testcase CP Input
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            title="Close modal (Esc)"
            className="p-1.5 rounded-lg bg-transparent transition-colors cursor-pointer text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 flex-1 flex flex-col space-y-3.5 overflow-y-auto overscroll-contain">
          {/* Quick Sample Chips */}
          <div>
            <label className="text-[11px] font-medium block mb-1.5 text-[var(--text-primary)]">
              Paste sample template or custom input:
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setInputText(SAMPLE_LEETCODE)}
                className={`text-[10.5px] px-2 py-1 rounded-md border transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                    : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
                } text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]`}
              >
                LeetCode [[u,v]]
              </button>
              <button
                type="button"
                onClick={() => setInputText(SAMPLE_WEIGHTED_LEETCODE)}
                className={`text-[10.5px] px-2 py-1 rounded-md border transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                    : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
                } text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]`}
              >
                LeetCode Weighted
              </button>
              <button
                type="button"
                onClick={() => setInputText(SAMPLE_PARENT_ARRAY)}
                className={`text-[10.5px] px-2 py-1 rounded-md border transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                    : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
                } text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]`}
              >
                Parent Array [-1,0,0...]
              </button>
              <button
                type="button"
                onClick={() => setInputText(SAMPLE_MULTI_TESTCASE)}
                className={`text-[10.5px] px-2 py-1 rounded-md border transition-colors cursor-pointer font-medium ${
                  isLight
                    ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                    : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
                } text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]`}
              >
                Multi-Testcase (T=2)
              </button>
            </div>
          </div>

          {/* Text Area */}
          <div
            className={`flex-1 min-h-[160px] flex flex-col border rounded-xl overflow-hidden focus-within:border-[#1D4ED8] ${
              isLight ? 'bg-[#e6e6e8] border-[#cfcfd4]' : 'bg-neutral-950 border-neutral-800'
            }`}
          >
            <textarea
              aria-label="Graph input data"
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              placeholder={`Paste any format:\n• LeetCode: [[0,1],[1,2],[2,0]]\n• Parent Array: parent = [-1, 0, 0, 1, 1, 2]\n• Multi-Testcase CP: First line T, followed by T testcases\n• Standard edges: u v [w]`}
              spellCheck={false}
              className="w-full flex-1 p-3 bg-transparent text-xs font-mono focus:outline-none resize-none leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-disabled)]"
            />
          </div>

          {/* Live Detection Info Badge */}
          {detection && (
            <div
              className={`p-2.5 rounded-lg border flex items-center justify-between text-xs transition-all shrink-0 text-[var(--text-primary)] ${
                detection.type === 'multi'
                  ? isLight
                    ? 'bg-[#dbeafe] border-[#60a5fa]'
                    : 'bg-emerald-950/40 border-emerald-500/30'
                  : isLight
                  ? 'bg-[#dbeafe] border-[#60a5fa]'
                  : 'bg-blue-950/40 border-blue-500/30'
              }`}
            >
              <div className="flex items-center gap-2">
                <Check size={14} className="text-[var(--text-primary)]" />
                <span className="font-medium">{detection.label}</span>
              </div>
              <span className="text-[10px] font-mono opacity-80">
                {detection.type === 'multi' ? 'Will create separate tabs' : 'Auto-normalized'}
              </span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className={`flex flex-wrap items-center justify-end gap-2 px-4 sm:px-5 py-3 border-t shrink-0 ${
            isLight ? 'border-[#cfcfd4] bg-[#f2f2f2]' : 'border-neutral-800 bg-neutral-950/80'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              isLight
                ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            } text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!detection}
            onClick={handleImport}
            className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
              isLight
                ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            } ${
              detection
                ? 'text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)] cursor-pointer'
                : 'opacity-45 cursor-not-allowed'
            }`}
          >
            <span>{detection?.type === 'multi' ? 'Split into Tabs' : 'Import to Active Graph'}</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
