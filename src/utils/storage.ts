import { GraphData, GraphSettings, GraphTab, GraphNote, GraphTextItem, GraphStroke, InkMode, NoteColor } from '../types/graph';
import { sanitizeInkColor } from './ink';

export const STORAGE_KEY = 'cp_graph_saved_state_v1';

const VALID_COLORS = new Set<NoteColor>(['amber', 'blue', 'emerald', 'purple', 'rose', 'neutral']);

function sanitizeColor(raw: unknown, fallback: NoteColor): NoteColor {
  return typeof raw === 'string' && VALID_COLORS.has(raw as NoteColor) ? (raw as NoteColor) : fallback;
}

export interface SavedGraphState {
  tabs: GraphTab[];
  activeTabId: string;
  rawText: string;
  data: GraphData;
  settings: GraphSettings;
  notes?: GraphNote[];
  texts?: GraphTextItem[];
  strokes?: GraphStroke[];
  timestamp: number;
}

const DEFAULT_SETTINGS: GraphSettings = {
  isDirected: false,
  isWeighted: false,
  isZeroIndexed: false,
  layout: 'force',
  hasHeader: false,
};

/**
 * Load the persisted graph state from localStorage.
 * Returns null if not found or corrupted.
 */
export function loadSavedState(): SavedGraphState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    // Validate tabs
    let tabs: GraphTab[] = [];
    if (Array.isArray(parsed.tabs) && parsed.tabs.length > 0) {
      tabs = parsed.tabs.map((t: any, idx: number) => ({
        id: typeof t.id === 'string' && t.id ? t.id : `g${idx + 1}`,
        name: typeof t.name === 'string' && t.name ? t.name : `Graph ${idx + 1}`,
        text: typeof t.text === 'string' ? t.text : '',
      }));
    } else {
      return null;
    }

    // Validate activeTabId
    let activeTabId = typeof parsed.activeTabId === 'string' ? parsed.activeTabId : tabs[0].id;
    if (!tabs.some(t => t.id === activeTabId)) {
      activeTabId = tabs[0].id;
    }

    // Validate rawText
    const activeTab = tabs.find(t => t.id === activeTabId);
    const rawText = typeof parsed.rawText === 'string' ? parsed.rawText : (activeTab?.text ?? '');

    // Validate GraphData
    if (!parsed.data || typeof parsed.data !== 'object') return null;
    const nodes = Array.isArray(parsed.data.nodes)
      ? parsed.data.nodes.map((n: any) => ({
          ...n,
          x: typeof n.x === 'number' && Number.isFinite(n.x) ? n.x : 400,
          y: typeof n.y === 'number' && Number.isFinite(n.y) ? n.y : 300,
        }))
      : [];
    const edges = Array.isArray(parsed.data.edges) ? parsed.data.edges : [];
    const data: GraphData = { nodes, edges };

    // Validate settings
    const settings: GraphSettings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
    };

    // Validate notes
    const notes: GraphNote[] = Array.isArray(parsed.notes)
      ? parsed.notes
          .filter((nt: any) => nt && typeof nt === 'object' && typeof nt.id === 'string')
          .map((nt: any) => ({
            id: nt.id,
            x: typeof nt.x === 'number' && Number.isFinite(nt.x) ? nt.x : 300,
            y: typeof nt.y === 'number' && Number.isFinite(nt.y) ? nt.y : 200,
            width: typeof nt.width === 'number' && Number.isFinite(nt.width) ? nt.width : undefined,
            height: typeof nt.height === 'number' && Number.isFinite(nt.height) ? nt.height : undefined,
            fontSize: typeof nt.fontSize === 'number' && Number.isFinite(nt.fontSize) ? nt.fontSize : undefined,
            isMinimized: typeof nt.isMinimized === 'boolean' ? nt.isMinimized : undefined,
            title: typeof nt.title === 'string' ? nt.title : undefined,
            text: typeof nt.text === 'string' ? nt.text : '',
            color: sanitizeColor(nt.color, 'amber'),
            graphIndex: typeof nt.graphIndex === 'number' ? nt.graphIndex : undefined,
          }))
      : [];

    // Validate borderless floating canvas texts
    const texts: GraphTextItem[] = Array.isArray(parsed.texts)
      ? parsed.texts
          .filter((tx: any) => tx && typeof tx === 'object' && typeof tx.id === 'string')
          .map((tx: any) => ({
            id: tx.id,
            x: typeof tx.x === 'number' && Number.isFinite(tx.x) ? tx.x : 300,
            y: typeof tx.y === 'number' && Number.isFinite(tx.y) ? tx.y : 200,
            width: typeof tx.width === 'number' && Number.isFinite(tx.width) ? tx.width : undefined,
            fontSize: typeof tx.fontSize === 'number' && Number.isFinite(tx.fontSize) ? tx.fontSize : undefined,
            fontWeight: tx.fontWeight === 'bold' || tx.fontWeight === 'normal' ? tx.fontWeight : undefined,
            fontFamily: tx.fontFamily === 'mono' || tx.fontFamily === 'sans' ? tx.fontFamily : undefined,
            textAlign: tx.textAlign === 'center' || tx.textAlign === 'right' || tx.textAlign === 'left' ? tx.textAlign : undefined,
            color: sanitizeColor(tx.color, 'neutral'),
            backdrop: tx.backdrop === 'soft' || tx.backdrop === 'none' ? tx.backdrop : undefined,
            text: typeof tx.text === 'string' ? tx.text : '',
            graphIndex: typeof tx.graphIndex === 'number' ? tx.graphIndex : undefined,
          }))
      : [];

    // Validate persisted whiteboard pen/highlighter strokes
    const strokes: GraphStroke[] = Array.isArray(parsed.strokes)
      ? parsed.strokes
          .filter((st: any) => st && typeof st === 'object' && typeof st.id === 'string' && Array.isArray(st.points))
          .map((st: any) => {
            const pts = st.points
              .filter((p: any) => p && typeof p.x === 'number' && Number.isFinite(p.x) && typeof p.y === 'number' && Number.isFinite(p.y))
              .map((p: any) => ({ x: p.x, y: p.y }));
            const mode: InkMode = st.mode === 'highlighter' ? 'highlighter' : 'pen';
            return {
              id: st.id,
              points: pts,
              mode,
              color: sanitizeInkColor(st.color, 'ink'),
              width: typeof st.width === 'number' && Number.isFinite(st.width) ? Math.min(48, Math.max(1, st.width)) : 4.5,
              graphIndex: typeof st.graphIndex === 'number' ? st.graphIndex : undefined,
            };
          })
          .filter((st: GraphStroke) => st.points.length > 0)
      : [];

    return {
      tabs,
      activeTabId,
      rawText,
      data,
      settings,
      notes,
      texts,
      strokes,
      timestamp: typeof parsed.timestamp === 'number' ? parsed.timestamp : Date.now(),
    };
  } catch (err) {
    console.warn('[Storage] Failed to parse saved graph state:', err);
    return null;
  }
}

/**
 * Save current graph state to localStorage safely.
 */
export function saveStateToStorage(state: {
  tabs: GraphTab[];
  activeTabId: string;
  rawText: string;
  data: GraphData;
  settings: GraphSettings;
  notes?: GraphNote[];
  texts?: GraphTextItem[];
  strokes?: GraphStroke[];
}): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: SavedGraphState = {
      ...state,
      timestamp: Date.now(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('[Storage] Failed to save graph state to localStorage:', err);
  }
}

/**
 * Clear persisted graph state from localStorage.
 */
export function clearSavedState(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.warn('[Storage] Failed to clear graph state from localStorage:', err);
  }
}
