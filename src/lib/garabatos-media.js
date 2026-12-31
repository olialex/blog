// Resuelve dimensiones reales en compilación para imágenes de src/assets o public/.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { metaDe } from './imagenes.js';
import { calcularAspectRatio, extraerDimensionesSvg } from './garabatos.js';

const RAIZ_PUBLIC = path.resolve(process.cwd(), 'public');

export async function resolverMediaGarabato(src = '') {
  const limpio = String(src || '').trim();
  if (!limpio) {
    return { w: null, h: null, ar: 1.25, autoAr: false };
  }

  const assetMeta = metaDe(limpio);
  if (assetMeta?.width && assetMeta?.height) {
    return {
      w: assetMeta.width,
      h: assetMeta.height,
      ar: calcularAspectRatio(assetMeta.width, assetMeta.height),
      autoAr: false,
    };
  }

  if (limpio.startsWith('/')) {
    const rutaRelativa = limpio.replace(/^\/+/, '').split('?')[0];
    const destino = path.resolve(RAIZ_PUBLIC, rutaRelativa);
    if (destino.startsWith(RAIZ_PUBLIC + path.sep)) {
      try {
        if (/\.svg$/i.test(destino)) {
          const svg = await fs.readFile(destino, 'utf8');
          const dims = extraerDimensionesSvg(svg);
          if (dims) {
            return { w: dims.w, h: dims.h, ar: calcularAspectRatio(dims.w, dims.h), autoAr: false };
          }
        } else {
          const meta = await sharp(destino).metadata();
          if (meta?.width && meta?.height) {
            return { w: meta.width, h: meta.height, ar: calcularAspectRatio(meta.width, meta.height), autoAr: false };
          }
        }
      } catch {
        // Si no existe localmente o falla lectura, delega al ajuste progresivo en cliente.
      }
    }
  }

  return { w: null, h: null, ar: 1.25, autoAr: true };
}
