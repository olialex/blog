// ============================================================================
//  panel/entradas.mjs — Visibilidad de artículos (.md/.mdx) y tableros (.canvas)
//  Lo usa panel/servidor.mjs. Sin dependencias externas.
// ============================================================================
import fs from 'node:fs/promises';
import path from 'node:path';

const SLUG_OK = /^[a-z0-9][a-z0-9-_]*$/i;
const NOMBRE_POST_OK = /^[a-z0-9][a-z0-9._-]*\.(md|mdx)$/i;

function slugTablero(nombre = '') {
  return String(nombre)
    .replace(/\.canvas$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function tituloDesdeSlug(slug = '') {
  const s = String(slug || '').replace(/[-_]+/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Tablero';
}

function resolverSeguro(baseDir, nombre) {
  const base = path.resolve(baseDir);
  const destino = path.resolve(base, nombre);
  if (!destino.startsWith(base + path.sep)) return null;
  return destino;
}

// ----------------------------------------------------------------------------
// Utilidades puras de frontmatter (exportadas para tests unitarios)
// ----------------------------------------------------------------------------
export function leerFrontmatter(texto = '') {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(texto || ''));
  if (!m) return {};
  const fm = {};
  for (const linea of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z0-9_]+):\s*(.*)$/.exec(linea);
    if (!kv) continue;
    let valor = kv[2].trim();
    // Quita comentarios simples fuera de comillas si no es cadena entrecomillada
    if (!/^['"]/.test(valor)) valor = valor.replace(/\s+#.*$/, '').trim();
    if ((valor.startsWith("'") && valor.endsWith("'")) || (valor.startsWith('"') && valor.endsWith('"'))) {
      valor = valor.slice(1, -1).replace(/\\'/g, "'").replace(/\\"/g, '"');
    }
    fm[kv[1]] = valor;
  }
  return fm;
}

export function estadoDesdeFrontmatter(fm = {}) {
  const borrador = String(fm.borrador || '').toLowerCase() === 'true';
  const noListado = String(fm.noListado || '').toLowerCase() === 'true';
  if (borrador) return 'borrador';
  if (noListado) return 'noListado';
  return 'publicada';
}

export function actualizarFrontmatterBanderas(texto = '', cambios = {}) {
  const m = /^(---\r?\n)([\s\S]*?)(\r?\n---(?:\r?\n|$))/.exec(String(texto || ''));
  if (!m) throw new Error('El archivo no tiene frontmatter YAML válido.');

  const eol = m[1].includes('\r\n') ? '\r\n' : '\n';
  const lineas = m[2].split(/\r?\n/);

  for (const [clave, valorRaw] of Object.entries(cambios)) {
    if (!['borrador', 'noListado', 'destacado'].includes(clave)) continue;
    const valor = Boolean(valorRaw);
    const re = new RegExp(`^${clave}:\\s*.*$`);
    const idx = lineas.findIndex((l) => re.test(l));
    if (idx !== -1) {
      if (valor) {
        lineas[idx] = `${clave}: true`;
      } else {
        // Conserva false explícito si ya estaba escrito, así el cambio es evidente
        lineas[idx] = `${clave}: false`;
      }
    } else if (valor) {
      lineas.push(`${clave}: true`);
    }
  }

  return `${m[1]}${lineas.join(eol)}${m[3]}${texto.slice(m[0].length)}`;
}

// ----------------------------------------------------------------------------
// API de sistema de archivos para el panel
// ----------------------------------------------------------------------------
export function crearEntradas(RAIZ) {
  const DIR_POSTS = path.join(RAIZ, 'src', 'content', 'posts');
  const DIR_TABLEROS = path.join(RAIZ, 'src', 'content', 'tableros');
  const META_TABLEROS = path.join(DIR_TABLEROS, 'tableros.json');

  async function listarEntradas() {
    let archivos = [];
    try {
      archivos = (await fs.readdir(DIR_POSTS)).filter((f) => NOMBRE_POST_OK.test(f));
    } catch {
      return [];
    }

    const salida = [];
    for (const archivo of archivos) {
      const ruta = resolverSeguro(DIR_POSTS, archivo);
      if (!ruta) continue;
      let raw = '';
      try {
        raw = await fs.readFile(ruta, 'utf8');
      } catch {
        continue;
      }
      const fm = leerFrontmatter(raw);
      const slug = archivo.replace(/\.(md|mdx)$/i, '');
      const borrador = String(fm.borrador || '').toLowerCase() === 'true';
      const noListado = String(fm.noListado || '').toLowerCase() === 'true';
      const destacado = String(fm.destacado || '').toLowerCase() === 'true';
      salida.push({
        archivo,
        slug,
        titulo: fm.titulo || tituloDesdeSlug(slug),
        categoria: fm.categoria || '',
        tipo: fm.tipo || 'articulo',
        fecha: String(fm.fecha || '').slice(0, 10),
        borrador,
        noListado,
        destacado,
        estado: estadoDesdeFrontmatter(fm),
      });
    }

    return salida.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || a.titulo.localeCompare(b.titulo));
  }

  async function actualizarVisibilidadEntrada({ archivo, estado, destacado } = {}) {
    const limpio = String(archivo || '').trim();
    if (!NOMBRE_POST_OK.test(limpio) || limpio.includes('/') || limpio.includes('\\') || limpio.includes('..')) {
      throw new Error('Nombre de archivo de entrada inválido.');
    }
    const ruta = resolverSeguro(DIR_POSTS, limpio);
    if (!ruta) throw new Error('Ruta de archivo no permitida.');

    const raw = await fs.readFile(ruta, 'utf8');
    const cambios = {};
    if (estado !== undefined) {
      if (!['publicada', 'noListado', 'borrador'].includes(estado)) {
        throw new Error('Estado inválido. Usa publicada, noListado o borrador.');
      }
      cambios.borrador = estado === 'borrador';
      cambios.noListado = estado === 'noListado';
    }
    if (destacado !== undefined) {
      cambios.destacado = Boolean(destacado);
    }

    const actualizado = actualizarFrontmatterBanderas(raw, cambios);
    const tmp = ruta + '.tmp';
    await fs.writeFile(tmp, actualizado, 'utf8');
    await fs.rename(tmp, ruta);

    const fm = leerFrontmatter(actualizado);
    return {
      ok: true,
      archivo: limpio,
      borrador: String(fm.borrador || '').toLowerCase() === 'true',
      noListado: String(fm.noListado || '').toLowerCase() === 'true',
      destacado: String(fm.destacado || '').toLowerCase() === 'true',
      estado: estadoDesdeFrontmatter(fm),
    };
  }

  async function leerMetaTableros() {
    try {
      const raw = JSON.parse(await fs.readFile(META_TABLEROS, 'utf8'));
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    } catch {
      return {};
    }
  }

  async function listarTablerosPanel() {
    let archivos = [];
    try {
      archivos = (await fs.readdir(DIR_TABLEROS)).filter((f) => /\.canvas$/i.test(f));
    } catch {
      return [];
    }

    const meta = await leerMetaTableros();
    const salida = [];

    for (const archivo of archivos) {
      const slug = slugTablero(archivo);
      if (!slug || !SLUG_OK.test(slug)) continue;
      const ruta = resolverSeguro(DIR_TABLEROS, archivo);
      if (!ruta) continue;

      let stats;
      let data = { nodes: [], edges: [] };
      try {
        stats = await fs.stat(ruta);
        const parsed = JSON.parse(await fs.readFile(ruta, 'utf8'));
        if (parsed && typeof parsed === 'object') data = parsed;
      } catch {
        continue;
      }

      const nodes = Array.isArray(data.nodes) ? data.nodes : [];
      const edges = Array.isArray(data.edges) ? data.edges : [];
      const info = meta[slug] || meta[archivo] || {};
      const totalGrupos = nodes.filter((n) => n && n.type === 'group').length;
      const totalImagenes = nodes.filter(
        (n) => n && n.type === 'file' && /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(String(n.file || '')),
      ).length;

      salida.push({
        slug,
        archivo,
        titulo: String(info.titulo || tituloDesdeSlug(slug)).trim(),
        descripcion: String(info.descripcion || '').trim(),
        fecha: String(info.fecha || stats.mtime.toISOString().slice(0, 10)).slice(0, 10),
        oculto: Boolean(info.oculto),
        totalNodos: nodes.length,
        totalConexiones: edges.length,
        totalGrupos,
        totalImagenes,
      });
    }

    return salida.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || a.titulo.localeCompare(b.titulo));
  }

  async function actualizarTableroPanel({ slug, titulo, descripcion, oculto, fecha } = {}) {
    const limpio = String(slug || '').trim();
    if (!SLUG_OK.test(limpio)) throw new Error('Slug de tablero inválido.');

    await fs.mkdir(DIR_TABLEROS, { recursive: true });
    const meta = await leerMetaTableros();
    const previo = meta[limpio] && typeof meta[limpio] === 'object' ? meta[limpio] : {};

    const nuevo = {
      ...previo,
      titulo: titulo !== undefined ? String(titulo).trim().slice(0, 120) : String(previo.titulo || tituloDesdeSlug(limpio)),
      descripcion: descripcion !== undefined ? String(descripcion).trim().slice(0, 320) : String(previo.descripcion || ''),
      fecha: fecha !== undefined ? String(fecha).trim().slice(0, 10) : String(previo.fecha || new Date().toISOString().slice(0, 10)),
      oculto: oculto !== undefined ? Boolean(oculto) : Boolean(previo.oculto),
    };

    meta[limpio] = nuevo;
    const tmp = META_TABLEROS + '.tmp';
    await fs.writeFile(tmp, JSON.stringify(meta, null, 2) + '\n', 'utf8');
    await fs.rename(tmp, META_TABLEROS);

    return { ok: true, slug: limpio, ...nuevo };
  }

  return {
    listarEntradas,
    actualizarVisibilidadEntrada,
    listarTablerosPanel,
    actualizarTableroPanel,
  };
}
