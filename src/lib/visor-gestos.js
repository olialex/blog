// Funciones puras para matemáticas de gestos en visores de fotos (pinch, paneo y swipe).

export function limitarDesplazamiento({ tx = 0, ty = 0, imgW = 0, imgH = 0, escenaW = 0, escenaH = 0, escala = 1, margen = 0 } = {}) {
  if (escala <= 1.001) return { tx: 0, ty: 0 };
  const maxX = Math.max(0, (imgW * escala - escenaW) / 2 + margen);
  const maxY = Math.max(0, (imgH * escala - escenaH) / 2 + margen);
  return {
    tx: Math.min(maxX, Math.max(-maxX, tx)),
    ty: Math.min(maxY, Math.max(-maxY, ty)),
  };
}

export function calcularPinch({ distActual, distAnterior, escalaActual, min = 1, max = 4, cx = 0, cy = 0, tx = 0, ty = 0 }) {
  if (!distAnterior || !distActual || distAnterior <= 0) {
    return { escala: escalaActual, tx, ty };
  }
  const nueva = Math.min(max, Math.max(min, escalaActual * (distActual / distAnterior)));
  if (nueva <= min + 0.001) {
    return { escala: min, tx: 0, ty: 0 };
  }
  const k = nueva / escalaActual;
  return {
    escala: nueva,
    tx: cx - (cx - tx) * k,
    ty: cy - (cy - ty) * k,
  };
}

export function evaluarDeslizamiento({ dx = 0, dy = 0, escala = 1, permitirHistoria = false, umbralHorizontal = 55, umbralVertical = 55 } = {}) {
  if (escala > 1.01) return null;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (permitirHistoria && dy < -umbralVertical && absY > absX * 1.35) {
    return 'historia';
  }
  if (absX > umbralHorizontal && absX > absY * 1.25) {
    return dx < 0 ? 'sig' : 'ant';
  }
  return null;
}
