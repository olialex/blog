import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularDesplazamientoSlide,
  calcularDistanciaPaso,
  calcularOpacidadSlide,
  calcularPinch,
  decidirTransicionSlide,
  evaluarDeslizamiento,
  limitarDesplazamiento,
} from './visor-gestos.js';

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

test('calcularDistanciaPaso, calcularOpacidadSlide, calcularDesplazamientoSlide y decidirTransicionSlide garantizan física coherente', () => {
  assert.equal(calcularDistanciaPaso(800, 28), 828);
  assert.equal(calcularDistanciaPaso(100, 28), 268);
  // Fotos verticales en escritorio se deslizan juntas sin vacío negro gigante.
  assert.equal(calcularDistanciaPaso(1440, 48, 600, 600), 648);
  // En móvil mantiene paso completo de escena + separación.
  assert.equal(calcularDistanciaPaso(390, 48, 366, 366), 414);

  assert.deepEqual(calcularOpacidadSlide(0, 600), { saliente: 1, entrante: 0 });
  const medio = calcularOpacidadSlide(-300, 600);
  assert.ok(medio.saliente > 0.6 && medio.entrante > 0.8);

  // Seguimiento 1:1 dentro de rango y amortiguación en bordes.
  assert.equal(calcularDesplazamientoSlide({ dx: -120, tieneAnterior: true, tieneSiguiente: true, ancho: 800 }), -120);
  const rebote = calcularDesplazamientoSlide({ dx: 300, tieneAnterior: false, tieneSiguiente: true, ancho: 800 });
  assert.ok(rebote > 0 && rebote < 110);

  // Decisión por distancia o por flick rápido.
  assert.equal(decidirTransicionSlide({ dx: -200, velocidadX: 0, ancho: 800, tieneSiguiente: true }), 'sig');
  assert.equal(decidirTransicionSlide({ dx: -40, velocidadX: -0.7, ancho: 800, tieneSiguiente: true }), 'sig');
  assert.equal(decidirTransicionSlide({ dx: 200, velocidadX: 0, ancho: 800, tieneAnterior: true }), 'ant');
  assert.equal(decidirTransicionSlide({ dx: -200, velocidadX: -1, ancho: 800, tieneSiguiente: false }), 'cancelar');
  assert.equal(decidirTransicionSlide({ dx: -30, velocidadX: -0.1, ancho: 800, tieneSiguiente: true }), 'cancelar');
});

