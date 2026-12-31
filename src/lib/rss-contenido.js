// Utilidades puras para construir el HTML completo de cada entrada y el XML RSS 2.0 con CDATA.

export function escaparHtml(texto = '') {
  return String(texto).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

export function envolverCdata(texto = '') {
  return `<![CDATA[${String(texto).replace(/\]\]>/g, ']]]]><![CDATA[>')}]]>`;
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

/**
 * Serializa el canal RSS 2.0 completo usando CDATA en <content:encoded> y <description>
 * para compatibilidad total con lectores RSS (Feedly, Inoreader, NetNewsWire, Readwise, etc.).
 */
export function generarXmlRss({
  title = '',
  description = '',
  siteUrl = 'https://ejemplo.com/',
  selfUrl = 'https://ejemplo.com/rss.xml',
  language = 'es',
  items = [],
} = {}) {
  const siteAbs = String(siteUrl);
  const selfAbs = String(selfUrl);
  const lastBuild = items[0]?.pubDate ? new Date(items[0].pubDate).toUTCString() : new Date().toUTCString();

  const itemsXml = items
    .map((item) => {
      const linkAbs = resolverUrlAbsoluta(item.link || '', siteAbs);
      const pubDate = item.pubDate ? new Date(item.pubDate).toUTCString() : lastBuild;
      const cats = Array.isArray(item.categories)
        ? item.categories
            .filter(Boolean)
            .map((c) => `      <category>${escaparHtml(c)}</category>`)
            .join('\n')
        : '';
      const creator = item.author ? `\n      <dc:creator>${escaparHtml(item.author)}</dc:creator>` : '';
      const media = item.imageUrl
        ? `\n      <media:content url="${escaparHtml(item.imageUrl)}" medium="image" />`
        : '';
      const encoded = item.content
        ? `\n      <content:encoded>${envolverCdata(item.content)}</content:encoded>`
        : '';

      return [
        '    <item>',
        `      <title>${escaparHtml(item.title || '')}</title>`,
        `      <link>${escaparHtml(linkAbs)}</link>`,
        `      <guid isPermaLink="true">${escaparHtml(linkAbs)}</guid>`,
        `      <pubDate>${escaparHtml(pubDate)}</pubDate>${creator}`,
        cats ? cats : null,
        `      <description>${envolverCdata(item.description || '')}</description>${media}${encoded}`,
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">',
    '  <channel>',
    `    <title>${escaparHtml(title)}</title>`,
    `    <description>${escaparHtml(description)}</description>`,
    `    <link>${escaparHtml(siteAbs)}</link>`,
    `    <language>${escaparHtml(language)}</language>`,
    `    <lastBuildDate>${escaparHtml(lastBuild)}</lastBuildDate>`,
    `    <atom:link href="${escaparHtml(selfAbs)}" rel="self" type="application/rss+xml" />`,
    itemsXml,
    '  </channel>',
    '</rss>',
  ].join('\n');
}
