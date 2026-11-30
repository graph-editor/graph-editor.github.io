import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Copy, Check, Download, FileCode2, Image as ImageIcon, Terminal, Link2, ExternalLink, Grid3X3 } from 'lucide-react';
import { GraphData, GraphSettings, GraphNote, GraphTextItem, GraphStroke, ThemeMode } from '../types/graph';
import {
  generateCppAdjacencyList,
  generatePythonAdjacencyList,
  exportSvgToFile,
  exportPngFromSvg,
} from '../utils/export';
import { serializeGraphToCPInput } from '../utils/parser';
import { serializeToLeetCode } from '../utils/contestParser';
import { buildShareUrl } from '../utils/share';
import { copyTextToClipboard } from '../utils/clipboard';

type ExportTabId = 'cpp' | 'python' | 'text' | 'matrix' | 'leetcode' | 'image' | 'share';

interface ExportModalProps {
  data: GraphData;
  settings: GraphSettings;
  notes?: GraphNote[];
  texts?: GraphTextItem[];
  strokes?: GraphStroke[];
  onClose: () => void;
  theme?: ThemeMode;
  initialTab?: ExportTabId;
}

export const ExportModal: React.FC<ExportModalProps> = ({ data, settings, notes, texts, strokes, onClose, theme = 'dark', initialTab = 'cpp' }) => {
  const isLight = theme === 'light';
  const [activeTab, setActiveTab] = useState<ExportTabId>(initialTab);
  const [includeHeader, setIncludeHeader] = useState(true);
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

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

  useEffect(() => {
    buildShareUrl(data, settings, theme, notes, texts, strokes).then(setShareUrl);
  }, [data, settings, theme, notes, texts, strokes]);

  const cppCode = generateCppAdjacencyList(data, settings);
  const pythonCode = generatePythonAdjacencyList(data, settings);
  const cpText = serializeGraphToCPInput(data, settings, includeHeader);
  const leetcodeText = serializeToLeetCode(data, settings);
  const matrixText = useMemo(() => {
    const n = data.nodes.length;
    if (n === 0) return '// Add nodes to compute the Adjacency Matrix';
    const indexById = new Map<string, number>();
    data.nodes.forEach((node, idx) => indexById.set(node.id, idx));
    const mat: string[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => '0'));
    for (const edge of data.edges) {
      const u = indexById.get(edge.source);
      const v = indexById.get(edge.target);
      if (u === undefined || v === undefined) continue;
      const cell =
        settings.isWeighted && edge.weight !== undefined && String(edge.weight).trim() !== ''
          ? String(edge.weight)
          : '1';
      mat[u][v] = cell;
      if (!edge.directed) {
        mat[v][u] = cell;
      }
    }
    return mat.map(row => row.join(' ')).join('\n');
  }, [data, settings.isWeighted]);

  const handleCopy = (text: string) => {
    void copyTextToClipboard(text).then(ok => {
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
    });
  };

  const handleDownloadSvg = () => {
    setExportError(null);
    const svgEl = document.getElementById('graph-canvas-svg') as SVGSVGElement | null;
    if (svgEl) {
      exportSvgToFile(svgEl, 'cp-graph.svg', { notes, texts, theme }).catch(() => {
        setExportError('SVG export failed in this browser context.');
      });
    }
  };

  const handleDownloadPng = () => {
    setExportError(null);
    const svgEl = document.getElementById('graph-canvas-svg') as SVGSVGElement | null;
    if (svgEl) {
      exportPngFromSvg(svgEl, 'cp-graph.png', { notes, texts, theme }).catch(() => {
        setExportError('PNG export was blocked by browser canvas protections (e.g., strict fingerprinting shields). Use Download SVG instead.');
      });
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-[100] p-3 sm:p-4 select-none animate-fade-in"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div
        className={`border rounded-2xl w-full max-w-2xl max-h-modal-viewport overflow-hidden flex flex-col transition-colors ${
          isLight ? 'bg-[#FFFFFF] border-[#E2E8F0] text-[#18181B] shadow-[0_1px_3px_rgba(15,23,42,0.06)]' : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] shadow-2xl'
        }`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b shrink-0 ${
          isLight ? 'border-[#E2E8F0] bg-[#FFFFFF]' : 'border-[var(--border-color)] bg-[var(--bg-main)]'
        }`}>
          <div className="flex items-center gap-2 min-w-0">
            <Download size={18} className={`${isLight ? 'text-[#2563EB]' : 'text-[var(--color-accent)]'} shrink-0`} />
            <h3 id="export-modal-title" className={`text-sm font-semibold truncate ${isLight ? 'text-[#18181B]' : 'text-[var(--text-primary)]'}`}>Export Graph &amp; Code</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            title="Close modal (Esc)"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isLight ? 'text-[#64748B] hover:text-[#18181B] hover:bg-[#F1F5F9]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Selector */}
        <div className={`flex items-center gap-0.5 sm:gap-2 px-2 sm:px-5 pt-2 sm:pt-3 border-b overflow-x-auto no-scrollbar whitespace-nowrap shrink-0 ${
          isLight ? 'border-[#E2E8F0] bg-[#FFFFFF]' : 'border-[var(--border-color)] bg-[var(--bg-main)]/70'
        }`}>
          <button
            onClick={() => setActiveTab('cpp')}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-xs font-medium border-b-2 transition-all cursor-pointer shrink-0 ${
              activeTab === 'cpp'
                ? isLight ? 'border-[#2563EB] text-[#2563EB] font-semibold' : 'border-blue-500 text-blue-500 font-semibold'
                : isLight ? 'border-transparent text-[#64748B] hover:text-[#18181B]' : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <FileCode2 size={14} className="hidden xs:inline" />
            <span>C++</span>
          </button>
          <button
            onClick={() => setActiveTab('python')}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-xs font-medium border-b-2 transition-all cursor-pointer shrink-0 ${
              activeTab === 'python'
                ? isLight ? 'border-[#2563EB] text-[#2563EB] font-semibold' : 'border-blue-500 text-blue-500 font-semibold'
                : isLight ? 'border-transparent text-[#64748B] hover:text-[#18181B]' : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <FileCode2 size={14} className="hidden xs:inline" />
            <span className="sm:hidden">Py</span>
            <span className="hidden sm:inline">Python</span>
          </button>
          <button
            onClick={() => setActiveTab('text')}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-xs font-medium border-b-2 transition-all cursor-pointer shrink-0 ${
              activeTab === 'text'
                ? isLight ? 'border-[#2563EB] text-[#2563EB] font-semibold' : 'border-blue-500 text-blue-500 font-semibold'
                : isLight ? 'border-transparent text-[#64748B] hover:text-[#18181B]' : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Terminal size={14} className="hidden xs:inline" />
            <span className="sm:hidden">Text</span>
            <span className="hidden sm:inline">CP Text</span>
          </button>
          <button
            onClick={() => setActiveTab('matrix')}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-xs font-medium border-b-2 transition-all cursor-pointer shrink-0 ${
              activeTab === 'matrix'
                ? isLight ? 'border-[#2563EB] text-[#2563EB] font-semibold' : 'border-blue-500 text-blue-500 font-semibold'
                : isLight ? 'border-transparent text-[#64748B] hover:text-[#18181B]' : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Grid3X3 size={14} className="hidden xs:inline" />
            <span>Matrix</span>
          </button>
          <button
            onClick={() => setActiveTab('leetcode')}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-xs font-medium border-b-2 transition-all cursor-pointer shrink-0 ${
              activeTab === 'leetcode'
                ? isLight ? 'border-[#2563EB] text-[#2563EB] font-semibold' : 'border-blue-500 text-blue-500 font-semibold'
                : isLight ? 'border-transparent text-[#64748B] hover:text-[#18181B]' : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <FileCode2 size={14} className="hidden xs:inline" />
            <span className="sm:hidden">LC</span>
            <span className="hidden sm:inline">LeetCode</span>
          </button>
          <button
            onClick={() => setActiveTab('image')}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-xs font-medium border-b-2 transition-all cursor-pointer shrink-0 ${
              activeTab === 'image'
                ? isLight ? 'border-[#2563EB] text-[#2563EB] font-semibold' : 'border-blue-500 text-blue-500 font-semibold'
                : isLight ? 'border-transparent text-[#64748B] hover:text-[#18181B]' : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <ImageIcon size={14} className="hidden xs:inline" />
            <span>Image</span>
          </button>
          <button
            onClick={() => setActiveTab('share')}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-xs font-medium border-b-2 transition-all cursor-pointer shrink-0 ${
              activeTab === 'share'
                ? isLight ? 'border-[#2563EB] text-[#2563EB] font-semibold' : 'border-blue-500 text-blue-500 font-semibold'
                : isLight ? 'border-transparent text-[#64748B] hover:text-[#18181B]' : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Link2 size={14} className="hidden xs:inline" />
            <span>Share</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-3.5 sm:p-5 overflow-y-auto overscroll-contain flex-1">
          {activeTab === 'cpp' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className={`text-[11px] font-mono ${isLight ? 'text-[#64748B]' : 'text-neutral-400'}`}>
                  C++ Adjacency List ({data.nodes.length} nodes)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(cppCode)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer shrink-0 ${
                    isLight
                      ? 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#18181B] border-[#E2E8F0]'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border-neutral-700'
                  }`}
                >
                  {copied ? <Check size={12} className={isLight ? 'text-[#2563EB]' : 'text-emerald-500'} /> : <Copy size={12} />}
                  <span>{copied ? 'Copied!' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className={`p-4 border rounded-xl text-xs font-mono overflow-x-auto leading-relaxed max-h-80 ${
                isLight ? 'bg-[#F1F5F9] border-[#E2E8F0] text-[#18181B]' : 'bg-neutral-950 border-neutral-800 text-emerald-400'
              }`}>
                {cppCode}
              </pre>
            </div>
          )}

          {activeTab === 'python' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className={`text-[11px] font-mono ${isLight ? 'text-[#64748B]' : 'text-neutral-400'}`}>
                  Python Adjacency List ({data.nodes.length} nodes)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(pythonCode)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer shrink-0 ${
                    isLight
                      ? 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#18181B] border-[#E2E8F0]'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border-neutral-700'
                  }`}
                >
                  {copied ? <Check size={12} className={isLight ? 'text-[#2563EB]' : 'text-emerald-500'} /> : <Copy size={12} />}
                  <span>{copied ? 'Copied!' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className={`p-4 border rounded-xl text-xs font-mono overflow-x-auto leading-relaxed max-h-80 ${
                isLight ? 'bg-[#F1F5F9] border-[#E2E8F0] text-[#18181B]' : 'bg-neutral-950 border-neutral-800 text-cyan-400'
              }`}>
                {pythonCode}
              </pre>
            </div>
          )}

          {activeTab === 'text' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <label className={`flex items-center gap-2 cursor-pointer text-xs select-none ${isLight ? 'text-[#18181B]' : 'text-neutral-300'}`}>
                  <input
                    type="checkbox"
                    checked={includeHeader}
                    onChange={e => setIncludeHeader(e.target.checked)}
                    className={`rounded focus:ring-0 focus:outline-none ${isLight ? 'accent-[#2563EB]' : 'text-blue-600'}`}
                  />
                  <span>Include <span className="font-mono text-[#2563EB] font-semibold">N M</span> header line ({data.nodes.length} {data.edges.length})</span>
                </label>
                <button
                  onClick={() => handleCopy(cpText)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                    isLight
                      ? 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#18181B] border-[#E2E8F0]'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border-neutral-700'
                  }`}
                >
                  {copied ? <Check size={12} className={isLight ? 'text-[#2563EB]' : 'text-emerald-500'} /> : <Copy size={12} />}
                  <span>{copied ? 'Copied!' : 'Copy Text'}</span>
                </button>
              </div>
              <pre className={`p-4 border rounded-xl text-xs font-mono overflow-x-auto leading-relaxed max-h-80 ${
                isLight ? 'bg-[#F1F5F9] border-[#E2E8F0] text-[#18181B]' : 'bg-neutral-950 border-neutral-800 text-blue-300'
              }`}>
                {cpText}
              </pre>
            </div>
          )}

          {activeTab === 'matrix' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className={`text-[11px] font-mono ${isLight ? 'text-[#64748B]' : 'text-[var(--text-muted)]'}`}>
                  Adjacency Matrix ({data.nodes.length} &times; {data.nodes.length})
                  {data.nodes.length > 0 && ` · Order: [${data.nodes.slice(0, 6).map(n => n.label).join(', ')}${data.nodes.length > 6 ? ', …' : ''}]`}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(matrixText)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer shrink-0 ${
                    isLight
                      ? 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#18181B] border-[#E2E8F0]'
                      : 'bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border-[var(--border-color)]'
                  }`}
                >
                  {copied ? <Check size={12} className={isLight ? 'text-[#2563EB]' : 'text-emerald-500'} /> : <Copy size={12} />}
                  <span>{copied ? 'Copied!' : 'Copy Matrix'}</span>
                </button>
              </div>
              <pre className={`p-4 border rounded-xl text-xs font-mono overflow-x-auto leading-relaxed max-h-80 ${
                isLight ? 'bg-[#F1F5F9] border-[#E2E8F0] text-[#18181B]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--accent-soft-text)]'
              }`}>
                {matrixText}
              </pre>
            </div>
          )}

          {activeTab === 'leetcode' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className={`text-[11px] font-mono ${isLight ? 'text-[#64748B]' : 'text-neutral-400'}`}>
                  LeetCode 2D Edge List ({data.edges.length} edges)
                </span>
                <button
                  onClick={() => handleCopy(leetcodeText)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    isLight
                      ? 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#18181B] border-[#E2E8F0]'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border-neutral-700'
                  }`}
                >
                  {copied ? <Check size={12} className={isLight ? 'text-[#2563EB]' : 'text-emerald-500'} /> : <Copy size={12} />}
                  <span>{copied ? 'Copied!' : 'Copy LeetCode Array'}</span>
                </button>
              </div>
              <pre className={`p-4 border rounded-xl text-xs font-mono overflow-x-auto leading-relaxed max-h-80 break-all whitespace-pre-wrap ${
                isLight ? 'bg-[#F1F5F9] border-[#E2E8F0] text-[#18181B]' : 'bg-neutral-950 border-neutral-800 text-emerald-400'
              }`}>
                {leetcodeText}
              </pre>
            </div>
          )}

          {activeTab === 'image' && (
            <div className="space-y-3 py-4">
              {exportError && (
                <div
                  role="alert"
                  className={`px-3.5 py-2.5 rounded-xl border text-xs leading-relaxed ${
                    isLight
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                      : 'bg-amber-950/50 border-amber-500/40 text-amber-200'
                  }`}
                >
                  {exportError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <button
                  onClick={handleDownloadPng}
                  className={`flex flex-col items-center justify-center p-6 border rounded-xl transition-all group cursor-pointer ${
                    isLight
                      ? 'bg-[#F1F5F9] hover:bg-[#EFF6FF] border-[#E2E8F0] hover:border-[#2563EB]'
                      : 'bg-neutral-950 hover:bg-neutral-900 border-neutral-800 hover:border-blue-500/50'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-3 transition-transform group-hover:scale-105 ${
                    isLight ? 'bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]' : 'bg-blue-500/10 text-blue-500'
                  }`}>
                    <ImageIcon size={24} />
                  </div>
                  <span className={`text-sm font-semibold ${isLight ? 'text-[#18181B]' : 'text-white'}`}>Download 2x PNG</span>
                  <span className={`text-xs mt-1 ${isLight ? 'text-[#64748B]' : 'text-neutral-400'}`}>High-resolution raster (#F8F9FA paper bg)</span>
                </button>

                <button
                  onClick={handleDownloadSvg}
                  className={`flex flex-col items-center justify-center p-6 border rounded-xl transition-all group cursor-pointer ${
                    isLight
                      ? 'bg-[#F1F5F9] hover:bg-[#EFF6FF] border-[#E2E8F0] hover:border-[#2563EB]'
                      : 'bg-neutral-950 hover:bg-neutral-900 border-neutral-800 hover:border-indigo-500/50'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-3 transition-transform group-hover:scale-105 ${
                    isLight ? 'bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]' : 'bg-indigo-500/10 text-indigo-500'
                  }`}>
                    <Download size={24} />
                  </div>
                  <span className={`text-sm font-semibold ${isLight ? 'text-[#18181B]' : 'text-white'}`}>Download SVG</span>
                  <span className={`text-xs mt-1 ${isLight ? 'text-[#64748B]' : 'text-neutral-400'}`}>Scalable vector graphics</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'share' && (
            <div className="space-y-4 py-2">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className={`font-medium ${isLight ? 'text-[#18181B]' : 'text-neutral-300'}`}>
                    Compressed Shareable URL
                  </span>
                  <span className={`text-[11px] font-mono ${isLight ? 'text-[#64748B]' : 'text-neutral-400'}`}>
                    {shareUrl.length} characters • Deflate compressed
                  </span>
                </div>
                <div
                  className={`flex items-center gap-2 p-2 rounded-xl border text-xs font-mono ${
                    isLight ? 'bg-[#F1F5F9] border-[#E2E8F0]' : 'bg-neutral-900 border-neutral-800'
                  }`}
                >
                  <input
                    type="text"
                    readOnly
                    value={shareUrl || 'Generating URL...'}
                    className={`flex-1 bg-transparent border-none outline-none truncate select-all ${
                      isLight ? 'text-[#18181B]' : 'text-neutral-200'
                    }`}
                    onClick={e => (e.target as HTMLInputElement).select()}
                  />
                  <button
                    onClick={() => handleCopy(shareUrl)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium text-white flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      isLight ? 'bg-[#2563EB] hover:bg-[#1D4ED8]' : 'bg-blue-600 hover:bg-blue-500 shadow-sm'
                    }`}
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copied ? 'Copied!' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 xs:grid-cols-2 gap-2 pt-2">
                <button
                  onClick={() => {
                    void copyTextToClipboard(`[View Graph on CP Graph Editor](${shareUrl})`).then(ok => {
                      if (ok) {
                        setCopiedMarkdown(true);
                        setTimeout(() => setCopiedMarkdown(false), 2000);
                      }
                    });
                  }}
                  className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                    isLight
                      ? 'bg-[#F1F5F9] hover:bg-[#E2E8F0] border-[#E2E8F0] text-[#18181B]'
                      : 'bg-neutral-900/60 hover:bg-neutral-800 border-neutral-800 text-neutral-300'
                  }`}
                >
                  {copiedMarkdown ? <Check size={14} className={isLight ? 'text-[#2563EB]' : 'text-emerald-500'} /> : <Copy size={14} />}
                  <span>{copiedMarkdown ? 'Copied Markdown!' : 'Copy as Markdown Link'}</span>
                </button>

                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                    isLight
                      ? 'bg-[#F1F5F9] hover:bg-[#E2E8F0] border-[#E2E8F0] text-[#18181B]'
                      : 'bg-neutral-900/60 hover:bg-neutral-800 border-neutral-800 text-neutral-300'
                  }`}
                >
                  <ExternalLink size={14} />
                  <span>Open in New Tab</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
