import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarTextoSeo,
  localeOpenGraph,
  elegirImagenSeo,
  construirMetaOpenGraph,
  construirJsonLdBlogPosting,
  construirJsonLdWebSite,
  tipoMimeFavicon,
  resolverConfigFavicon,
} from './seo.js';

test('normalizarTextoSeo colapsa espacios y recorta en límite de palabra', () => {
  const largo = 'Esta es una descripción   con saltos\n\ny mucho contenido adicional que excede fácilmente los ciento sesenta caracteres permitidos para una etiqueta meta description limpia y legible.';
  const res = normalizarTextoSeo(largo, 120);
  assert.ok(res.length <= 120);
  assert.ok(res.endsWith('…'));
  assert.ok(!res.includes('  '));
});

test('localeOpenGraph convierte códigos cortos a og:locale estándar', () => {
  assert.equal(localeOpenGraph('es'), 'es_ES');
  assert.equal(localeOpenGraph('en'), 'en_US');
  assert.equal(localeOpenGraph('es-MX'), 'es_MX');
});

test('elegirImagenSeo prioriza imagen de página raster y usa fallback de contenido sobre SVG', () => {
  assert.equal(
    elegirImagenSeo({
      imagenPagina: '/comic-demo/portada.svg',
      candidatas: ['/img/avatar.webp'],
      avatarAutor: '/img/avatar.webp',
    }),
    '/img/avatar.webp',
  );
  assert.equal(
    elegirImagenSeo({
      imagenPagina: 'https://images.unsplash.com/photo.jpg',
      candidatas: ['/img/avatar.webp'],
    }),
    'https://images.unsplash.com/photo.jpg',
  );
  assert.equal(
    elegirImagenSeo({
      imagenPagina: '',
      candidatas: [],
      imagenSitio: '',
      avatarAutor: '/img/avatar.webp',
    }),
    '/img/avatar.webp',
  );
});

test('construirMetaOpenGraph genera datos de artículo y summary_large_image cuando hay imagen', () => {
  const og = construirMetaOpenGraph({
    tituloPagina: 'Mi post',
    nombreSitio: 'Mi Cuaderno',
    descripcion: 'Una descripción clara',
    urlCanonica: 'https://ejemplo.com/articulo/mi-post/',
    tipo: 'article',
    idioma: 'es',
    imagenUrl: 'https://ejemplo.com/img/portada.jpg',
    imagenAlt: 'Cuaderno abierto',
    autor: 'Oliver',
    fechaPublicacion: '2026-10-28T00:00:00.000Z',
    seccion: 'Ideas',
    etiquetas: ['escritura', 'blog'],
  });
  assert.equal(og.type, 'article');
  assert.equal(og.title, 'Mi post · Mi Cuaderno');
  assert.equal(og.twitterCard, 'summary_large_image');
  assert.equal(og.locale, 'es_ES');
  assert.equal(og.article.section, 'Ideas');
  assert.deepEqual(og.article.tags, ['escritura', 'blog']);
});

test('construirJsonLdBlogPosting omite imagen vacía y genera estructura válida', () => {
  const ld = construirJsonLdBlogPosting({
    titulo: 'Ensayo breve',
    descripcion: 'Resumen del ensayo',
    fechaPublicacion: '2026-10-28T00:00:00.000Z',
    autorNombre: 'Oliver',
    nombreSitio: 'Mi Cuaderno',
    urlCanonica: 'https://ejemplo.com/articulo/ensayo/',
    imagenUrl: 'https://ejemplo.com/img/ensayo.jpg',
    seccion: 'Ideas',
    etiquetas: ['notas'],
    palabras: 420,
  });
  assert.equal(ld['@type'], 'BlogPosting');
  assert.deepEqual(ld.image, ['https://ejemplo.com/img/ensayo.jpg']);
  assert.equal(ld.wordCount, 420);
  assert.equal(ld.articleSection, 'Ideas');
});

test('construirJsonLdWebSite incluye SearchAction cuando hay URL de búsqueda', () => {
  const ld = construirJsonLdWebSite({
    nombreSitio: 'Mi Cuaderno',
    descripcion: 'Blog personal',
    urlSitio: 'https://ejemplo.com/',
    autorNombre: 'Oliver',
    urlBusqueda: 'https://ejemplo.com/articulos/',
  });
  assert.equal(ld['@type'], 'WebSite');
  assert.equal(ld.potentialAction['@type'], 'SearchAction');
  assert.match(ld.potentialAction.target, /\?q=\{search_term_string\}/);
});

test('tipoMimeFavicon y resolverConfigFavicon detectan tipos y fallback', () => {
  assert.equal(tipoMimeFavicon('/favicon.svg'), 'image/svg+xml');
  assert.equal(tipoMimeFavicon('/img/logo.webp?v=2'), 'image/webp');
  assert.equal(tipoMimeFavicon('/icon.png'), 'image/png');
  assert.equal(tipoMimeFavicon('/favicon.ico'), 'image/x-icon');
  assert.deepEqual(resolverConfigFavicon(''), { rutaOriginal: '/favicon.svg', esSvg: true, esExterna: false });
  assert.deepEqual(resolverConfigFavicon('/img/avatar.webp'), {
    rutaOriginal: '/img/avatar.webp',
    esSvg: false,
    esExterna: false,
  });
});
