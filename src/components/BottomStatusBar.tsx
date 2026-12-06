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

const AUTHOR_GITHUB_URL = 'https://github.com/mostafa-cse';

const GithubSocialIcon: React.FC<{ size?: number }> = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
  </svg>
);

const FacebookSocialIcon: React.FC<{ size?: number }> = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 15.3 15.4" fill="currentColor" aria-hidden="true">
    <path d="M14.5 0H.8a.88.88 0 0 0-.8.9v13.6a.88.88 0 0 0 .8.9h7.3v-6h-2V7.1h2V5.4a2.87 2.87 0 0 1 2.5-3.1h.5a10.87 10.87 0 0 1 1.8.1v2.1h-1.3c-1 0-1.1.5-1.1 1.1v1.5h2.3l-.3 2.3h-2v5.9h3.9a.88.88 0 0 0 .9-.8V.8a.86.86 0 0 0-.8-.8z" />
  </svg>
);

const LinkedInSocialIcon: React.FC<{ size?: number }> = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M14.5455 0H1.45455C0.650909 0 0 0.650909 0 1.45455V14.5455C0 15.3491 0.650909 16 1.45455 16H14.5455C15.3491 16 16 15.3491 16 14.5455V1.45455C16 0.650909 15.3491 0 14.5455 0ZM5.05746 13.0909H2.912V6.18764H5.05746V13.0909ZM3.96291 5.20073C3.27127 5.20073 2.712 4.64 2.712 3.94982C2.712 3.25964 3.272 2.69964 3.96291 2.69964C4.65236 2.69964 5.21309 3.26036 5.21309 3.94982C5.21309 4.64 4.65236 5.20073 3.96291 5.20073ZM13.0938 13.0909H10.9498V9.73382C10.9498 8.93309 10.9353 7.90327 9.83491 7.90327C8.71855 7.90327 8.54691 8.77527 8.54691 9.67564V13.0909H6.40291V6.18764H8.46109V7.13091H8.49018C8.77673 6.58836 9.47636 6.016 10.52 6.016C12.6924 6.016 13.0938 7.44582 13.0938 9.30473V13.0909Z" />
  </svg>
);

const AUTHOR_SOCIAL_LINKS: ReadonlyArray<{
  key: string;
  label: string;
  href: string;
  Icon: React.FC<{ size?: number }>;
}> = [
  { key: 'github', label: 'M0stafa on GitHub', href: AUTHOR_GITHUB_URL, Icon: GithubSocialIcon },
  { key: 'facebook', label: 'M0stafa on Facebook', href: 'https://www.facebook.com/muhammadm0stafa/', Icon: FacebookSocialIcon },
  { key: 'linkedin', label: 'M0stafa on LinkedIn', href: 'https://www.linkedin.com/in/m0stafa-kamal/', Icon: LinkedInSocialIcon },
];

const TOOL_META: Record<
  CanvasTool,
  { label: string; hint: string; Icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  select: { label: 'Move Mode', hint: 'Drag canvas or nodes', Icon: MousePointer },
  lasso: { label: 'Lasso Mode', hint: 'Circle nodes, ink, notes & text', Icon: Share2 },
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
      {/* Left: Author Credit + Social Links, Graph Metrics & Structure Tags */}
      <div className="flex items-center gap-2 min-w-0">
        <div
          data-testid="footer-author-credit"
          className="flex items-center gap-1.5 shrink-0"
        >
          <a
            href={AUTHOR_GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`text-[11px] leading-none font-sans whitespace-nowrap transition-colors toolbar-focus rounded-[4px] ${defaultTextHoverClass}`}
            title="Built by M0stafa — View GitHub profile"
          >
            <span className="hidden lg:inline">Built by </span>
            <span className="font-semibold">M0stafa</span>
          </a>
          <div role="group" aria-label="Author social links" className="flex items-center gap-0.5">
            {AUTHOR_SOCIAL_LINKS.map(({ key, label, href, Icon }) => (
              <a
                key={key}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
                className={`min-h-[22px] min-w-[20px] px-0.5 flex items-center justify-center rounded-[4px] transition-colors toolbar-focus toolbar-hit ${defaultTextHoverClass}`}
              >
                <Icon size={12} />
              </a>
            ))}
          </div>
        </div>

        <span role="separator" aria-orientation="vertical" className={dividerClass} />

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
          · {isZoomLocked && isHorizontalPanLocked
              ? 'Scroll/drag up-down only'
              : activeTool === 'select' && isHorizontalPanLocked
                ? 'Vertical pan only (Up/Down)'
                : toolMeta.hint}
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
