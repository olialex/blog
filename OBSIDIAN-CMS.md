# Usar Obsidian como CMS del blog

La carpeta `src/` ya está configurada como bóveda de Obsidian (`.obsidian/`) con:
- **Carpeta de nuevos artículos:** `src/content/posts`
- **Carpeta de plantillas:** `src/_plantillas`
- **Carpeta de imágenes:** `src/assets/img`

## Plantillas disponibles en `src/_plantillas/`

1. **`01-articulo.md`** — Artículo estándar con todos los campos del esquema.
2. **`02-articulo-ilustrado.md`** — Artículo destacado con portada e incrustación de galería (`[album]` / `[foto]`).
3. **`03-ensayo-guia.md`** — Guía estructurada con títulos `##` y `###` para activar el índice lateral (`TOC`).
4. **`04-webcomic-capitulo.md`** — Capítulo de una serie (`vertical` o `paginado`, `ltr` o `rtl`).
5. **`05-webcomic-oneshot.md`** — Cómic autoconclusivo sin serie.
6. **`06-borrador-oculto.md`** — Borrador privado (`borrador: true`) o publicación compartible solo por enlace (`noListado: true`).

## Flujo diario de publicación manual (`git push`)

1. Abre la carpeta **`src/`** como bóveda en Obsidian.
2. Crea una nota nueva (se guardará automáticamente en `src/content/posts/`).
   - Recuerda usar un nombre de archivo limpio en minúsculas y con guiones, porque será el *slug* de la URL (por ejemplo: `ideas-para-dibujar.md` → `/articulo/ideas-para-dibujar/`).
3. Inserta una plantilla con **Templater** (`Alt+E` o menú de comandos → *Templater: Open insert template modal*) para rellenar fecha, título y propiedades válidas.
4. Si añades imágenes locales, colócalas en `src/assets/img/` (o `public/img/`) y escríbelas en el artículo y en `portada` usando la ruta corta: `/img/tu-imagen.webp`.
5. Cuando termines de editar, publica manualmente desde la terminal en la raíz del proyecto:

```bash
git status
git add src/content/posts src/assets/img public/img
git commit -m "Nuevo post: titulo del articulo"
git push
```

## Categorías válidas (`sitio.js`)

- `ideas`
- `aprendizaje`
- `proyectos`
- `vida`
- `webcomics`
- `galeria`

## Tableros visuales de Obsidian (`.canvas`)

- Guarda tus tableros en **`src/content/tableros/*.canvas`** (plantilla en `src/_plantillas/07-tablero-canvas.canvas`).
- Si añades fotos locales al tablero, usa rutas como `img/tu-imagen.webp` o `galeria/...`.
- Para incrustar un tablero dentro de un artículo, escribe en una línea aparte: `[tablero](/tableros/nombre-del-tablero/)`.
- Desde el panel (`pnpm panel` → **Visibilidad**) puedes activar o desactivar toda la sección o tableros individuales.

