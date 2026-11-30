# Graph Editor — Nodes & Edges Graph Visualizer Online

[![Live App](https://img.shields.io/badge/Live%20App-graph--editor.github.io-2563eb?style=flat-square)](https://graph-editor.github.io/)
[![GitHub Releases](https://img.shields.io/github/v/release/graph-editor/graph-editor.github.io?style=flat-square)](https://github.com/graph-editor/graph-editor.github.io/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981?style=flat-square)](https://github.com/graph-editor/graph-editor.github.io)

**[Open Live Graph Editor → https://graph-editor.github.io/](https://graph-editor.github.io/)**

A fast, offline-capable **Graph Editor** (`GraphEditor`) and **Nodes & Edges Graph Visualizer** built for competitive programmers (Codeforces, CSES, AtCoder, LeetCode, USACO), computer science students, and developers.

![Graph Editor Preview](https://graph-editor.github.io/og-image.png)

## Why Use Graph Editor?

- **Draw & Edit Visually or via Text**: Type raw edge lists (`1 2`, `A B 5`), node weights (`SRC [100]`), primed labels (`1'`), LeetCode 2D arrays (`[[0,1,10]]`), parent arrays, or `N x N` adjacency matrices and watch the canvas sync in real time.
- **17+ Step-by-Step Algorithm Tracers**: Debug BFS, DFS, Dijkstra, Bellman-Ford, Kruskal MST, Prim MST, Kahn's Topological Sort, Tarjan SCC, Bridges & Articulation Points, Bipartite Check, Kuhn Max Matching, Eulerian Path, Tree Diameter, Binary Lifting LCA, Subtree Size DP, Tree MIS DP, and Tree Centroid.
- **Tactile Precision Canvas**: Force-directed layout, tree layout, freehand Lasso multi-select, edge curvature & self-loops, collision-free weight badges, snap-to-grid, dark/light themes, PNG/SVG export, and sticky canvas notes.
- **Zero Account, Offline PWA & Desktop Apps**: Works 100% locally in your browser with automatic IndexedDB/LocalStorage persistence, plus native Electron installers for Windows, macOS, and Linux.

## Interactive Guides & Live Demos

| Guide | Topics Covered | Live Demo |
| --- | --- | --- |
| [Nodes & Edges Graph Editor](https://graph-editor.github.io/node-edge-graph-editor.html) | Directed/undirected graphs, edge weights, lasso select | [Open Editor](https://graph-editor.github.io/) |
| [Directed Graph & Digraph Editor](https://graph-editor.github.io/directed-graph-editor.html) | Arrowheads, multi-edges, self-loops, cycle checks | [Open Directed Demo](https://graph-editor.github.io/?demo=directed) |
| [Adjacency Matrix to Graph](https://graph-editor.github.io/adjacency-matrix-to-graph.html) | Binary `0/1` & weighted `N x N` matrices | [Open Matrix Demo](https://graph-editor.github.io/?demo=matrix) |
| [Dijkstra & Shortest Path Visualizer](https://graph-editor.github.io/dijkstra-visualizer.html) | Priority queue steps & Bellman-Ford negative cycles | [Open Dijkstra Demo](https://graph-editor.github.io/?demo=dijkstra) |
| [BFS & DFS Traversal Visualizer](https://graph-editor.github.io/bfs-dfs-visualizer.html) | FIFO queues, recursion stacks, `tin`/`tout` times | [Open BFS/DFS Demo](https://graph-editor.github.io/?demo=bfs) |
| [Tree Visualizer, Diameter, LCA & DP](https://graph-editor.github.io/tree-dp-lca-visualizer.html) | Parent arrays, Binary Lifting LCA, Subtree DP, Centroid | [Open Tree Demo](https://graph-editor.github.io/?demo=tree) |
| [Topological Sort (DAG) & Tarjan SCC](https://graph-editor.github.io/dag-toposort-tarjan-scc.html) | Kahn's order, low-link SCCs, bridges & cut vertices | [Open DAG Demo](https://graph-editor.github.io/?demo=dag) |
| [Kruskal & Prim MST, Bipartite & Eulerian](https://graph-editor.github.io/mst-bipartite-eulerian-visualizer.html) | DSU edge sorting, 2-coloring, Kuhn matching, trails | [Open MST Demo](https://graph-editor.github.io/?demo=mst) |
| [Codeforces, CSES & LeetCode Formats](https://graph-editor.github.io/leetcode-codeforces-input-formats.html) | Multi-testcases, 0-based/1-based IDs, string weights | [Open LeetCode Demo](https://graph-editor.github.io/?demo=leetcode) |
| [All Algorithm Guides Hub](https://graph-editor.github.io/guides.html) | Full index & quick-launch presets | [Browse All Guides](https://graph-editor.github.io/guides.html) |

## Keyboard & Canvas Controls

- **Select (`V`)**: Click nodes/edges to inspect properties, drag nodes, or `Shift`/`Ctrl` + click to multi-select.
- **Lasso (`L`)**: Draw a freehand region to select and move/restyle groups together.
- **Draw Node (`N`)**: Click anywhere on the canvas to insert vertices; double-click text to edit labels/weights.
- **Draw Edge (`E`)**: Drag between two vertices (or loop back onto one vertex) to connect an edge.
- **Add Note (`T`)**: Place markdown annotations anywhere on the workspace.
- **Zoom & Pan (`Space` + Drag / Scroll)**: Infinite zoomable SVG canvas.

## Desktop Downloads & Local Development

Native offline installers for **Linux** (`.deb`, `.AppImage`), **Windows** (`.exe`), and **macOS** (`.dmg`) are published on [GitHub Releases](https://github.com/graph-editor/graph-editor.github.io/releases).

```bash
# Install dependencies
pnpm install

# Start Vite development server
pnpm dev

# Production web build
pnpm build
```
