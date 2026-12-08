import rss from '@astrojs/rss';
import { sitio } from '../../sitio.js';
import { categoriaInfo, esComic, getPosts, ruta, urlPost } from '../lib/utils.js';

export async function GET(context) {
  const posts = await getPosts();
  const baseSite = context.site ?? new URL(sitio.url);
  const selfUrl = new URL(ruta('/rss.xml'), baseSite).href;
  return rss({
    title: sitio.nombre,
    description: sitio.descripcion,
    site: baseSite,
    xmlns: {
      atom: 'http://www.w3.org/2005/Atom',
    },
    items: posts.map((p) => {
      const cat = categoriaInfo(p.data.categoria);
      const comic = esComic(p);
      const prefijo = comic && p.data.comic?.serie ? `${p.data.comic.serie} — ` : '';
      return {
        title: `${prefijo}${p.data.titulo}`,
        description: p.data.descripcion,
        pubDate: p.data.fecha,
        link: urlPost(p),
        categories: comic ? [cat.nombre, 'Webcomic'] : [cat.nombre],
      };
    }),
    customData: `<language>${sitio.idioma}</language><atom:link href="${selfUrl}" rel="self" type="application/rss+xml" />`,
  });
}
