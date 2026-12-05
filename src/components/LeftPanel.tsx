import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  FileCode2,
  Cpu,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  RotateCcw,
  Play,
  Share2,
  Hash,
  ArrowRight,
  Sliders,
  Flame,
  Plus,
  X,
  StickyNote,
  Type,
} from 'lucide-react';
import { GraphData, GraphSettings, AlgorithmType, GraphTab, ThemeMode } from '../types/graph';
import { detectMultiTestcases } from '../utils/contestParser';
import { findEdgeLineIndicesInInput } from '../utils/parser';
import { copyTextToClipboard } from '../utils/clipboard';
import type { GeneratorOptions } from '../utils/generators';

interface LeftPanelProps {
  rawText: string;
  onRawTextChange: (text: string) => void;
  onCommitRawTextHistory?: () => void;
  data: GraphData;
  settings: GraphSettings;
  selectedEdgeId?: string | null;
  selectedEdgeIds?: string[];
  onRunAlgorithm: (algo: AlgorithmType, startNodeId: string) => void;
  onLoadPreset: (newData: GraphData, newSettings: Partial<GraphSettings>) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onSetCustomNodeCount?: (count: number | null) => void;
  onToggleHeaderMode?: (hasHeader: boolean) => void;
  theme?: ThemeMode;
  tabs?: GraphTab[];
  activeTabId?: string;
  onSelectTab?: (id: string) => void;
  onAddTab?: () => void;
  onCloseTab?: (id: string) => void;
  onSplitMultiTestcases?: (cases: { name: string; text: string }[]) => void;
  onOpenImportModal?: () => void;
  onAddNote?: () => void;
  onAddText?: () => void;
  requestedTab?: { tab: 'editor' | 'algorithms' | 'presets'; seq: number } | null;
}

