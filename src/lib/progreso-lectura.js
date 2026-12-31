// Cálculo puro del progreso de lectura hasta el final del contenido del post (antes de paginación y footer).

export function calcularProgresoLectura({ scrollY = 0, viewportH = 0, finContenidoY = 0 } = {}) {
  const total = finContenidoY - viewportH;
  if (total <= 0) return scrollY > 0 ? 100 : 0;
  const avance = (scrollY / total) * 100;
  return Math.min(100, Math.max(0, avance));
}
