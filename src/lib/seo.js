// Funciones puras para construir metadatos SEO, OpenGraph y Schema.org JSON-LD.

const LOCALES = {
  es: 'es_ES',
  en: 'en_US',
  pt: 'pt_BR',
  fr: 'fr_FR',
};

export function normalizarTextoSeo(texto = '', maxLen = 160) {
  const limpio = String(texto || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!limpio || limpio.length <= maxLen) return limpio;
  const recorte = limpio.slice(0, maxLen - 1);
  const ultimoEspacio = recorte.lastIndexOf(' ');
  const base = ultimoEspacio > 80 ? recorte.slice(0, ultimoEspacio) : recorte;
  return `${base.trimEnd()}…`;
}

export function localeOpenGraph(idioma = 'es') {
  const limpio = String(idioma || 'es').trim();
  if (!limpio) return 'es_ES';
  if (/^[a-z]{2}[_-][A-Z]{2}$/i.test(limpio)) {
    const [lang, region] = limpio.split(/[_-]/);
    return `${lang.toLowerCase()}_${region.toUpperCase()}`;
  }
  const code = limpio.slice(0, 2).toLowerCase();
  return LOCALES[code] || `${code}_${code.toUpperCase()}`;
}

export function esImagenRaster(rutaImg = '') {
  if (!rutaImg || typeof rutaImg !== 'string') return false;
  return !/\.svg($|\?)/i.test(rutaImg.trim());
}

export function tipoMimeFavicon(url = '') {
  const limpio = String(url || '').split(/[?#]/, 1)[0].trim().toLowerCase();
  if (limpio.endsWith('.svg')) return 'image/svg+xml';
  if (limpio.endsWith('.webp')) return 'image/webp';
  if (limpio.endsWith('.ico')) return 'image/x-icon';
  if (limpio.endsWith('.jpg') || limpio.endsWith('.jpeg')) return 'image/jpeg';
  if (limpio.endsWith('.gif')) return 'image/gif';
  return 'image/png';
}

export function resolverConfigFavicon(faviconSitio = '') {
  const rutaOriginal = String(faviconSitio || '').trim() || '/favicon.svg';
  const limpia = rutaOriginal.split(/[?#]/, 1)[0].trim().toLowerCase();
  return {
    rutaOriginal,
    esSvg: limpia.endsWith('.svg'),
    esExterna: /^https?:\/\//i.test(rutaOriginal),
  };
}

/**
 * Elige la mejor imagen OpenGraph a partir del contenido de la página.
 * Prioriza imágenes explícitas y candidatas raster sobre SVG cuando existe respaldo.
 */
export function elegirImagenSeo({
  imagenPagina = '',
  candidatas = [],
  imagenSitio = '',
  avatarAutor = '',
} = {}) {
  const lista = [imagenPagina, ...candidatas, imagenSitio, avatarAutor]
    .map((x) => (typeof x === 'string' ? x.trim() : ''))
    .filter(Boolean);
  if (!lista.length) return '';
  if (imagenPagina && esImagenRaster(imagenPagina)) return imagenPagina.trim();
  const primeraRaster = lista.find((x) => esImagenRaster(x));
  return primeraRaster || lista[0];
}

export function construirMetaOpenGraph({
  tituloPagina = '',
  nombreSitio = '',
  descripcion = '',
  urlCanonica = '',
  tipo = 'website',
  idioma = 'es',
  imagenUrl = '',
  imagenAlt = '',
  autor = '',
  fechaPublicacion = '',
  fechaActualizacion = '',
  seccion = '',
  etiquetas = [],
} = {}) {
  const tituloCompleto = tituloPagina ? `${tituloPagina} · ${nombreSitio}` : nombreSitio;
  const descripcionLimpia = normalizarTextoSeo(descripcion, 160);
  const og = {
    type: tipo || 'website',
    title: tituloCompleto,
    description: descripcionLimpia,
    url: urlCanonica,
    siteName: nombreSitio,
    locale: localeOpenGraph(idioma),
    image: imagenUrl || '',
    imageAlt: imagenAlt || tituloCompleto,
    twitterCard: imagenUrl ? 'summary_large_image' : 'summary',
    article:
      tipo === 'article'
        ? {
            publishedTime: fechaPublicacion || '',
            modifiedTime: fechaActualizacion || fechaPublicacion || '',
            author: autor || '',
            section: seccion || '',
            tags: Array.isArray(etiquetas) ? etiquetas.filter(Boolean) : [],
          }
        : null,
  };
  return og;
}

export function construirJsonLdBlogPosting({
  titulo,
  descripcion,
  fechaPublicacion,
  fechaActualizacion,
  autorNombre,
  autorUrl,
  nombreSitio,
  urlCanonica,
  imagenUrl,
  seccion,
  etiquetas = [],
  esComic = false,
  palabras = 0,
} = {}) {
  const data = {
    '@context': 'https://schema.org',
    '@type': esComic ? 'Article' : 'BlogPosting',
    headline: titulo,
    description: normalizarTextoSeo(descripcion, 200),
    datePublished: fechaPublicacion,
    dateModified: fechaActualizacion || fechaPublicacion,
    inLanguage: 'es',
    author: {
      '@type': 'Person',
      name: autorNombre,
      ...(autorUrl ? { url: autorUrl } : {}),
    },
    publisher: {
      '@type': 'Person',
      name: autorNombre,
    },
    isPartOf: nombreSitio ? { '@type': 'Blog', name: nombreSitio } : undefined,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': urlCanonica,
    },
    ...(imagenUrl ? { image: [imagenUrl] } : {}),
    ...(seccion ? { articleSection: seccion } : {}),
    ...(etiquetas?.length ? { keywords: etiquetas.join(', ') } : {}),
    ...(!esComic && palabras > 0 ? { wordCount: palabras } : {}),
  };
  return JSON.parse(JSON.stringify(data));
}

export function construirJsonLdWebSite({
  nombreSitio,
  descripcion,
  urlSitio,
  idioma = 'es',
  autorNombre,
  urlBusqueda,
} = {}) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: nombreSitio,
    description: normalizarTextoSeo(descripcion, 200),
    url: urlSitio,
    inLanguage: idioma,
    ...(autorNombre ? { author: { '@type': 'Person', name: autorNombre } } : {}),
    ...(urlBusqueda
      ? {
          potentialAction: {
            '@type': 'SearchAction',
            target: `${urlBusqueda}?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        }
      : {}),
  };
  return JSON.parse(JSON.stringify(data));
}

export function construirJsonLdColeccion({
  tipo = 'CollectionPage',
  nombre,
  descripcion,
  urlCanonica,
  idioma = 'es',
  imagenUrl = '',
} = {}) {
  const data = {
    '@context': 'https://schema.org',
    '@type': tipo,
    name: nombre,
    description: normalizarTextoSeo(descripcion, 200),
    url: urlCanonica,
    inLanguage: idioma,
    ...(imagenUrl ? { primaryImageOfPage: imagenUrl } : {}),
  };
  return JSON.parse(JSON.stringify(data));
}
