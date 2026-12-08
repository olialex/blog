// Utilidades puras para calcular filas justificadas y tamaños dinámicos en escritorio
// para las cuadrículas de fotos (.filas) en álbumes de galería y garabatos.

export function alturaBasePorCantidad(cantidad = 0, altoConfig = 440, altoViewport = 900) {
  const n = Math.max(0, Number(cantidad) || 0);
  const vh = Math.max(480, Number(altoViewport) || 900);
  const techoPantalla = Math.max(240, Math.round(vh * 0.58));
  const ref = Math.max(260, Number(altoConfig) || 440);
  const factorRef = Math.min(1.2, Math.max(0.75, ref / 440));

  let target;
  let minH;
  let maxH;

  if (n <= 2) {
    // Cantidad mínima (1 o 2 fotos): tamaño fijo cómodo para no desbordar ni verse gigante
    target = Math.round(320 * factorRef);
    minH = 180;
    maxH = Math.min(350, Math.round(vh * 0.46));
  } else if (n <= 4) {
    target = Math.round(370 * factorRef);
    minH = 200;
    maxH = Math.min(480, techoPantalla);
  } else if (n <= 6) {
    target = Math.round(335 * factorRef);
    minH = 190;
    maxH = Math.min(430, Math.round(vh * 0.54));
  } else if (n <= 10) {
    target = Math.round(275 * factorRef);
    minH = 175;
    maxH = Math.min(365, Math.round(vh * 0.48));
  } else if (n <= 16) {
    target = Math.round(230 * factorRef);
    minH = 160;
    maxH = Math.min(320, Math.round(vh * 0.44));
  } else {
    target = Math.round(195 * factorRef);
    minH = 145;
    maxH = Math.min(280, Math.round(vh * 0.4));
  }

  target = Math.min(Math.max(target, minH), maxH);
  return { target, minH, maxH };
}

/**
 * Calcula la distribución óptima de filas para un conjunto de aspect ratios `ars`
 * dentro de un contenedor de ancho `anchoContenedor` (en px).
 * Devuelve:
 * - { activo: false } si el contenedor es estrecho (móvil <= 560px) o está vacío
 * - { activo: true, filas: Array<{ indices, justificada, alto, sumAr, gapsPx }> }
 */
export function calcularFilasGaleria({
  ars = [],
  anchoContenedor = 1060,
  gap = 6,
  altoConfig = 440,
  altoViewport = 900,
} = {}) {
  const n = Array.isArray(ars) ? ars.length : 0;
  const W = Number(anchoContenedor) || 0;
  if (n === 0 || W <= 560) return { activo: false, filas: [] };

  const limpias = ars.map((v) => {
    const num = Number(v);
    return Number.isFinite(num) && num > 0 ? Math.min(4, Math.max(0.25, num)) : 1;
  });

  const { target, minH, maxH } = alturaBasePorCantidad(n, altoConfig, altoViewport);

  // Cantidad mínima (1 o 2 fotos): tamaño fijo contenido salvo que ya superen el ancho al tamaño fijo
  if (n <= 2) {
    const sumAr = limpias.reduce((acc, a) => acc + a, 0);
    const gapsPx = Math.max(0, n - 1) * gap;
    const anchoNatural = sumAr * target + gapsPx;
    if (anchoNatural >= W * 0.94) {
      const altoAjustado = (W - gapsPx) / sumAr;
      if (altoAjustado >= minH && altoAjustado <= maxH) {
        return {
          activo: true,
          filas: [{
            indices: limpias.map((_, i) => i),
            justificada: true,
            alto: altoAjustado,
            sumAr,
            gapsPx,
          }],
        };
      }
    }
    return {
      activo: true,
      filas: [{
        indices: limpias.map((_, i) => i),
        justificada: false,
        alto: target,
        sumAr,
        gapsPx,
      }],
    };
  }

  // Prefijos de aspect ratio para calcular suma en O(1)
  const pref = new Array(n + 1).fill(0);
  for (let i = 0; i < n; i++) pref[i + 1] = pref[i] + limpias[i];

  const metricas = (i, j) => {
    const k = j - i;
    const sumAr = pref[j] - pref[i];
    const gapsPx = Math.max(0, k - 1) * gap;
    const disponible = Math.max(120, W - gapsPx);
    const alto = disponible / sumAr;
    return { k, sumAr, gapsPx, alto };
  };

  // DP para particionar [0..n] minimizando desviación respecto a targetH y evitando filas huérfanas
  const costo = new Array(n + 1).fill(Infinity);
  const siguiente = new Array(n + 1).fill(n);
  const justif = new Array(n + 1).fill(true);
  costo[n] = 0;

  for (let i = n - 1; i >= 0; i--) {
    for (let j = i + 1; j <= n; j++) {
      const { alto } = metricas(i, j);
      const esUltima = j === n;

      if (esUltima) {
        if (alto >= minH * 0.85 && alto <= maxH) {
          const penal = (alto - target) ** 2;
          if (penal < costo[i]) {
            costo[i] = penal;
            siguiente[i] = j;
            justif[i] = true;
          }
        } else if (alto > maxH) {
          // Última fila parcial con muy pocas fotos: mantener tamaño fijo target en lugar de estirar de más
          const total = 18000 + costo[j];
          if (total < costo[i]) {
            costo[i] = total;
            siguiente[i] = j;
            justif[i] = false;
          }
        }
        continue;
      }

      if (alto < minH * 0.8 || alto > maxH) continue;
      const penal = (alto - target) ** 2 + costo[j];
      if (penal < costo[i]) {
        costo[i] = penal;
        siguiente[i] = j;
        justif[i] = true;
      }
    }

    // Respaldo garantizado si alguna foto extrema no encontró partición dentro de [minH, maxH]
    if (!Number.isFinite(costo[i])) {
      let mejorJ = i + 1;
      let mejorPenal = Infinity;
      let mejorJustif = true;
      for (let j = i + 1; j <= n; j++) {
        const { alto } = metricas(i, j);
        const esUltima = j === n;
        const puedeJustificar = alto <= maxH * 1.15;
        const penalBase = puedeJustificar ? (alto - target) ** 2 : 25000 + (alto - target) ** 2;
        const total = penalBase + (esUltima ? 0 : costo[j]);
        if (total < mejorPenal) {
          mejorPenal = total;
          mejorJ = j;
          mejorJustif = !esUltima || alto <= maxH;
        }
      }
      costo[i] = mejorPenal;
      siguiente[i] = mejorJ;
      justif[i] = mejorJustif;
    }
  }

  const filas = [];
  let cursor = 0;
  while (cursor < n) {
    const fin = siguiente[cursor];
    const { sumAr, gapsPx, alto } = metricas(cursor, fin);
    const esJust = justif[cursor];
    const indices = [];
    for (let p = cursor; p < fin; p++) indices.push(p);
    filas.push({
      indices,
      justificada: esJust,
      alto: esJust ? alto : Math.min(target, maxH),
      sumAr,
      gapsPx,
    });
    cursor = fin;
  }

  return { activo: true, filas };
}
