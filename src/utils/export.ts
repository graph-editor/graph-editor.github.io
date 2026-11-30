import { GraphData, GraphNote, GraphSettings, GraphTextItem, ThemeMode } from '../types/graph';
import {
  CANVAS_TEXT_MONO_STACK,
  CANVAS_TEXT_SANS_STACK,
  resolveCanvasTextBackdropColor,
  resolveCanvasTextInkColor,
} from './canvasTextTheme';
import { LIGHT_PAPER_INK_PALETTE } from './lightTheme';

export function generateCppAdjacencyList(data: GraphData, settings: GraphSettings): string {
  const isZero = settings.isZeroIndexed;
  const isWeighted = settings.isWeighted;
  const isDirected = settings.isDirected;

  // Check if all nodes are non-negative pure integers
  const allNumeric = data.nodes.length > 0 && data.nodes.every(node => /^\d+$/.test(node.id.trim()));
  const allEdgeWeightsNumeric =
    !isWeighted ||
    data.edges.every(
      e =>
        e.weight === undefined ||
        typeof e.weight === 'number' ||
        (String(e.weight).trim() !== '' && !isNaN(Number(e.weight)))
    );
  const edgeWeightCppType = allEdgeWeightsNumeric ? 'int' : 'string';

  if (allNumeric) {
    let code = `// C++ Adjacency List (${isZero ? '0' : '1'}-indexed, ${isDirected ? 'Directed' : 'Undirected'}${isWeighted ? ', Weighted' : ''})\n`;
    code += `#include <bits/stdc++.h>\nusing namespace std;\n\n`;

    const maxId = Math.max(0, ...data.nodes.map(node => parseInt(node.id, 10)));
    const sizeN = Math.max(1, maxId + 2);

    const weightedNodes = data.nodes.filter(
      n => n.weight !== undefined && n.weight !== null && String(n.weight).trim() !== ''
    );

    code += `const int N = ${sizeN};\n`;
    if (isWeighted) {
      code += `vector<pair<int, ${edgeWeightCppType}>> adj[N]; // {neighbor, weight}\n`;
    } else {
      code += `vector<int> adj[N];\n`;
    }

    if (weightedNodes.length > 0) {
      const allWeightsInt = weightedNodes.every(n => typeof n.weight === 'number' || /^-?\d+$/.test(String(n.weight)));
      if (allWeightsInt) {
        code += `long long node_val[N]; // Node weights / values\n`;
      } else {
        code += `string node_val[N]; // Node weights / values\n`;
      }
    }
    code += `\nvoid build_graph() {\n`;

    if (weightedNodes.length > 0) {
      for (const n of weightedNodes) {
        const val = typeof n.weight === 'number' ? n.weight : JSON.stringify(String(n.weight));
        code += `    node_val[${n.id}] = ${val};\n`;
      }
    }

    if (isWeighted) {
      for (const e of data.edges) {
        const rawW = e.weight ?? 1;
        const w = allEdgeWeightsNumeric ? rawW : JSON.stringify(String(rawW));
        code += `    adj[${e.source}].push_back({${e.target}, ${w}});\n`;
        if (!isDirected) {
          code += `    adj[${e.target}].push_back({${e.source}, ${w}});\n`;
        }
      }
    } else {
      for (const e of data.edges) {
        code += `    adj[${e.source}].push_back(${e.target});\n`;
        if (!isDirected) {
          code += `    adj[${e.target}].push_back(${e.source});\n`;
        }
      }
    }
    code += `}\n`;
    return code;
  }

  // Mixed or string/char/bool node IDs: use unordered_map<string, ...>
  let code = `// C++ Adjacency List (Supports Mixed Types: Char, String, Bool, Int)\n`;
  code += `#include <bits/stdc++.h>\nusing namespace std;\n\n`;

  const weightedNodes = data.nodes.filter(
    n => n.weight !== undefined && n.weight !== null && String(n.weight).trim() !== ''
  );

  if (isWeighted) {
    code += `unordered_map<string, vector<pair<string, ${edgeWeightCppType}>>> adj; // {neighbor, weight}\n`;
  } else {
    code += `unordered_map<string, vector<string>> adj;\n`;
  }

  if (weightedNodes.length > 0) {
    code += `unordered_map<string, string> node_val; // Node weights / values\n`;
  }
  code += `\nvoid build_graph() {\n`;

  if (weightedNodes.length > 0) {
    for (const n of weightedNodes) {
      code += `    node_val[${JSON.stringify(n.id)}] = ${JSON.stringify(String(n.weight))};\n`;
    }
  }

  for (const node of data.nodes) {
    code += `    adj[${JSON.stringify(node.id)}]; // node\n`;
  }
  for (const e of data.edges) {
    const rawW = e.weight ?? 1;
    const w = allEdgeWeightsNumeric ? rawW : JSON.stringify(String(rawW));
    if (isWeighted) {
      code += `    adj[${JSON.stringify(e.source)}].push_back({${JSON.stringify(e.target)}, ${w}});\n`;
      if (!isDirected) {
        code += `    adj[${JSON.stringify(e.target)}].push_back({${JSON.stringify(e.source)}, ${w}});\n`;
      }
    } else {
      code += `    adj[${JSON.stringify(e.source)}].push_back(${JSON.stringify(e.target)});\n`;
      if (!isDirected) {
        code += `    adj[${JSON.stringify(e.target)}].push_back(${JSON.stringify(e.source)});\n`;
      }
    }
  }
  code += `}\n`;

  return code;
}

