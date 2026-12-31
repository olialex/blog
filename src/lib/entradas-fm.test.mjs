import test from 'node:test';
import assert from 'node:assert/strict';
import {
  leerFrontmatter,
  estadoDesdeFrontmatter,
  actualizarFrontmatterBanderas,
} from '../../panel/entradas.mjs';

test('leerFrontmatter extrae campos y respeta comillas y comentarios', () => {
  const md = `---\ntitulo: 'Hola: mundo'\nfecha: 2026-10-01\ntipo: webcomic # comentario\nborrador: true\n---\n\nCuerpo del texto.\n`;
  const fm = leerFrontmatter(md);
  assert.equal(fm.titulo, 'Hola: mundo');
  assert.equal(fm.fecha, '2026-10-01');
  assert.equal(fm.tipo, 'webcomic');
  assert.equal(fm.borrador, 'true');
  assert.equal(estadoDesdeFrontmatter(fm), 'borrador');
});

test('actualizarFrontmatterBanderas agrega banderas sin tocar el cuerpo ni otros campos', () => {
  const md = `---\ntitulo: 'Mi nota'\nfecha: 2026-11-02\ncategoria: notas\n---\n\n# Título\n\nTexto con **negritas** y [enlace](https://ejemplo.com).\n`;
  const res = actualizarFrontmatterBanderas(md, { noListado: true, destacado: true });
  assert.match(res, /^---\ntitulo: 'Mi nota'\nfecha: 2026-11-02\ncategoria: notas\nnoListado: true\ndestacado: true\n---\n/);
  assert.ok(res.endsWith('\n# Título\n\nTexto con **negritas** y [enlace](https://ejemplo.com).\n'));
  const fm = leerFrontmatter(res);
  assert.equal(estadoDesdeFrontmatter(fm), 'noListado');
  assert.equal(fm.destacado, 'true');
});

test('actualizarFrontmatterBanderas reemplaza valores existentes y conserva CRLF', () => {
  const md = '---\r\ntitulo: "Prueba"\r\nborrador: true\r\nnoListado: false\r\n---\r\n\r\nContenido\r\n';
  const res = actualizarFrontmatterBanderas(md, { borrador: false, noListado: true });
  assert.ok(res.includes('borrador: false\r\n'));
  assert.ok(res.includes('noListado: true\r\n'));
  assert.ok(res.endsWith('\r\n\r\nContenido\r\n'));
  assert.equal(estadoDesdeFrontmatter(leerFrontmatter(res)), 'noListado');
});

test('actualizarFrontmatterBanderas falla con archivos sin frontmatter', () => {
  assert.throws(() => actualizarFrontmatterBanderas('# Sin cabecera\n', { borrador: true }));
});
