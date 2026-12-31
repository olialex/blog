import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolverItemFoto,
  itemTieneFicha,
  urlCompartirItem,
} from './visor-universal.js';

test('resolverItemFoto resolves referenced album photo inside article with full story metadata', () => {
  const mapaAlbumes = {
    'modelos-album-de-prueba': {
      titulo: 'Modelos Album de Prueba',
      url: '/galeria/modelos-album-de-prueba/',
      fotos: [
        {
          id: 'modelo-1',
          t: 'modelo 1',
          sub: 'SPLASH PRINCIPAL',
          resumen: 'Encuadre cerrado',
          d: '<p>Historia completa</p>',
          tieneHistoria: true,
          extras: [{ id: 'extra-1', src: '/extra.webp' }],
          w: 1200,
          h: 1600,
          m: '/m1-m.webp',
          g: '/m1-g.webp',
          c: '#121318',
        },
      ],
    },
  };

  const item = resolverItemFoto({
    galAlbum: 'modelos-album-de-prueba',
    galFoto: 'modelo-1',
    idx: 1,
    mapaAlbumes,
  });

  assert.equal(item.id, 'modelo-1');
  assert.equal(item.esGaleria, true);
  assert.equal(item.albumTitulo, 'Modelos Album de Prueba');
  assert.equal(item.albumUrl, '/galeria/modelos-album-de-prueba/');
  assert.equal(item.tieneHistoria, true);
  assert.equal(item.extras.length, 1);
  assert.equal(item.dimAuto, false);
  assert.equal(itemTieneFicha(item), true);
});

test('resolverItemFoto creates clean metadata for plain article photos without story drawer', () => {
  const item = resolverItemFoto({
    src: '/img/foto.webp',
    alt: 'Mi foto',
    caption: 'Pie de foto distinto',
    width: 0,
    height: 0,
    idx: 2,
  });

  assert.equal(item.id, 'art-2');
  assert.equal(item.esGaleria, false);
  assert.equal(item.t, 'Mi foto');
  assert.equal(item.resumen, 'Pie de foto distinto');
  assert.equal(item.albumUrl, '');
  assert.equal(item.dimAuto, true);
  assert.equal(itemTieneFicha(item), false);
});

test('urlCompartirItem uses album anchor for referenced gallery items and article url for plain images', () => {
  const origin = 'https://ejemplo.com';
  const pathname = '/articulo/mi-post/';

  assert.equal(
    urlCompartirItem({
      item: { id: 'modelo-1', albumUrl: '/galeria/modelos/', esGaleria: true },
      origin,
      pathname,
    }),
    'https://ejemplo.com/galeria/modelos/#modelo-1',
  );

  assert.equal(
    urlCompartirItem({
      item: { id: 'art-0', albumUrl: '', esGaleria: false },
      origin,
      pathname,
    }),
    'https://ejemplo.com/articulo/mi-post/',
  );
});
