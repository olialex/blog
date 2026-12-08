// Funciones puras para filtrar, ordenar y serializar consultas en /articulos/.

export const ORDENES_VALIDOS = new Set(['recientes', 'antiguos', 'corta', 'larga']);

export function normalizarBusqueda(texto = '') {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function filtrarYOrdenarArticulos(items = [], { q = '', tema = '', etiqueta = '', orden = 'recientes' } = {}) {
  const terminos = normalizarBusqueda(q).split(/\s+/).filter(Boolean);
  const temaNorm = String(tema || '').trim();
  const etqNorm = normalizarBusqueda(etiqueta);
  const ordenFinal = ORDENES_VALIDOS.has(orden) ? orden : 'recientes';

  const filtrados = items.filter((it) => {
    if (temaNorm && it.categoria !== temaNorm) return false;
    if (etqNorm) {
      const tags = Array.isArray(it.etiquetas) ? it.etiquetas.map((t) => normalizarBusqueda(t)) : [];
      if (!tags.includes(etqNorm)) return false;
    }
    if (terminos.length) {
      const buscable = normalizarBusqueda(it.texto || '');
      if (!terminos.every((t) => buscable.includes(t))) return false;
    }
    return true;
  });

  const copia = [...filtrados];
  copia.sort((a, b) => {
    if (ordenFinal === 'antiguos') return (a.fechaMs ?? 0) - (b.fechaMs ?? 0);
    if (ordenFinal === 'corta') return (a.minutos ?? 0) - (b.minutos ?? 0) || (b.fechaMs ?? 0) - (a.fechaMs ?? 0);
    if (ordenFinal === 'larga') return (b.minutos ?? 0) - (a.minutos ?? 0) || (b.fechaMs ?? 0) - (a.fechaMs ?? 0);
    return (b.fechaMs ?? 0) - (a.fechaMs ?? 0);
  });
  return copia;
}

export function serializarConsultaArticulos({ q = '', tema = '', etiqueta = '', orden = 'recientes' } = {}) {
  const p = new URLSearchParams();
  const qLimpia = String(q || '').trim();
  if (qLimpia) p.set('q', qLimpia);
  if (tema) p.set('tema', tema);
  if (etiqueta) p.set('etiqueta', etiqueta);
  if (orden && orden !== 'recientes' && ORDENES_VALIDOS.has(orden)) p.set('orden', orden);
  const qs = p.toString();
  return qs ? `?${qs}` : '';
}
