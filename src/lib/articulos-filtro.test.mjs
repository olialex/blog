import test from 'node:test';
import assert from 'node:assert/strict';
import { esComic, filtrarSoloArticulos, seleccionarArticulosInicio } from './articulos-filtro.js';

const mockPosts = [
  { slug: 'art-1', data: { titulo: 'Artículo 1', destacado: true, tipo: 'articulo' } },
  {
    slug: 'cap-1',
    data: {
      titulo: 'Capítulo 1',
      tipo: 'webcomic',
      destacado: true,
      comic: { serie: 'Cuaderno', capitulo: 1, paginas: ['/p1.webp'] },
    },
  },
  { slug: 'art-2', data: { titulo: 'Artículo 2', destacado: false } },
  {
    slug: 'cap-2',
    data: {
      titulo: 'Capítulo 2',
      tipo: 'webcomic',
      comic: { serie: 'Cuaderno', capitulo: 2, paginas: ['/p2.webp'] },
    },
  },
  { slug: 'art-3', data: { titulo: 'Artículo 3', destacado: false } },
];

test('esComic detects webcomics with pages and ignores regular articles', () => {
  assert.equal(esComic(mockPosts[0]), false);
  assert.equal(esComic(mockPosts[1]), true);
});

test('filtrarSoloArticulos excludes all webcomics from article lists', () => {
  const res = filtrarSoloArticulos(mockPosts);
  assert.deepEqual(
    res.map((p) => p.slug),
    ['art-1', 'art-2', 'art-3'],
  );
});

test('seleccionarArticulosInicio excludes webcomics and preserves featured posts in ultimos when destacados section is off', () => {
  const sinDest = seleccionarArticulosInicio(mockPosts, {
    mostrarDestacado: false,
    cantidadDestacados: 2,
    cantidadUltimos: 6,
  });
  assert.equal(sinDest.destacados.length, 0);
  assert.deepEqual(
    sinDest.ultimos.map((p) => p.slug),
    ['art-1', 'art-2', 'art-3'],
  );

  const conDest = seleccionarArticulosInicio(mockPosts, {
    mostrarDestacado: true,
    cantidadDestacados: 1,
    cantidadUltimos: 6,
  });
  assert.deepEqual(
    conDest.destacados.map((p) => p.slug),
    ['art-1'],
  );
  assert.deepEqual(
    conDest.ultimos.map((p) => p.slug),
    ['art-2', 'art-3'],
  );
});
