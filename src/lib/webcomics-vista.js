// Funciones puras para presentar series, capítulos y slides del catálogo de webcomics.

export function etiquetaConteoCapitulos(total, t = {}) {
  const sing = (t.capitulo ?? 'Capítulo').toLowerCase();
  const plur = t.capitulos ?? 'capítulos';
  return `${total} ${total === 1 ? sing : plur}`;
}

export function etiquetaModoLectura(comic = {}) {
  const modo = comic?.modo === 'paginado' ? 'Paginado' : 'Vertical';
  if (comic?.modo === 'paginado' && comic?.direccion === 'rtl') return `${modo} · Manga`;
  return modo;
}

export function normalizarModoFiltro(comic = {}) {
  return comic?.modo === 'paginado' ? 'paginado' : 'vertical';
}

export function extraerVistaPaginas(post, max = 3) {
  const lista = post?.data?.comic?.paginas;
  if (!Array.isArray(lista) || !lista.length) return [];
  const urls = [];
  for (const p of lista) {
    const src = typeof p === 'string' ? p : p?.imagen;
    if (typeof src === 'string' && src.trim()) urls.push(src.trim());
    if (urls.length >= max) break;
  }
  return urls;
}

export function etiquetaUltimoCapitulo(ultimo, t = {}) {
  const cap = ultimo?.data?.comic?.capitulo;
  if (cap) return `${t.capAbrev ?? 'Cap.'} ${cap}`;
  return ultimo?.data?.titulo ?? '';
}

export function resumenSerie(serie, fechaFormateada, t = {}) {
  const partes = ['Webcomic', etiquetaConteoCapitulos(serie.capitulos.length, t)];
  if (fechaFormateada) partes.push(fechaFormateada);
  return partes.join(' · ');
}

export function resumenUltimoCapitulo(ultimo, t = {}) {
  const cap = ultimo?.data?.comic?.capitulo;
  const titulo = ultimo?.data?.titulo?.trim();
  const abrev = t.capAbrev ?? 'Cap.';
  if (cap && titulo) return `${abrev} ${cap} · ${titulo}`;
  if (cap) return `${abrev} ${cap}`;
  return titulo ?? '';
}

export function claseRejillaWebcomics(totalSeries) {
  if (totalSeries === 1) return 'una-sola';
  if (totalSeries === 2) return 'dos-series';
  return '';
}

/**
 * Construye los slides del escaparate principal.
 * Si hay 2+ series muestra una por slide; si hay 1 sola serie,
 * combina la portada de la serie con sus capítulos destacados para que el
 * carrusel siempre tenga vida e interacción real.
 */
export function construirSlidesCatalogo(series = [], acentos = ['morado', 'azul', 'naranja', 'rosa', 'verde']) {
  if (!Array.isArray(series) || series.length === 0) return [];
  if (series.length > 1) {
    return series.map((s, i) => ({
      tipo: 'serie',
      indice: i,
      color: acentos[i % acentos.length],
      serieSlug: s.slug,
    }));
  }
  const unica = series[0];
  const slides = [
    {
      tipo: 'serie',
      indice: 0,
      color: acentos[0],
      serieSlug: unica.slug,
    },
  ];
  const caps = Array.isArray(unica.capitulos) ? unica.capitulos.slice(0, 4) : [];
  caps.forEach((cap, idx) => {
    slides.push({
      tipo: 'capitulo',
      indice: idx,
      color: acentos[(idx + 1) % acentos.length],
      serieSlug: unica.slug,
      capituloSlug: cap.slug,
    });
  });
  return slides;
}
