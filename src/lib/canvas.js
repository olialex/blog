// Parser, validador y utilidades puras para archivos .canvas de Obsidian (JSON Canvas 1.0).
// Sin dependencias externas ni acceso a disco para facilitar pruebas unitarias.

import { extraerYoutubeId, urlEmbedYoutube, urlMiniaturaYoutube } from './youtube.js';

export const COLORES_OBSIDIAN = {
  '1': { nombre: 'rojo', claro: '#ef4444', oscuro: '#f87171' },
  '2': { nombre: 'naranja', claro: '#f97316', oscuro: '#fb923c' },
  '3': { nombre: 'amarillo', claro: '#eab308', oscuro: '#facc15' },
  '4': { nombre: 'verde', claro: '#22c55e', oscuro: '#34d399' },
  '5': { nombre: 'cian', claro: '#06b6d4', oscuro: '#38bdf8' },
  '6': { nombre: 'morado', claro: '#8b5cf6', oscuro: '#a78bfa' },
};

const EXT_IMAGEN = /\.(png|jpe?g|webp|gif|svg|avif|bmp)$/i;
const EXT_VIDEO = /\.(mp4|webm|mov|ogg)$/i;
const EXT_MD = /\.(md|mdx)$/i;
const LADOS_VALIDOS = new Set(['top', 'right', 'bottom', 'left']);

const SHAPES_VALIDOS = new Set([
  'pill', 'diamond', 'parallelogram', 'circle', 'oval', 'ellipse',
  'predefined-process', 'document', 'database', 'hexagon', 'preparation',
  'terminator', 'process', 'decision', 'triangle', 'rectangle', 'rounded',
]);
const BORDERS_VALIDOS = new Set(['solid', 'dashed', 'dotted', 'invisible', 'none']);
const ALIGNS_VALIDOS = new Set(['left', 'center', 'right']);
const PATHS_VALIDOS = new Set(['solid', 'dotted', 'short-dashed', 'long-dashed']);
const PATHFINDING_VALIDOS = new Set(['default', 'direct', 'square']);

