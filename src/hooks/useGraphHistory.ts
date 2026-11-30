import { useRef, useState, useCallback } from 'react';
import { GraphData, GraphSettings, GraphTab, GraphNote, GraphTextItem, GraphStroke } from '../types/graph';

export interface HistoryState {
  data: GraphData;
  settings: GraphSettings;
  rawText: string;
  tabs?: GraphTab[];
  activeTabId?: string;
  notes?: GraphNote[];
  texts?: GraphTextItem[];
  strokes?: GraphStroke[];
}

function cloneShallowList<T>(items?: T[]): T[] | undefined {
  return items ? items.map(item => ({ ...item })) : undefined;
}

function cloneStrokes(strokes?: GraphStroke[]): GraphStroke[] | undefined {
  return strokes
    ? strokes.map(s => ({
        ...s,
        points: s.points.map(p => ({ ...p })),
      }))
    : undefined;
}

function cloneHistoryEntry(entry: HistoryState): HistoryState {
  return {
    data: cloneData(entry.data),
    settings: { ...entry.settings },
    rawText: entry.rawText,
    tabs: entry.tabs ? entry.tabs.map(t => ({ ...t })) : undefined,
    activeTabId: entry.activeTabId,
    notes: cloneShallowList(entry.notes),
    texts: cloneShallowList(entry.texts),
    strokes: cloneStrokes(entry.strokes),
  };
}

function cloneData(data: GraphData): GraphData {
  return {
    nodes: data.nodes.map(n => ({ ...n })),
    edges: data.edges.map(e => ({ ...e })),
  };
}

function isStateEqual(a: HistoryState, b: HistoryState): boolean {
  if (a.rawText !== b.rawText) return false;
  if (a.activeTabId !== b.activeTabId) return false;
  if ((a.tabs?.length || 0) !== (b.tabs?.length || 0)) return false;
  if (a.tabs && b.tabs) {
    for (let i = 0; i < a.tabs.length; i++) {
      if (a.tabs[i].id !== b.tabs[i].id || a.tabs[i].text !== b.tabs[i].text || a.tabs[i].name !== b.tabs[i].name) {
        return false;
      }
    }
  }
  if (
    a.settings.isDirected !== b.settings.isDirected ||
    a.settings.isWeighted !== b.settings.isWeighted ||
    a.settings.isZeroIndexed !== b.settings.isZeroIndexed ||
    a.settings.layout !== b.settings.layout ||
    a.settings.hasHeader !== b.settings.hasHeader ||
    a.settings.nodeCountPreserved !== b.settings.nodeCountPreserved
  ) {
    return false;
  }
  if (a.data.nodes.length !== b.data.nodes.length || a.data.edges.length !== b.data.edges.length) {
    return false;
  }
  for (let i = 0; i < a.data.nodes.length; i++) {
    const na = a.data.nodes[i];
    const nb = b.data.nodes[i];
    if (
      na.id !== nb.id ||
      Math.abs(na.x - nb.x) > 0.5 ||
      Math.abs(na.y - nb.y) > 0.5 ||
      na.label !== nb.label ||
      na.weight !== nb.weight ||
      na.color !== nb.color ||
      na.graphIndex !== nb.graphIndex
    ) {
      return false;
    }
  }
  for (let i = 0; i < a.data.edges.length; i++) {
    const ea = a.data.edges[i];
    const eb = b.data.edges[i];
    if (
      ea.id !== eb.id ||
      ea.source !== eb.source ||
      ea.target !== eb.target ||
      ea.weight !== eb.weight ||
      ea.directed !== eb.directed ||
      ea.color !== eb.color ||
      ea.style !== eb.style ||
      ea.graphIndex !== eb.graphIndex
    ) {
      return false;
    }
  }
  const naList = a.notes || [];
  const nbList = b.notes || [];
  if (naList.length !== nbList.length) return false;
  for (let i = 0; i < naList.length; i++) {
    const na = naList[i];
    const nb = nbList[i];
    if (
      na.id !== nb.id ||
      Math.abs(na.x - nb.x) > 0.5 ||
      Math.abs(na.y - nb.y) > 0.5 ||
      na.width !== nb.width ||
      na.height !== nb.height ||
      na.fontSize !== nb.fontSize ||
      na.isMinimized !== nb.isMinimized ||
      na.title !== nb.title ||
      na.text !== nb.text ||
      na.color !== nb.color ||
      na.graphIndex !== nb.graphIndex
    ) {
      return false;
    }
  }
  const taList = a.texts || [];
  const tbList = b.texts || [];
  if (taList.length !== tbList.length) return false;
  for (let i = 0; i < taList.length; i++) {
    const ta = taList[i];
    const tb = tbList[i];
    if (
      ta.id !== tb.id ||
      Math.abs(ta.x - tb.x) > 0.5 ||
      Math.abs(ta.y - tb.y) > 0.5 ||
      ta.width !== tb.width ||
      ta.fontSize !== tb.fontSize ||
      ta.fontWeight !== tb.fontWeight ||
      ta.fontFamily !== tb.fontFamily ||
      ta.textAlign !== tb.textAlign ||
      ta.color !== tb.color ||
      ta.backdrop !== tb.backdrop ||
      ta.text !== tb.text ||
      ta.graphIndex !== tb.graphIndex
    ) {
      return false;
    }
  }
  const saList = a.strokes || [];
  const sbList = b.strokes || [];
  if (saList.length !== sbList.length) return false;
  for (let i = 0; i < saList.length; i++) {
    const sa = saList[i];
    const sb = sbList[i];
    if (
      sa.id !== sb.id ||
      sa.mode !== sb.mode ||
      sa.color !== sb.color ||
      sa.width !== sb.width ||
      sa.graphIndex !== sb.graphIndex ||
      sa.points.length !== sb.points.length
    ) {
      return false;
    }
    for (let j = 0; j < sa.points.length; j++) {
      if (
        Math.abs(sa.points[j].x - sb.points[j].x) > 0.2 ||
        Math.abs(sa.points[j].y - sb.points[j].y) > 0.2
      ) {
        return false;
      }
    }
  }
  return true;
}

