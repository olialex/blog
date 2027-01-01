import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { sitio } from '../../sitio.js';
import { urlImagen } from '../lib/imagenes.js';
import remarkGaleria from '../lib/remark-galeria.js';
import {
  construirContenidoRss,
  generarXmlRss,
  resolverUrlAbsoluta,
} from '../lib/rss-contenido.js';
import { categoriaInfo, esComic, getPosts, paginasComic, ruta, urlPost } from '../lib/utils.js';

export async function GET(context) {
  const posts = await getPosts();
  const baseSite = context.site ?? new URL(sitio.url);
  const selfUrl = new URL(ruta('/rss.xml'), baseSite).href;
  const procesador = await createMarkdownProcessor({
    remarkPlugins: [remarkGaleria],
    syntaxHighlight: false,
  });

  const items = await Promise.all(
    posts.map(async (p) => {
      const cat = categoriaInfo(p.data.categoria);
      const comic = esComic(p);
      const prefijo = comic && p.data.comic?.serie ? `${p.data.comic.serie} — ` : '';

      let cuerpoHtml = '';
      const cuerpoLimpio = typeof p.body === 'string'
        ? p.body.replace(/^(?:import|export)\s.+$/gm, '').trim()
        : '';
      if (cuerpoLimpio) {
        try {
          cuerpoHtml = (await procesador.render(cuerpoLimpio)).code;
        } catch {
          cuerpoHtml = '';
        }
      }

      const paginas = comic
        ? await Promise.all(
          paginasComic(p).map(async (pag) => ({
            ...pag,
            imagen: (await urlImagen(pag.imagen, 1200)) || pag.imagen,
          })),
        )
        : [];
      const portada = !comic && p.data.portada
        ? (await urlImagen(p.data.portada, 1200)) || p.data.portada
        : '';
      const imagenPrincipal = portada || paginas[0]?.imagen || '';
      const imageUrl = imagenPrincipal
        ? resolverUrlAbsoluta(imagenPrincipal, baseSite, sitio.base || '')
        : '';

      const content = construirContenidoRss({
        portada,
        portadaAlt: p.data.portadaAlt || '',
        titulo: p.data.titulo,
        esComic: comic,
        paginas,
        cuerpoHtml,
        baseSite,
        basePath: sitio.base || '',
      });

      return {
        title: `${prefijo}${p.data.titulo}`,
        description: p.data.descripcion,
        pubDate: p.data.fecha,
        link: resolverUrlAbsoluta(urlPost(p), baseSite, sitio.base || ''),
        author: sitio.autor?.nombre || '',
        categories: comic ? [cat.nombre, 'Webcomic'] : [cat.nombre],
        imageUrl,
        content,
      };
    }),
  );

  const xml = generarXmlRss({
    title: sitio.nombre,
    description: sitio.descripcion,
    siteUrl: baseSite.href,
    selfUrl,
    language: sitio.idioma || 'es',
    items,
  });

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
