import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularProgresoLectura } from './progreso-lectura.js';

test('calcularProgresoLectura reaches 100% when the bottom of the post enters the viewport before pagination/footer', () => {
  const finContenidoY = 2000;
  const viewportH = 800;
  assert.equal(calcularProgresoLectura({ scrollY: 0, viewportH, finContenidoY }), 0);
  assert.equal(calcularProgresoLectura({ scrollY: 600, viewportH, finContenidoY }), 50);
  assert.equal(calcularProgresoLectura({ scrollY: 1200, viewportH, finContenidoY }), 100);
  // Scrolling further into pagination, related posts, or footer stays clamped at 100%
  assert.equal(calcularProgresoLectura({ scrollY: 2100, viewportH, finContenidoY }), 100);
});

test('calcularProgresoLectura handles short posts that fit inside one viewport', () => {
  assert.equal(calcularProgresoLectura({ scrollY: 0, viewportH: 900, finContenidoY: 700 }), 0);
  assert.equal(calcularProgresoLectura({ scrollY: 40, viewportH: 900, finContenidoY: 700 }), 100);
});
