// Funciones puras para presentar series y capítulos de webcomics en desktop y móvil.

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

export function etiquetaUltimoCapitulo(ultimo, t = {}) {
  const cap = ultimo?.data?.comic?.capitulo;
  if (cap) return `${t.capAbrev ?? 'Cap.'} ${cap}`;
  return ultimo?.data?.titulo ?? '';
}

export function resumenSerie(serie, fechaFormateada, t = {}) {
  const partes = [t.comic ? 'Webcomic' : 'Webcomic', etiquetaConteoCapitulos(serie.capitulos.length, t)];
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

