import { GraphData, GraphStats } from '../types/graph';

/**
 * Compute topological and structural summary metrics for the status bar.
 */
export function computeGraphStats(data: GraphData, isDirected: boolean): GraphStats {
  const nodeCount = data.nodes.length;
  const edgeCount = data.edges.length;

  if (nodeCount === 0) {
    return {
      nodeCount: 0,
      edgeCount: 0,
      componentCount: 0,
      isTree: false,
      isForest: false,
      isDAG: false,
      isBipartite: true,
      hasSelfLoops: false,
      hasMultiEdges: false,
      degrees: { min: 0, max: 0, avg: 0 },
    };
  }

  const nodeMap = new Map<string, number>();
  data.nodes.forEach((n, idx) => nodeMap.set(n.id, idx));

  const adj = Array.from({ length: nodeCount }, () => [] as number[]);
  const inDegree = new Array(nodeCount).fill(0);
  const outDegree = new Array(nodeCount).fill(0);

  let hasSelfLoops = false;
  const edgeSet = new Set<string>();
  let hasMultiEdges = false;

  data.edges.forEach(e => {
    const u = nodeMap.get(e.source);
    const v = nodeMap.get(e.target);
    if (u === undefined || v === undefined) return;

    if (u === v) hasSelfLoops = true;

    const pairKey = isDirected ? `${u}->${v}` : `${Math.min(u, v)}-${Math.max(u, v)}`;
    if (edgeSet.has(pairKey)) {
      hasMultiEdges = true;
    }
    edgeSet.add(pairKey);

    adj[u].push(v);
    outDegree[u]++;
    inDegree[v]++;
    if (!isDirected && u !== v) {
      adj[v].push(u);
      outDegree[v]++;
      inDegree[u]++;
    }
  });

  // Connected Components (Undirected or Weakly Connected)
  const visited = new Array(nodeCount).fill(false);
  let componentCount = 0;

  for (let i = 0; i < nodeCount; i++) {
    if (!visited[i]) {
      componentCount++;
      const q = [i];
      visited[i] = true;
      while (q.length > 0) {
        const curr = q.shift()!;
        for (const next of adj[curr]) {
          if (!visited[next]) {
            visited[next] = true;
            q.push(next);
          }
        }
      }
    }
  }

  // Bipartite Check
  const color = new Array(nodeCount).fill(-1);
  let isBipartite = true;
  for (let i = 0; i < nodeCount; i++) {
    if (color[i] === -1) {
      color[i] = 0;
      const q = [i];
      while (q.length > 0 && isBipartite) {
        const u = q.shift()!;
        for (const v of adj[u]) {
          if (v === u) {
            isBipartite = false;
            break;
          }
          if (color[v] === -1) {
            color[v] = 1 - color[u];
            q.push(v);
          } else if (color[v] === color[u]) {
            isBipartite = false;
            break;
          }
        }
      }
    }
  }

  // DAG Check (if directed)
  let isDAG = isDirected;
  if (isDirected) {
    const tempInDegree = [...inDegree];
    const q: number[] = [];
    for (let i = 0; i < nodeCount; i++) {
      if (tempInDegree[i] === 0) q.push(i);
    }
    let processed = 0;
    while (q.length > 0) {
      const u = q.shift()!;
      processed++;
      for (const v of adj[u]) {
        tempInDegree[v]--;
        if (tempInDegree[v] === 0) q.push(v);
      }
    }
    isDAG = processed === nodeCount;
  }

  // Tree / Forest Check
  const isTree = !isDirected && componentCount === 1 && edgeCount === nodeCount - 1 && !hasSelfLoops;
  const isForest = !isDirected && edgeCount === nodeCount - componentCount && !hasSelfLoops;

  // Degree metrics
  const totalDegree = outDegree.reduce((a, b) => a + b, 0);
  const minDegree = Math.min(...outDegree);
  const maxDegree = Math.max(...outDegree);
  const avgDegree = nodeCount > 0 ? parseFloat((totalDegree / nodeCount).toFixed(2)) : 0;

  return {
    nodeCount,
    edgeCount,
    componentCount,
    isTree,
    isForest,
    isDAG,
    isBipartite,
    hasSelfLoops,
    hasMultiEdges,
    degrees: { min: minDegree, max: maxDegree, avg: avgDegree },
  };
}
