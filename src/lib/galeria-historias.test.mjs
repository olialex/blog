import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolverExtra,
  extraerExtrasUnicos,
  construirItemVisor,
  extraerEtiquetasAlbum,
  agruparFotosAlbum,
  previsualizacionAlbum,
  etiquetaBotonFiltro,
  extraerRutasGaleriaDeTexto,
} from './galeria-historias.js';

const mockHelpers = {
  fotoUrl: (album, id, tipo) => `/galeria/${album.ruta}/${id}-${tipo}.webp`,
  md: (s) => `<p>${s}</p>`,
  sinMd: (s) => s.replace(/[*#]/g, '').trim(),
  ruta: (u) => u,
};

const albumEjemplo = {
  ruta: 'modelos',
  titulo: 'Modelos',
  portadaId: 'splash-1',
  fotos: [
    {
      id: 'splash-1',
      titulo: 'Personaje Uno',
      subtitulo: 'Splash Art · Personaje',
      resumen: 'Resumen breve en el visor.',
      historiaTitulo: 'Crónica del personaje',
      historiaSubtitulo: 'Luz y silueta',
      fecha: '2026-11-07',
      descripcion: 'Primer párrafo de la historia.',
      etiquetas: ['personaje', 'Color'],
      extras: [
        { imagen: 'sheet-1', etiqueta: 'Model Sheet', titulo: 'Vistas ortogonales' },
        { imagen: 'splash-1', etiqueta: 'Duplicado', titulo: 'No debe incluirse' },
        { imagen: 'sheet-oculta', etiqueta: 'Boceto', titulo: 'Solo en ficha' },
      ],
      w: 800,
      h: 1000,
      c: '#222228',
    },
    {
      id: 'sheet-1',
      titulo: 'Hoja de modelo',
      fecha: '2026-11-06',
      descripcion: '',
      etiquetas: ['color'],
      w: 1200,
      h: 900,
      c: '#333338',
    },
    {
      id: 'sheet-oculta',
      titulo: 'Boceto interno',
      soloFicha: true,
      fecha: '2026-10-01',
      descripcion: '',
      w: 900,
      h: 900,
      c: '#444448',
    },
  ],
};

test('resolverExtra resolves internal album photo ids and preserves soloFicha without grid jump', () => {
  const res = resolverExtra(
    { imagen: 'sheet-1', etiqueta: 'Model Sheet', titulo: 'Hoja técnica' },
    albumEjemplo,
    mockHelpers,
  );
  assert.equal(res.fotoId, 'sheet-1');
  assert.equal(res.soloFicha, false);
  assert.equal(res.src, '/galeria/modelos/sheet-1-g.webp');
  assert.equal(res.thumb, '/galeria/modelos/sheet-1-m.webp');

  const oculta = resolverExtra(
    { imagen: 'sheet-oculta', etiqueta: 'Boceto', titulo: 'Solo ficha' },
    albumEjemplo,
    mockHelpers,
  );
  assert.equal(oculta.fotoId, null);
  assert.equal(oculta.soloFicha, true);
  assert.equal(oculta.src, '/galeria/modelos/sheet-oculta-g.webp');
});

test('extraerExtrasUnicos deduplicates and excludes self id', () => {
  const extras = extraerExtrasUnicos(albumEjemplo.fotos[0].extras, albumEjemplo, mockHelpers, ['splash-1']);
  assert.equal(extras.length, 2);
  assert.equal(extras[0].id, 'sheet-1');
  assert.equal(extras[1].id, 'sheet-oculta');
});

test('construirItemVisor prepares lightbox story fields, html, and model sheets', () => {
  const item = construirItemVisor(albumEjemplo.fotos[0], albumEjemplo, mockHelpers);
  assert.equal(item.tieneHistoria, true);
  assert.equal(item.ht, 'Crónica del personaje');
  assert.equal(item.hs, 'Luz y silueta');
  assert.equal(item.sub, 'Splash Art · Personaje');
  assert.equal(item.d, '<p>Primer párrafo de la historia.</p>');
  assert.equal(item.extras.length, 2);

  const simple = construirItemVisor(albumEjemplo.fotos[1], albumEjemplo, mockHelpers);
  assert.equal(simple.tieneHistoria, false);
  assert.equal(simple.extras.length, 0);
});

test('extraerEtiquetasAlbum deduplicates case-insensitively', () => {
  const tags = extraerEtiquetasAlbum(albumEjemplo.fotos);
  assert.deepEqual(tags, ['personaje', 'Color']);
});

test('agruparFotosAlbum keeps short albums flat and groups large multi-month albums', () => {
  const corto = agruparFotosAlbum(albumEjemplo.fotos.slice(0, 2), 16);
  assert.equal(corto.length, 1);
  assert.equal(corto[0].titulo, '');
  assert.equal(corto[0].items.length, 2);

  const muchas = Array.from({ length: 18 }, (_, i) => ({
    id: `f-${i}`,
    fecha: i < 9 ? '2026-11-10' : '2026-10-12',
  }));
  const largo = agruparFotosAlbum(muchas, 16);
  assert.equal(largo.length, 2);
  assert.equal(largo[0].clave, '2026-11');
  assert.equal(largo[1].clave, '2026-10');
});

test('previsualizacionAlbum skips soloFicha items when picking secondary hover thumbnail', () => {
  const prev = previsualizacionAlbum(albumEjemplo, mockHelpers.fotoUrl, () => '/galeria/modelos/splash-1-m.webp');
  assert.equal(prev.principal, '/galeria/modelos/splash-1-m.webp');
  assert.equal(prev.secundaria, '/galeria/modelos/sheet-1-m.webp');
});

test('etiquetaBotonFiltro formats default, ficha, and active tag trigger labels', () => {
  assert.equal(etiquetaBotonFiltro(''), 'Filtrar');
  assert.equal(etiquetaBotonFiltro('__ficha__'), 'Filtrar · Con ficha');
  assert.equal(etiquetaBotonFiltro('retrato', 'Retrato'), 'Filtrar · Retrato');
});

test('extraerRutasGaleriaDeTexto extracts unique album routes from embedded photo links', () => {
  const mdTxt = `
    Texto [foto](/galeria/modelos-album-de-prueba/#modelo-1)
    Otro [foto 2](/galeria/modelos-album-de-prueba/#modelo-2)
    Subálbum [sketch](/galeria/2026/bocetos/#uno)
    Solo álbum [album](/galeria/solo-album/)
  `;
  assert.deepEqual(extraerRutasGaleriaDeTexto(mdTxt), ['modelos-album-de-prueba', '2026/bocetos']);
});
