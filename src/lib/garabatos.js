// Funciones puras para normalizar la lista de garabatos y calcular proporciones.

export function esUrlExterna(url = '') {
  return /^https?:\/\//i.test(String(url || '').trim());
}

export function normalizarGarabatos(config = {}) {
  const origen = Array.isArray(config?.fotos)
    ? config.fotos
    : Array.isArray(config?.albumes)
      ? config.albumes
      : [];

  return origen
    .filter((item) => item && (item.titulo || item.imagen || item.url))
    .map((item) => {
      const url = String(item.url || '').trim();
      return {
        titulo: String(item.titulo || '').trim(),
        subtitulo: String(item.subtitulo || '').trim(),
        imagen: String(item.imagen || '').trim(),
        url,
        externo: esUrlExterna(url),
      };
    });
}

export function extraerDimensionesSvg(contenido = '') {
  const texto = String(contenido || '');
  const viewBox = texto.match(/viewBox\s*=\s*["']\s*[\d.eE+-]+[\s,]+[\d.eE+-]+[\s,]+([\d.eE+-]+)[\s,]+([\d.eE+-]+)\s*["']/i);
  if (viewBox) {
    const w = Number(viewBox[1]);
    const h = Number(viewBox[2]);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { w, h };
    }
  }

  const wMatch = texto.match(/<svg[^>]*\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
  const hMatch = texto.match(/<svg[^>]*\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
  if (wMatch && hMatch) {
    const w = Number(wMatch[1]);
    const h = Number(hMatch[1]);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { w, h };
    }
  }

  return null;
}

export function calcularAspectRatio(w, h, fallback = 1.25) {
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
    return Number((w / h).toFixed(4));
  }
  return fallback;
}
