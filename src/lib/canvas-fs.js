// Lector en tiempo de compilación de tableros .canvas de Obsidian en src/content/tableros/.
// Resuelve imágenes locales (public/img, public/galeria, src/assets/img) y notas Markdown embebidas.
import fs from 'node:fs';
import path from 'node:path';
import { normalizarCanvas, extraerSeccionMarkdown, slugTableroDesdeTexto, permiteIframePorCabeceras } from './canvas.js';

const SLUG_OK = /^[a-z0-9][a-z0-9-_]*$/i;
const DIR_TABLEROS = () => path.join(process.cwd(), 'src', 'content', 'tableros');
const META_PATH = () => path.join(DIR_TABLEROS(), 'tableros.json');
const CACHE_EMBED = new Map();
const CACHE_EMBED_TTL_MS = 10 * 60 * 1000;

async function comprobarPermiteEmbed(url) {
  if (!/^https?:\/\//i.test(String(url || ''))) return false;
  const ahora = Date.now();
  const prev = CACHE_EMBED.get(url);
  if (prev && ahora - prev.t < CACHE_EMBED_TTL_MS) return prev.ok;
  let ok = true;
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(1800),
      headers: { 'user-agent': 'Mozilla/5.0' },
    });
    if (res.status !== 405 && res.status !== 403) {
      ok = permiteIframePorCabeceras(
        res.headers.get('x-frame-options') || '',
        res.headers.get('content-security-policy') || '',
      );
    }
  } catch {
    ok = true;
  }
  CACHE_EMBED.set(url, { ok, t: ahora });
  return ok;
}

