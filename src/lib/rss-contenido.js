// Utilidades puras para construir el HTML completo de cada entrada del feed RSS (<content:encoded>).

export function escaparHtml(texto = '') {
  return String(texto).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

/**
 * Convierte una URL relativa del sitio en URL absoluta usando baseSite y basePath opcional.
 * Deja intactos enlaces externos (http/https), anclajes (#), mailto:, tel:, data: y protocolo relativo (//).
 */
export function resolverUrlAbsoluta(url, baseSite, basePath = '') {
  if (typeof url !== 'string') return '';
  const valor = url.trim();
  if (!valor) return '';
  if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(valor)) return valor;
  const baseLimpio = String(basePath || '').replace(/\/$/, '');
  const rutaFinal = valor.startsWith('/') && baseLimpio && !valor.startsWith(`${baseLimpio}/`) && valor !== baseLimpio
    ? `${baseLimpio}${valor}`
    : valor;
  try {
    return new URL(rutaFinal, baseSite).href;
  } catch {
    return valor;
  }
}

/**
 * Elimina scripts/estilos incrustados y convierte atributos src/href/poster relativos en absolutos.
 */
export function absolutizarUrlsHtml(html = '', baseSite, basePath = '') {
  if (typeof html !== 'string' || !html.trim()) return '';
  const limpio = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  return limpio.replace(
    /(\b(?:src|href|poster)\s*=\s*)(["'])([^"']+)\2/gi,
    (_m, prefijo, comilla, url) => `${prefijo}${comilla}${resolverUrlAbsoluta(url, baseSite, basePath)}${comilla}`,
  );
}

/**
 * Construye el HTML completo de una entrada RSS:
 * - Para artículos normales: portada opcional + cuerpo completo renderizado.
 * - Para webcomics: todas las páginas en orden (con nota opcional) + notas del autor debajo.
 */
export function construirContenidoRss({
  portada = '',
  portadaAlt = '',
  titulo = '',
  esComic = false,
  paginas = [],
  cuerpoHtml = '',
  baseSite = 'https://ejemplo.com/',
  basePath = '',
} = {}) {
  const partes = [];

  if (esComic && Array.isArray(paginas) && paginas.length > 0) {
    paginas.forEach((pag, idx) => {
      const src = resolverUrlAbsoluta(pag?.imagen || '', baseSite, basePath);
      if (!src) return;
      const alt = escaparHtml(pag?.alt || `${titulo} — Página ${idx + 1}`.trim());
      const nota = pag?.nota ? `<figcaption>${escaparHtml(pag.nota)}</figcaption>` : '';
      partes.push(`<figure><img src="${escaparHtml(src)}" alt="${alt}" />${nota}</figure>`);
    });
  } else if (portada) {
    const src = resolverUrlAbsoluta(portada, baseSite, basePath);
    if (src) {
      const alt = escaparHtml(portadaAlt || titulo);
      partes.push(`<figure><img src="${escaparHtml(src)}" alt="${alt}" /></figure>`);
    }
  }

  const cuerpoAbs = absolutizarUrlsHtml(cuerpoHtml, baseSite, basePath).trim();
  if (cuerpoAbs) partes.push(cuerpoAbs);

  return partes.join('\n');
}