export function generatePythonAdjacencyList(data: GraphData, settings: GraphSettings): string {
  const isWeighted = settings.isWeighted;
  const isDirected = settings.isDirected;

  const weightedNodes = data.nodes.filter(
    n => n.weight !== undefined && n.weight !== null && String(n.weight).trim() !== ''
  );

  let code = `# Python Adjacency List (Supports Mixed Types: Char, String, Bool, Int)\n`;
  code += `from collections import defaultdict\n\n`;
  code += `adj = defaultdict(list)\n`;
  if (weightedNodes.length > 0) {
    code += `node_val = {}  # Node weights / values\n`;
  }
  code += `\ndef build_graph():\n`;

  if (data.nodes.length === 0) {
    code += `    pass\n`;
    return code;
  }

  if (weightedNodes.length > 0) {
    for (const node of weightedNodes) {
      code += `    node_val[${JSON.stringify(node.id)}] = ${JSON.stringify(node.weight)}\n`;
    }
  }

  for (const node of data.nodes) {
    code += `    adj[${JSON.stringify(node.id)}] = []\n`;
  }

  for (const e of data.edges) {
    const w = e.weight ?? 1;
    if (isWeighted) {
      code += `    adj[${JSON.stringify(e.source)}].append((${JSON.stringify(e.target)}, ${JSON.stringify(w)}))\n`;
      if (!isDirected) {
        code += `    adj[${JSON.stringify(e.target)}].append((${JSON.stringify(e.source)}, ${JSON.stringify(w)}))\n`;
      }
    } else {
      code += `    adj[${JSON.stringify(e.source)}].append(${JSON.stringify(e.target)})\n`;
      if (!isDirected) {
        code += `    adj[${JSON.stringify(e.target)}].append(${JSON.stringify(e.source)})\n`;
      }
    }
  }

  return code;
}

let cachedEmbeddedFontCss: string | null = null;