export function esUrlImagenDirecta(url = '') {
  const bruto = String(url || '').trim();
  if (!bruto || !/^https?:\/\//i.test(bruto)) return false;
  try {
    const u = new URL(bruto);
    if (EXT_IMAGEN.test(u.pathname)) return true;
    const fmt = (u.searchParams.get('format') || u.searchParams.get('fm') || '').toLowerCase();
    return ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'].includes(fmt);
  } catch {
    return EXT_IMAGEN.test(bruto.split(/[?#]/, 1)[0]);
  }
}

export function esUrlVideoDirecto(url = '') {
  const bruto = String(url || '').trim();
  if (!bruto || !/^https?:\/\//i.test(bruto)) return false;
  try {
    return EXT_VIDEO.test(new URL(bruto).pathname);
  } catch {
    return false;
  }
}

export function permiteIframePorCabeceras(xFrameOptions = '', csp = '') {
  const xfo = String(xFrameOptions || '').trim().toUpperCase();
  if (xfo.includes('DENY') || xfo.includes('SAMEORIGIN')) return false;
  const rawCsp = String(csp || '');
  const m = /frame-ancestors\s+([^;]+)/i.exec(rawCsp);
  if (m) {
    const val = m[1].trim().toLowerCase();
    if (val === "'none'" || val === "'self'") return false;
    const tokens = val.split(/\s+/);
    if (!tokens.includes('*') && !tokens.includes('https:') && !tokens.includes('http:')) {
      return false;
    }
  }
  return true;
}

export function normalizarStyleAttributes(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  const shape = String(raw.shape || '').trim().toLowerCase();
  if (shape && SHAPES_VALIDOS.has(shape)) out.shape = shape;
  const border = String(raw.border || '').trim().toLowerCase();
  if (border && BORDERS_VALIDOS.has(border)) out.border = border === 'none' ? 'invisible' : border;
  const textAlign = String(raw.textAlign || '').trim().toLowerCase();
  if (textAlign && ALIGNS_VALIDOS.has(textAlign)) out.textAlign = textAlign;
  const p = String(raw.path || '').trim().toLowerCase();
  if (p && PATHS_VALIDOS.has(p)) out.path = p;
  const pf = String(raw.pathfindingMethod || '').trim().toLowerCase();
  if (pf && PATHFINDING_VALIDOS.has(pf)) out.pathfindingMethod = pf;
  return out;
}

export function resolverColorCanvas(color = '') {
  const valor = String(color || '').trim();
  if (!valor) return null;
  if (COLORES_OBSIDIAN[valor]) {
    return {
      id: valor,
      claro: COLORES_OBSIDIAN[valor].claro,
      oscuro: COLORES_OBSIDIAN[valor].oscuro,
    };
  }
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(valor)) {
    const hex = valor.length <= 4
      ? `#${valor[1]}${valor[1]}${valor[2]}${valor[2]}${valor[3]}${valor[3]}`
      : valor;
    return { id: 'custom', claro: hex, oscuro: hex };
  }
  return null;
}

export function clasificarArchivoCanvas(archivo = '') {
  const limpio = String(archivo || '').trim();
  if (!limpio) return 'otro';
  const sinSub = limpio.split('#', 1)[0].split('?', 1)[0];
  if (EXT_IMAGEN.test(sinSub)) return 'imagen';
  if (EXT_MD.test(sinSub)) return 'nota';
  return 'otro';
}

export function extraerSeccionMarkdown(contenido = '', subpath = '') {
  const limpio = String(contenido || '').replace(/\r/g, '');
  const sinFm = limpio.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const objetivo = String(subpath || '').replace(/^#/, '').trim().toLowerCase();
  if (!objetivo) return sinFm.trim();

  const lineas = sinFm.split('\n');
  let nivel = 0;
  let inicio = -1;
  let fin = lineas.length;

  for (let i = 0; i < lineas.length; i++) {
    const m = /^(#{1,6})\s+(.*)$/.exec(lineas[i]);
    if (!m) continue;
    const titulo = m[2].replace(/[*_`~]/g, '').trim().toLowerCase();
    if (inicio < 0) {
      if (titulo === objetivo || titulo.includes(objetivo)) {
        nivel = m[1].length;
        inicio = i;
      }
    } else if (m[1].length <= nivel) {
      fin = i;
      break;
    }
  }

  return inicio >= 0 ? lineas.slice(inicio, fin).join('\n').trim() : sinFm.trim();
}

export function normalizarCanvas(datos) {
  const raw = typeof datos === 'string' ? JSON.parse(datos) : datos;
  const nodosBrutos = Array.isArray(raw?.nodes) ? raw.nodes : [];
  const aristasBrutas = Array.isArray(raw?.edges) ? raw.edges : [];

  const nodos = [];
  const porId = new Map();

  for (let i = 0; i < nodosBrutos.length; i++) {
    const n = nodosBrutos[i];
    if (!n || typeof n !== 'object') continue;
    const id = String(n.id || `nodo-${i + 1}`);
    if (porId.has(id)) continue;

    const tipo = ['text', 'file', 'link', 'group'].includes(n.type) ? n.type : 'text';
    const x = Number.isFinite(Number(n.x)) ? Number(n.x) : 0;
    const y = Number.isFinite(Number(n.y)) ? Number(n.y) : 0;
    const width = Math.max(80, Number.isFinite(Number(n.width)) ? Number(n.width) : 260);
    const height = Math.max(56, Number.isFinite(Number(n.height)) ? Number(n.height) : 120);
    const color = resolverColorCanvas(n.color);

    const normalizado = {
      id,
      type: tipo,
      x,
      y,
      width,
      height,
      color,
      styleAttributes: normalizarStyleAttributes(n.styleAttributes),
      zIndex: i,
    };

    if (tipo === 'text') {
      const txt = String(n.text || '');
      normalizado.text = txt;
      normalizado.esVacio = txt.trim() === '';
    } else if (tipo === 'file') {
      const file = String(n.file || '').trim();
      const subpath = String(n.subpath || '').trim();
      normalizado.file = file;
      normalizado.subpath = subpath;
      normalizado.fileKind = clasificarArchivoCanvas(file);
    } else if (tipo === 'link') {
      const url = String(n.url || '').trim();
      const ytId = extraerYoutubeId(url);
      let dominio = '';
      try {
        dominio = new URL(url).hostname.replace(/^www\./i, '');
      } catch {
        dominio = '';
      }
      normalizado.url = url;
      normalizado.dominio = dominio;
      normalizado.imagenUrl = !ytId && esUrlImagenDirecta(url) ? url : '';
      normalizado.videoUrl = !ytId && !normalizado.imagenUrl && esUrlVideoDirecto(url) ? url : '';
      normalizado.embedSeguro = !ytId && !normalizado.imagenUrl && !normalizado.videoUrl && /^https?:\/\//i.test(url);
      normalizado.youtube = ytId
        ? {
            id: ytId,
            miniatura: urlMiniaturaYoutube(ytId),
            embedUrl: urlEmbedYoutube(ytId, true),
          }
        : null;
    } else if (tipo === 'group') {
      normalizado.label = String(n.label || '').trim();
      normalizado.background = String(n.background || '').trim();
      normalizado.backgroundStyle = ['cover', 'ratio', 'repeat'].includes(n.backgroundStyle)
        ? n.backgroundStyle
        : 'cover';
    }

    porId.set(id, normalizado);
    nodos.push(normalizado);
  }

  const edges = [];
  for (let i = 0; i < aristasBrutas.length; i++) {
    const e = aristasBrutas[i];
    if (!e || typeof e !== 'object') continue;
    const fromNode = String(e.fromNode || '');
    const toNode = String(e.toNode || '');
    if (!porId.has(fromNode) || !porId.has(toNode)) continue;

    const a = porId.get(fromNode);
    const b = porId.get(toNode);
    const ladoAuto = calcularLadosAutomaticos(a, b);

    edges.push({
      id: String(e.id || `edge-${i + 1}`),
      fromNode,
      toNode,
      fromSide: LADOS_VALIDOS.has(e.fromSide) ? e.fromSide : ladoAuto.fromSide,
      toSide: LADOS_VALIDOS.has(e.toSide) ? e.toSide : ladoAuto.toSide,
      fromEnd: e.fromEnd === 'arrow' ? 'arrow' : 'none',
      toEnd: e.toEnd === 'none' ? 'none' : 'arrow',
      label: String(e.label || '').trim(),
      color: resolverColorCanvas(e.color),
      styleAttributes: normalizarStyleAttributes(e.styleAttributes),
    });
  }

  // Los grupos se pintan detrás de los demás nodos manteniendo el orden relativo.
  const grupos = nodos.filter((n) => n.type === 'group');
  const contenido = nodos.filter((n) => n.type !== 'group');

  return {
    nodes: [...grupos, ...contenido],
    edges,
    bounds: calcularBoundsCanvas(nodos),
    resumen: {
      totalNodos: contenido.length,
      totalGrupos: grupos.length,
      totalConexiones: edges.length,
      totalImagenes: contenido.filter((n) => n.type === 'file' && n.fileKind === 'imagen').length,
    },
  };
}

export function calcularBoundsCanvas(nodos = [], margen = 48) {
  if (!Array.isArray(nodos) || nodos.length === 0) {
    return { minX: 0, minY: 0, maxX: 800, maxY: 500, width: 800, height: 500 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodos) {
    if (n.x < minX) minX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.x + n.width > maxX) maxX = n.x + n.width;
    if (n.y + n.height > maxY) maxY = n.y + n.height;
  }
  const x0 = Math.floor(minX - margen);
  const y0 = Math.floor(minY - margen);
  const x1 = Math.ceil(maxX + margen);
  const y1 = Math.ceil(maxY + margen);
  return {
    minX: x0,
    minY: y0,
    maxX: x1,
    maxY: y1,
    width: Math.max(200, x1 - x0),
    height: Math.max(160, y1 - y0),
  };
}

function calcularLadosAutomaticos(a, b) {
  const ax = a.x + a.width / 2;
  const ay = a.y + a.height / 2;
  const bx = b.x + b.width / 2;
  const by = b.y + b.height / 2;
  const dx = bx - ax;
  const dy = by - ay;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? { fromSide: 'right', toSide: 'left' } : { fromSide: 'left', toSide: 'right' };
  }
  return dy >= 0 ? { fromSide: 'bottom', toSide: 'top' } : { fromSide: 'top', toSide: 'bottom' };
}

export function puntoAnclajeNodo(nodo, lado = 'right') {
  switch (lado) {
    case 'top':
      return { x: nodo.x + nodo.width / 2, y: nodo.y };
    case 'bottom':
      return { x: nodo.x + nodo.width / 2, y: nodo.y + nodo.height };
    case 'left':
      return { x: nodo.x, y: nodo.y + nodo.height / 2 };
    case 'right':
    default:
      return { x: nodo.x + nodo.width, y: nodo.y + nodo.height / 2 };
  }
}

export function calcularCurvaEdge(fromNode, fromSide, toNode, toSide, origenX = 0, origenY = 0, pathfindingMethod = 'default') {
  const p1 = puntoAnclajeNodo(fromNode, fromSide);
  const p2 = puntoAnclajeNodo(toNode, toSide);
  const x1 = p1.x - origenX;
  const y1 = p1.y - origenY;
  const x2 = p2.x - origenX;
  const y2 = p2.y - origenY;

  if (pathfindingMethod === 'direct') {
    return {
      d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      x1,
      y1,
      x2,
      y2,
      midX: (x1 + x2) / 2,
      midY: (y1 + y2) / 2,
    };
  }

  if (pathfindingMethod === 'square') {
    const horiz = fromSide === 'left' || fromSide === 'right';
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const d = horiz
      ? `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${mx.toFixed(1)} ${y1.toFixed(1)} L ${mx.toFixed(1)} ${y2.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`
      : `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x1.toFixed(1)} ${my.toFixed(1)} L ${x2.toFixed(1)} ${my.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    return { d, x1, y1, x2, y2, midX: mx, midY: my };
  }

  const dist = Math.hypot(x2 - x1, y2 - y1);
  const offset = Math.max(44, Math.min(180, dist * 0.42));

  const dir = (lado) => {
    if (lado === 'top') return { x: 0, y: -1 };
    if (lado === 'bottom') return { x: 0, y: 1 };
    if (lado === 'left') return { x: -1, y: 0 };
    return { x: 1, y: 0 };
  };

  const d1 = dir(fromSide);
  const d2 = dir(toSide);
  const c1x = x1 + d1.x * offset;
  const c1y = y1 + d1.y * offset;
  const c2x = x2 + d2.x * offset;
  const c2y = y2 + d2.y * offset;

  // Punto medio real de la curva Bézier cúbica en t = 0.5
  const midX = 0.125 * x1 + 0.375 * c1x + 0.375 * c2x + 0.125 * x2;
  const midY = 0.125 * y1 + 0.375 * c1y + 0.375 * c2y + 0.125 * y2;

  return {
    d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    x1,
    y1,
    x2,
    y2,
    midX,
    midY,
  };
}

export function calcularFitViewport(bounds, viewW, viewH, padding = 36) {
  const anchoUtil = Math.max(120, Number(viewW) - padding * 2);
  const altoUtil = Math.max(120, Number(viewH) - padding * 2);
  const escX = anchoUtil / Math.max(1, bounds.width);
  const escY = altoUtil / Math.max(1, bounds.height);
  const escala = Math.max(0.2, Math.min(1.15, Math.min(escX, escY)));
  const x = (Number(viewW) - bounds.width * escala) / 2;
  const y = (Number(viewH) - bounds.height * escala) / 2;
  return {
    escala: Number(escala.toFixed(4)),
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
  };
}

export function obtenerConexionesDeNodo(edges = [], nodoId = '') {
  const nodos = new Set();
  const aristas = new Set();
  if (!nodoId) return { nodos, aristas };
  nodos.add(nodoId);
  for (const e of edges) {
    if (e.fromNode === nodoId || e.toNode === nodoId) {
      aristas.add(e.id);
      nodos.add(e.fromNode);
      nodos.add(e.toNode);
    }
  }
  return { nodos, aristas };
}

export const PASOS_ZOOM = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

export function calcularPasoZoom(escalaActual, direccion, minZ = 0.2, maxZ = 3) {
  const actual = Number(escalaActual) || 1;
  const eps = 0.015;
  if (direccion > 0) {
    const sig = PASOS_ZOOM.find((p) => p > actual + eps);
    return Math.min(maxZ, sig ?? maxZ);
  }
  if (direccion < 0) {
    for (let i = PASOS_ZOOM.length - 1; i >= 0; i--) {
      if (PASOS_ZOOM[i] < actual - eps) return Math.max(minZ, PASOS_ZOOM[i]);
    }
    return minZ;
  }
  return Math.max(minZ, Math.min(maxZ, actual));
}

export function rectInterseca(a, b) {
  if (!a || !b) return false;
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function calcularZoomANodo(nodoRect, viewW, viewH, padding = 56, offsetIzq = 0, maxEscala = 1.65) {
  const w = Math.max(1, Number(nodoRect?.width) || 1);
  const h = Math.max(1, Number(nodoRect?.height) || 1);
  const libreW = Math.max(180, Number(viewW) - offsetIzq - padding * 2);
  const libreH = Math.max(160, Number(viewH) - padding * 2);
  const escala = Math.max(0.25, Math.min(maxEscala, Math.min(libreW / w, libreH / h)));
  const centroX = offsetIzq + (Number(viewW) - offsetIzq) / 2;
  const centroY = Number(viewH) / 2;
  return {
    escala: Number(escala.toFixed(4)),
    x: Number((centroX - (nodoRect.x + w / 2) * escala).toFixed(1)),
    y: Number((centroY - (nodoRect.y + h / 2) * escala).toFixed(1)),
  };
}

export function aplicarInercia(vx, vy, friction = 0.91, minVel = 0.08) {
  const nvx = Math.abs(vx * friction) < minVel ? 0 : vx * friction;
  const nvy = Math.abs(vy * friction) < minVel ? 0 : vy * friction;
  return { vx: nvx, vy: nvy, activo: nvx !== 0 || nvy !== 0 };
}

export function calcularSegmentosSuaves(puntos = []) {
  if (!Array.isArray(puntos) || puntos.length < 2) return [];
  const segs = [];
  for (let i = 1; i < puntos.length; i++) {
    const prev = puntos[i - 1];
    const curr = puntos[i];
    const midX = (prev.x + curr.x) / 2;
    const midY = (prev.y + curr.y) / 2;
    segs.push({
      cx: prev.x,
      cy: prev.y,
      x: i === puntos.length - 1 ? curr.x : midX,
      y: i === puntos.length - 1 ? curr.y : midY,
      t: curr.t,
    });
  }
  return segs;
}

export function slugTableroDesdeTexto(nombre = '') {
  const limpio = String(nombre || '').trim().replace(/\\/g, '/').split('/').pop() || '';
  return limpio
    .replace(/\.canvas$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Detecta referencias a tableros Obsidian (.canvas) en nodos Markdown de párrafo:
 *  - Wikilink/embed de Obsidian: ![[mapa.canvas]], ![[ruta/mapa.canvas|Alias]], [[mapa.canvas]]
 *  - Enlace o imagen a archivo .canvas: [Mapa](mapa.canvas), ![Mapa](ruta/mapa.canvas)
 *  - Enlace a ruta pública: [tablero](/tableros/mapa/)
 */
export function extraerReferenciaTablero(paragraphNode) {
  if (!paragraphNode || paragraphNode.type !== 'paragraph') return null;
  const utiles = (paragraphNode.children || []).filter(
    (c) => !(c.type === 'text' && !String(c.value || '').trim()),
  );
  if (utiles.length !== 1) return null;

  const nodo = utiles[0];

  if (nodo.type === 'text') {
    const raw = String(nodo.value || '').trim();
    const wiki = /^!?\[\[([^\]|#]+?\.canvas)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]$/i.exec(raw);
    if (!wiki) return null;
    const slug = slugTableroDesdeTexto(wiki[1]);
    if (!slug) return null;
    return { slug, alias: String(wiki[2] || '').trim(), origen: 'obsidian' };
  }

  if (nodo.type === 'link' || nodo.type === 'image') {
    let url = String(nodo.url || '').trim();
    if (!url) return null;
    try {
      url = decodeURIComponent(url);
    } catch {}

    const sinHash = url.split(/[?#]/, 1)[0];
    const rutaTablero = /^(?:https?:\/\/[^/]+)?(?:\/[^/]+)?\/tableros\/([a-z0-9-]+)\/?$/i.exec(sinHash);
    if (rutaTablero) {
      return { slug: rutaTablero[1].toLowerCase(), alias: '', origen: 'ruta' };
    }

    if (/\.canvas$/i.test(sinHash) && !/^https?:\/\//i.test(sinHash)) {
      const slug = slugTableroDesdeTexto(sinHash);
      if (!slug) return null;
      return { slug, alias: '', origen: 'archivo' };
    }
  }

  return null;
}

