import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularCurvaEdge,
  calcularFitViewport,
  clasificarArchivoCanvas,
  extraerReferenciaTablero,
  extraerSeccionMarkdown,
  normalizarCanvas,
  obtenerConexionesDeNodo,
  resolverColorCanvas,
  slugTableroDesdeTexto,
  calcularPasoZoom,
  rectInterseca,
  calcularZoomANodo,
  aplicarInercia,
  calcularSegmentosSuaves,
  esUrlImagenDirecta,
  esUrlVideoDirecto,
  normalizarStyleAttributes,
  permiteIframePorCabeceras,
} from './canvas.js';

test('resolverColorCanvas traduce presets de Obsidian y hexadecimales cortos', () => {
  assert.deepEqual(resolverColorCanvas('4'), { id: '4', claro: '#22c55e', oscuro: '#34d399' });
  assert.deepEqual(resolverColorCanvas('#f0a'), { id: 'custom', claro: '#ff00aa', oscuro: '#ff00aa' });
  assert.equal(resolverColorCanvas('no-valido'), null);
});

test('clasificarArchivoCanvas distingue imágenes, notas markdown y otros archivos', () => {
  assert.equal(clasificarArchivoCanvas('img/boceto.webp'), 'imagen');
  assert.equal(clasificarArchivoCanvas('posts/idea.md#Resumen'), 'nota');
  assert.equal(clasificarArchivoCanvas('archivo.pdf'), 'otro');
});

test('extraerSeccionMarkdown devuelve solo el bloque de un encabezado subpath', () => {
  const nota = `---\ntitulo: Prueba\n---\n\n# Inicio\nIntro\n\n## Idea clave\nDetalle 1\nDetalle 2\n\n## Otra\nFin`;
  assert.equal(extraerSeccionMarkdown(nota, '#Idea clave'), '## Idea clave\nDetalle 1\nDetalle 2');
  assert.equal(extraerSeccionMarkdown(nota, ''), '# Inicio\nIntro\n\n## Idea clave\nDetalle 1\nDetalle 2\n\n## Otra\nFin');
});

test('normalizarCanvas ordena grupos al fondo, ignora edges huérfanos y detecta YouTube', () => {
  const data = {
    nodes: [
      { id: 't1', type: 'text', x: 100, y: 120, width: 240, height: 120, text: '# Nota', color: '3' },
      { id: 'g1', type: 'group', x: 40, y: 40, width: 600, height: 400, label: 'Grupo A', color: '5' },
      { id: 'img1', type: 'file', x: 380, y: 120, width: 220, height: 160, file: 'img/avatar.webp' },
      { id: 'yt1', type: 'link', x: 100, y: 290, width: 260, height: 150, url: 'https://youtu.be/dQw4w9WgXcQ' },
    ],
    edges: [
      { id: 'e1', fromNode: 't1', toNode: 'img1', label: 'ilustra' },
      { id: 'e-rota', fromNode: 't1', toNode: 'no-existe' },
    ],
  };
  const c = normalizarCanvas(data);
  assert.equal(c.nodes[0].type, 'group');
  assert.equal(c.edges.length, 1);
  assert.equal(c.edges[0].fromSide, 'right');
  assert.equal(c.edges[0].toSide, 'left');
  assert.equal(c.nodes.find((n) => n.id === 'yt1')?.youtube?.id, 'dQw4w9WgXcQ');
  assert.deepEqual(c.resumen, {
    totalNodos: 3,
    totalGrupos: 1,
    totalConexiones: 1,
    totalImagenes: 1,
  });
});

test('calcularCurvaEdge, calcularFitViewport y obtenerConexionesDeNodo calculan geometría estable', () => {
  const a = { id: 'a', x: 0, y: 0, width: 200, height: 100 };
  const b = { id: 'b', x: 320, y: 0, width: 200, height: 100 };
  const curva = calcularCurvaEdge(a, 'right', b, 'left', -20, -20);
  assert.ok(curva.d.startsWith('M 220.0 70.0 C'));
  assert.equal(curva.midY, 70);

  const fit = calcularFitViewport({ width: 1000, height: 600 }, 800, 600, 40);
  assert.ok(fit.escala > 0.6 && fit.escala <= 0.8);

  const rel = obtenerConexionesDeNodo([{ id: 'e1', fromNode: 'a', toNode: 'b' }, { id: 'e2', fromNode: 'c', toNode: 'd' }], 'a');
  assert.deepEqual([...rel.nodos].sort(), ['a', 'b']);
  assert.deepEqual([...rel.aristas], ['e1']);
});

