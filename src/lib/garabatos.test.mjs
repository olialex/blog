import test from 'node:test';
import assert from 'node:assert/strict';
import {
  esUrlExterna,
  normalizarGarabatos,
  extraerDimensionesSvg,
  calcularAspectRatio,
} from './garabatos.js';

test('esUrlExterna detecta enlaces http y https', () => {
  assert.equal(esUrlExterna('https://photos.google.com/share/123'), true);
  assert.equal(esUrlExterna('http://ejemplo.com'), true);
  assert.equal(esUrlExterna('/galeria/album/'), false);
  assert.equal(esUrlExterna(''), false);
});

test('normalizarGarabatos prioriza fotos, mantiene compatibilidad con albumes y filtra vacios', () => {
  const desdeFotos = normalizarGarabatos({
    fotos: [
      { titulo: 'Boceto 1', subtitulo: 'Tinta', imagen: '/img/a.webp', url: 'https://instagram.com/p/1' },
      { titulo: '', subtitulo: '', imagen: '', url: '' },
      { titulo: 'Local', imagen: '/img/b.webp', url: '/articulos/' },
    ],
    albumes: [{ titulo: 'Viejo', imagen: '/img/old.webp', url: 'https://x.com' }],
  });

  assert.equal(desdeFotos.length, 2);
  assert.deepEqual(desdeFotos[0], {
    titulo: 'Boceto 1',
    subtitulo: 'Tinta',
    imagen: '/img/a.webp',
    url: 'https://instagram.com/p/1',
    externo: true,
  });
  assert.equal(desdeFotos[1].externo, false);

  const desdeLegacy = normalizarGarabatos({
    albumes: [{ titulo: 'Legacy', imagen: '/img/old.webp', url: 'https://photos.google.com/' }],
  });
  assert.equal(desdeLegacy.length, 1);
  assert.equal(desdeLegacy[0].titulo, 'Legacy');
  assert.equal(desdeLegacy[0].externo, true);

  const sinTitulos = normalizarGarabatos({
    fotos: [{ imagen: '/img/sketch.webp', url: 'https://photos.google.com/share/abc' }],
  });
  assert.equal(sinTitulos.length, 1);
  assert.deepEqual(sinTitulos[0], {
    titulo: '',
    subtitulo: '',
    imagen: '/img/sketch.webp',
    url: 'https://photos.google.com/share/abc',
    externo: true,
  });

  const conTitulo = normalizarGarabatos({
    fotos: [{ titulo: 'Prácticas de dibujo', imagen: '/img/sketch.webp', url: 'https://photos.google.com/' }],
  });
  assert.equal(conTitulo[0].titulo, 'Prácticas de dibujo');
});

test('extraerDimensionesSvg lee viewBox y width/height', () => {
  assert.deepEqual(
    extraerDimensionesSvg('<svg viewBox="0 0 600 840" xmlns="http://www.w3.org/2000/svg"></svg>'),
    { w: 600, h: 840 },
  );
  assert.deepEqual(
    extraerDimensionesSvg('<svg width="320px" height="240px"></svg>'),
    { w: 320, h: 240 },
  );
  assert.equal(extraerDimensionesSvg('<svg></svg>'), null);
});

test('calcularAspectRatio calcula proporcion valida o usa fallback', () => {
  assert.equal(calcularAspectRatio(1308, 736), 1.7772);
  assert.equal(calcularAspectRatio(400, 400), 1);
  assert.equal(calcularAspectRatio(0, 400), 1.25);
  assert.equal(calcularAspectRatio(null, undefined, 1), 1);
});
