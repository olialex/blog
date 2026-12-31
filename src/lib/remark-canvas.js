// Plugin Remark para incrustar tarjetas de tableros Obsidian (.canvas) dentro de artículos.
// Sintaxis admitida:
//   ![[mapa-del-cuaderno.canvas]]
//   ![[mapa-del-cuaderno.canvas|Mi título]]
//   [[mapa-del-cuaderno.canvas]]
//   [Mapa](mapa-del-cuaderno.canvas)  /  ![Mapa](mapa-del-cuaderno.canvas)
//   [tablero](/tableros/mapa-del-cuaderno/)
import { sitio } from '../../sitio.js';
import { moduloActivo } from './modulos.js';
import { extraerReferenciaTablero } from './canvas.js';
import { buscarTableroFs } from './canvas-fs.js';

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

export default function remarkCanvas() {
  const base = String(sitio.base || '').replace(/\/$/, '');

  const crearTarjeta = (ref) => {
    const tablero = buscarTableroFs(ref.slug, { basePath: base });
    if (!tablero || tablero.oculto) return null;

    const titulo = escapeHtml(ref.alias || tablero.titulo);
    const desc = tablero.descripcion ? `<span class="tb-embed-desc">${escapeHtml(tablero.descripcion)}</span>` : '';
    const meta = `${tablero.resumen.totalNodos} nodos · ${tablero.resumen.totalConexiones} conexiones`;
    const url = `${base}/tableros/${encodeURIComponent(tablero.slug)}/`;

    // Miniatura esquemática SVG generada desde las coordenadas reales del tablero
    const { minX, minY, width, height } = tablero.bounds;
    const rects = tablero.nodes
      .slice(0, 40)
      .map((n) => {
        const fill = n.type === 'group' ? 'rgba(128,128,140,.14)' : 'var(--card, #fff)';
        const stroke = n.color ? n.color.claro : 'var(--borde-h, #888)';
        return `<rect x="${(n.x - minX).toFixed(0)}" y="${(n.y - minY).toFixed(0)}" width="${n.width.toFixed(0)}" height="${n.height.toFixed(0)}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${Math.max(4, Math.round(width / 180))}" />`;
      })
      .join('');

    return {
      type: 'html',
      value: `<a class="tb-embed" href="${url}"><span class="tb-embed-mini" aria-hidden="true"><svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet">${rects}</svg></span><span class="tb-embed-info"><small>Tablero Obsidian · ${meta}</small><strong>${titulo}</strong>${desc}<span class="tb-embed-cta">Abrir en pantalla completa ↗</span></span></a>`,
    };
  };

  return (tree) => {
    if (!moduloActivo(sitio, 'tableros')) return;
    const recorrer = (node) => {
      if (!node || !Array.isArray(node.children)) return;
      node.children = node.children.map((child) => {
        if (child.type === 'paragraph') {
          const ref = extraerReferenciaTablero(child);
          if (ref) {
            const tarjeta = crearTarjeta(ref);
            if (tarjeta) return tarjeta;
          }
        }
        recorrer(child);
        return child;
      });
    };
    recorrer(tree);
  };
}