export const LeftPanel: React.FC<LeftPanelProps> = ({
  rawText,
  onRawTextChange,
  onCommitRawTextHistory,
  data,
  settings,
  selectedEdgeId,
  selectedEdgeIds,
  onRunAlgorithm,
  onLoadPreset,
  isCollapsed,
  onToggleCollapse,
  onSetCustomNodeCount,
  onToggleHeaderMode,
  theme = 'dark',
  tabs,
  activeTabId,
  onSelectTab,
  onAddTab,
  onCloseTab,
  onSplitMultiTestcases,
  onOpenImportModal,
  onAddNote,
  onAddText,
  requestedTab,
}) => {
  const isLight = theme === 'light';
  const surfaceBoxClass = isLight
    ? 'bg-[#e6e6e8] border-[#cfcfd4]'
    : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]';
  const defaultTextHoverClass =
    'text-[var(--ui-text-default)] hover:text-[var(--ui-text-active)]';
  const activeTextClass =
    'text-[var(--ui-text-active)] font-semibold';
  type CopyTarget = 'all' | 'nodes' | 'edgesCount' | 'edgesList';
  const [activeTab, setActiveTab] = useState<'editor' | 'algorithms' | 'presets'>('editor');
  const [selectedAlgo, setSelectedAlgo] = useState<AlgorithmType>('bfs');
  const [startNodeId, setStartNodeId] = useState<string>(data.nodes[0]?.id || (settings.isZeroIndexed ? '0' : '1'));
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const edgeTextareaRef = useRef<HTMLTextAreaElement>(null);
  const edgeBackdropRef = useRef<HTMLDivElement>(null);
  const firstHighlightLineRef = useRef<HTMLDivElement>(null);

  const activeGraphIndex = useMemo(() => {
    if (!tabs || tabs.length <= 1 || !activeTabId) return 0;
    const idx = tabs.findIndex(t => t.id === activeTabId);
    return idx >= 0 ? idx : 0;
  }, [tabs, activeTabId]);

  const effectiveSelectedEdgeIds = useMemo(() => {
    const ids = new Set<string>();
    if (selectedEdgeId) ids.add(selectedEdgeId);
    if (selectedEdgeIds) {
      selectedEdgeIds.forEach(id => ids.add(id));
    }
    return Array.from(ids);
  }, [selectedEdgeId, selectedEdgeIds]);

  const highlightedLineIndices = useMemo(
    () =>
      findEdgeLineIndicesInInput(
        rawText,
        effectiveSelectedEdgeIds,
        data,
        settings,
        activeGraphIndex
      ),
    [rawText, effectiveSelectedEdgeIds, data, settings, activeGraphIndex]
  );

  const highlightedLineSet = useMemo(
    () => new Set<number>(highlightedLineIndices),
    [highlightedLineIndices]
  );

  const rawLines = useMemo(() => rawText.split(/\r?\n/), [rawText]);

  const syncBackdropScroll = useCallback(() => {
    if (edgeTextareaRef.current && edgeBackdropRef.current) {
      edgeBackdropRef.current.scrollTop = edgeTextareaRef.current.scrollTop;
      edgeBackdropRef.current.scrollLeft = edgeTextareaRef.current.scrollLeft;
    }
  }, []);

  const edgeSelectionKey = useMemo(
    () => `${selectedEdgeId ?? ''}|${(selectedEdgeIds ?? []).join(',')}|${activeTabId ?? ''}`,
    [selectedEdgeId, selectedEdgeIds, activeTabId]
  );
  const prevSelectionKeyRef = useRef<string>('');

  // Auto-scroll the Edges List textbox into view when edge selection changes on canvas (without stealing focus)
  useEffect(() => {
    if (prevSelectionKeyRef.current === edgeSelectionKey) return;
    prevSelectionKeyRef.current = edgeSelectionKey;
    if (highlightedLineIndices.length === 0) return;

    const rafId = requestAnimationFrame(() => {
      const ta = edgeTextareaRef.current;
      const targetEl = firstHighlightLineRef.current;
      if (ta && targetEl) {
        const elTop = targetEl.offsetTop;
        const elBottom = elTop + targetEl.offsetHeight;
        const viewTop = ta.scrollTop;
        const viewBottom = viewTop + ta.clientHeight;
        if (elTop < viewTop + 10 || elBottom > viewBottom - 10) {
          ta.scrollTop = Math.max(0, elTop - ta.clientHeight / 2 + targetEl.offsetHeight / 2);
        }
        syncBackdropScroll();
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [edgeSelectionKey, highlightedLineIndices, syncBackdropScroll]);

  // Auto-detect multi-testcase inputs in the current raw text
  const multiTestcaseDetection = useMemo(() => detectMultiTestcases(rawText), [rawText]);

  // Generator parameters
  const [presetN, setPresetN] = useState<number>(7);
  const [presetM, setPresetM] = useState<number>(10);
  const [presetWeighted, setPresetWeighted] = useState<boolean>(settings.isWeighted);

  const displayedNodeCount = settings.nodeCountPreserved ?? data.nodes.length;
  const displayedEdgeCount = data.edges.length;

  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab.tab);
    }
  }, [requestedTab]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyValue = (target: CopyTarget, value: string) => {
    void copyTextToClipboard(value).then(ok => {
      if (!ok) return;
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      setCopiedTarget(target);
      copyTimerRef.current = setTimeout(() => {
        setCopiedTarget(null);
        copyTimerRef.current = null;
      }, 1500);
    });
  };

  const handleCopyAllInput = () => {
    const header = `${displayedNodeCount} ${displayedEdgeCount}`;
    const trimmed = rawText.trim();
    copyValue('all', trimmed ? `${header}\n${trimmed}` : header);
  };

  const handleRunAlgorithm = () => {
    const validStart = data.nodes.some(n => n.id === startNodeId)
      ? startNodeId
      : data.nodes[0]?.id || (settings.isZeroIndexed ? '0' : '1');
    onRunAlgorithm(selectedAlgo, validStart);
  };

  // Quick template inserters
  const insertTemplate = (type: 'edge_list' | 'weighted' | 'tree' | 'clear' | 'single' | 'mixed') => {
    if (type === 'single') {
      onRawTextChange(`A`);
    } else if (type === 'mixed') {
      onRawTextChange(`A true 5\ntrue 42 3\n42 Alice 8\nAlice false 2\nSingleChar`);
    } else if (type === 'edge_list') {
      onRawTextChange(`1 2\n1 3\n2 4\n2 5\n3 6\n3 7`);
    } else if (type === 'weighted') {
      onRawTextChange(`1 2 4\n1 3 2\n2 4 5\n3 4 1\n4 5 3`);
    } else if (type === 'tree') {
      onRawTextChange(`1 2\n1 3\n2 4\n2 5\n3 6`);
    } else if (type === 'clear') {
      onRawTextChange(``);
    }
  };

  if (isCollapsed) {
    return (
      <aside className={`hidden sm:flex w-11 md:w-12 border-r flex-col items-center py-2.5 gap-2 z-10 select-none shrink-0 h-full overflow-y-auto overflow-x-hidden no-scrollbar transition-colors ${
        isLight ? 'bg-[#f2f2f2] border-[#cfcfd4] text-[var(--text-primary)]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)]'
      }`}>
        <button
          onClick={onToggleCollapse}
          className={`p-2 rounded-lg transition-colors cursor-pointer touch-target-compact ${defaultTextHoverClass}`}
          title="Expand Sidebar"
          aria-label="Expand Sidebar"
        >
          <ChevronRight size={16} />
        </button>
        <div className={`w-5 h-[1px] ${isLight ? 'bg-[#cfcfd4]' : 'bg-[var(--border-color)]'}`} />
          {/* Collapsed quick actions */}
        <button
          onClick={() => {
            setActiveTab('editor');
            onToggleCollapse();
          }}
          className={`p-2 rounded-lg border border-transparent bg-transparent transition-colors cursor-pointer touch-target-compact ${
            activeTab === 'editor' ? activeTextClass : defaultTextHoverClass
          }`}
          title="I/O Editor"
          aria-label="Open I/O Editor"
        >
          <FileCode2 size={18} />
        </button>
        <button
          onClick={() => {
            setActiveTab('algorithms');
            onToggleCollapse();
          }}
          className={`p-2 rounded-lg border border-transparent bg-transparent transition-colors cursor-pointer touch-target-compact ${
            activeTab === 'algorithms' ? activeTextClass : defaultTextHoverClass
          }`}
          title="CP Algorithms"
          aria-label="Open CP Algorithms"
        >
          <Cpu size={18} />
        </button>
        <button
          onClick={() => {
            setActiveTab('presets');
            onToggleCollapse();
          }}
          className={`p-2 rounded-lg border border-transparent bg-transparent transition-colors cursor-pointer touch-target-compact ${
            activeTab === 'presets' ? activeTextClass : defaultTextHoverClass
          }`}
          title="Graph Generators"
          aria-label="Open Graph Generators"
        >
          <Sparkles size={18} />
        </button>
        <div className={`w-5 h-[1px] ${isLight ? 'bg-[#cfcfd4]' : 'bg-[var(--border-color)]'}`} />
        <button
          onClick={() => onAddNote?.()}
          className={`p-2 rounded-lg transition-colors cursor-pointer touch-target-compact ${defaultTextHoverClass}`}
          title="Add Note Textbox on Canvas"
          aria-label="Add Note Textbox on Canvas"
        >
          <StickyNote size={18} />
        </button>
        <button
          onClick={() => onAddText?.()}
          className={`p-2 rounded-lg transition-colors cursor-pointer touch-target-compact ${defaultTextHoverClass}`}
          title="Add Floating Text on Canvas (T)"
          aria-label="Add Floating Text on Canvas"
        >
          <Type size={18} />
        </button>
      </aside>
    );
  }

  return (
    <>
      {/* Mobile & Tablet Backdrop Overlay (drawers stay overlay below lg < 1024px) */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs z-30 lg:hidden animate-fade-in"
        onClick={onToggleCollapse}
        aria-hidden="true"
      />

      <aside
        data-tour="left-panel"
        className={`fixed inset-y-0 left-0 z-40 w-[92vw] max-w-xs sm:w-80 lg:max-w-none lg:relative lg:inset-auto lg:w-[324px] xl:w-[336px] 2xl:w-[384px] lg:z-10 border-r flex flex-col select-none shrink-0 h-full overflow-hidden lg:shadow-none animate-slide-right lg:animate-none transition-colors text-[var(--text-primary)] ${
        isLight ? 'bg-[#f2f2f2] border-[#cfcfd4] shadow-[0_1px_3px_rgba(15,23,42,0.08)]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] shadow-2xl'
      }`}>
      {/* Classic Tab Header */}
      <div className={`h-12 border-b flex items-center justify-between px-2 sm:px-2.5 gap-1 shrink-0 ${
        isLight ? 'border-[#cfcfd4] bg-[#f2f2f2]' : 'border-[var(--border-color)] bg-[var(--bg-main)]'
      }`}>
        <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
          <button
            data-tour="left-tab-editor"
            onClick={() => setActiveTab('editor')}
            className={`flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-md text-[11px] xl:text-xs font-medium border border-transparent bg-transparent transition-colors cursor-pointer shrink-0 ${
              activeTab === 'editor' ? activeTextClass : defaultTextHoverClass
            }`}
          >
            <FileCode2 size={12} className="shrink-0" />
            <span>Editor</span>
          </button>
          <button
            data-tour="left-tab-algorithms"
            onClick={() => setActiveTab('algorithms')}
            className={`flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-md text-[11px] xl:text-xs font-medium border border-transparent bg-transparent transition-colors cursor-pointer shrink-0 ${
              activeTab === 'algorithms' ? activeTextClass : defaultTextHoverClass
            }`}
          >
            <Cpu size={12} className="shrink-0" />
            <span className="hidden xs:inline">Algorithms</span>
            <span className="xs:hidden">Algo</span>
          </button>
          <button
            data-tour="left-tab-presets"
            onClick={() => setActiveTab('presets')}
            className={`flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-md text-[11px] xl:text-xs font-medium border border-transparent bg-transparent transition-colors cursor-pointer shrink-0 ${
              activeTab === 'presets' ? activeTextClass : defaultTextHoverClass
            }`}
          >
            <Sparkles size={12} className="shrink-0" />
            <span>Presets</span>
          </button>
        </div>

        <button
          onClick={onToggleCollapse}
          className={`p-1.5 rounded-md transition-colors cursor-pointer shrink-0 touch-target-compact ${defaultTextHoverClass}`}
          title="Collapse Sidebar"
          aria-label="Collapse Sidebar"
        >
          <ChevronLeft size={16} />
        </button>
      </div>

      {/* TAB 1: Classic CP Text Editor */}
      {activeTab === 'editor' && (
        <div className="flex-1 min-h-0 flex flex-col p-2.5 sm:p-3 overflow-y-auto overscroll-contain">
          {/* Multi-Graph / Test Cases Tabs */}
          {tabs && tabs.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-2.5 shrink-0">
              {tabs.map((tab, idx) => {
                const isActive = activeTabId === tab.id;
                const tabTitle = tab.name || `Graph ${idx + 1}`;
                return (
                  <div
                    key={tab.id}
                    className={`group flex items-center rounded-md text-xs font-medium border transition-colors shrink-0 ${surfaceBoxClass}`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTab?.(tab.id)}
                      className={`px-2.5 py-1 cursor-pointer text-left rounded-l-md transition-colors ${
                        isActive ? activeTextClass : defaultTextHoverClass
                      }`}
                    >
                      {tabTitle}
                    </button>
                    {tabs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onCloseTab?.(tab.id)}
                        className={`p-1 mr-1 rounded transition-colors cursor-pointer ${
                          isActive ? activeTextClass : defaultTextHoverClass
                        }`}
                        title={`Remove ${tabTitle}`}
                        aria-label={`Remove ${tabTitle}`}
                      >
                        <X size={11} />
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={onAddTab}
                className={`flex items-center justify-center px-2 py-1 rounded-md border text-xs font-medium cursor-pointer transition-colors shrink-0 ${surfaceBoxClass} ${defaultTextHoverClass}`}
                title="Add New Graph / Test Case"
              >
                <Plus size={13} className="mr-0.5" />
                <span>New</span>
              </button>
            </div>
          )}

          {/* Quick Format & Action Row */}
          <div data-tour="editor-summary-copy" className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Graph Input &amp; Counts
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyAllInput}
                className={`flex items-center gap-1 text-[11px] min-h-[24px] px-2 py-0.5 rounded border transition-colors cursor-pointer touch-target-compact ${surfaceBoxClass} ${
                  copiedTarget === 'all' ? activeTextClass : defaultTextHoverClass
                }`}
                title="Copy N, M & Edges (Full CP Input)"
                aria-label="Copy node count, edge count, and edges"
              >
                {copiedTarget === 'all' ? <Check size={11} /> : <Copy size={11} />}
                <span>{copiedTarget === 'all' ? 'Copied' : 'Copy All'}</span>
              </button>
            </div>
          </div>

          {/* Auto-detected Nodes & Edges Text Fields */}
          <div className="grid grid-cols-2 gap-2 mb-2.5">
            {/* Nodes Text Field */}
            <div className={`border rounded-lg p-2.5 flex flex-col gap-1.5 ${
              isLight ? 'bg-[#e6e6e8] border-[#cfcfd4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}>
              <div className="flex items-center justify-between gap-1">
                <label
                  htmlFor="graph-nodes-input"
                  className="text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 text-[var(--text-primary)]"
                >
                  <Hash size={12} className="shrink-0" />
                  <span>Nodes (N)</span>
                </label>
                <button
                  type="button"
                  onClick={() => onSetCustomNodeCount?.(null)}
                  className={`min-h-[24px] min-w-[28px] inline-flex items-center justify-center text-[10px] font-mono px-1.5 py-0.5 rounded border transition-colors cursor-pointer touch-target-compact ${
                    isLight ? 'bg-[#f2f2f2] border-[#cfcfd4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
                  } ${
                    settings.nodeCountPreserved ? activeTextClass : defaultTextHoverClass
                  }`}
                  title={settings.nodeCountPreserved ? 'Click to reset to Auto' : 'Auto-detected'}
                >
                  {settings.nodeCountPreserved ? 'Custom ✕' : 'Auto'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-1">
                <input
                  id="graph-nodes-input"
                  type="number"
                  min="0"
                  data-history-input="true"
                  data-history-role="node-count"
                  value={displayedNodeCount}
                  onChange={e => {
                    const val = e.target.value.trim();
                    if (val === '') {
                      onSetCustomNodeCount?.(null);
                    } else {
                      const num = parseInt(val, 10);
                      if (!isNaN(num) && num >= 0) {
                        onSetCustomNodeCount?.(num);
                      }
                    }
                  }}
                  className="bg-transparent min-h-[24px] min-w-0 flex-1 py-0.5 text-sm font-mono font-bold focus:outline-none text-[var(--text-primary)]"
                  title="Total nodes (Auto-detected from graph, or type custom N)"
                />
                <button
                  type="button"
                  onClick={() => copyValue('nodes', String(displayedNodeCount))}
                  className={`min-h-[24px] min-w-[24px] px-1.5 py-0.5 rounded border flex items-center justify-center text-[10px] font-mono transition-colors cursor-pointer shrink-0 touch-target-compact ${
                    isLight ? 'bg-[#f2f2f2] border-[#cfcfd4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
                  } ${
                    copiedTarget === 'nodes' ? activeTextClass : defaultTextHoverClass
                  }`}
                  title="Copy node count (N)"
                  aria-label="Copy node count"
                >
                  {copiedTarget === 'nodes' ? <Check size={11} /> : <Copy size={11} />}
                </button>
              </div>
            </div>

            {/* Edges Text Field */}
            <div className={`border rounded-lg p-2.5 flex flex-col gap-1.5 ${
              isLight ? 'bg-[#e6e6e8] border-[#cfcfd4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
            }`}>
              <div className="flex items-center justify-between gap-1">
                <label
                  htmlFor="graph-edges-input"
                  className="text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 text-[var(--text-primary)]"
                >
                  <Share2 size={12} className="shrink-0" />
                  <span>Edges (M)</span>
                </label>
                <span className={`min-h-[24px] inline-flex items-center justify-center text-[10px] font-mono px-1.5 py-0.5 rounded border text-[var(--text-primary)] ${
                  isLight ? 'bg-[#f2f2f2] border-[#cfcfd4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
                }`}>
                  Auto
                </span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <input
                  id="graph-edges-input"
                  type="text"
                  readOnly
                  value={displayedEdgeCount}
                  className="bg-transparent min-h-[24px] min-w-0 flex-1 py-0.5 text-sm font-mono font-bold focus:outline-none cursor-default text-[var(--text-primary)]"
                  title="Total edges (auto-detected from edge list)"
                />
                <button
                  type="button"
                  onClick={() => copyValue('edgesCount', String(displayedEdgeCount))}
                  className={`min-h-[24px] min-w-[24px] px-1.5 py-0.5 rounded border flex items-center justify-center text-[10px] font-mono transition-colors cursor-pointer shrink-0 touch-target-compact ${
                    isLight ? 'bg-[#f2f2f2] border-[#cfcfd4]' : 'bg-[var(--bg-main)] border-[var(--border-color)]'
                  } ${
                    copiedTarget === 'edgesCount' ? activeTextClass : defaultTextHoverClass
                  }`}
                  title="Copy edge count (M)"
                  aria-label="Copy edge count"
                >
                  {copiedTarget === 'edgesCount' ? <Check size={11} /> : <Copy size={11} />}
                </button>
              </div>
            </div>
          </div>

          {/* Add Note Card & Add Floating Canvas Text Row */}
          <div data-tour="notes-text-actions" className="grid grid-cols-2 gap-1.5 mb-2">
            <button
              type="button"
              onClick={() => onAddNote?.()}
              className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${surfaceBoxClass} ${defaultTextHoverClass}`}
              title="Add a structured Note card on the canvas"
            >
              <StickyNote size={13} />
              <span>Note</span>
            </button>

            <button
              type="button"
              onClick={() => onAddText?.()}
              className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${surfaceBoxClass} ${defaultTextHoverClass}`}
              title="Add borderless floating teaching Text on the canvas (T)"
            >
              <Type size={13} />
              <span>Text</span>
            </button>
          </div>

          {/* Edges List Header */}
          <div className="flex items-center justify-between gap-2 mb-1.5 px-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap text-[var(--text-primary)]">
                Edges List
              </span>
              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border whitespace-nowrap text-[var(--text-primary)] ${
                isLight
                  ? 'bg-[#e6e6e8] border-[#cfcfd4]'
                  : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
              }`}>
                u v [w]
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => copyValue('edgesList', rawText)}
                className={`min-h-[24px] flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded border transition-colors whitespace-nowrap cursor-pointer shrink-0 touch-target-compact ${surfaceBoxClass} ${
                  copiedTarget === 'edgesList' ? activeTextClass : defaultTextHoverClass
                }`}
                title="Copy edges list"
                aria-label="Copy edges list"
              >
                {copiedTarget === 'edgesList' ? <Check size={11} /> : <Copy size={11} />}
                <span>{copiedTarget === 'edgesList' ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => insertTemplate('clear')}
                className={`min-h-[24px] text-[10px] font-medium px-2 py-0.5 rounded border transition-colors whitespace-nowrap cursor-pointer shrink-0 touch-target-compact ${surfaceBoxClass} ${defaultTextHoverClass}`}
                title="Clear input"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Multi-Testcase Auto-Detection Banner */}
          {multiTestcaseDetection && (
            <div
              className={`mb-2 p-2 rounded-lg border flex items-center justify-between gap-2 text-xs transition-all text-[var(--text-primary)] ${
                isLight ? 'bg-[#dbeafe] border-[#60a5fa]' : 'bg-[var(--accent-soft-bg)] border-[var(--color-accent)]/50'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles size={13} className="text-[var(--text-primary)] shrink-0 animate-pulse" />
                <span className="text-[11px] truncate">
                  Detected <strong>{multiTestcaseDetection.count} Test Cases</strong> (T={multiTestcaseDetection.count})
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSplitMultiTestcases?.(multiTestcaseDetection.testcases)}
                className={`px-2 py-0.5 rounded border font-medium text-[10.5px] shrink-0 transition-colors cursor-pointer ${
                  isLight ? 'bg-[#f2f2f2] border-[#cfcfd4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
                } ${defaultTextHoverClass}`}
                title="Split into separate tabs and display all testcase graphs on canvas"
              >
                Split into Tabs
              </button>
            </div>
          )}

          {/* Monospace Code Editor Area for Pure Edges & Single Nodes */}
          <div
            data-tour="edge-textarea"
            className={`flex-1 min-h-[130px] relative flex flex-col border rounded-lg overflow-hidden transition-colors focus-within:ring-1 ${
            isLight
              ? 'bg-[#e6e6e8] border-[#cfcfd4] focus-within:border-[#1D4ED8] focus-within:ring-[#1D4ED8]/15'
              : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] focus-within:border-[var(--color-accent)] focus-within:ring-[var(--color-accent)]/20'
          }`}>
            {/* Synced Highlight Layer for Edges Selected on Canvas */}
            <div
              ref={edgeBackdropRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 edge-backdrop-sync p-3 text-xs font-mono leading-relaxed whitespace-pre-wrap break-words select-none"
            >
              {rawLines.map((line, idx) => {
                const isHighlighted = highlightedLineSet.has(idx);
                const isFirstHighlight =
                  highlightedLineIndices.length > 0 && idx === highlightedLineIndices[0];
                return (
                  <div
                    key={idx}
                    ref={isFirstHighlight ? firstHighlightLineRef : undefined}
                    className={`-mx-3 px-3 transition-colors duration-100 ${
                      isHighlighted
                        ? isLight
                          ? 'bg-[#1D4ED8]/12 shadow-[inset_3px_0_0_#1D4ED8]'
                          : 'bg-[var(--color-accent)]/18 shadow-[inset_3px_0_0_#c79d63]'
                        : ''
                    }`}
                  >
                    <span className="text-transparent">{line.length > 0 ? line : ' '}</span>
                  </div>
                );
              })}
            </div>
            <textarea
              ref={edgeTextareaRef}
              aria-label="Graph edge list and node weights input"
              data-history-input="true"
              data-history-role="edge-list"
              value={rawText}
              onChange={e => onRawTextChange(e.target.value)}
              onBlur={() => onCommitRawTextHistory?.()}
              onScroll={syncBackdropScroll}
              placeholder={`# Edges (u v [w]):\n1 2\n2 3 5\n\n# Weighted node:\n1 [10]\n\n# Single node:\nA`}
              spellCheck={false}
              className="relative z-10 flex-1 w-full p-3 edge-editor-sync bg-transparent text-xs font-mono focus:outline-none resize-none leading-relaxed whitespace-pre-wrap break-words text-[var(--text-primary)] placeholder:text-[var(--text-disabled)]"
            />
          </div>
          <div className="pt-1.5 px-0.5 flex items-center justify-between gap-2 text-[10px] font-mono text-[var(--text-primary)]">
            {highlightedLineIndices.length > 0 ? (
              <span className="truncate font-medium text-[var(--ui-text-active)]">
                {highlightedLineIndices.length === 1
                  ? `Selected edge: Line ${highlightedLineIndices[0] + 1}`
                  : `Selected ${highlightedLineIndices.length} edges: Lines ${highlightedLineIndices
                      .slice(0, 4)
                      .map(i => i + 1)
                      .join(', ')}${highlightedLineIndices.length > 4 ? '...' : ''}`}
              </span>
            ) : (
              <>
                <span className="truncate font-sans text-[var(--text-primary)]">Nodes, strings &amp; weights</span>
                <span className="shrink-0 px-1.5 py-0.5 rounded font-semibold text-[var(--text-primary)]">
                  {rawLines.filter(l => l.trim().length > 0).length} ln · OK
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CP Algorithms & Tracer */}
      {activeTab === 'algorithms' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 sm:p-4 overflow-y-auto overscroll-contain space-y-3.5 sm:space-y-4">
          <div>
            <label
              htmlFor="leftpanel-algo-select"
              className="text-[11px] font-semibold uppercase tracking-wider block mb-1.5 text-[var(--text-primary)]"
            >
              Algorithm to Run
            </label>
            <select
              id="leftpanel-algo-select"
              value={selectedAlgo}
              onChange={e => setSelectedAlgo(e.target.value as AlgorithmType)}
              className={`w-full border rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--color-accent)] font-sans cursor-pointer text-[var(--text-primary)] ${
                isLight ? 'bg-[#e6e6e8] border-[#cfcfd4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
              }`}
            >
              <optgroup label="Traversals">
                <option value="bfs">BFS (Breadth-First Search)</option>
                <option value="dfs">DFS (Depth-First Search & Cycles)</option>
              </optgroup>
              <optgroup label="Shortest Paths">
                <option value="dijkstra">Dijkstra Shortest Path</option>
                <option value="bellman_ford">Bellman-Ford (Negative Cycles)</option>
              </optgroup>
              <optgroup label="DAG & Order">
                <option value="toposort">Topological Sort (Kahn's)</option>
              </optgroup>
              <optgroup label="Connectivity">
                <option value="tarjan_scc">Tarjan's SCC (Strongly Connected)</option>
                <option value="bridges_articulations">Bridges & Articulation Points</option>
              </optgroup>
              <optgroup label="Spanning Trees">
                <option value="kruskal_mst">Kruskal's MST (DSU)</option>
                <option value="prim_mst">Prim's MST (Cut Property)</option>
              </optgroup>
              <optgroup label="Eulerian & Matching">
                <option value="bipartite_check">Bipartite 2-Coloring Check</option>
                <option value="max_bipartite_matching">Max Bipartite Matching (Kuhn's)</option>
                <option value="eulerian_path">Eulerian Path/Circuit (Hierholzer)</option>
              </optgroup>
              <optgroup label="Tree Algorithms & Tree DP">
                <option value="tree_diameter">Tree Diameter & Center</option>
                <option value="tree_lca">Tree LCA (Binary Lifting)</option>
                <option value="tree_subtree_dp">Subtree DP (Size & Depth)</option>
                <option value="tree_mis_dp">Tree DP: Max Independent Set</option>
                <option value="tree_centroid">Tree Centroid Finding</option>
              </optgroup>
            </select>
          </div>

          {['bfs', 'dfs', 'dijkstra', 'bellman_ford', 'prim_mst', 'tree_lca', 'tree_subtree_dp', 'tree_mis_dp'].includes(selectedAlgo) && (
            <div>
              <label
                htmlFor="leftpanel-algo-start-node"
                className="text-[11px] font-semibold uppercase tracking-wider block mb-1.5 text-[var(--text-primary)]"
              >
                {['tree_lca', 'tree_subtree_dp', 'tree_mis_dp'].includes(selectedAlgo) ? 'Root Node' : 'Starting Vertex'}
              </label>
              <select
                id="leftpanel-algo-start-node"
                value={startNodeId}
                onChange={e => setStartNodeId(e.target.value)}
                className={`w-full border rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--color-accent)] font-mono cursor-pointer text-[var(--text-primary)] ${
                  isLight ? 'bg-[#e6e6e8] border-[#cfcfd4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
                }`}
              >
                {data.nodes.map(n => (
                  <option key={n.id} value={n.id}>
                    Node {n.label} {n.nodeType ? `[${n.nodeType}]` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Algorithm Info Card */}
          <div className={`p-3 rounded-lg border text-xs space-y-1.5 text-[var(--text-primary)] ${
            isLight ? 'bg-[#e6e6e8] border-[#cfcfd4] font-mono' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
          }`}>
            <div className="font-semibold text-xs font-sans text-[var(--text-primary)]">Algorithm Details:</div>
            {selectedAlgo === 'bfs' && (
              <p className="text-[11px] leading-relaxed">
                Computes unweighted shortest path distances from source. Explores layer-by-layer using FIFO queue.
              </p>
            )}
            {selectedAlgo === 'dfs' && (
              <p className="text-[11px] leading-relaxed">
                Recursive exploration. Classifies tree edges and identifies back edges (cycles) with discovery/exit timestamps.
              </p>
            )}
            {selectedAlgo === 'dijkstra' && (
              <p className="text-[11px] leading-relaxed">
                Greedy shortest paths for weighted graphs. Simulates priority queue relaxations and builds shortest path tree.
              </p>
            )}
            {selectedAlgo === 'bellman_ford' && (
              <p className="text-[11px] leading-relaxed">
                Performs V-1 edge relaxation passes to find shortest paths with negative weights and detects negative cycles.
              </p>
            )}
            {selectedAlgo === 'toposort' && (
              <p className="text-[11px] leading-relaxed">
                Linear ordering of vertices in a DAG using in-degree array. Immediately flags if a directed cycle exists.
              </p>
            )}
            {selectedAlgo === 'tarjan_scc' && (
              <p className="text-[11px] leading-relaxed">
                Finds all maximal strongly connected subgraphs in linear time. Colors each independent component distinctly.
              </p>
            )}
            {selectedAlgo === 'bridges_articulations' && (
              <p className="text-[11px] leading-relaxed">
                Identifies critical cut edges and articulation vertices whose removal disconnects the graph.
              </p>
            )}
            {selectedAlgo === 'kruskal_mst' && (
              <p className="text-[11px] leading-relaxed">
                Sorts edges by weight and uses Disjoint Set Union (DSU) to build the minimum spanning tree without cycles.
              </p>
            )}
            {selectedAlgo === 'prim_mst' && (
              <p className="text-[11px] leading-relaxed">
                Grows spanning tree from root by picking the minimum cut edge crossing visited to unvisited vertices.
              </p>
            )}
            {selectedAlgo === 'bipartite_check' && (
              <p className="text-[11px] leading-relaxed">
                Attempts 2-coloring. Confirms bipartite graph partition (Set A / Set B) or highlights the odd-length cycle conflict.
              </p>
            )}
            {selectedAlgo === 'max_bipartite_matching' && (
              <p className="text-[11px] leading-relaxed">
                Kuhn's algorithm for Maximum Bipartite Matching. Discovers alternating augmenting paths to match disjoint sets.
              </p>
            )}
            {selectedAlgo === 'eulerian_path' && (
              <p className="text-[11px] leading-relaxed">
                Hierholzer's algorithm tracing an Eulerian trail or circuit visiting every edge exactly once.
              </p>
            )}
            {selectedAlgo === 'tree_diameter' && (
              <p className="text-[11px] leading-relaxed">
                Computes tree diameter using double-BFS/DFS. Highlights the longest simple path and pinpoints tree center(s).
              </p>
            )}
            {selectedAlgo === 'tree_lca' && (
              <p className="text-[11px] leading-relaxed">
                Binary Lifting preprocessing (<code>2<sup>k</sup></code> ancestors table). Equalizes depths and lifts simultaneously to find LCA.
              </p>
            )}
            {selectedAlgo === 'tree_subtree_dp' && (
              <p className="text-[11px] leading-relaxed">
                Classic postorder bottom-up Tree DP: calculates subtree sizes <code>sz[u] = 1 + Σ sz[v]</code> and node depths.
              </p>
            )}
            {selectedAlgo === 'tree_mis_dp' && (
              <p className="text-[11px] leading-relaxed">
                Maximum Independent Set on Tree via DP: <code>dp[u][0]</code> (exclude <code>u</code>) and <code>dp[u][1]</code> (include <code>u</code>), then reconstructs optimal set.
              </p>
            )}
            {selectedAlgo === 'tree_centroid' && (
              <p className="text-[11px] leading-relaxed">
                Finds the centroid vertex whose removal splits the tree into subtrees of size <code>≤ N/2</code>. Foundation of Centroid Decomposition.
              </p>
            )}
          </div>

          <button
            onClick={handleRunAlgorithm}
            disabled={data.nodes.length === 0}
            className={`w-full mt-auto py-2.5 px-4 disabled:opacity-50 font-medium text-xs rounded-lg border flex items-center justify-center gap-2 transition-colors cursor-pointer ${surfaceBoxClass} ${defaultTextHoverClass}`}
          >
            <Play size={14} className="fill-current" />
            <span>Launch Algorithm Tracer</span>
          </button>
        </div>
      )}

      {/* TAB 3: CP Presets & Generators */}
      {activeTab === 'presets' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 sm:p-4 overflow-y-auto overscroll-contain space-y-3.5 sm:space-y-4">
          {/* Controls */}
          <div className={`space-y-3 p-3 rounded-xl border text-[var(--text-primary)] ${
            isLight ? 'bg-[#e6e6e8] border-[#cfcfd4]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
          }`}>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>Vertices (N)</span>
                <span className="font-mono font-semibold text-[var(--text-primary)]">{presetN}</span>
              </div>
              <input
                type="range"
                min="3"
                max="25"
                value={presetN}
                onChange={e => setPresetN(Number(e.target.value))}
                className={`w-full cursor-pointer ${isLight ? 'accent-[#1D4ED8]' : 'accent-[var(--color-accent)]'}`}
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>Edges (M, for DAG)</span>
                <span className="font-mono font-semibold text-[var(--text-primary)]">{presetM}</span>
              </div>
              <input
                type="range"
                min="2"
                max="35"
                value={presetM}
                onChange={e => setPresetM(Number(e.target.value))}
                className={`w-full cursor-pointer ${isLight ? 'accent-[#1D4ED8]' : 'accent-[var(--color-accent)]'}`}
              />
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={presetWeighted}
                onChange={e => setPresetWeighted(e.target.checked)}
                className={`rounded ${isLight ? 'accent-[#1D4ED8]' : 'accent-[var(--color-accent)]'}`}
              />
              <span>Generate Random Weights [1..10]</span>
            </label>
          </div>

          {/* Preset Buttons Grid */}
          <div className="space-y-2">
            {([
              {
                title: 'Bamboo / Line Graph',
                desc: 'Tests linear chains & recursion limit',
                action: (g: typeof import('../utils/generators')) => g.generateBamboo({ n: presetN, weighted: presetWeighted, isZeroIndexed: settings.isZeroIndexed }),
              },
              {
                title: 'Star Graph',
                desc: 'Central hub connected to all leaves',
                action: (g: typeof import('../utils/generators')) => g.generateStar({ n: presetN, weighted: presetWeighted, isZeroIndexed: settings.isZeroIndexed }),
              },
              {
                title: 'Random Tree',
                desc: 'Connected acyclic graph',
                action: (g: typeof import('../utils/generators')) => g.generateRandomTree({ n: presetN, weighted: presetWeighted, isZeroIndexed: settings.isZeroIndexed }),
              },
              {
                title: 'Random DAG',
                desc: 'Directed Acyclic Graph for topological sorting',
                action: (g: typeof import('../utils/generators')) => g.generateRandomDAG({ n: presetN, m: presetM, weighted: presetWeighted, isZeroIndexed: settings.isZeroIndexed }),
              },
              {
                title: 'Complete Clique (K_n)',
                desc: 'Every vertex connected to every other vertex',
                action: (g: typeof import('../utils/generators')) => g.generateComplete({ n: presetN, weighted: presetWeighted, isZeroIndexed: settings.isZeroIndexed }),
              },
              {
                title: 'Grid Lattice',
                desc: '2D matrix / coordinate grid graph',
                action: (g: typeof import('../utils/generators')) => g.generateGrid({ r: 3, c: 4, weighted: presetWeighted, isZeroIndexed: settings.isZeroIndexed } as GeneratorOptions & { r: number; c: number }),
              },
              {
                title: 'Cycle Graph (C_n)',
                desc: 'Single closed cycle / ring',
                action: (g: typeof import('../utils/generators')) => g.generateCycle({ n: presetN, weighted: presetWeighted, isZeroIndexed: settings.isZeroIndexed }),
              },
            ]).map(preset => (
              <button
                key={preset.title}
                onClick={async () => {
                  const gens = await import('../utils/generators');
                  const res = preset.action(gens);
                  onLoadPreset(res.data, res.settings);
                }}
                className={`w-full text-left p-2.5 border rounded-lg transition-colors group cursor-pointer ${surfaceBoxClass}`}
              >
                <div className="text-xs font-semibold transition-colors text-[var(--ui-text-default)] group-hover:text-[var(--ui-text-active)]">
                  {preset.title}
                </div>
                <div className="text-[10.5px] mt-0.5 transition-colors text-[var(--text-muted)] group-hover:text-[var(--ui-text-active)]">
                  {preset.desc}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
      </aside>
    </>
  );
};