export function useGraphHistory(initialState?: HistoryState) {
  const historyRef = useRef<HistoryState[]>(
    initialState ? [cloneHistoryEntry(initialState)] : []
  );
  const indexRef = useRef<number>(initialState ? 0 : -1);
  const [canUndo, setCanUndo] = useState<boolean>(false);
  const [canRedo, setCanRedo] = useState<boolean>(false);

  const updateFlags = useCallback(() => {
    setCanUndo(indexRef.current > 0);
    setCanRedo(indexRef.current >= 0 && indexRef.current < historyRef.current.length - 1);
  }, []);

  const initHistory = useCallback(
    (state: HistoryState) => {
      historyRef.current = [cloneHistoryEntry(state)];
      indexRef.current = 0;
      updateFlags();
    },
    [updateFlags]
  );

  const pushState = useCallback(
    (state: HistoryState) => {
      const current = historyRef.current[indexRef.current];
      const resolvedState: HistoryState = {
        ...state,
        notes: state.notes !== undefined ? state.notes : current?.notes,
        texts: state.texts !== undefined ? state.texts : current?.texts,
        strokes: state.strokes !== undefined ? state.strokes : current?.strokes,
        tabs: state.tabs !== undefined ? state.tabs : current?.tabs,
        activeTabId: state.activeTabId !== undefined ? state.activeTabId : current?.activeTabId,
      };
      if (current && isStateEqual(current, resolvedState)) {
        return;
      }

      const nextEntry = cloneHistoryEntry(resolvedState);

      // Discard any redo states ahead of the current pointer
      const nextHistory = historyRef.current.slice(0, indexRef.current + 1);
      nextHistory.push(nextEntry);

      // Keep at most 60 history snapshots to prevent memory bloat
      if (nextHistory.length > 60) {
        nextHistory.shift();
      }

      historyRef.current = nextHistory;
      indexRef.current = nextHistory.length - 1;
      updateFlags();
    },
    [updateFlags]
  );

  const undo = useCallback((): HistoryState | null => {
    if (indexRef.current > 0) {
      indexRef.current -= 1;
      updateFlags();
      return cloneHistoryEntry(historyRef.current[indexRef.current]);
    }
    return null;
  }, [updateFlags]);

  const redo = useCallback((): HistoryState | null => {
    if (indexRef.current >= 0 && indexRef.current < historyRef.current.length - 1) {
      indexRef.current += 1;
      updateFlags();
      return cloneHistoryEntry(historyRef.current[indexRef.current]);
    }
    return null;
  }, [updateFlags]);

  return {
    canUndo,
    canRedo,
    pushState,
    undo,
    redo,
    initHistory,
    currentState: historyRef.current[indexRef.current] || null,
  };
}