async function getEmbeddedJetBrainsFontCss(): Promise<string> {
  if (cachedEmbeddedFontCss !== null) return cachedEmbeddedFontCss;

  const fonts: { weight: string; url: string }[] = [
    { weight: '400', url: './fonts/JetBrainsMono-Regular.ttf' },
    { weight: '700', url: './fonts/JetBrainsMono-Bold.ttf' },
    { weight: '800 900', url: './fonts/JetBrainsMono-ExtraBold.ttf' },
  ];

  const rules: string[] = [];
  for (const font of fonts) {
    try {
      const resp = await fetch(font.url);
      if (!resp.ok) continue;
      const buf = await resp.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      const b64 = btoa(binary);
      rules.push(
        `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:${font.weight};src:url(data:font/ttf;base64,${b64}) format('truetype');}`
      );
    } catch {
      // Ignore individual font fetch failures and fall back gracefully
    }
  }

  cachedEmbeddedFontCss = rules.join('');
  return cachedEmbeddedFontCss;
}

export interface ExportDiagramOptions {
  notes?: GraphNote[];
  texts?: GraphTextItem[];
  theme?: ThemeMode;
}

function wrapTextForSvg(text: string, maxWidthPx: number, fontSize: number, isMono: boolean): string[] {
  const avgCharWidth = fontSize * (isMono ? 0.62 : 0.56);
  const maxChars = Math.max(8, Math.floor(maxWidthPx / Math.max(1, avgCharWidth)));
  const rawLines = text.split('\n');
  const wrapped: string[] = [];

  for (const rawLine of rawLines) {
    if (rawLine.length === 0) {
      wrapped.push('');
      continue;
    }
    const words = rawLine.split(/(\s+)/);
    let current = '';
    for (const part of words) {
      if ((current + part).length <= maxChars) {
        current += part;
      } else {
        if (current.trim().length > 0) {
          wrapped.push(current.trimEnd());
        }
        let rest = part.trimStart();
        while (rest.length > maxChars) {
          wrapped.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        current = rest;
      }
    }
    wrapped.push(current);
  }
  return wrapped;
}

function appendAnnotationsLayerToSvg(clone: SVGSVGElement, options?: ExportDiagramOptions) {
  const notes = options?.notes || [];
  const texts = options?.texts || [];
  if (notes.length === 0 && texts.length === 0) return;

  const isLight = options?.theme === 'light';
  const isBlack = options?.theme === 'black';
  const svgNs = 'http://www.w3.org/2000/svg';
  const vx = Number(clone.getAttribute('data-view-x') ?? 0) || 0;
  const vy = Number(clone.getAttribute('data-view-y') ?? 0) || 0;
  const vs = Number(clone.getAttribute('data-view-scale') ?? 1) || 1;

  const layer = document.createElementNS(svgNs, 'g');
  layer.setAttribute('class', 'exported-annotations');
  layer.setAttribute('transform', `translate(${vx}, ${vy}) scale(${vs})`);

  // Render Note cards
  for (const note of notes) {
    const w = note.width ?? 236;
    const fontSize = note.fontSize ?? 13;
    const lineHeight = fontSize * 1.45;
    const bodyLines = note.isMinimized ? [] : wrapTextForSvg(note.text || '', w - 24, fontSize, false);
    const h = note.isMinimized
      ? 34
      : Math.max(note.height ?? 96, 44 + bodyLines.length * lineHeight + 14);

    const card = document.createElementNS(svgNs, 'rect');
    card.setAttribute('x', String(note.x));
    card.setAttribute('y', String(note.y));
    card.setAttribute('width', String(w));
    card.setAttribute('height', String(h));
    card.setAttribute('rx', '10');
    card.setAttribute(
      'fill',
      isLight ? 'rgba(255, 255, 255, 0.96)' : isBlack ? 'rgba(10, 10, 12, 0.88)' : 'rgba(37, 37, 35, 0.92)'
    );
    card.setAttribute('stroke', isLight ? LIGHT_PAPER_INK_PALETTE.border : isBlack ? '#27272a' : '#3f3f39');
    card.setAttribute('stroke-width', '1');
    layer.appendChild(card);

    const titleEl = document.createElementNS(svgNs, 'text');
    titleEl.setAttribute('x', String(note.x + 12));
    titleEl.setAttribute('y', String(note.y + 21));
    titleEl.setAttribute('font-size', '11');
    titleEl.setAttribute('font-weight', '600');
    titleEl.setAttribute('font-family', CANVAS_TEXT_SANS_STACK);
    titleEl.setAttribute('fill', isLight ? LIGHT_PAPER_INK_PALETTE.inkSecondary : isBlack ? '#a1a1aa' : '#c79d63');
    titleEl.textContent = note.title || 'Note';
    layer.appendChild(titleEl);

    if (!note.isMinimized && bodyLines.length > 0) {
      const bodyEl = document.createElementNS(svgNs, 'text');
      bodyEl.setAttribute('font-size', String(fontSize));
      bodyEl.setAttribute('font-family', CANVAS_TEXT_SANS_STACK);
      bodyEl.setAttribute('fill', isLight ? LIGHT_PAPER_INK_PALETTE.inkPrimary : isBlack ? '#f5f5f5' : '#f0eee9');
      bodyLines.forEach((line, idx) => {
        const tspan = document.createElementNS(svgNs, 'tspan');
        tspan.setAttribute('x', String(note.x + 12));
        tspan.setAttribute('y', String(note.y + 44 + idx * lineHeight));
        tspan.textContent = line || ' ';
        bodyEl.appendChild(tspan);
      });
      layer.appendChild(bodyEl);
    }
  }

  // Render Borderless Floating Teaching Text
  for (const item of texts) {
    if (!item.text || !item.text.trim()) continue;
    const fontSize = item.fontSize ?? 16;
    const isMono = item.fontFamily === 'mono';
    const isBold = item.fontWeight === 'bold';
    const isSoftBg = item.backdrop === 'soft';
    const padX = isSoftBg ? 10 : 4;
    const padY = isSoftBg ? 4 : 2;
    const maxWrapW = (item.width ?? 420) - padX * 2;
    const lines = wrapTextForSvg(item.text, maxWrapW, fontSize, isMono);
    const lineHeight = fontSize * 1.35;
    const avgCharW = fontSize * (isMono ? 0.62 : 0.56);
    const longestLineChars = Math.max(1, ...lines.map(l => l.length));
    const boxWidth = item.width ?? Math.min(420, Math.max(80, Math.ceil(longestLineChars * avgCharW + padX * 2 + 8)));
    const boxHeight = Math.ceil(lines.length * lineHeight + padY * 2);

    if (isSoftBg) {
      const halo = document.createElementNS(svgNs, 'rect');
      halo.setAttribute('x', String(item.x));
      halo.setAttribute('y', String(item.y));
      halo.setAttribute('width', String(boxWidth));
      halo.setAttribute('height', String(boxHeight));
      halo.setAttribute('rx', '6');
      halo.setAttribute('fill', resolveCanvasTextBackdropColor(isLight));
      layer.appendChild(halo);
    }

    const align = item.textAlign ?? 'left';
    const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start';
    const anchorX =
      align === 'center'
        ? item.x + boxWidth / 2
        : align === 'right'
        ? item.x + boxWidth - padX
        : item.x + padX;

    const textEl = document.createElementNS(svgNs, 'text');
    textEl.setAttribute('font-family', isMono ? CANVAS_TEXT_MONO_STACK : CANVAS_TEXT_SANS_STACK);
    textEl.setAttribute('font-size', String(fontSize));
    textEl.setAttribute('font-weight', isBold ? '700' : '400');
    textEl.setAttribute('text-anchor', anchor);
    textEl.setAttribute('fill', resolveCanvasTextInkColor(item.color, isLight));

    lines.forEach((line, idx) => {
      const tspan = document.createElementNS(svgNs, 'tspan');
      tspan.setAttribute('x', String(anchorX));
      tspan.setAttribute('y', String(item.y + padY + fontSize * 0.92 + idx * lineHeight));
      tspan.textContent = line || ' ';
      textEl.appendChild(tspan);
    });
    layer.appendChild(textEl);
  }

  clone.appendChild(layer);
}

async function serializeSvgWithFonts(svgElement: SVGSVGElement, options?: ExportDiagramOptions): Promise<string> {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[data-transient="true"]').forEach(el => el.remove());
  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  const w = svgElement.clientWidth || 1200;
  const h = svgElement.clientHeight || 800;
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));
  clone.setAttribute('viewBox', `0 0 ${w} ${h}`);

  // Guarantee solid canvas background in standalone SVG exports (prevents transparent paste issues)
  const exportBgColor =
    options?.theme === 'light'
      ? LIGHT_PAPER_INK_PALETTE.canvasBg
      : options?.theme === 'black'
      ? '#000000'
      : options?.theme === 'dark'
      ? '#1e1e1d'
      : null;
  if (exportBgColor) {
    clone.style.backgroundColor = exportBgColor;
    const svgNs = 'http://www.w3.org/2000/svg';
    let bgRect = clone.querySelector('rect[data-canvas-bg="true"]');
    if (!bgRect) {
      bgRect = document.createElementNS(svgNs, 'rect');
      bgRect.setAttribute('data-canvas-bg', 'true');
      clone.insertBefore(bgRect, clone.firstChild);
    }
    bgRect.setAttribute('x', '0');
    bgRect.setAttribute('y', '0');
    bgRect.setAttribute('width', String(w));
    bgRect.setAttribute('height', String(h));
    bgRect.setAttribute('fill', exportBgColor);
  }

  appendAnnotationsLayerToSvg(clone, options);

  const fontCss = await getEmbeddedJetBrainsFontCss();
  if (fontCss) {
    const svgNs = 'http://www.w3.org/2000/svg';
    let defs = clone.querySelector('defs');
    if (!defs) {
      defs = document.createElementNS(svgNs, 'defs');
      clone.insertBefore(defs, clone.firstChild);
    }
    const styleEl = document.createElementNS(svgNs, 'style');
    styleEl.textContent = fontCss;
    defs.appendChild(styleEl);
  }

  return new XMLSerializer().serializeToString(clone);
}

