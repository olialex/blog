// Utilidades puras para integrar YouTube sin API keys:
// - Parseo de URLs/IDs de video, canal (UC...) y playlists (PL.../UU...)
// - Lectura del feed XML público de YouTube (videos.xml?channel_id=... / playlist_id=...)
// - Extracción de >15 videos desde ytInitialData de páginas públicas /videos y /playlist
// - Combinación sin duplicados de videos automáticos + playlists + videos manuales

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const CANAL_ID_RE = /^UC[A-Za-z0-9_-]{18,}$/;
const PLAYLIST_ID_RE = /^(?:PL|UU|FL|LL|RD|OLAK5uy_)[A-Za-z0-9_-]{10,}$/;

export function extraerYoutubeId(entrada = '') {
  const valor = String(entrada || '').trim();
  if (!valor) return null;
  if (YT_ID_RE.test(valor)) return valor;

  try {
    const u = new URL(/^https?:\/\//i.test(valor) ? valor : `https://${valor}`);
    const host = u.hostname.replace(/^(?:www\.|m\.|music\.)/i, '').toLowerCase();

    if (host === 'youtu.be') {
      const seg = u.pathname.split('/').filter(Boolean)[0] || '';
      return YT_ID_RE.test(seg) ? seg : null;
    }

    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v') || '';
      if (YT_ID_RE.test(v)) return v;

      const partes = u.pathname.split('/').filter(Boolean);
      if (partes.length >= 2 && ['shorts', 'embed', 'live', 'v', 'e'].includes(partes[0].toLowerCase())) {
        return YT_ID_RE.test(partes[1]) ? partes[1] : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function extraerCanalId(entrada = '') {
  const valor = String(entrada || '').trim();
  if (!valor) return '';
  if (CANAL_ID_RE.test(valor)) return valor;
  const match = valor.match(/\/channel\/(UC[A-Za-z0-9_-]{18,})/i);
  return match ? match[1] : '';
}

export function extraerPlaylistId(entrada = '') {
  const valor = String(entrada || '').trim();
  if (!valor) return '';
  if (PLAYLIST_ID_RE.test(valor)) return valor;
  try {
    const u = new URL(/^https?:\/\//i.test(valor) ? valor : `https://${valor}`);
    const host = u.hostname.replace(/^(?:www\.|m\.|music\.)/i, '').toLowerCase();
    if (host === 'youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
      const list = u.searchParams.get('list') || '';
      if (/^[A-Za-z0-9_-]{12,}$/.test(list)) return list;
    }
  } catch {
    return '';
  }
  return '';
}

export function urlMiniaturaYoutube(id, calidad = 'hqdefault') {
  if (!YT_ID_RE.test(String(id || ''))) return '';
  return `https://i.ytimg.com/vi/${id}/${calidad}.jpg`;
}

export function urlEmbedYoutube(id, autoplay = false) {
  if (!YT_ID_RE.test(String(id || ''))) return '';
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0${autoplay ? '&autoplay=1' : ''}`;
}

export function urlWatchYoutube(id) {
  if (!YT_ID_RE.test(String(id || ''))) return '';
  return `https://www.youtube.com/watch?v=${id}`;
}

export function urlPlaylistYoutube(playlistId = '') {
  const limpia = String(playlistId || '').trim();
  if (!limpia) return '';
  return `https://www.youtube.com/playlist?list=${encodeURIComponent(limpia)}`;
}

export function slugPlaylist(texto = '', idx = 0) {
  const base = String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `playlist-${idx + 1}`;
}

export function decodificarEntidadesXml(texto = '') {
  return String(texto || '').replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|#39);/gi, (m, ent) => {
    const low = ent.toLowerCase();
    if (low === 'amp') return '&';
    if (low === 'lt') return '<';
    if (low === 'gt') return '>';
    if (low === 'quot') return '"';
    if (low === 'apos' || low === '#39') return "'";
    if (low.startsWith('#x')) {
      const cp = Number.parseInt(low.slice(2), 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : m;
    }
    if (low.startsWith('#')) {
      const cp = Number.parseInt(low.slice(1), 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : m;
    }
    return m;
  });
}

function leerTagXml(bloque, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = bloque.match(re);
  if (!m) return '';
  const bruto = m[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, '$1').trim();
  return decodificarEntidadesXml(bruto);
}

function leerAttrXml(bloque, tag, attr) {
  const re = new RegExp(`<${tag}[^>]*\\b${attr}=(["'])([^"']+)\\1[^>]*>`, 'i');
  const m = bloque.match(re);
  return m ? decodificarEntidadesXml(m[2].trim()) : '';
}

export function parsearFeedYoutubeXml(xml = '') {
  if (typeof xml !== 'string' || !xml.includes('<entry')) return [];
  const entries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
  const videos = [];

  for (const bloque of entries) {
    const enlace = leerAttrXml(bloque, 'link', 'href');
    const idRaw = leerTagXml(bloque, 'yt:videoId') || extraerYoutubeId(enlace) || '';
    const id = YT_ID_RE.test(idRaw) ? idRaw : null;
    if (!id) continue;

    const titulo = leerTagXml(bloque, 'title') || 'Video sin título';
    const publicadoRaw = leerTagXml(bloque, 'published') || leerTagXml(bloque, 'updated');
    const fecha = publicadoRaw ? publicadoRaw.slice(0, 10) : '';
    const descripcion = leerTagXml(bloque, 'media:description');
    const miniatura = leerAttrXml(bloque, 'media:thumbnail', 'url') || urlMiniaturaYoutube(id);
    const vistasRaw = leerAttrXml(bloque, 'media:statistics', 'views');
    const vistas = vistasRaw && /^\d+$/.test(vistasRaw) ? Number(vistasRaw) : null;

    videos.push({
      id,
      titulo,
      url: enlace || urlWatchYoutube(id),
      fecha,
      duracion: '',
      categoria: '',
      descripcion,
      miniatura,
      vistas,
      destacado: false,
      origen: 'youtube-rss',
      esShort: /\/shorts\//i.test(enlace),
    });
  }

  return videos;
}

export function parsearFeedYoutubeMeta(xml = '') {
  const sinEntries = typeof xml === 'string' ? xml.split('<entry')[0] : '';
  const titulo = leerTagXml(sinEntries, 'title') || '';
  return { titulo, videos: parsearFeedYoutubeXml(xml) };
}

function textoRenderer(nodo) {
  if (!nodo) return '';
  if (typeof nodo === 'string') return nodo.trim();
  if (typeof nodo.simpleText === 'string') return nodo.simpleText.trim();
  if (Array.isArray(nodo.runs)) {
    return nodo.runs.map((r) => r?.text || '').join('').trim();
  }
  return '';
}

function parsearVistasTexto(txt = '') {
  const digits = String(txt || '').replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isFinite(n) ? n : null;
}

function extraerJsonObjeto(html = '', marcador = 'var ytInitialData = ') {
  const idx = html.indexOf(marcador);
  if (idx < 0) return null;
  const inicio = html.indexOf('{', idx + marcador.length);
  if (inicio < 0) return null;

  let nivel = 0;
  let enCadena = false;
  let escape = false;
  for (let i = inicio; i < html.length; i++) {
    const ch = html[i];
    if (enCadena) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') enCadena = false;
      continue;
    }
    if (ch === '"') {
      enCadena = true;
      continue;
    }
    if (ch === '{') nivel++;
    else if (ch === '}') {
      nivel--;
      if (nivel === 0) {
        try {
          return JSON.parse(html.slice(inicio, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

export function extraerVideosDesdeYtInitialData(html = '') {
  if (typeof html !== 'string' || (!html.includes('ytInitialData') && !html.includes('videoRenderer') && !html.includes('playlistVideoRenderer'))) {
    return { titulo: '', videos: [] };
  }
  const data = extraerJsonObjeto(html, 'var ytInitialData = ')
    || extraerJsonObjeto(html, 'window["ytInitialData"] = ')
    || extraerJsonObjeto(html, 'ytInitialData = ');
  if (!data) return { titulo: '', videos: [] };

  const titulo = textoRenderer(data?.metadata?.playlistMetadataRenderer?.title)
    || textoRenderer(data?.header?.playlistHeaderRenderer?.title)
    || textoRenderer(data?.metadata?.channelMetadataRenderer?.title)
    || '';

  const vistos = new Set();
  const videos = [];

  const visitar = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
      for (const it of obj) visitar(it);
      return;
    }
    const vr = obj.videoRenderer || obj.playlistVideoRenderer || obj.gridVideoRenderer;
    if (vr && typeof vr.videoId === 'string' && YT_ID_RE.test(vr.videoId) && !vistos.has(vr.videoId)) {
      vistos.add(vr.videoId);
      const thumbs = Array.isArray(vr.thumbnail?.thumbnails) ? vr.thumbnail.thumbnails : [];
      const miniatura = thumbs.length ? (thumbs[thumbs.length - 1].url || urlMiniaturaYoutube(vr.videoId)) : urlMiniaturaYoutube(vr.videoId);
      videos.push({
        id: vr.videoId,
        titulo: textoRenderer(vr.title) || 'Video sin título',
        url: urlWatchYoutube(vr.videoId),
        fecha: '',
        duracion: textoRenderer(vr.lengthText),
        categoria: '',
        descripcion: textoRenderer(vr.descriptionSnippet),
        miniatura,
        vistas: parsearVistasTexto(textoRenderer(vr.viewCountText)),
        destacado: false,
        origen: 'youtube-web',
        esShort: false,
      });
    }
    for (const k of Object.keys(obj)) {
      if (k !== 'videoRenderer' && k !== 'playlistVideoRenderer' && k !== 'gridVideoRenderer') {
        visitar(obj[k]);
      }
    }
  };

  visitar(data);
  return { titulo, videos };
}

async function fetchTextoConTimeout(url, fetchFn, timeoutMs = 4500, accept = 'text/html') {
  if (!url || typeof fetchFn !== 'function') return '';
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetchFn(url, {
      signal: ctrl?.signal,
      headers: {
        Accept: accept,
        'Accept-Language': 'es,en;q=0.8',
      },
    });
    if (!res?.ok) return '';
    return await res.text();
  } catch {
    return '';
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function obtenerVideosFeedYoutube(
  canalIdOrUrl = '',
  fetchFn = globalThis.fetch,
  timeoutMs = 4000,
) {
  const canalId = extraerCanalId(canalIdOrUrl);
  if (!canalId || typeof fetchFn !== 'function') return [];

  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(canalId)}`;
  const xml = await fetchTextoConTimeout(
    feedUrl,
    fetchFn,
    timeoutMs,
    'application/atom+xml, application/xml, text/xml;q=0.9',
  );
  return parsearFeedYoutubeXml(xml);
}

export async function obtenerVideosCanalPublico(
  canalIdOrUrl = '',
  fetchFn = globalThis.fetch,
  timeoutMs = 5000,
) {
  const canalId = extraerCanalId(canalIdOrUrl);
  const limpia = String(canalIdOrUrl || '').trim();
  const baseUrl = canalId
    ? `https://www.youtube.com/channel/${encodeURIComponent(canalId)}/videos`
    : /youtube\.com\/(?:@|c\/|user\/)/i.test(limpia)
      ? `${limpia.replace(/\/+$/, '')}/videos`
      : '';
  if (!baseUrl) return [];

  const html = await fetchTextoConTimeout(baseUrl, fetchFn, timeoutMs, 'text/html');
  const { videos } = extraerVideosDesdeYtInitialData(html);
  return videos;
}

export async function obtenerPlaylistYoutube(
  playlistIdOrUrl = '',
  fetchFn = globalThis.fetch,
  timeoutMs = 5000,
) {
  const playlistId = extraerPlaylistId(playlistIdOrUrl);
  if (!playlistId || typeof fetchFn !== 'function') {
    return { playlistId: '', titulo: '', videos: [] };
  }

  const [xml, html] = await Promise.all([
    fetchTextoConTimeout(
      `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`,
      fetchFn,
      timeoutMs,
      'application/atom+xml, application/xml, text/xml;q=0.9',
    ),
    fetchTextoConTimeout(
      urlPlaylistYoutube(playlistId),
      fetchFn,
      timeoutMs,
      'text/html',
    ),
  ]);

  const feedMeta = parsearFeedYoutubeMeta(xml);
  const webMeta = extraerVideosDesdeYtInitialData(html);

  const porId = new Map();
  for (const v of feedMeta.videos) porId.set(v.id, v);

  const orden = [];
  const agregados = new Set();
  const baseLista = webMeta.videos.length >= feedMeta.videos.length ? webMeta.videos : feedMeta.videos;

  for (const v of baseLista) {
    if (agregados.has(v.id)) continue;
    agregados.add(v.id);
    const f = porId.get(v.id);
    orden.push({
      ...v,
      fecha: v.fecha || f?.fecha || '',
      descripcion: v.descripcion || f?.descripcion || '',
      duracion: v.duracion || f?.duracion || '',
      vistas: v.vistas ?? f?.vistas ?? null,
    });
  }
  for (const v of feedMeta.videos) {
    if (agregados.has(v.id)) continue;
    agregados.add(v.id);
    orden.push(v);
  }

  return {
    playlistId,
    titulo: webMeta.titulo || feedMeta.titulo || '',
    videos: orden,
  };
}

export async function resolverCanalIdDesdeUrl(
  canalUrl = '',
  fetchFn = globalThis.fetch,
  timeoutMs = 3500,
) {
  const directo = extraerCanalId(canalUrl);
  if (directo) return directo;

  const limpia = String(canalUrl || '').trim();
  if (!limpia || !/youtube\.com\/(?:@|c\/|user\/)/i.test(limpia) || typeof fetchFn !== 'function') {
    return '';
  }

  const html = await fetchTextoConTimeout(limpia, fetchFn, timeoutMs, 'text/html');
  if (!html) return '';
  const porMeta = html.match(/<meta[^>]+itemprop=["']channelId["'][^>]+content=["'](UC[A-Za-z0-9_-]{18,})["']/i)
    || html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{18,})["']/i)
    || html.match(/"(?:externalId|channelId)"\s*:\s*"(UC[A-Za-z0-9_-]{18,})"/);
  return porMeta ? porMeta[1] : '';
}

export function normalizarFechaOrden(fecha = '') {
  const limpia = String(fecha || '').trim();
  if (!limpia) return 0;
  const ts = Date.parse(limpia.length === 10 ? `${limpia}T12:00:00Z` : limpia);
  return Number.isFinite(ts) ? ts : 0;
}

export function normalizarListaVideosEntrada(entrada) {
  if (Array.isArray(entrada)) {
    return entrada
      .map((item) => (typeof item === 'string' ? extraerYoutubeId(item) : extraerYoutubeId(item?.url || item?.id || '')))
      .filter(Boolean);
  }
  if (typeof entrada === 'string') {
    return entrada
      .split(/[\n,;]+/)
      .map((s) => extraerYoutubeId(s))
      .filter(Boolean);
  }
  return [];
}

export function combinarVideosCanal({ manuales = [], feed = [], extras = [], canalTitulo = '' } = {}) {
  const mapa = new Map();

  // Primero extras (ytInitialData / playlists: >15 videos con duración/vistas)
  for (const item of Array.isArray(extras) ? extras : []) {
    const id = extraerYoutubeId(item?.id || item?.url || '');
    if (!id) continue;
    const previo = mapa.get(id);
    mapa.set(id, {
      id,
      titulo: String(item.titulo || previo?.titulo || 'Video').trim(),
      url: urlWatchYoutube(id),
      miniatura: String(item.miniatura || previo?.miniatura || '').trim() || urlMiniaturaYoutube(id),
      embedUrl: urlEmbedYoutube(id),
      fecha: String(item.fecha || previo?.fecha || '').slice(0, 10),
      duracion: String(item.duracion || previo?.duracion || '').trim(),
      categoria: String(item.categoria || previo?.categoria || '').trim(),
      descripcion: String(item.descripcion || previo?.descripcion || '').trim(),
      vistas: typeof item.vistas === 'number' ? item.vistas : (previo?.vistas ?? null),
      destacado: Boolean(item.destacado ?? previo?.destacado),
      canalTitulo: String(canalTitulo || '').trim(),
      origen: item.origen || previo?.origen || 'youtube-web',
    });
  }

  // Feed RSS: aporta fechas exactas y descripciones completas para los más recientes
  for (const item of Array.isArray(feed) ? feed : []) {
    const id = extraerYoutubeId(item?.id || item?.url || '');
    if (!id) continue;
    const previo = mapa.get(id);
    mapa.set(id, {
      id,
      titulo: String(item.titulo || previo?.titulo || 'Video').trim(),
      url: urlWatchYoutube(id),
      miniatura: String(item.miniatura || previo?.miniatura || '').trim() || urlMiniaturaYoutube(id),
      embedUrl: urlEmbedYoutube(id),
      fecha: String(item.fecha || previo?.fecha || '').slice(0, 10),
      duracion: String(item.duracion || previo?.duracion || '').trim(),
      categoria: String(item.categoria || previo?.categoria || '').trim(),
      descripcion: String(item.descripcion || previo?.descripcion || '').trim(),
      vistas: typeof item.vistas === 'number' ? item.vistas : (previo?.vistas ?? null),
      destacado: Boolean(item.destacado ?? previo?.destacado),
      canalTitulo: String(canalTitulo || '').trim(),
      origen: 'youtube-rss',
    });
  }

  // Manuales: overrides del autor y videos añadidos a mano desde el panel
  for (const item of Array.isArray(manuales) ? manuales : []) {
    if (!item || typeof item !== 'object') continue;
    const id = extraerYoutubeId(item.url || item.id || '');
    if (!id) continue;
    const previo = mapa.get(id);
    mapa.set(id, {
      id,
      titulo: String(item.titulo || previo?.titulo || 'Video sin título').trim(),
      url: urlWatchYoutube(id),
      miniatura: String(item.miniatura || previo?.miniatura || '').trim() || urlMiniaturaYoutube(id),
      embedUrl: urlEmbedYoutube(id),
      fecha: String(item.fecha || previo?.fecha || '').slice(0, 10),
      duracion: String(item.duracion || previo?.duracion || '').trim(),
      categoria: String(item.categoria || previo?.categoria || '').trim(),
      descripcion: String(item.descripcion || previo?.descripcion || '').trim(),
      vistas: previo?.vistas ?? null,
      destacado: Boolean(item.destacado ?? previo?.destacado),
      canalTitulo: String(canalTitulo || '').trim(),
      origen: previo ? 'combinado' : 'manual',
    });
  }

  // Con fecha primero (más recientes arriba), luego videos sin fecha respetando su orden natural de canal
  const conFecha = [];
  const sinFecha = [];
  for (const v of mapa.values()) {
    if (normalizarFechaOrden(v.fecha) > 0) conFecha.push(v);
    else sinFecha.push(v);
  }
  conFecha.sort((a, b) => normalizarFechaOrden(b.fecha) - normalizarFechaOrden(a.fecha));
  return [...conFecha, ...sinFecha];
}

export function combinarPlaylistsCanal({ playlistsConfig = [], feedPorPlaylist = new Map(), todosVideos = [] } = {}) {
  const mapaVideos = new Map((Array.isArray(todosVideos) ? todosVideos : []).map((v) => [v.id, v]));
  const usadas = new Set();
  const resultado = [];

  (Array.isArray(playlistsConfig) ? playlistsConfig : []).forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const playlistId = extraerPlaylistId(raw.url || raw.playlistId || '');
    const remoto = playlistId ? feedPorPlaylist.get(playlistId) : null;
    const idsManuales = normalizarListaVideosEntrada(raw.videos);
    const idsRemotos = remoto?.videos?.map((v) => v.id) || [];

    const videoIds = [];
    const vistos = new Set();
    for (const id of [...idsManuales, ...idsRemotos]) {
      if (!id || vistos.has(id)) continue;
      vistos.add(id);
      if (!mapaVideos.has(id)) {
        const refRemoto = remoto?.videos?.find((v) => v.id === id);
        mapaVideos.set(id, {
          id,
          titulo: refRemoto?.titulo || 'Video de playlist',
          url: urlWatchYoutube(id),
          miniatura: refRemoto?.miniatura || urlMiniaturaYoutube(id),
          embedUrl: urlEmbedYoutube(id),
          fecha: refRemoto?.fecha || '',
          duracion: refRemoto?.duracion || '',
          categoria: '',
          descripcion: refRemoto?.descripcion || '',
          vistas: refRemoto?.vistas ?? null,
          destacado: false,
          canalTitulo: '',
          origen: refRemoto ? 'youtube-playlist' : 'manual',
        });
      }
      videoIds.push(id);
    }

    const titulo = String(raw.titulo || remoto?.titulo || `Playlist ${idx + 1}`).trim();
    if (!titulo && videoIds.length === 0) return;

    let slug = slugPlaylist(titulo, idx);
    while (usadas.has(slug)) slug = `${slug}-${idx + 1}`;
    usadas.add(slug);

    const primero = videoIds.length ? mapaVideos.get(videoIds[0]) : null;
    const portada = String(raw.portada || '').trim() || primero?.miniatura || '';

    resultado.push({
      slug,
      titulo,
      descripcion: String(raw.descripcion || '').trim(),
      playlistId,
      urlExterna: playlistId ? urlPlaylistYoutube(playlistId) : '',
      portada,
      videoIds,
      total: videoIds.length,
      origen: playlistId ? 'youtube' : 'curada',
    });
  });

  return { playlists: resultado, videosExtra: [...mapaVideos.values()] };
}

export async function obtenerVideosCanalCompleto({
  canalId = '',
  canalUrl = '',
  playlistsConfig = [],
  manuales = [],
  canalTitulo = '',
  fetchFn = globalThis.fetch,
} = {}) {
  const idCanal = extraerCanalId(canalId || canalUrl);
  const uploadsPlaylistId = idCanal ? `UU${idCanal.slice(2)}` : '';

  const promesasPlaylists = (Array.isArray(playlistsConfig) ? playlistsConfig : [])
    .map((p) => extraerPlaylistId(p?.url || p?.playlistId || ''))
    .filter(Boolean);
  const idsUnicos = [...new Set(promesasPlaylists)];

  const [feedCanal, webCanal, uploadsPl, ...remotasPl] = await Promise.all([
    idCanal ? obtenerVideosFeedYoutube(idCanal, fetchFn) : Promise.resolve([]),
    idCanal || canalUrl ? obtenerVideosCanalPublico(idCanal || canalUrl, fetchFn) : Promise.resolve([]),
    uploadsPlaylistId ? obtenerPlaylistYoutube(uploadsPlaylistId, fetchFn) : Promise.resolve({ videos: [] }),
    ...idsUnicos.map((pid) => obtenerPlaylistYoutube(pid, fetchFn)),
  ]);

  const feedPorPlaylist = new Map();
  idsUnicos.forEach((pid, i) => {
    feedPorPlaylist.set(pid, remotasPl[i]);
  });

  const extras = [
    ...webCanal,
    ...(uploadsPl?.videos || []),
    ...remotasPl.flatMap((pl) => pl?.videos || []),
  ];

  const baseVideos = combinarVideosCanal({
    manuales,
    feed: feedCanal,
    extras,
    canalTitulo,
  });

  const { playlists, videosExtra } = combinarPlaylistsCanal({
    playlistsConfig,
    feedPorPlaylist,
    todosVideos: baseVideos,
  });

  // Etiquetar pertenencia a playlists en cada video
  const mapaPlPorVideo = new Map();
  for (const pl of playlists) {
    for (const vid of pl.videoIds) {
      if (!mapaPlPorVideo.has(vid)) mapaPlPorVideo.set(vid, []);
      mapaPlPorVideo.get(vid).push(pl.slug);
    }
  }

  const videos = videosExtra.map((v) => ({
    ...v,
    playlists: mapaPlPorVideo.get(v.id) || [],
  }));

  return { videos, playlists };
}

export function extraerCategoriasVideos(videos = []) {
  const conteo = new Map();
  for (const v of Array.isArray(videos) ? videos : []) {
    const cat = String(v?.categoria || '').trim();
    if (!cat) continue;
    conteo.set(cat, (conteo.get(cat) || 0) + 1);
  }
  return [...conteo.entries()].map(([nombre, total]) => ({ nombre, total }));
}
