// Lógica pura para controlar la visibilidad global de módulos del blog.
// Cada módulo opcional tiene una bandera `activo` en sitio.js.
// Cuando `activo === false`:
// - Se oculta del menú superior y del pie de página.
// - Se excluye del sitemap y de la compilación de rutas estáticas.
// - Se oculta su sección en la portada y en incrustaciones de artículos.

export const DEFINICION_MODULOS = [
  { clave: 'webcomics', ruta: '/webcomics/', prefijos: ['/webcomics'], nombre: 'Webcomics' },
  { clave: 'galeria', ruta: '/galeria/', prefijos: ['/galeria'], nombre: 'Mis Dibujos (Galería)' },
  { clave: 'garabatos', ruta: '/garabatos/', prefijos: ['/garabatos'], nombre: 'Mis garabatos' },
  { clave: 'youtube', ruta: '/videos/', prefijos: ['/videos'], nombre: 'Videos (YouTube)' },
  { clave: 'tableros', ruta: '/tableros/', prefijos: ['/tableros'], nombre: 'Tableros (Obsidian)' },
  { clave: 'newsletter', ruta: '/#newsletter', prefijos: [], nombre: 'Newsletter' },
];

export function moduloActivo(sitioCfg, clave) {
  if (!sitioCfg || !clave) return true;
  const cfg = sitioCfg[clave];
  if (!cfg || typeof cfg !== 'object') return true;
  if (cfg.activo === false) return false;
  return true;
}

export function claveModuloPorUrl(url = '', sitioCfg = null) {
  const limpia = String(url || '').trim();
  if (!limpia || /^https?:\/\//i.test(limpia) || /^mailto:/i.test(limpia)) return null;

  if (limpia === '/#newsletter' || limpia === '#newsletter') return 'newsletter';

  const sinQuery = limpia.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
  const galBase = String(sitioCfg?.galeria?.urlBase || '/galeria').replace(/\/+$/, '') || '/galeria';
  const baseSitio = String(sitioCfg?.base || '').replace(/\/+$/, '');
  const normalizada = baseSitio && sinQuery.startsWith(baseSitio)
    ? sinQuery.slice(baseSitio.length) || '/'
    : sinQuery;

  if (normalizada === galBase || normalizada.startsWith(`${galBase}/`)) return 'galeria';

  for (const mod of DEFINICION_MODULOS) {
    for (const p of mod.prefijos) {
      if (normalizada === p || normalizada.startsWith(`${p}/`)) return mod.clave;
    }
  }
  return null;
}

export function urlPermitida(url, sitioCfg) {
  const clave = claveModuloPorUrl(url, sitioCfg);
  if (!clave) return true;
  return moduloActivo(sitioCfg, clave);
}

export function filtrarEnlacesActivos(enlaces = [], sitioCfg = null) {
  if (!Array.isArray(enlaces)) return [];
  return enlaces.filter((item) => urlPermitida(item?.url, sitioCfg));
}

export function paginasNavegacionAgrupadas(enlaces = [], sitioCfg = null, maxDirectos = 5) {
  const activos = filtrarEnlacesActivos(enlaces, sitioCfg);
  if (activos.length <= maxDirectos) {
    return { principales: activos, agrupados: [] };
  }
  // Mantiene los primeros enlaces clave (p. ej. Inicio, Artículos) y el último (Sobre mí) fuera del desplegable.
  const ultimoEsSobreMi = /\/sobre-mi\/?$/i.test(String(activos[activos.length - 1]?.url || ''));
  if (ultimoEsSobreMi && maxDirectos >= 3) {
    const directosInicio = activos.slice(0, maxDirectos - 2);
    const sobreMi = activos[activos.length - 1];
    const medio = activos.slice(maxDirectos - 2, -1);
    return { principales: [...directosInicio, sobreMi], agrupados: medio };
  }
  return {
    principales: activos.slice(0, maxDirectos - 1),
    agrupados: activos.slice(maxDirectos - 1),
  };
}

export function rutaBloqueadaEnSitemap(paginaUrl = '', sitioCfg = null) {
  try {
    const path = new URL(paginaUrl).pathname;
    return !urlPermitida(path, sitioCfg);
  } catch {
    return !urlPermitida(paginaUrl, sitioCfg);
  }
}

export function filtrarRutasModulosActivos(sitioCfg) {
  return DEFINICION_MODULOS.filter((m) => m.prefijos.length > 0 && moduloActivo(sitioCfg, m.clave));
}
