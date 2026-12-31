// Funciones puras para unificar cómo el visor universal interpreta cada foto
// según su origen (artículo plano, foto referenciada de álbum o galería).

export function resolverItemFoto({
  src = '',
  alt = '',
  caption = '',
  width = 0,
  height = 0,
  galAlbum = '',
  galFoto = '',
  idx = 0,
  mapaAlbumes = null,
} = {}) {
  const altLimpio = String(alt || '').trim();
  const capLimpio = String(caption || '').trim();

  if (galAlbum && galFoto && mapaAlbumes?.[galAlbum]) {
    const alb = mapaAlbumes[galAlbum];
    const encontrada = Array.isArray(alb.fotos)
      ? alb.fotos.find((f) => f.id === galFoto)
      : null;
    if (encontrada) {
      return {
        ...encontrada,
        esGaleria: true,
        dimAuto: !(encontrada.w > 0 && encontrada.h > 0),
        albumTitulo: String(alb.titulo || '').trim(),
        albumUrl: String(alb.url || '').trim(),
      };
    }
  }

  const wVal = Number(width) > 0 ? Number(width) : 1600;
  const hVal = Number(height) > 0 ? Number(height) : 1000;

  return {
    id: `art-${idx}`,
    t: altLimpio || capLimpio,
    sub: '',
    resumen: capLimpio && capLimpio !== altLimpio ? capLimpio : '',
    hs: '',
    ht: '',
    f: '',
    d: '',
    e: [],
    extras: [],
    tieneHistoria: false,
    esGaleria: false,
    dimAuto: !(Number(width) > 0 && Number(height) > 0),
    albumTitulo: '',
    albumUrl: '',
    m: src,
    g: src,
    w: wVal,
    h: hVal,
    c: '#18181b',
  };
}

export function itemTieneFicha(item) {
  if (!item) return false;
  return Boolean(item.tieneHistoria || item.d || (Array.isArray(item.extras) && item.extras.length > 0));
}

export function urlCompartirItem({ item, origin = '', pathname = '/', albumUrlBase = '' } = {}) {
  if (!item) return `${origin}${pathname}`;
  const albUrl = item.albumUrl || albumUrlBase;
  if (albUrl) {
    const base = origin ? new URL(albUrl, origin).href : albUrl;
    return `${base}#${item.id}`;
  }
  if (item.esGaleria !== false && !String(item.id || '').startsWith('art-')) {
    return `${origin}${pathname}#${item.id}`;
  }
  return `${origin}${pathname}`;
}