test('slugTableroDesdeTexto y extraerReferenciaTablero aceptan wikilinks de Obsidian y enlaces', () => {
  assert.equal(slugTableroDesdeTexto('tableros/Mapa del Cuaderno.canvas'), 'mapa-del-cuaderno');
  assert.deepEqual(
    extraerReferenciaTablero({ type: 'paragraph', children: [{ type: 'text', value: '![[mapa-del-cuaderno.canvas]]' }] }),
    { slug: 'mapa-del-cuaderno', alias: '', origen: 'obsidian' },
  );
  assert.deepEqual(
    extraerReferenciaTablero({ type: 'paragraph', children: [{ type: 'text', value: '![[tableros/Mapa del cuaderno.canvas|Resumen visual]]' }] }),
    { slug: 'mapa-del-cuaderno', alias: 'Resumen visual', origen: 'obsidian' },
  );
  assert.deepEqual(
    extraerReferenciaTablero({ type: 'paragraph', children: [{ type: 'text', value: '[[mapa-del-cuaderno.canvas]]' }] }),
    { slug: 'mapa-del-cuaderno', alias: '', origen: 'obsidian' },
  );
  assert.deepEqual(
    extraerReferenciaTablero({ type: 'paragraph', children: [{ type: 'image', url: 'Mapa%20del%20cuaderno.canvas' }] }),
    { slug: 'mapa-del-cuaderno', alias: '', origen: 'archivo' },
  );
  assert.deepEqual(
    extraerReferenciaTablero({ type: 'paragraph', children: [{ type: 'link', url: '/tableros/mapa-del-cuaderno/' }] }),
    { slug: 'mapa-del-cuaderno', alias: '', origen: 'ruta' },
  );
  assert.equal(
    extraerReferenciaTablero({ type: 'paragraph', children: [{ type: 'text', value: 'Mira esto: ![[mapa.canvas]]' }] }),
    null,
  );
  assert.equal(
    extraerReferenciaTablero({ type: 'paragraph', children: [{ type: 'text', value: '![[nota-normal.md]]' }] }),
    null,
  );
});

test('calcularPasoZoom avanza y retrocede en pasos limpios estilo tldraw', () => {
  assert.equal(calcularPasoZoom(0.88, 1), 1);
  assert.equal(calcularPasoZoom(1, 1), 1.25);
  assert.equal(calcularPasoZoom(1.25, -1), 1);
  assert.equal(calcularPasoZoom(0.2, -1), 0.2);
  assert.equal(calcularPasoZoom(3, 1), 3);
});

test('rectInterseca detecta solapes exactos para selección por marco', () => {
  const a = { x: 0, y: 0, width: 100, height: 100 };
  assert.equal(rectInterseca(a, { x: 50, y: 50, width: 80, height: 80 }), true);
  assert.equal(rectInterseca(a, { x: 100, y: 0, width: 50, height: 50 }), false);
  assert.equal(rectInterseca(a, { x: 150, y: 150, width: 50, height: 50 }), false);
});

test('calcularZoomANodo centra y encuadra un nodo respetando el panel lateral', () => {
  const res = calcularZoomANodo({ x: 100, y: 100, width: 300, height: 200 }, 1200, 800, 56, 300, 1.65);
  assert.ok(res.escala >= 1 && res.escala <= 1.65);
  const centerX = res.x + (100 + 150) * res.escala;
  const centerY = res.y + (100 + 100) * res.escala;
  assert.ok(Math.abs(centerX - 750) < 1);
  assert.ok(Math.abs(centerY - 400) < 1);
});

test('aplicarInercia desacelera suavemente y se detiene bajo el umbral', () => {
  const s1 = aplicarInercia(10, -5, 0.9, 0.1);
  assert.equal(s1.activo, true);
  assert.equal(s1.vx, 9);
  assert.equal(s1.vy, -4.5);
  const s2 = aplicarInercia(0.05, 0.02, 0.9, 0.1);
  assert.deepEqual(s2, { vx: 0, vy: 0, activo: false });
});

test('calcularSegmentosSuaves genera puntos medios cuadráticos para el láser', () => {
  assert.deepEqual(calcularSegmentosSuaves([{ x: 0, y: 0, t: 1 }]), []);
  const segs = calcularSegmentosSuaves([
    { x: 0, y: 0, t: 10 },
    { x: 10, y: 20, t: 20 },
    { x: 30, y: 40, t: 30 },
  ]);
  assert.equal(segs.length, 2);
  assert.deepEqual(segs[0], { cx: 0, cy: 0, x: 5, y: 10, t: 20 });
  assert.deepEqual(segs[1], { cx: 10, cy: 20, x: 30, y: 40, t: 30 });
});

