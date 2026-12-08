import test from 'node:test';
import assert from 'node:assert/strict';
import { alturaBasePorCantidad, calcularFilasGaleria } from './galeria-layout.js';

test('alturaBasePorCantidad reduce la altura objetivo al aumentar el número de fotos', () => {
  const pocos = alturaBasePorCantidad(4, 440, 900);
  const medios = alturaBasePorCantidad(9, 440, 900);
  const muchos = alturaBasePorCantidad(20, 440, 900);
  assert.ok(pocos.target > medios.target);
  assert.ok(medios.target > muchos.target);
  assert.ok(pocos.maxH <= 490);
});

test('calcularFilasGaleria mantiene tamaño fijo acotado cuando hay cantidad mínima (1 o 2 fotos)', () => {
  const unaFoto = calcularFilasGaleria({
    ars: [0.67],
    anchoContenedor: 1060,
    gap: 6,
    altoConfig: 440,
    altoViewport: 900,
  });
  assert.equal(unaFoto.activo, true);
  assert.equal(unaFoto.filas.length, 1);
  assert.equal(unaFoto.filas[0].justificada, false);
  assert.ok(unaFoto.filas[0].alto <= 340);

  const dosFotos = calcularFilasGaleria({
    ars: [0.67, 0.75],
    anchoContenedor: 1280,
    gap: 6,
    altoConfig: 440,
    altoViewport: 900,
  });
  assert.equal(dosFotos.filas[0].justificada, false);
  assert.ok(dosFotos.filas[0].alto <= 350);
});

test('calcularFilasGaleria llena el ancho completo con altura dinámica para 5 retratos en 1280px', () => {
  const res = calcularFilasGaleria({
    ars: [0.67, 0.69, 0.67, 0.45, 0.76],
    anchoContenedor: 1280,
    gap: 6,
    altoConfig: 440,
    altoViewport: 900,
  });
  assert.equal(res.activo, true);
  assert.equal(res.filas.length, 1);
  assert.equal(res.filas[0].justificada, true);
  assert.ok(res.filas[0].alto > 340 && res.filas[0].alto <= 430);
});

test('calcularFilasGaleria reparte múltiples filas balanceadas ocupando el 100% del ancho', () => {
  const res = calcularFilasGaleria({
    ars: [0.7, 0.72, 1.33, 0.68, 0.75, 1.4, 0.8, 0.67, 1.25, 0.7],
    anchoContenedor: 1280,
    gap: 6,
    altoConfig: 440,
    altoViewport: 900,
  });
  assert.equal(res.activo, true);
  assert.ok(res.filas.length >= 2);
  for (const fila of res.filas) {
    assert.equal(fila.justificada, true);
    assert.ok(fila.alto <= 365);
  }
});

test('calcularFilasGaleria se desactiva en móvil (<= 560px)', () => {
  const movil = calcularFilasGaleria({ ars: [0.67, 0.75, 0.8], anchoContenedor: 390 });
  assert.equal(movil.activo, false);
  assert.equal(movil.filas.length, 0);
});
