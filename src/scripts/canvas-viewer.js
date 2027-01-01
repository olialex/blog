// Controlador interactivo de solo lectura para tableros Obsidian (.canvas).
// Cámara nítida: translate(x, y) en .tb-camera + zoom nativo en .tb-world (sin blur al ampliar).
// Mecánicas inspiradas en tldraw para los 3 modos disponibles:
//   - mano   (H, Espacio o botón central): arrastre con inercia, doble clic para acercar/alejar
//   - cursor (V - Seleccionar): clic / Shift+clic, marco de selección múltiple (marquee),
//            borde azul unificado con esquinas, doble clic para enfocar nodo y scroll inteligente
//   - laser  (L): mira sutil al mover, estela caligráfica Bézier SOLO al presionar/arrastrar y pulso al clic
import {
  aplicarInercia,
  calcularFitViewport,
  calcularPasoZoom,
  calcularSegmentosSuaves,
  calcularZoomANodo,
  obtenerConexionesDeNodo,
  rectInterseca,
} from '../lib/canvas.js';

export function iniciarVisorCanvas() {
  const ws = document.querySelector('[data-tb-ws]');
  const sidebar = document.querySelector('[data-tb-sidebar]');
  const sidebarToggle = document.querySelector('[data-tb-sidebar-toggle]');
  const sidebarCerrar = document.querySelector('[data-tb-sidebar-cerrar]');
  const sidebarScrim = document.querySelector('[data-tb-sidebar-scrim]');
  const buscarInput = document.querySelector('[data-tb-buscar]');
  const temaBtn = document.querySelector('[data-tb-tema]');
  const esEscritorio = () => window.innerWidth >= 900;
  const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Filtro instantáneo de tableros cuando hay varios
  buscarInput?.addEventListener('input', () => {
    const q = buscarInput.value.trim().toLowerCase();
    document.querySelectorAll('[data-tb-item]').forEach((li) => {
      li.hidden = q !== '' && !String(li.dataset.tbItem || '').includes(q);
    });
  });

  // Botón de tema claro/oscuro sincronizado con el sitio
  temaBtn?.addEventListener('click', () => {
    const html = document.documentElement;
    const siguiente = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', siguiente);
    try {
      localStorage.setItem('tema', siguiente);
    } catch {}
  });

  const stage = document.querySelector('[data-tb-stage]');
  const camera = document.querySelector('[data-tb-camera]');
  const world = document.querySelector('[data-tb-world]');
  const laserCanvas = document.querySelector('[data-tb-laser]');
  const laserCursor = document.querySelector('[data-tb-laser-cursor]');
  const selFrame = document.querySelector('[data-tb-sel-frame]');
  const marqueeEl = document.querySelector('[data-tb-marquee]');
  const datosEl = document.getElementById('tb-datos');

  // --- Side panel ---
  let onPanelToggle = () => {};
  const setPanelAbierto = (abierto, recalcular = false) => {
    if (!ws || !sidebar) return;
    const on = Boolean(abierto);
    ws.classList.toggle('panel-abierto', on);
    sidebar.setAttribute('aria-hidden', String(!on));
    sidebarToggle?.setAttribute('aria-expanded', String(on));
    if (sidebarScrim) sidebarScrim.hidden = !(on && !esEscritorio());
    if (recalcular) requestAnimationFrame(onPanelToggle);
  };

  sidebarToggle?.addEventListener('click', () => {
    setPanelAbierto(!ws?.classList.contains('panel-abierto'), esEscritorio());
  });
  sidebarCerrar?.addEventListener('click', () => setPanelAbierto(false, esEscritorio()));
  sidebarScrim?.addEventListener('click', () => setPanelAbierto(false, false));

  if (!stage || !world || !datosEl) {
    setPanelAbierto(esEscritorio(), false);
    return;
  }

  const datos = JSON.parse(datosEl.textContent || '{}');
  const bounds = datos.bounds || { minX: 0, minY: 0, width: 800, height: 500 };
  const edges = Array.isArray(datos.edges) ? datos.edges : [];
  const zoomLabel = document.querySelector('[data-tb-zoom-val]');
  const zoomResetBtn = document.querySelector('[data-tb-zoom-reset]');
  const minimapaEl = document.querySelector('[data-tb-minimap]');
  const minimapaBtn = document.querySelector('[data-tb-minimapa-btn]');
  const minimapaRect = document.querySelector('[data-tb-minimap-rect]');
  const fsBtn = document.querySelector('[data-tb-fs]');
  const modoBtns = Array.from(document.querySelectorAll('[data-tb-modo]'));
  const nodosEls = Array.from(world.querySelectorAll('[data-tb-nodo]'));
  const edgesEls = Array.from(world.querySelectorAll('[data-tb-edge]'));
  const textosEls = Array.from(world.querySelectorAll('.tb-nodo-texto'));

  const nodosRects = new Map();
  nodosEls.forEach((el) => {
    nodosRects.set(el.dataset.tbNodo, {
      id: el.dataset.tbNodo,
      x: el.offsetLeft,
      y: el.offsetTop,
      width: el.offsetWidth,
      height: el.offsetHeight,
      esGrupo: el.classList.contains('es-grupo'),
      el,
    });
  });

  // Indicador sutil de desbordamiento en notas largas sin barras de scroll que compriman el texto
  function actualizarMascaraScroll(el) {
    const puedeBajar = el.scrollHeight > el.clientHeight + 2 && el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    if (puedeBajar) el.dataset.masAbajo = 'true';
    else delete el.dataset.masAbajo;
  }
  textosEls.forEach((el) => {
    actualizarMascaraScroll(el);
    el.addEventListener('scroll', () => actualizarMascaraScroll(el), { passive: true });
  });

  let modo = 'mano';
  let espacioActivo = false;
  let botonCentralActivo = false;
  const seleccionados = new Set();
  const vista = { x: 0, y: 0, escala: 1 };

  const MIN_Z = 0.2;
  const MAX_Z = 3.0;

  const soportaCssZoom = Boolean(window.CSS?.supports?.('zoom', '1.5'));
  let escalaBase = 1;
  let vistaRaf = 0;
  let consolidarTimer = 0;
  let stageRect = stage.getBoundingClientRect();
  let lastZoomTxt = '';

  const actualizarStageRect = () => {
    stageRect = stage.getBoundingClientRect();
  };

  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(actualizarStageRect).observe(stage);
  }

  let animRaf = 0;
  let inerciaRaf = 0;
  let velX = 0;
  let velY = 0;

  function cancelarConsolidacion() {
    if (consolidarTimer) {
      clearTimeout(consolidarTimer);
      consolidarTimer = 0;
    }
  }

  function cancelarAnimaciones() {
    if (animRaf) {
      cancelAnimationFrame(animRaf);
      animRaf = 0;
    }
    if (inerciaRaf) {
      cancelAnimationFrame(inerciaRaf);
      inerciaRaf = 0;
    }
  }

  function offsetPanelIzq() {
    return esEscritorio() && ws?.classList.contains('panel-abierto') && sidebar
      ? Math.min(320, sidebar.offsetWidth + 24)
      : 0;
  }

  // Consolida CSS zoom una única vez al terminar el gesto (texto y SVG 100% nítidos sin lag durante el pellizco)
  function consolidarZoom(forzar = false) {
    cancelarConsolidacion();
    stage.classList.remove('en-gesto');
    if (!camera || !soportaCssZoom) return;
    if (!forzar && Math.abs(vista.escala - escalaBase) < 0.004) {
      camera.style.transform = `translate3d(${vista.x.toFixed(2)}px, ${vista.y.toFixed(2)}px, 0) scale(1)`;
      return;
    }
    escalaBase = vista.escala;
    world.style.zoom = escalaBase.toFixed(4);
    camera.style.transform = `translate3d(${vista.x.toFixed(2)}px, ${vista.y.toFixed(2)}px, 0) scale(1)`;
  }

  function programarConsolidacion(delay = 140) {
    cancelarConsolidacion();
    stage.classList.add('en-gesto');
    consolidarTimer = setTimeout(() => {
      if (punteros.size > 0 || animRaf || inerciaRaf) {
        programarConsolidacion(120);
        return;
      }
      consolidarZoom(false);
    }, delay);
  }

  // --- Cámara híbrida: GPU translate3d+scale en movimiento (60/120fps), CSS zoom nítido en reposo ---
  function aplicarVista() {
    vistaRaf = 0;
    if (camera) {
      if (soportaCssZoom) {
        const sRel = vista.escala / escalaBase;
        camera.style.transform = `translate3d(${vista.x.toFixed(2)}px, ${vista.y.toFixed(2)}px, 0) scale(${sRel.toFixed(5)})`;
      } else {
        camera.style.transform = `translate3d(${vista.x.toFixed(2)}px, ${vista.y.toFixed(2)}px, 0) scale(${vista.escala.toFixed(5)})`;
      }
    } else {
      world.style.transform = `translate3d(${vista.x.toFixed(2)}px, ${vista.y.toFixed(2)}px, 0) scale(${vista.escala.toFixed(5)})`;
    }

    if (zoomLabel) {
      const txt = `${Math.round(vista.escala * 100)}%`;
      if (txt !== lastZoomTxt) {
        lastZoomTxt = txt;
        zoomLabel.textContent = txt;
      }
    }

    if (minimapaRect && minimapaEl && !minimapaEl.hidden) {
      const vx = (-vista.x) / vista.escala;
      const vy = (-vista.y) / vista.escala;
      const vw = stageRect.width / vista.escala;
      const vh = stageRect.height / vista.escala;
      minimapaRect.setAttribute('x', String(Math.max(0, vx)));
      minimapaRect.setAttribute('y', String(Math.max(0, vy)));
      minimapaRect.setAttribute('width', String(Math.min(bounds.width, vw)));
      minimapaRect.setAttribute('height', String(Math.min(bounds.height, vh)));
    }

    if (seleccionados.size > 0) actualizarMarcoSeleccion();
  }

  function programarVista() {
    if (!vistaRaf) vistaRaf = requestAnimationFrame(aplicarVista);
  }

  function animarVistaA(destino, duracion = 240) {
    cancelarAnimaciones();
    cancelarConsolidacion();
    if (sinMovimiento() || duracion <= 0) {
      vista.x = destino.x;
      vista.y = destino.y;
      vista.escala = destino.escala;
      consolidarZoom(true);
      aplicarVista();
      return;
    }
    stage.classList.add('en-gesto');
    const inicio = { x: vista.x, y: vista.y, escala: vista.escala };
    const t0 = performance.now();
    const paso = (ahora) => {
      const p = Math.min(1, (ahora - t0) / duracion);
      const ease = 1 - Math.pow(1 - p, 3);
      vista.x = inicio.x + (destino.x - inicio.x) * ease;
      vista.y = inicio.y + (destino.y - inicio.y) * ease;
      vista.escala = inicio.escala + (destino.escala - inicio.escala) * ease;
      aplicarVista();
      if (p < 1) {
        animRaf = requestAnimationFrame(paso);
      } else {
        animRaf = 0;
        consolidarZoom(false);
      }
    };
    animRaf = requestAnimationFrame(paso);
  }

  function calcularFit() {
    actualizarStageRect();
    const anchoTotal = stageRect.width || 900;
    const altoTotal = stageRect.height || 540;
    const offsetIzq = offsetPanelIzq();
    const anchoLibre = Math.max(260, anchoTotal - offsetIzq);
    const fit = calcularFitViewport(bounds, anchoLibre, altoTotal - 48, 42);
    return {
      x: fit.x + offsetIzq,
      y: fit.y + 8,
      escala: fit.escala,
    };
  }

  function encuadrar(animar = false) {
    const dest = calcularFit();
    if (animar) animarVistaA(dest);
    else {
      cancelarAnimaciones();
      vista.x = dest.x;
      vista.y = dest.y;
      vista.escala = dest.escala;
      consolidarZoom(true);
      aplicarVista();
    }
  }

  function zoomEnPunto(nuevaEscala, clientX, clientY, animar = false) {
    const px = clientX - stageRect.left;
    const py = clientY - stageRect.top;
    const acotada = Math.max(MIN_Z, Math.min(MAX_Z, nuevaEscala));
    const ratio = acotada / vista.escala;
    const dest = {
      x: px - (px - vista.x) * ratio,
      y: py - (py - vista.y) * ratio,
      escala: acotada,
    };
    if (animar) {
      actualizarStageRect();
      animarVistaA(dest, 220);
    } else {
      cancelarAnimaciones();
      vista.x = dest.x;
      vista.y = dest.y;
      vista.escala = dest.escala;
      programarVista();
      programarConsolidacion(140);
    }
  }

  function zoomPorPaso(direccion, animar = true) {
    actualizarStageRect();
    const siguiente = calcularPasoZoom(vista.escala, direccion, MIN_Z, MAX_Z);
    zoomEnPunto(siguiente, stageRect.left + stageRect.width / 2, stageRect.top + stageRect.height / 2, animar);
  }

  function restablecer100() {
    actualizarStageRect();
    zoomEnPunto(1, stageRect.left + stageRect.width / 2, stageRect.top + stageRect.height / 2, true);
  }

  function bboxSeleccion() {
    if (seleccionados.size === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    seleccionados.forEach((id) => {
      const nr = nodosRects.get(id);
      if (!nr) return;
      if (nr.x < minX) minX = nr.x;
      if (nr.y < minY) minY = nr.y;
      if (nr.x + nr.width > maxX) maxX = nr.x + nr.width;
      if (nr.y + nr.height > maxY) maxY = nr.y + nr.height;
    });
    if (!Number.isFinite(minX)) return null;
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  function enfocarSeleccion() {
    const box = bboxSeleccion();
    if (!box) {
      encuadrar(true);
      return;
    }
    const r = stage.getBoundingClientRect();
    const dest = calcularZoomANodo(box, r.width || 900, r.height || 540, 64, offsetPanelIzq(), 1.65);
    animarVistaA(dest, 280);
  }

  function actualizarMarcoSeleccion() {
    if (!selFrame) return;
    const box = bboxSeleccion();
    if (!box) {
      selFrame.hidden = true;
      return;
    }
    const pad = 4;
    const sx = vista.x + box.x * vista.escala - pad;
    const sy = vista.y + box.y * vista.escala - pad;
    const sw = box.width * vista.escala + pad * 2;
    const sh = box.height * vista.escala + pad * 2;
    selFrame.hidden = false;
    selFrame.style.left = `${sx.toFixed(1)}px`;
    selFrame.style.top = `${sy.toFixed(1)}px`;
    selFrame.style.width = `${Math.max(12, sw).toFixed(1)}px`;
    selFrame.style.height = `${Math.max(12, sh).toFixed(1)}px`;
  }

  function aplicarSeleccion() {
    if (seleccionados.size === 0) {
      stage.classList.remove('hay-resaltado');
      nodosEls.forEach((el) => el.classList.remove('resaltado', 'conectado'));
      edgesEls.forEach((el) => el.classList.remove('conectado'));
      actualizarMarcoSeleccion();
      return;
    }
    const conectados = new Set();
    const aristas = new Set();
    seleccionados.forEach((id) => {
      const rel = obtenerConexionesDeNodo(edges, id);
      rel.nodos.forEach((n) => conectados.add(n));
      rel.aristas.forEach((a) => aristas.add(a));
    });
    stage.classList.add('hay-resaltado');
    nodosEls.forEach((el) => {
      const nid = el.dataset.tbNodo;
      const esSel = seleccionados.has(nid);
      el.classList.toggle('resaltado', esSel);
      el.classList.toggle('conectado', !esSel && conectados.has(nid));
    });
    edgesEls.forEach((el) => {
      el.classList.toggle('conectado', aristas.has(el.dataset.tbEdge));
    });
    actualizarMarcoSeleccion();
  }

  function limpiarSeleccion() {
    seleccionados.clear();
    aplicarSeleccion();
  }

  function panTemporalActivo() {
    return espacioActivo || botonCentralActivo;
  }

  function syncPanTemporal() {
    stage.classList.toggle('pan-temporal', panTemporalActivo());
    if (laserCursor) {
      if (modo !== 'laser' || panTemporalActivo()) laserCursor.hidden = true;
    }
  }

  function setModo(nuevo) {
    if (!['mano', 'cursor', 'laser'].includes(nuevo)) return;
    modo = nuevo;
    stage.dataset.modo = modo;
    modoBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tbModo === modo)));
    if (modo !== 'laser') {
      limpiarLaser();
      if (laserCursor) laserCursor.hidden = true;
    }
    syncPanTemporal();
  }

  onPanelToggle = () => {
    redimensionarLaser();
    encuadrar(true);
  };

  // --- Capa Láser estilo tldraw (<canvas> 2D DPR + Bézier cuadrática + pulso al clic) ---
  const ctxLaser = laserCanvas ? laserCanvas.getContext('2d') : null;
  let puntosLaser = [];
  const pulsosLaser = [];
  let laserRaf = 0;
  let laserDibujando = false;
  const VIDA_LASER_MS = 950;
  const VIDA_PULSO_MS = 520;

  function redimensionarLaser() {
    if (!laserCanvas) return;
    const r = stage.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    laserCanvas.width = Math.max(1, Math.round(r.width * dpr));
    laserCanvas.height = Math.max(1, Math.round(r.height * dpr));
    if (ctxLaser) ctxLaser.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function limpiarLaser() {
    puntosLaser = [];
    pulsosLaser.length = 0;
    laserDibujando = false;
    if (laserRaf) {
      cancelAnimationFrame(laserRaf);
      laserRaf = 0;
    }
    if (ctxLaser && laserCanvas) {
      const r = stage.getBoundingClientRect();
      ctxLaser.clearRect(0, 0, r.width, r.height);
    }
  }

  function moverMiraLaser(clientX, clientY, visible = true) {
    if (!laserCursor || modo !== 'laser' || panTemporalActivo()) {
      if (laserCursor) laserCursor.hidden = true;
      return;
    }
    const r = stage.getBoundingClientRect();
    laserCursor.hidden = !visible;
    laserCursor.style.transform = `translate(${(clientX - r.left).toFixed(1)}px, ${(clientY - r.top).toFixed(1)}px)`;
  }

  function agregarPuntoLaser(clientX, clientY) {
    const r = stage.getBoundingClientRect();
    const x = clientX - r.left;
    const y = clientY - r.top;
    const t = performance.now();
    const ult = puntosLaser[puntosLaser.length - 1];
    if (ult && !ult.corte && Math.hypot(x - ult.x, y - ult.y) < 1.5) {
      ult.t = t;
    } else {
      puntosLaser.push({ x, y, t, corte: false });
    }
    if (!laserRaf) laserRaf = requestAnimationFrame(pintarLaser);
  }

  function agregarPulsoLaser(clientX, clientY) {
    const r = stage.getBoundingClientRect();
    pulsosLaser.push({ x: clientX - r.left, y: clientY - r.top, t: performance.now() });
    if (!laserRaf) laserRaf = requestAnimationFrame(pintarLaser);
  }

  function pintarLaser(ahora) {
    laserRaf = 0;
    if (!ctxLaser || !laserCanvas) return;
    const r = stage.getBoundingClientRect();
    ctxLaser.clearRect(0, 0, r.width, r.height);

    // Purgar trazos y pulsos caducados
    while (puntosLaser.length && ahora - puntosLaser[0].t > VIDA_LASER_MS) {
      puntosLaser.shift();
    }
    while (pulsosLaser.length && ahora - pulsosLaser[0].t > VIDA_PULSO_MS) {
      pulsosLaser.shift();
    }

    // Separar por trazos independientes (corte = true cuando se suelta el botón)
    const trazos = [];
    let actual = [];
    for (const p of puntosLaser) {
      if (p.corte) {
        if (actual.length) trazos.push(actual);
        actual = [];
      } else {
        actual.push(p);
      }
    }
    if (actual.length) trazos.push(actual);

    for (const trazo of trazos) {
      if (trazo.length < 2) continue;
      const segs = calcularSegmentosSuaves(trazo);
      let prevX = trazo[0].x;
      let prevY = trazo[0].y;
      for (const s of segs) {
        const vida = Math.max(0, 1 - (ahora - s.t) / VIDA_LASER_MS);
        const alpha = vida * vida;
        const ancho = 1.5 + vida * 7.5;

        // Halo rojo suave
        ctxLaser.beginPath();
        ctxLaser.moveTo(prevX, prevY);
        ctxLaser.quadraticCurveTo(s.cx, s.cy, s.x, s.y);
        ctxLaser.strokeStyle = `rgba(239, 68, 68, ${(alpha * 0.85).toFixed(3)})`;
        ctxLaser.lineWidth = ancho;
        ctxLaser.lineCap = 'round';
        ctxLaser.lineJoin = 'round';
        ctxLaser.stroke();

        // Núcleo luminoso blanco en la cabeza del trazo
        if (vida > 0.35) {
          ctxLaser.beginPath();
          ctxLaser.moveTo(prevX, prevY);
          ctxLaser.quadraticCurveTo(s.cx, s.cy, s.x, s.y);
          ctxLaser.strokeStyle = `rgba(255, 255, 255, ${((vida - 0.35) * 1.1).toFixed(3)})`;
          ctxLaser.lineWidth = Math.max(1, ancho * 0.32);
          ctxLaser.lineCap = 'round';
          ctxLaser.stroke();
        }
        prevX = s.x;
        prevY = s.y;
      }

      // Punta activa mientras se está trazando
      const ult = trazo[trazo.length - 1];
      const vidaUlt = Math.max(0, 1 - (ahora - ult.t) / VIDA_LASER_MS);
      ctxLaser.beginPath();
      ctxLaser.arc(ult.x, ult.y, 4.5 + vidaUlt * 3, 0, Math.PI * 2);
      ctxLaser.fillStyle = `rgba(239, 68, 68, ${(vidaUlt * 0.35).toFixed(3)})`;
      ctxLaser.fill();
      ctxLaser.beginPath();
      ctxLaser.arc(ult.x, ult.y, 3.2, 0, Math.PI * 2);
      ctxLaser.fillStyle = `rgba(255, 255, 255, ${vidaUlt.toFixed(3)})`;
      ctxLaser.fill();
    }

    // Ondas de pulso en clic rápido
    for (const p of pulsosLaser) {
      const prog = Math.min(1, (ahora - p.t) / VIDA_PULSO_MS);
      const ease = 1 - Math.pow(1 - prog, 3);
      ctxLaser.beginPath();
      ctxLaser.arc(p.x, p.y, 6 + ease * 28, 0, Math.PI * 2);
      ctxLaser.strokeStyle = `rgba(239, 68, 68, ${((1 - prog) * 0.85).toFixed(3)})`;
      ctxLaser.lineWidth = Math.max(1, 3.5 * (1 - prog));
      ctxLaser.stroke();
    }

    if (puntosLaser.length > 0 || pulsosLaser.length > 0) {
      laserRaf = requestAnimationFrame(pintarLaser);
    }
  }

  // --- Eventos de puntero (ratón + táctil + pellizco + marquee + inercia) ---
  const punteros = new Map();
  let arrastrando = false;
  let ultX = 0;
  let ultY = 0;
  let ultT = 0;
  let pinchDistPrev = 0;
  let pinchMidPrevX = 0;
  let pinchMidPrevY = 0;
  let marqueeInicio = null;
  let marqueeBaseSel = new Set();
  let laserInicio = null;
  let laserMovido = false;
  let manoInicio = null;
  let manoCapturado = false;
  let suprimirClickHasta = 0;

  const inicializarPinch = () => {
    const [a, b] = [...punteros.values()];
    pinchDistPrev = Math.hypot(b.x - a.x, b.y - a.y);
    pinchMidPrevX = (a.x + b.x) / 2;
    pinchMidPrevY = (a.y + b.y) / 2;
    arrastrando = false;
    marqueeInicio = null;
    if (marqueeEl) marqueeEl.hidden = true;
    if (laserDibujando) {
      puntosLaser.push({ x: 0, y: 0, t: performance.now(), corte: true });
      laserDibujando = false;
      laserInicio = null;
    }
    stage.classList.add('en-gesto');
  };

  function iniciarInercia() {
    if (sinMovimiento()) return;
    if (Math.hypot(velX, velY) < 0.25) {
      programarConsolidacion(80);
      return;
    }
    stage.classList.add('en-gesto');
    const paso = () => {
      const res = aplicarInercia(velX, velY, 0.91, 0.08);
      velX = res.vx;
      velY = res.vy;
      if (!res.activo) {
        inerciaRaf = 0;
        consolidarZoom(false);
        return;
      }
      vista.x += velX;
      vista.y += velY;
      aplicarVista();
      inerciaRaf = requestAnimationFrame(paso);
    };
    inerciaRaf = requestAnimationFrame(paso);
  }

  stage.addEventListener('pointerleave', () => {
    if (laserCursor) laserCursor.hidden = true;
  });

  const capturarPuntero = (id) => {
    try {
      stage.setPointerCapture?.(id);
    } catch {}
  };

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.tb-toolbar, .tb-minimap, .tb-float-tl, .tb-float-tr')) return;
    cancelarAnimaciones();
    cancelarConsolidacion();
    velX = 0;
    velY = 0;
    actualizarStageRect();

    // Segundo dedo: entrar instantáneamente en pellizco + paneo en CUALQUIER herramienta (móvil/tablet)
    if (punteros.size === 1 && !punteros.has(e.pointerId)) {
      punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      capturarPuntero(e.pointerId);
      inicializarPinch();
      manoInicio = null;
      manoCapturado = false;
      suprimirClickHasta = performance.now() + 300;
      return;
    }

    // Botón central del ratón = pan temporal en cualquier herramienta (como tldraw/Figma)
    if (e.button === 1) {
      e.preventDefault();
      botonCentralActivo = true;
      syncPanTemporal();
      punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      capturarPuntero(e.pointerId);
      arrastrando = true;
      ultX = e.clientX;
      ultY = e.clientY;
      ultT = performance.now();
      stage.classList.add('arrastrando', 'en-gesto');
      return;
    }

    const usarMano = modo === 'mano' || panTemporalActivo();

    // Modo Láser (solo traza mientras se presiona o arrastra)
    if (!usarMano && modo === 'laser') {
      punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      capturarPuntero(e.pointerId);
      laserDibujando = true;
      laserMovido = false;
      laserInicio = { x: e.clientX, y: e.clientY };
      moverMiraLaser(e.clientX, e.clientY, true);
      agregarPuntoLaser(e.clientX, e.clientY);
      return;
    }

    // Modo Seleccionar (V - estilo tldraw)
    if (!usarMano && modo === 'cursor') {
      if (e.target.closest('a, button, iframe')) return;
      const nodo = e.target.closest('[data-tb-nodo]:not(.es-grupo)');
      if (nodo) {
        const nid = nodo.dataset.tbNodo;
        if (e.shiftKey) {
          if (seleccionados.has(nid)) seleccionados.delete(nid);
          else seleccionados.add(nid);
        } else {
          seleccionados.clear();
          seleccionados.add(nid);
        }
        aplicarSeleccion();
        return;
      }
      // Inicio de marco de selección múltiple (marquee)
      punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      capturarPuntero(e.pointerId);
      marqueeInicio = { x: e.clientX - stageRect.left, y: e.clientY - stageRect.top };
      marqueeBaseSel = e.shiftKey ? new Set(seleccionados) : new Set();
      if (!e.shiftKey) limpiarSeleccion();
      if (marqueeEl) {
        marqueeEl.hidden = false;
        marqueeEl.style.left = `${marqueeInicio.x}px`;
        marqueeEl.style.top = `${marqueeInicio.y}px`;
        marqueeEl.style.width = '0px';
        marqueeEl.style.height = '0px';
      }
      return;
    }

    // Modo Mano (H o Espacio): retrasa setPointerCapture hasta >5px para permitir toques cortos en enlaces/botones/fotos
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (punteros.size === 1) {
      arrastrando = true;
      manoInicio = { x: e.clientX, y: e.clientY };
      manoCapturado = false;
      ultX = e.clientX;
      ultY = e.clientY;
      ultT = performance.now();
      stage.classList.add('arrastrando', 'en-gesto');
    } else if (punteros.size === 2) {
      capturarPuntero(e.pointerId);
      inicializarPinch();
    }
  });

  stage.addEventListener('pointermove', (e) => {
    if (modo === 'laser' && !panTemporalActivo() && punteros.size < 2) {
      const sobreUi = Boolean(e.target.closest('.tb-toolbar, .tb-minimap, .tb-float-tl, .tb-float-tr'));
      moverMiraLaser(e.clientX, e.clientY, !sobreUi);
      if (laserDibujando && punteros.has(e.pointerId)) {
        if (laserInicio && Math.hypot(e.clientX - laserInicio.x, e.clientY - laserInicio.y) > 4) {
          laserMovido = true;
        }
        agregarPuntoLaser(e.clientX, e.clientY);
      }
      return;
    }

    if (!punteros.has(e.pointerId)) return;
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Pellizco 2 dedos con paneo simultáneo del punto medio (100% GPU, cero reflow)
    if (punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      if (pinchDistPrev > 8 && dist > 8) {
        const dx = cx - pinchMidPrevX;
        const dy = cy - pinchMidPrevY;
        const nuevaEscala = Math.max(MIN_Z, Math.min(MAX_Z, vista.escala * (dist / pinchDistPrev)));
        const ratio = nuevaEscala / vista.escala;
        const px = cx - stageRect.left;
        const py = cy - stageRect.top;
        vista.x = px - (px - (vista.x + dx)) * ratio;
        vista.y = py - (py - (vista.y + dy)) * ratio;
        vista.escala = nuevaEscala;
        stage.classList.add('en-gesto');
        programarVista();
      }
      pinchDistPrev = dist;
      pinchMidPrevX = cx;
      pinchMidPrevY = cy;
      return;
    }

    // Marquee de selección múltiple (modo Seleccionar)
    if (marqueeInicio && modo === 'cursor' && !panTemporalActivo()) {
      const cx = e.clientX - stageRect.left;
      const cy = e.clientY - stageRect.top;
      const sx = Math.min(marqueeInicio.x, cx);
      const sy = Math.min(marqueeInicio.y, cy);
      const sw = Math.abs(cx - marqueeInicio.x);
      const sh = Math.abs(cy - marqueeInicio.y);
      if (marqueeEl) {
        marqueeEl.style.left = `${sx.toFixed(1)}px`;
        marqueeEl.style.top = `${sy.toFixed(1)}px`;
        marqueeEl.style.width = `${sw.toFixed(1)}px`;
        marqueeEl.style.height = `${sh.toFixed(1)}px`;
      }
      if (sw > 4 || sh > 4) {
        const worldBox = {
          x: (sx - vista.x) / vista.escala,
          y: (sy - vista.y) / vista.escala,
          width: sw / vista.escala,
          height: sh / vista.escala,
        };
        seleccionados.clear();
        marqueeBaseSel.forEach((id) => seleccionados.add(id));
        nodosRects.forEach((nr) => {
          if (nr.esGrupo) return;
          if (rectInterseca(worldBox, nr)) seleccionados.add(nr.id);
        });
        aplicarSeleccion();
      }
      return;
    }

    // Pan (Mano / Espacio / Botón central)
    if (arrastrando && (modo === 'mano' || panTemporalActivo())) {
      if (manoInicio && !manoCapturado && Math.hypot(e.clientX - manoInicio.x, e.clientY - manoInicio.y) > 5) {
        manoCapturado = true;
        capturarPuntero(e.pointerId);
        suprimirClickHasta = performance.now() + 300;
      }
      if (manoInicio && !manoCapturado) return;
      const ahora = performance.now();
      const dt = Math.max(8, ahora - ultT);
      const dx = e.clientX - ultX;
      const dy = e.clientY - ultY;
      vista.x += dx;
      vista.y += dy;
      velX = dx * (16 / dt);
      velY = dy * (16 / dt);
      ultX = e.clientX;
      ultY = e.clientY;
      ultT = ahora;
      programarVista();
    }
  });

  const terminarPuntero = (e) => {
    const estabaEnMano = arrastrando && (modo === 'mano' || panTemporalActivo());
    const eraPinch = punteros.size === 2;
    const eraLaser = laserDibujando && punteros.has(e.pointerId);
    punteros.delete(e.pointerId);

    // Si levanta uno de los dos dedos del pellizco, re-anclar el dedo restante para evitar saltos
    if (eraPinch && punteros.size === 1) {
      const [rest] = [...punteros.values()];
      pinchDistPrev = 0;
      ultX = rest.x;
      ultY = rest.y;
      ultT = performance.now();
      velX = 0;
      velY = 0;
      if (modo === 'mano' || panTemporalActivo()) arrastrando = true;
      return;
    }

    if (punteros.size < 2) pinchDistPrev = 0;

    if (eraLaser) {
      if (!laserMovido) agregarPulsoLaser(e.clientX, e.clientY);
      puntosLaser.push({ x: 0, y: 0, t: performance.now(), corte: true });
      laserDibujando = false;
      laserInicio = null;
    }

    if (marqueeInicio) {
      marqueeInicio = null;
      if (marqueeEl) marqueeEl.hidden = true;
    }

    if (punteros.size === 0) {
      const reciente = performance.now() - ultT < 90;
      const huboArrastre = !manoInicio || manoCapturado;
      arrastrando = false;
      manoInicio = null;
      manoCapturado = false;
      botonCentralActivo = false;
      stage.classList.remove('arrastrando');
      syncPanTemporal();
      if (estabaEnMano && huboArrastre && reciente && !e.ctrlKey && !eraPinch) {
        iniciarInercia();
      } else {
        programarConsolidacion(120);
      }
    }
  };
  stage.addEventListener('pointerup', terminarPuntero);
  stage.addEventListener('pointercancel', terminarPuntero);

  // Evita disparar clics accidentales sobre enlaces/fotos/botones justo después de arrastrar o pellizcar en modo Mano
  stage.addEventListener(
    'click',
    (e) => {
      if (performance.now() < suprimirClickHasta) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );

  // Doble clic: estilo tldraw
  stage.addEventListener('dblclick', (e) => {
    if (e.target.closest('.tb-toolbar, .tb-minimap, .tb-float-tl, .tb-float-tr, a, button, iframe')) return;
    if (modo === 'cursor') {
      const nodo = e.target.closest('[data-tb-nodo]:not(.es-grupo)');
      if (nodo) {
        const nr = nodosRects.get(nodo.dataset.tbNodo);
        if (nr) {
          seleccionados.clear();
          seleccionados.add(nr.id);
          aplicarSeleccion();
          enfocarSeleccion();
          return;
        }
      }
      encuadrar(true);
      return;
    }
    if (modo === 'mano') {
      const factor = e.shiftKey || e.altKey ? -1 : 1;
      const sig = calcularPasoZoom(vista.escala, factor, MIN_Z, MAX_Z);
      zoomEnPunto(sig, e.clientX, e.clientY, true);
    }
  });

  // Rueda inteligente: permite desplazar notas largas en modo Seleccionar; si no desbordan, hace zoom fluido
  stage.addEventListener(
    'wheel',
    (e) => {
      const cajaTexto = e.target.closest('.tb-nodo-texto');
      if (cajaTexto && modo === 'cursor' && !e.ctrlKey && !e.metaKey) {
        const maxScroll = cajaTexto.scrollHeight - cajaTexto.clientHeight;
        if (maxScroll > 2) {
          const enTope = cajaTexto.scrollTop <= 1 && e.deltaY < 0;
          const enFondo = cajaTexto.scrollTop >= maxScroll - 1 && e.deltaY > 0;
          if (!enTope && !enFondo) return;
        }
      }
      e.preventDefault();
      // Zoom suave continuo (compatible con trackpad pinch ctrl+wheel y rueda tradicional)
      const sensibilidad = e.ctrlKey ? 0.012 : 0.0018;
      const factor = Math.exp(-e.deltaY * sensibilidad);
      zoomEnPunto(vista.escala * factor, e.clientX, e.clientY, false);
    },
    { passive: false },
  );

  // Reproducir YouTube embebido dentro del nodo solo al hacer clic
  world.querySelectorAll('[data-tb-yt-play]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.tbYtPlay;
      const box = btn.closest('.tb-yt-box');
      if (!url || !box) return;
      const iframe = document.createElement('iframe');
      iframe.src = url;
      iframe.title = btn.dataset.tbYtTitulo || 'Video de YouTube';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allowFullscreen = true;
      box.replaceChildren(iframe);
    });
  });

  // Cargar vista previa manual para sitios que declararon X-Frame-Options/CSP restrictivo
  world.querySelectorAll('[data-tb-embed-url]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.tbEmbedUrl || '';
      if (!/^https?:\/\//i.test(url)) return;
      const box = btn.closest('[data-tb-link-box]');
      if (!box) return;
      const wrap = document.createElement('div');
      wrap.className = 'tb-link-embed';
      wrap.setAttribute('data-tb-link-box', '');
      const head = document.createElement('div');
      head.className = 'tb-link-embed-head';
      const dom = document.createElement('span');
      dom.className = 'tb-link-embed-domain';
      dom.textContent = btn.dataset.tbEmbedTitulo || url;
      const open = document.createElement('a');
      open.className = 'tb-link-embed-open';
      open.href = url;
      open.target = '_blank';
      open.rel = 'noopener noreferrer';
      open.textContent = 'Abrir ↗';
      head.append(dom, open);
      const iframe = document.createElement('iframe');
      iframe.className = 'tb-link-embed-frame';
      iframe.src = url;
      iframe.title = btn.dataset.tbEmbedTitulo || 'Vista previa';
      iframe.loading = 'lazy';
      iframe.referrerPolicy = 'no-referrer';
      iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-forms');
      wrap.append(head, iframe);
      box.replaceWith(wrap);
    });
  });

  // Botones barra flotante
  modoBtns.forEach((btn) => btn.addEventListener('click', () => setModo(btn.dataset.tbModo)));
  document.querySelector('[data-tb-zoom-mas]')?.addEventListener('click', () => zoomPorPaso(1, true));
  document.querySelector('[data-tb-zoom-menos]')?.addEventListener('click', () => zoomPorPaso(-1, true));
  zoomResetBtn?.addEventListener('click', restablecer100);
  document.querySelector('[data-tb-fit]')?.addEventListener('click', () => encuadrar(true));

  minimapaBtn?.addEventListener('click', () => {
    if (!minimapaEl) return;
    const oculto = !minimapaEl.hidden;
    minimapaEl.hidden = oculto;
    minimapaBtn.setAttribute('aria-pressed', String(!oculto));
  });

  fsBtn?.addEventListener('click', () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      stage.requestFullscreen?.().catch(() => {});
    }
  });
  document.addEventListener('fullscreenchange', () => {
    redimensionarLaser();
    encuadrar(false);
  });

  // Atajos de teclado estilo tldraw
  document.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || e.target?.isContentEditable) return;
    if (document.querySelector('#visor:not([hidden]), dialog[open]')) return;

    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === '0') {
      e.preventDefault();
      restablecer100();
      return;
    }
    if (e.shiftKey && e.code === 'Digit1') {
      e.preventDefault();
      encuadrar(true);
      return;
    }
    if (e.shiftKey && e.code === 'Digit2') {
      e.preventDefault();
      enfocarSeleccion();
      return;
    }

    if (k === 'b') {
      setPanelAbierto(!ws?.classList.contains('panel-abierto'), esEscritorio());
    } else if (k === 'h') setModo('mano');
    else if (k === 'v') setModo('cursor');
    else if (k === 'l') setModo('laser');
    else if (k === 'f') encuadrar(true);
    else if (e.key === '+' || e.key === '=') zoomPorPaso(1, true);
    else if (e.key === '-') zoomPorPaso(-1, true);
    else if (e.key === 'Escape') {
      if (!esEscritorio() && ws?.classList.contains('panel-abierto')) {
        setPanelAbierto(false, false);
      } else if (modo === 'laser') {
        limpiarLaser();
      } else {
        limpiarSeleccion();
      }
    } else if (e.code === 'Space' && !e.repeat && !espacioActivo) {
      e.preventDefault();
      espacioActivo = true;
      syncPanTemporal();
    }
  });
  document.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && espacioActivo) {
      espacioActivo = false;
      arrastrando = false;
      stage.classList.remove('arrastrando');
      syncPanTemporal();
    }
  });
  window.addEventListener('blur', () => {
    espacioActivo = false;
    botonCentralActivo = false;
    arrastrando = false;
    laserDibujando = false;
    stage.classList.remove('arrastrando');
    syncPanTemporal();
  });

  let eraEscritorio = esEscritorio();
  window.addEventListener('resize', () => {
    const ahoraEscritorio = esEscritorio();
    if (sidebarScrim) sidebarScrim.hidden = !(ws?.classList.contains('panel-abierto') && !ahoraEscritorio);
    actualizarStageRect();
    redimensionarLaser();
    textosEls.forEach(actualizarMascaraScroll);
    if (ahoraEscritorio !== eraEscritorio) {
      eraEscritorio = ahoraEscritorio;
      setPanelAbierto(ahoraEscritorio, false);
      encuadrar(false);
    } else {
      aplicarVista();
    }
  });

  // Inicio: panel lateral abierto en escritorio y plegado en móvil
  setPanelAbierto(esEscritorio(), false);
  setModo('mano');
  redimensionarLaser();
  encuadrar(false);
}
