// Funciones puras para separar artículos escritos de capítulos de webcomic.

export function esComic(post) {
  return post?.data?.tipo === 'webcomic' && Boolean(post?.data?.comic?.paginas?.length);
}

export function filtrarSoloArticulos(posts = []) {
  return posts.filter((p) => !esComic(p));
}

export function seleccionarArticulosInicio(posts = [], opciones = {}) {
  const {
    mostrarDestacado = false,
    cantidadDestacados = 3,
    cantidadUltimos = 6,
  } = opciones;
  const articulos = filtrarSoloArticulos(posts);
  const destacados = mostrarDestacado
    ? [...articulos.filter((p) => p.data?.destacado), ...articulos.filter((p) => !p.data?.destacado)].slice(
        0,
        cantidadDestacados,
      )
    : [];
  const ultimos = articulos.filter((p) => !destacados.includes(p)).slice(0, cantidadUltimos);
  return {
    articulos,
    destacados,
    ultimos,
  };
}
