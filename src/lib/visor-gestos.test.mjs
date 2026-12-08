import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularPinch, evaluarDeslizamiento, limitarDesplazamiento } from './visor-gestos.js';

test('calcularPinch hace zoom respecto al centro del gesto y respeta limites', () => {
  const res = calcularPinch({
    distActual: 200,
    distAnterior: 100,
    escalaActual: 1,
    min: 1,
    max: 4,
    cx: 40,
    cy: -20,
    tx: 0,
    ty: 0,
  });
  assert.equal(res.escala, 2);
  assert.equal(res.tx, -40);
  assert.equal(res.ty, 20);

  const clamped = calcularPinch({
    distActual: 50,
    distAnterior: 200,
    escalaActual: 1.5,
    min: 1,
    max: 4,
    cx: 30,
    cy: 30,
    tx: 10,
    ty: 10,
  });
  assert.equal(clamped.escala, 1);
  assert.equal(clamped.tx, 0);
  assert.equal(clamped.ty, 0);
});

test('evaluarDeslizamiento detecta slide horizontal y apertura de ficha solo sin zoom', () => {
  assert.equal(evaluarDeslizamiento({ dx: -80, dy: 10, escala: 1 }), 'sig');
  assert.equal(evaluarDeslizamiento({ dx: 80, dy: -12, escala: 1 }), 'ant');
  assert.equal(evaluarDeslizamiento({ dx: 4, dy: -85, escala: 1, permitirHistoria: true }), 'historia');
  assert.equal(evaluarDeslizamiento({ dx: -90, dy: 5, escala: 2 }), null);
  assert.equal(evaluarDeslizamiento({ dx: -30, dy: 10, escala: 1 }), null);
});

test('limitarDesplazamiento centra en escala 1 y acota cuando hay zoom', () => {
  assert.deepEqual(limitarDesplazamiento({ tx: 50, ty: -40, imgW: 500, imgH: 400, escenaW: 800, escenaH: 600, escala: 1 }), {
    tx: 0,
    ty: 0,
  });
  const conZoom = limitarDesplazamiento({
    tx: 500,
    ty: -500,
    imgW: 600,
    imgH: 400,
    escenaW: 800,
    escenaH: 600,
    escala: 2,
    margen: 40,
  });
  assert.deepEqual(conZoom, { tx: 240, ty: -140 });
});