function leerMetaTableros() {
  try {
    const raw = JSON.parse(fs.readFileSync(META_PATH(), 'utf8'));
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

export function slugDesdeArchivo(nombre = '') {
  return slugTableroDesdeTexto(nombre);
}

function tituloDesdeSlug(slug = '') {
  const s = String(slug || '').replace(/[-_]+/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Tablero';
}

function existeArchivo(rutaAbs) {
  try {
    return fs.statSync(rutaAbs).isFile();
  } catch {
    return false;
  }
}

function resolverRutaSegura(baseDir, rel) {
  const normalizada = path.resolve(baseDir, rel);
  const baseResuelta = path.resolve(baseDir);
  if (!normalizada.startsWith(baseResuelta + path.sep) && normalizada !== baseResuelta) return null;
  return normalizada;
}

export function resolverImagenCanvas(archivo = '', basePath = '') {
  const bruto = String(archivo || '').trim();
  if (!bruto) return { src: '', existe: false, esExterna: false };
  if (/^https?:\/\//i.test(bruto)) return { src: bruto, existe: true, esExterna: true };

  const limpio = bruto.replace(/\\/g, '/').replace(/^\.\//, '');
  const base = String(basePath || '').replace(/\/$/, '');
  const root = process.cwd();
  const baseName = path.posix.basename(limpio);

  const candidatos = [
    limpio.startsWith('/') ? { web: limpio, fs: path.join(root, 'public', limpio.replace(/^\/+/, '')) } : null,
    { web: `/img/${baseName}`, fs: path.join(root, 'public', 'img', baseName) },
    limpio.startsWith('img/') ? { web: `/${limpio}`, fs: path.join(root, 'public', limpio) } : null,
    limpio.startsWith('assets/img/') ? { web: `/img/${limpio.slice(11)}`, fs: path.join(root, 'public', 'img', limpio.slice(11)) } : null,
    limpio.startsWith('src/assets/img/') ? { web: `/img/${limpio.slice(15)}`, fs: path.join(root, 'public', 'img', limpio.slice(15)) } : null,
    limpio.startsWith('galeria/') ? { web: `/${limpio}`, fs: path.join(root, 'public', limpio) } : null,
    limpio.startsWith('public/') ? { web: `/${limpio.slice(7)}`, fs: path.join(root, limpio) } : null,
  ].filter(Boolean);

  for (const c of candidatos) {
    const segura = resolverRutaSegura(path.join(root, 'public'), path.relative(path.join(root, 'public'), c.fs));
    if (segura && existeArchivo(segura)) {
      return { src: `${base}${c.web}`, existe: true, esExterna: false };
    }
  }

  return { src: '', existe: false, esExterna: false, nombre: limpio };
}

function leerFrontmatterSimple(texto = '') {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(texto || ''));
  if (!m) return {};
  const fm = {};
  for (const linea of m[1].split(/\r?\n/)) {
    const kv = /^([a-zA-Z0-9_]+):\s*(.*)$/.exec(linea);
    if (!kv) continue;
    fm[kv[1]] = kv[2].replace(/^['"]|['"]$/g, '').trim();
  }
  return fm;
}

export function resolverNotaCanvas(archivo = '', subpath = '', basePath = '') {
  const root = process.cwd();
  const limpio = String(archivo || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!limpio) return { existe: false, titulo: '', contenido: '', enlace: '' };
  const base = String(basePath || '').replace(/\/$/, '');

  const candidatos = [
    path.join(root, 'src', limpio),
    path.join(root, 'src', 'content', limpio),
    path.join(root, 'src', 'content', 'posts', path.posix.basename(limpio)),
    path.join(root, limpio),
  ];

  let encontrada = null;
  for (const c of candidatos) {
    const enSrc = resolverRutaSegura(path.join(root, 'src'), path.relative(path.join(root, 'src'), c));
    if (enSrc && existeArchivo(enSrc)) {
      encontrada = enSrc;
      break;
    }
  }

  if (!encontrada) {
    return {
      existe: false,
      titulo: path.posix.basename(limpio).replace(/\.(md|mdx)$/i, ''),
      contenido: '',
      enlace: '',
      nombre: limpio,
    };
  }

  const raw = fs.readFileSync(encontrada, 'utf8');
  const fm = leerFrontmatterSimple(raw);
  const cuerpo = extraerSeccionMarkdown(raw, subpath);
  const esPost = encontrada.includes(`${path.sep}content${path.sep}posts${path.sep}`);
  const slugPost = esPost ? path.basename(encontrada).replace(/\.(md|mdx)$/i, '') : '';
  const esPublico = esPost && fm.borrador !== 'true';

  return {
    existe: true,
    titulo: fm.titulo || path.basename(encontrada).replace(/\.(md|mdx)$/i, ''),
    contenido: cuerpo,
    enlace: esPublico ? `${base}/articulo/${slugPost}/` : '',
    subpath: subpath || '',
  };
}

export function listarTablerosFs({ incluirOcultos = false, basePath = '' } = {}) {
  const dir = DIR_TABLEROS();
  let archivos = [];
  try {
    archivos = fs.readdirSync(dir).filter((f) => /\.canvas$/i.test(f));
  } catch {
    return [];
  }

  const meta = leerMetaTableros();
  const salida = [];

  for (const archivo of archivos) {
    const slug = slugDesdeArchivo(archivo);
    if (!slug || !SLUG_OK.test(slug)) continue;
    const full = path.join(dir, archivo);
    let stats;
    let rawJson;
    try {
      stats = fs.statSync(full);
      rawJson = fs.readFileSync(full, 'utf8');
    } catch {
      continue;
    }

    let canvas;
    try {
      canvas = normalizarCanvas(rawJson);
    } catch {
      continue;
    }

    const info = meta[slug] || meta[archivo] || {};
    const oculto = Boolean(info.oculto);
    if (oculto && !incluirOcultos) continue;

    // Enriquece nodos de archivo (imágenes y notas) y fondos de grupo
    const nodes = canvas.nodes.map((n) => {
      if (n.type === 'file' && n.fileKind === 'imagen') {
        const res = resolverImagenCanvas(n.file, basePath);
        return { ...n, media: res };
      }
      if (n.type === 'file' && n.fileKind === 'nota') {
        const res = resolverNotaCanvas(n.file, n.subpath, basePath);
        return { ...n, nota: res };
      }
      if (n.type === 'group' && n.background) {
        const res = resolverImagenCanvas(n.background, basePath);
        return { ...n, backgroundRes: res };
      }
      return n;
    });

    salida.push({
      slug,
      archivo,
      titulo: String(info.titulo || tituloDesdeSlug(slug)).trim(),
      descripcion: String(info.descripcion || '').trim(),
      fecha: String(info.fecha || stats.mtime.toISOString().slice(0, 10)).slice(0, 10),
      oculto,
      nodes,
      edges: canvas.edges,
      bounds: canvas.bounds,
      resumen: canvas.resumen,
    });
  }

  return salida.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || a.titulo.localeCompare(b.titulo));
}

export async function enriquecerEmbedsTablero(tb) {
  if (!tb || !Array.isArray(tb.nodes)) return tb;
  const nodes = await Promise.all(
    tb.nodes.map(async (n) => {
      if (n.type === 'link' && n.embedSeguro) {
        const permiteEmbed = await comprobarPermiteEmbed(n.url);
        return { ...n, permiteEmbed };
      }
      return n;
    }),
  );
  return { ...tb, nodes };
}

export function buscarTableroFs(slug, opts = {}) {
  return listarTablerosFs({ ...opts, incluirOcultos: true }).find((t) => t.slug === slug) || null;
}

export function tablerosOcultosSlugs() {
  return listarTablerosFs({ incluirOcultos: true })
    .filter((t) => t.oculto)
    .map((t) => t.slug);
}
