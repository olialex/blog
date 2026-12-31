import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claseRejillaWebcomics,
  construirSlidesCatalogo,
  etiquetaConteoCapitulos,
  etiquetaModoLectura,
  etiquetaUltimoCapitulo,
  extraerVistaPaginas,
  normalizarModoFiltro,
  resumenSerie,
  resumenUltimoCapitulo,
} from './webcomics-vista.js';

test('etiquetaConteoCapitulos formats singular and plural labels', () => {
  const t = { capitulo: 'Capítulo', capitulos: 'capítulos' };
  assert.equal(etiquetaConteoCapitulos(1, t), '1 capítulo');
  assert.equal(etiquetaConteoCapitulos(3, t), '3 capítulos');
});

test('etiquetaModoLectura formats vertical, paginado, and manga RTL', () => {
  assert.equal(etiquetaModoLectura({ modo: 'vertical', direccion: 'ltr' }), 'Vertical');
  assert.equal(etiquetaModoLectura({ modo: 'paginado', direccion: 'ltr' }), 'Paginado');
  assert.equal(etiquetaModoLectura({ modo: 'paginado', direccion: 'rtl' }), 'Paginado · Manga');
});

test('normalizarModoFiltro returns vertical or paginado', () => {
  assert.equal(normalizarModoFiltro({ modo: 'paginado' }), 'paginado');
  assert.equal(normalizarModoFiltro({ modo: 'vertical' }), 'vertical');
  assert.equal(normalizarModoFiltro({}), 'vertical');
});

test('extraerVistaPaginas handles string and object pages with limit', () => {
  const post = {
    data: {
      comic: {
        paginas: [
          '/p1.svg',
          { imagen: '/p2.svg', alt: 'Alt' },
          '',
          '/p3.svg',
          '/p4.svg',
        ],
      },
    },
  };
  assert.deepEqual(extraerVistaPaginas(post, 3), ['/p1.svg', '/p2.svg', '/p3.svg']);
  assert.deepEqual(extraerVistaPaginas({}, 2), []);
});

test('etiquetaUltimoCapitulo prefers chapter number and falls back to title', () => {
  assert.equal(etiquetaUltimoCapitulo({ data: { titulo: 'Fin', comic: { capitulo: 4 } } }, { capAbrev: 'Cap.' }), 'Cap. 4');
  assert.equal(etiquetaUltimoCapitulo({ data: { titulo: 'One-shot', comic: {} } }, { capAbrev: 'Cap.' }), 'One-shot');
});

test('resumenSerie joins clean unboxed metadata with dot separators', () => {
  const serie = { capitulos: [{}, {}] };
  assert.equal(
    resumenSerie(serie, '02 nov 2026', { capitulo: 'Capítulo', capitulos: 'capítulos' }),
    'Webcomic · 2 capítulos · 02 nov 2026',
  );
});

test('resumenUltimoCapitulo combines chapter number and title cleanly', () => {
  assert.equal(
    resumenUltimoCapitulo({ data: { titulo: 'La segunda página', comic: { capitulo: 2 } } }, { capAbrev: 'Cap.' }),
    'Cap. 2 · La segunda página',
  );
  assert.equal(
    resumenUltimoCapitulo({ data: { titulo: 'Especial', comic: {} } }, { capAbrev: 'Cap.' }),
    'Especial',
  );
});

test('claseRejillaWebcomics balances homepage grid by series count', () => {
  assert.equal(claseRejillaWebcomics(1), 'una-sola');
  assert.equal(claseRejillaWebcomics(2), 'dos-series');
  assert.equal(claseRejillaWebcomics(3), '');
});

test('construirSlidesCatalogo expands single series into series + chapters and keeps multi-series concise', () => {
  const unica = [
    {
      slug: 'demo',
      capitulos: [{ slug: 'cap-1' }, { slug: 'cap-2' }],
    },
  ];
  const slidesUnica = construirSlidesCatalogo(unica);
  assert.equal(slidesUnica.length, 3);
  assert.equal(slidesUnica[0].tipo, 'serie');
  assert.equal(slidesUnica[1].tipo, 'capitulo');
  assert.equal(slidesUnica[1].capituloSlug, 'cap-1');
  assert.equal(slidesUnica[2].capituloSlug, 'cap-2');

  const varias = [
    { slug: 's1', capitulos: [{ slug: 'a' }] },
    { slug: 's2', capitulos: [{ slug: 'b' }] },
  ];
  const slidesVarias = construirSlidesCatalogo(varias);
  assert.equal(slidesVarias.length, 2);
  assert.ok(slidesVarias.every((s) => s.tipo === 'serie'));
});
