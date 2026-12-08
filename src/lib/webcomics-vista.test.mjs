import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claseRejillaWebcomics,
  etiquetaConteoCapitulos,
  etiquetaModoLectura,
  etiquetaUltimoCapitulo,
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

