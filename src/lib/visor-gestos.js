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

export function calcularDistanciaPaso(ancho = 0, separacion = 36, wActual = 0, wVecina = 0) {
  const escenaW = Math.max(240, Number(ancho) || 0);
  const gap = Math.max(0, Number(separacion) || 0);
  const a = Number(wActual) || 0;
  const b = Number(wVecina) || 0;
  // En móvil (o con fotos anchas) el paso es ancho de escena + separación.
  // En escritorio con fotos verticales, usa el ancho real de ambas fotos + respiro
  // para que se muevan lado a lado sin dejar un enorme vacío negro entre ellas.
  if (a > 0 && b > 0) {
    const pasoFotos = Math.round((a + b) / 2 + gap);
    if (escenaW <= 760) return Math.max(escenaW + 20, pasoFotos);
    return Math.min(escenaW + gap, Math.max(320, pasoFotos));
  }
  return Math.round(escenaW + gap);
}

export function calcularOpacidadSlide(offset = 0, paso = 1) {
  const p = Math.min(1, Math.abs(Number(offset) || 0) / Math.max(1, Number(paso) || 1));
  return {
    saliente: Number((1 - p * 0.65).toFixed(3)),
    entrante: Number(Math.min(1, p * 1.65).toFixed(3)),
  };
}

export function calcularDesplazamientoSlide({ dx = 0, tieneAnterior = true, tieneSiguiente = true, ancho = 0 } = {}) {
  const valor = Number(dx) || 0;
  if (valor === 0) return 0;
  const enBorde = (valor > 0 && !tieneAnterior) || (valor < 0 && !tieneSiguiente);
  if (!enBorde) return valor;
  // Resistencia elástica suave en la primera y última foto.
  const maxRebote = Math.min(110, Math.max(56, (Number(ancho) || 400) * 0.16));
  const abs = Math.abs(valor);
  const amortiguado = maxRebote * (1 - Math.exp(-abs / (maxRebote * 2.2)));
  return Math.sign(valor) * Number(amortiguado.toFixed(1));
}

export function decidirTransicionSlide({
  dx = 0,
  velocidadX = 0,
  ancho = 0,
  tieneAnterior = true,
  tieneSiguiente = true,
  umbralRatio = 0.2,
  umbralVelocidad = 0.45,
} = {}) {
  const dist = Number(dx) || 0;
  const vel = Number(velocidadX) || 0;
  const umbralDist = Math.max(52, Math.min(160, (Number(ancho) || 400) * umbralRatio));

  const intentaSig = dist < -umbralDist || (dist < -24 && vel < -umbralVelocidad);
  if (intentaSig && tieneSiguiente) return 'sig';

  const intentaAnt = dist > umbralDist || (dist > 24 && vel > umbralVelocidad);
  if (intentaAnt && tieneAnterior) return 'ant';

  return 'cancelar';
}