export async function exportSvgToFile(
  svgElement: SVGSVGElement,
  filename: string = 'graph.svg',
  options?: ExportDiagramOptions
) {
  const source = await serializeSvgWithFonts(svgElement, options);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportPngFromSvg(
  svgElement: SVGSVGElement,
  filename: string = 'graph.png',
  options?: ExportDiagramOptions
): Promise<void> {
  const svgString = await serializeSvgWithFonts(svgElement, options);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const URLObj = window.URL || window.webkitURL || window;
  const blobURL = URLObj.createObjectURL(svgBlob);

  return new Promise<void>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const scale = 2; // High-res 2x
        canvas.width = svgElement.clientWidth * scale || 1600;
        canvas.height = svgElement.clientHeight * scale || 1200;
        const context = canvas.getContext('2d');
        if (!context) {
          URLObj.revokeObjectURL(blobURL);
          reject(new Error('2D Canvas context unavailable'));
          return;
        }

        context.fillStyle =
          options?.theme === 'light'
            ? LIGHT_PAPER_INK_PALETTE.canvasBg
            : options?.theme === 'black'
            ? '#000000'
            : '#1e1e1d';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const png = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = png;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URLObj.revokeObjectURL(blobURL);
        resolve();
      } catch (err) {
        URLObj.revokeObjectURL(blobURL);
        reject(err instanceof Error ? err : new Error('PNG export failed'));
      }
    };
    image.onerror = () => {
      URLObj.revokeObjectURL(blobURL);
      reject(new Error('Failed to decode serialized SVG for PNG export'));
    };
    image.src = blobURL;
  });
}
