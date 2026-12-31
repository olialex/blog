import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claveModuloPorUrl,
  filtrarEnlacesActivos,
  filtrarRutasModulosActivos,
  moduloActivo,
  paginasNavegacionAgrupadas,
  rutaBloqueadaEnSitemap,
  urlPermitida,
} from './modulos.js';

const cfgEjemplo = {
  base: '',
  galeria: { activo: false, urlBase: '/galeria' },
  garabatos: { activo: true },
  youtube: { activo: false },
  webcomics: { activo: true },
  tableros: { activo: true },
  newsletter: { activo: false },
};

test('moduloActivo respeta banderas booleanas y asume activo cuando falta la clave', () => {
  assert.equal(moduloActivo(cfgEjemplo, 'galeria'), false);
  assert.equal(moduloActivo(cfgEjemplo, 'youtube'), false);
  assert.equal(moduloActivo(cfgEjemplo, 'webcomics'), true);
  assert.equal(moduloActivo(cfgEjemplo, 'tableros'), true);
  assert.equal(moduloActivo({}, 'galeria'), true);
});

test('claveModuloPorUrl identifica rutas internas y prefijos anidados', () => {
  assert.equal(claveModuloPorUrl('/galeria/album-1/', cfgEjemplo), 'galeria');
  assert.equal(claveModuloPorUrl('/videos/', cfgEjemplo), 'youtube');
  assert.equal(claveModuloPorUrl('/tableros/mapa/', cfgEjemplo), 'tableros');
  assert.equal(claveModuloPorUrl('/#newsletter', cfgEjemplo), 'newsletter');
  assert.equal(claveModuloPorUrl('/articulos/', cfgEjemplo), null);
  assert.equal(claveModuloPorUrl('https://youtube.com/', cfgEjemplo), null);
});

test('filtrarEnlacesActivos y rutaBloqueadaEnSitemap excluyen secciones apagadas', () => {
  const menu = [
    { texto: 'Inicio', url: '/' },
    { texto: 'Artículos', url: '/articulos/' },
    { texto: 'Mis Dibujos', url: '/galeria/' },
    { texto: 'Videos', url: '/videos/' },
    { texto: 'Tableros', url: '/tableros/' },
    { texto: 'Sobre mí', url: '/sobre-mi/' },
  ];
  const filtrado = filtrarEnlacesActivos(menu, cfgEjemplo);
  assert.deepEqual(filtrado.map((x) => x.texto), ['Inicio', 'Artículos', 'Tableros', 'Sobre mí']);
  assert.equal(urlPermitida('/galeria/mi-album/', cfgEjemplo), false);
  assert.equal(urlPermitida('/videos/', cfgEjemplo), false);
  assert.equal(rutaBloqueadaEnSitemap('https://blog.test/videos/', cfgEjemplo), true);
  assert.equal(rutaBloqueadaEnSitemap('https://blog.test/tableros/demo/', cfgEjemplo), false);
});

test('paginasNavegacionAgrupadas compacta barras largas manteniendo Inicio, Artículos y Sobre mí', () => {
  const menu = [
    { texto: 'Inicio', url: '/' },
    { texto: 'Artículos', url: '/articulos/' },
    { texto: 'Webcomics', url: '/webcomics/' },
    { texto: 'Mis Dibujos', url: '/galeria/' },
    { texto: 'Mis garabatos', url: '/garabatos/' },
    { texto: 'Tableros', url: '/tableros/' },
    { texto: 'Sobre mí', url: '/sobre-mi/' },
  ];
  const res = paginasNavegacionAgrupadas(menu, { webcomics: { activo: true }, galeria: { activo: true }, garabatos: { activo: true }, tableros: { activo: true } }, 5);
  assert.deepEqual(res.principales.map((x) => x.texto), ['Inicio', 'Artículos', 'Webcomics', 'Sobre mí']);
  assert.deepEqual(res.agrupados.map((x) => x.texto), ['Mis Dibujos', 'Mis garabatos', 'Tableros']);
});

test('filtrarRutasModulosActivos omite módulos apagados y newsletter', () => {
  const activos = filtrarRutasModulosActivos(cfgEjemplo);
  assert.deepEqual(activos.map((m) => m.clave), ['webcomics', 'garabatos', 'tableros']);
});
