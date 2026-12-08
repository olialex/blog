import rss from '@astrojs/rss';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { sitio } from '../../sitio.js';
import { urlImagen } from '../lib/imagenes.js';
import remarkGaleria from '../lib/remark-galeria.js';
import { construirContenidoRss, escaparHtml } from '../lib/rss-contenido.js';
import { categoriaInfo, esComic, getPosts, paginasComic, ruta, urlPost } from '../lib/utils.js';

export async function GET(context) {
  const posts = await getPosts();
  const baseSite = context.site ?? new URL(sitio.url);
  const selfUrl = new URL(ruta('/rss.xml'), baseSite).href;
  const procesador = await createMarkdownProcessor({
    remarkPlugins: [remarkGaleria],
    syntaxHighlight: false,
  });
  const autor = sitio.autor?.nombre ? `<dc:creator>${escaparHtml(sitio.autor.nombre)}</dc:creator>` : '';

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
        link: urlPost(p),
        categories: comic ? [cat.nombre, 'Webcomic'] : [cat.nombre],
        content,
        customData: autor || undefined,
      };
    }),
  );

  return rss({
    title: sitio.nombre,
    description: sitio.descripcion,
    site: baseSite,
    xmlns: {
      atom: 'http://www.w3.org/2005/Atom',
      dc: 'http://purl.org/dc/elements/1.1/',
    },
    items,
    customData: `<language>${sitio.idioma}</language><atom:link href="${selfUrl}" rel="self" type="application/rss+xml" />`,
  });
}