test('esUrlImagenDirecta y esUrlVideoDirecto detectan enlaces embebidos reales', () => {
  assert.equal(esUrlImagenDirecta('https://i.pinimg.com/736x/e8/42/0f/e8420f93.jpg'), true);
  assert.equal(esUrlImagenDirecta('https://cdn.ejemplo.com/foto?format=webp'), true);
  assert.equal(esUrlImagenDirecta('https://ejemplo.com/articulo'), false);
  assert.equal(esUrlVideoDirecto('https://cdn.ejemplo.com/clip.mp4'), true);
  assert.equal(esUrlVideoDirecto('https://ejemplo.com/video'), false);
});

test('normalizarCanvas soporta styleAttributes de Advanced Canvas, hex con alfa, nodos vacíos e imágenes por link', () => {
  assert.deepEqual(resolverColorCanvas('#ff00aa40'), { id: 'custom', claro: '#ff00aa40', oscuro: '#ff00aa40' });
  assert.deepEqual(
    normalizarStyleAttributes({ shape: 'circle', border: 'none', textAlign: 'center', path: 'dotted', pathfindingMethod: 'square', ignorada: 'x' }),
    { shape: 'circle', border: 'invisible', textAlign: 'center', path: 'dotted', pathfindingMethod: 'square' },
  );

  const c = normalizarCanvas({
    nodes: [
      { id: 'ov1', type: 'text', text: '', x: 0, y: 0, width: 120, height: 120, color: '#ff5500', styleAttributes: { shape: 'oval', border: 'dashed' } },
      { id: 'pin', type: 'link', url: 'https://i.pinimg.com/736x/e8/42/0f/demo.jpg', x: 240, y: 0, width: 200, height: 260 },
    ],
    edges: [
      { id: 'e1', fromNode: 'ov1', toNode: 'pin', styleAttributes: { path: 'short-dashed', pathfindingMethod: 'direct' } },
    ],
  });

  const ov = c.nodes.find((n) => n.id === 'ov1');
  const pin = c.nodes.find((n) => n.id === 'pin');
  assert.equal(ov.esVacio, true);
  assert.equal(ov.styleAttributes.shape, 'oval');
  assert.equal(ov.styleAttributes.border, 'dashed');
  assert.equal(pin.imagenUrl, 'https://i.pinimg.com/736x/e8/42/0f/demo.jpg');
  assert.equal(c.edges[0].styleAttributes.path, 'short-dashed');
  assert.equal(c.edges[0].styleAttributes.pathfindingMethod, 'direct');

  const a = { id: 'a', x: 0, y: 0, width: 100, height: 100 };
  const b = { id: 'b', x: 300, y: 100, width: 100, height: 100 };
  assert.ok(calcularCurvaEdge(a, 'right', b, 'left', 0, 0, 'direct').d.includes(' L '));
  assert.ok(calcularCurvaEdge(a, 'right', b, 'left', 0, 0, 'square').d.split(' L ').length === 4);
});

test('permiteIframePorCabeceras detecta bloqueos X-Frame-Options y CSP frame-ancestors', () => {
  assert.equal(permiteIframePorCabeceras('', ''), true);
  assert.equal(permiteIframePorCabeceras('DENY', ''), false);
  assert.equal(permiteIframePorCabeceras('SAMEORIGIN', ''), false);
  assert.equal(permiteIframePorCabeceras('', "frame-ancestors 'none'"), false);
  assert.equal(permiteIframePorCabeceras('', "frame-ancestors 'self' https://github.com"), false);
  assert.equal(permiteIframePorCabeceras('', 'frame-ancestors *'), true);
  assert.equal(permiteIframePorCabeceras('', 'frame-ancestors https:'), true);

  const c = normalizarCanvas({
    nodes: [
      { id: 'web', type: 'link', url: 'https://jsoncanvas.org/', x: 0, y: 0, width: 300, height: 200 },
      { id: 'pin', type: 'link', url: 'https://i.pinimg.com/736x/demo.jpg', x: 320, y: 0, width: 200, height: 200 },
      { id: 'bad', type: 'link', url: 'javascript:alert(1)', x: 540, y: 0, width: 200, height: 120 },
    ],
  });
  assert.equal(c.nodes.find((n) => n.id === 'web')?.embedSeguro, true);
  assert.equal(c.nodes.find((n) => n.id === 'pin')?.embedSeguro, false);
  assert.equal(c.nodes.find((n) => n.id === 'bad')?.embedSeguro, false);
});
