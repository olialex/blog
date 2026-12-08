// Funciones puras para resolver extras (model sheets, bocetos), agrupar obras
// y armar los datos de cada imagen dentro del visor de la galería.

export function resolverExtra(extra, album, helpers = {}) {
  if (!extra) return null;
  const { fotoUrl = () => '', ruta = (u) => u } = helpers;
  const raw = typeof extra === 'string' ? { imagen: extra } : extra;
  const ref = String(raw.imagen || raw.fotoId || '').trim();
  if (!ref) return null;

  const foto = album?.fotos?.find((f) => f.id === ref);
  if (foto) {
    return {
      id: foto.id,
      fotoId: foto.soloFicha ? null : foto.id,
      soloFicha: Boolean(foto.soloFicha),
      src: fotoUrl(album, foto.id, 'g'),
      thumb: fotoUrl(album, foto.id, 'm'),
      w: foto.w || 800,
      h: foto.h || 1000,
      c: foto.c || '#1f2028',
      etiqueta: String(raw.etiqueta || 'Model Sheet').trim(),
      titulo: String(raw.titulo || foto.titulo || 'Hoja de referencia').trim(),
      alt: String(raw.titulo || foto.titulo || 'Hoja de modelo').trim(),
    };
  }

  return {
    id: ref.replace(/[^a-z0-9_-]+/gi, '-').toLowerCase(),
    fotoId: null,
    soloFicha: false,
    src: ruta(ref),
    thumb: ruta(ref),
    w: 1200,
    h: 900,
    c: '#1f2028',
    etiqueta: String(raw.etiqueta || 'Extra').trim(),
    titulo: String(raw.titulo || 'Imagen adicional').trim(),
    alt: String(raw.titulo || raw.etiqueta || 'Imagen adicional').trim(),
  };
}

export function extraerExtrasUnicos(listaExtras, album, helpers, excluirIds = []) {
  const vistos = new Set(excluirIds);
  const salida = [];
  for (const item of listaExtras ?? []) {
    const res = resolverExtra(item, album, helpers);
    if (!res || vistos.has(res.id)) continue;
    vistos.add(res.id);
    salida.push(res);
  }
  return salida;
}

export function construirItemVisor(foto, album, helpers = {}) {
  const { fotoUrl = () => '', md = (s) => s, sinMd = (s) => s } = helpers;
  const textoMd = String(foto.descripcion || '').trim();
  const extras = extraerExtrasUnicos(foto.extras, album, helpers, [foto.id]);
  const resumen = String(foto.resumen || (textoMd ? sinMd(textoMd).slice(0, 140) : '')).trim();
  const historiaTitulo = String(foto.historiaTitulo || foto.titulo || '').trim();
  const historiaSubtitulo = String(foto.historiaSubtitulo || foto.subtitulo || '').trim();
  const tieneHistoria = Boolean(textoMd || extras.length || foto.historiaTitulo || foto.historiaSubtitulo);

  return {
    id: foto.id,
    t: foto.titulo || '',
    sub: String(foto.subtitulo || '').trim(),
    resumen,
    ht: historiaTitulo,
    hs: historiaSubtitulo,
    f: foto.fecha || '',
    d: textoMd ? md(textoMd) : '',
    e: foto.etiquetas ?? [],
    extras,
    tieneHistoria,
    m: fotoUrl(album, foto.id, 'm'),
    g: fotoUrl(album, foto.id, 'g'),
    w: foto.w,
    h: foto.h,
    c: foto.c,
  };
}

export function extraerEtiquetasAlbum(fotos = []) {
  const mapa = new Map();
  for (const f of fotos) {
    for (const raw of f?.etiquetas ?? []) {
      const limpio = String(raw || '').trim();
      if (!limpio) continue;
      const clave = limpio.toLowerCase();
      if (!mapa.has(clave)) mapa.set(clave, limpio);
    }
  }
  return [...mapa.values()];
}

export function agruparFotosAlbum(fotos = [], umbral = 16) {
  const indexadas = fotos.map((foto, indice) => ({ foto, indice }));
  if (indexadas.length < umbral) {
    return [{ clave: 'todas', titulo: '', items: indexadas }];
  }

  const grupos = [];
  const porMes = new Map();
  const formatter = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' });

  for (const par of indexadas) {
    const fecha = String(par.foto?.fecha || '').trim();
    let clave = 'sin-fecha';
    let titulo = 'Sin fecha';
    if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      clave = fecha.slice(0, 7);
      const rawTit = formatter.format(new Date(`${clave}-15T12:00:00`));
      titulo = rawTit.charAt(0).toUpperCase() + rawTit.slice(1);
    }
    if (!porMes.has(clave)) {
      const grupo = { clave, titulo, items: [] };
      porMes.set(clave, grupo);
      grupos.push(grupo);
    }
    porMes.get(clave).items.push(par);
  }

  if (grupos.length <= 1) {
    return [{ clave: 'todas', titulo: '', items: indexadas }];
  }
  return grupos;
}

export function previsualizacionAlbum(album, fotoUrl, portadaAlbum) {
  const principal = portadaAlbum(album) || '';
  const visibles = (album?.fotos ?? []).filter((f) => !f.soloFicha);
  const portadaId = album?.portadaId || visibles[0]?.id;
  const secundariaFoto = visibles.find((f) => f.id !== portadaId);
  const secundaria = secundariaFoto ? fotoUrl(album, secundariaFoto.id, 'm') : '';
  return { principal, secundaria };
}

export function etiquetaBotonFiltro(filtro = '', etiquetaVisible = '') {
  const limpio = String(filtro || '').trim();
  if (!limpio) return 'Filtrar';
  if (limpio === '__ficha__') return 'Filtrar · Con ficha';
  return `Filtrar · ${String(etiquetaVisible || limpio).trim()}`;
}

export function extraerRutasGaleriaDeTexto(texto = '', urlBase = '/galeria') {
  if (!texto || typeof texto !== 'string') return [];
  const baseLimpia = String(urlBase || '/galeria').replace(/\/$/, '') || '/galeria';
  const bases = [...new Set([baseLimpia.startsWith('/') ? baseLimpia : `/${baseLimpia}`, '/galeria'])];
  const escaped = bases.map((b) => b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const re = new RegExp(`(?:${escaped})/([a-z0-9-]+(?:/[a-z0-9-]+)*)/#([a-z0-9_-]+)`, 'gi');
  const rutas = [];
  const vistas = new Set();
  for (const m of texto.matchAll(re)) {
    const rutaAlbum = m[1];
    if (rutaAlbum && !vistas.has(rutaAlbum)) {
      vistas.add(rutaAlbum);
      rutas.push(rutaAlbum);
    }
  }
  return rutas;
}

