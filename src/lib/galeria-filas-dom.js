import { calcularFilasGaleria } from './galeria-layout.js';

export function iniciarFilasDinamicas(altoConfig = 440) {
  const contenedores = [...document.querySelectorAll('.filas[data-filas-dinamicas]')];
  if (!contenedores.length) return;

  const ajustarContenedor = (cont) => {
    const fotos = [...cont.querySelectorAll(':scope > .foto')];
    const final = cont.querySelector(':scope > .filas-final');
    const visibles = fotos.filter((el) => !el.hidden);

    const limpiar = () => {
      for (const el of fotos) {
        el.style.removeProperty('flex-grow');
        el.style.removeProperty('flex-shrink');
        el.style.removeProperty('flex-basis');
        el.style.removeProperty('max-width');
      }
      if (final) final.hidden = false;
    };

    if (!visibles.length) {
      limpiar();
      return;
    }

    const ancho = cont.clientWidth;
    const estilos = getComputedStyle(cont);
    const gap = parseFloat(estilos.columnGap) || parseFloat(estilos.gap) || 6;
    const ars = visibles.map((el) => {
      const ar = parseFloat(el.style.getPropertyValue('--ar'));
      return Number.isFinite(ar) && ar > 0 ? ar : 1;
    });

    const res = calcularFilasGaleria({
      ars,
      anchoContenedor: ancho,
      gap,
      altoConfig: Number(cont.dataset.altoConfig || altoConfig) || 440,
      altoViewport: window.innerHeight,
    });

    if (!res.activo) {
      limpiar();
      return;
    }

    for (const el of fotos) {
      if (el.hidden) {
        el.style.removeProperty('flex-grow');
        el.style.removeProperty('flex-shrink');
        el.style.removeProperty('flex-basis');
        el.style.removeProperty('max-width');
      }
    }

    for (const fila of res.filas) {
      if (fila.justificada) {
        for (const idx of fila.indices) {
          const el = visibles[idx];
          const ar = ars[idx];
          const proporcion = (ar / fila.sumAr) * 0.996;
          el.style.flexGrow = (ar * 100).toFixed(3);
          el.style.flexShrink = '0';
          el.style.flexBasis = `calc((100% - ${fila.gapsPx}px) * ${proporcion.toFixed(6)})`;
          el.style.removeProperty('max-width');
        }
      } else {
        for (const idx of fila.indices) {
          const el = visibles[idx];
          const ar = ars[idx];
          const px = Math.round(ar * fila.alto);
          el.style.flexGrow = '0';
          el.style.flexShrink = '0';
          el.style.flexBasis = `${px}px`;
          el.style.maxWidth = `${px}px`;
        }
      }
    }

    if (final) {
      const ultima = res.filas[res.filas.length - 1];
      final.hidden = Boolean(ultima?.justificada);
    }
  };

  let rafId = 0;
  const programarTodos = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      for (const cont of contenedores) ajustarContenedor(cont);
    });
  };

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(programarTodos);
    for (const cont of contenedores) ro.observe(cont);
  }
  window.addEventListener('resize', programarTodos, { passive: true });
  document.addEventListener('gal:filtro', () => requestAnimationFrame(programarTodos));
  document.addEventListener('gal:filas-recalcular', programarTodos);

  for (const cont of contenedores) ajustarContenedor(cont);
}
