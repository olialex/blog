// Visor universal de fotos: mismo diseño y gestos para galería y artículos,
// mostrando cada imagen según la información y contexto que la componen.
import { calcularPinch, evaluarDeslizamiento } from '../lib/visor-gestos.js';
import { resolverItemFoto, itemTieneFicha, urlCompartirItem } from '../lib/visor-universal.js';

const el = document.getElementById('visor');
const dato = document.getElementById('galeria-datos');

if (el && dato) {
  const payload = JSON.parse(dato.textContent || '[]');
  const esModoArticulo = !Array.isArray(payload) && payload?.modo === 'articulo';
  const mapaAlbumes = esModoArticulo ? payload.albumes || {} : null;

  const $ = (s) => el.querySelector(s);
  const escena = $('.visor-escena');
  const pista = $('.visor-pista');
  const img = $('.visor-img');
  const compPane = $('.visor-comp-pane');
  const compImg = $('.visor-img-comp');
  const compCapLeft = $('.visor-comp-pane .visor-comp-cap');
  const compCapRight = $('.visor-comp-cap-main');
  const cuenta = $('.visor-cuenta');
  const aviso = $('.visor-aviso');
  const hud = $('.visor-hud');
  const hudSub = $('.visor-hud-sub');
  const hudTitulo = $('.visor-hud-titulo');
  const hudResumen = $('.visor-hud-resumen');
  const hudCue = $('.visor-hud-cue');
  const swipeCue = $('.visor-swipe-cue');
  const volverObraBtn = $('[data-v="volver-obra"]');
  const volverTxt = $('.visor-volver-txt');
  const albumLink = $('[data-v-album]');
  const tiraBtn = $('[data-v="tira"]');
  const infoBtn = $('[data-v="info"]');
  const extraBar = $('.visor-extra-bar');
  const extraTabs = $('.visor-extra-tabs');
  const compararBtn = $('[data-v="comparar"]');
  const filmstrip = $('.visor-filmstrip');
  const storyScroll = $('.visor-story-scroll');
  const storyExtrasWrap = $('.visor-story-extras');
  const extrasGrid = $('.visor-extras-grid');
  const storyVacio = $('.visor-story-vacio');
  const storyObra = $('.visor-story-obra');
  const storyCuenta = $('.visor-story-cuenta');

  const triggers = [];
  let fotos = Array.isArray(payload) ? payload : [];

  if (esModoArticulo) {
    const articulo = document.querySelector('.articulo');
    const items = [];
    if (articulo) {
      const imgs = Array.from(articulo.querySelectorAll('.portada img, .prose img'));
      const vistosOpeners = new Set();

      for (const im of imgs) {
        if (im.closest('.gal-embed-album')) continue;
        const opener = im.closest('[data-gal-abrir]');
        if (opener) {
          if (vistosOpeners.has(opener)) continue;
          vistosOpeners.add(opener);
          const item = resolverItemFoto({
            src: im.currentSrc || im.getAttribute('src') || im.src,
            alt: im.getAttribute('alt') || '',
            width: im.naturalWidth,
            height: im.naturalHeight,
            galAlbum: opener.dataset.galAlbum || '',
            galFoto: opener.dataset.galFoto || '',
            idx: items.length,
            mapaAlbumes,
          });
          if (!item.g) continue;
          items.push(item);
          triggers.push(opener);
          continue;
        }
        if (im.closest('a[href]')) continue;
        const fig = im.closest('figure');
        const cap = fig?.querySelector('figcaption')?.textContent?.trim() || '';
        const src = im.currentSrc || im.getAttribute('src') || im.src;
        if (!src) continue;
        const item = resolverItemFoto({
          src,
          alt: im.getAttribute('alt') || '',
          caption: cap,
          width: im.naturalWidth,
          height: im.naturalHeight,
          idx: items.length,
        });
        items.push(item);
        triggers.push(im);
      }
    }
    fotos = items;
  }

  const ids = fotos.map((f) => f.id);
  const MAX = 8;
  const cache = new Map();
  let actual = -1;
  let abierto = false;
  let S = 1;
  let TX = 0;
  let TY = 0;
  let FIT = 1;
  let mano = false;
  let contextoObraIdx = -1;
  let extraActual = null;
  let enComparacion = false;
  let tiraArmada = false;
  let ultimoFinZoom = 0;
  let abiertoHistoriaEn = 0;
  let visorPushed = false;
  let disparadorPrevio = null;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const hashDeIdx = (idx) =>
    esModoArticulo
      ? `#foto-${encodeURIComponent(ids[idx])}`
      : `#${encodeURIComponent(ids[idx])}`;

  function fuenteActiva() {
    if (extraActual) {
      return {
        w: extraActual.w || 1200,
        h: extraActual.h || 900,
        g: extraActual.src,
        t: extraActual.titulo || '',
        c: extraActual.c || '#18181b',
        dimAuto: !(extraActual.w > 0 && extraActual.h > 0),
      };
    }
    return fotos[actual] || null;
  }

  // ---------- tamaño, zoom y comparativa ----------
  function limitar() {
    const f = fuenteActiva();
    if (!f) return;
    const mx = Math.max(0, (f.w * FIT * S - escena.clientWidth) / 2);
    const my = Math.max(0, (f.h * FIT * S - escena.clientHeight) / 2);
    TX = clamp(TX, -mx, mx);
    TY = clamp(TY, -my, my);
  }

  function aplicar() {
    if (enComparacion) return;
    limitar();
    img.style.transform = `translate(${TX}px, ${TY}px) scale(${S})`;
    const conZoom = S > 1.001;
    escena.classList.toggle('con-zoom', conZoom);
    el.classList.toggle('con-zoom', conZoom);
  }

  function ajustar() {
    const f = fuenteActiva();
    if (!f || !abierto) return;
    if (enComparacion) {
      Object.assign(img.style, {
        width: '',
        height: '',
        marginLeft: '',
        marginTop: '',
        transform: '',
      });
      return;
    }
    const fw = f.w || 1600;
    const fh = f.h || 1000;
    FIT = Math.min((escena.clientWidth - 24) / fw, (escena.clientHeight - 24) / fh);
    const w = fw * FIT;
    const h = fh * FIT;
    Object.assign(img.style, {
      width: `${w}px`,
      height: `${h}px`,
      marginLeft: `${-w / 2}px`,
      marginTop: `${-h / 2}px`,
    });
    aplicar();
  }

  function zoomEn(nuevo, cx = 0, cy = 0) {
    if (enComparacion) return;
    const estabaConZoom = S > 1.001;
    nuevo = clamp(nuevo, 1, MAX);
    const k = nuevo / S;
    TX = cx - (cx - TX) * k;
    TY = cy - (cy - TY) * k;
    S = nuevo;
    if (S < 1.001) {
      S = 1;
      TX = 0;
      TY = 0;
      if (estabaConZoom) ultimoFinZoom = Date.now();
    }
    aplicar();
  }

  const centro = (e) => {
    const r = escena.getBoundingClientRect();
    return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
  };

  function desactivarComparacion() {
    if (!enComparacion) return;
    enComparacion = false;
    el.classList.remove('en-comparacion');
    if (compPane) compPane.hidden = true;
    if (compCapRight) compCapRight.hidden = true;
    if (compararBtn) {
      compararBtn.classList.remove('activo');
      compararBtn.textContent = 'Comparar lado a lado';
    }
    ajustar();
  }

  function toggleComparacion() {
    const origen = fotos[contextoObraIdx];
    if (!origen || !extraActual) return;
    if (enComparacion) {
      desactivarComparacion();
      return;
    }
    S = 1;
    TX = 0;
    TY = 0;
    enComparacion = true;
    el.classList.add('en-comparacion');
    el.classList.remove('con-zoom');
    escena.classList.remove('con-zoom');
    if (compImg) {
      compImg.src = origen.g;
      compImg.alt = origen.t || 'Obra principal';
    }
    if (compCapLeft) compCapLeft.textContent = `Splash · ${origen.t || 'Principal'}`;
    if (compCapRight) {
      compCapRight.textContent = `${extraActual.etiqueta || 'Extra'} · ${extraActual.titulo || ''}`;
      compCapRight.hidden = false;
    }
    if (compPane) compPane.hidden = false;
    if (compararBtn) {
      compararBtn.classList.add('activo');
      compararBtn.textContent = 'Ver solo hoja';
    }
    ajustar();
  }

  // ---------- tira de miniaturas ----------
  function construirFilmstrip() {
    if (tiraArmada || !filmstrip || fotos.length < 2) return;
    tiraArmada = true;
    filmstrip.textContent = '';
    for (let idx = 0; idx < fotos.length; idx++) {
      const f = fotos[idx];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'visor-thumb';
      b.dataset.thumbIdx = String(idx);
      b.setAttribute('aria-label', f.t || `Imagen ${idx + 1}`);
      const im = document.createElement('img');
      im.src = f.m || f.g;
      im.alt = '';
      im.loading = 'lazy';
      im.decoding = 'async';
      b.append(im);
      b.addEventListener('click', () => irA(idx));
      filmstrip.append(b);
    }
  }

  function actualizarFilmstrip(idxActivo) {
    if (!filmstrip) return;
    const thumbs = filmstrip.querySelectorAll('.visor-thumb');
    thumbs.forEach((b, i) => {
      const activa = i === idxActivo;
      b.classList.toggle('activa', activa);
      if (activa && el.classList.contains('con-tira')) {
        b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      }
    });
  }

  // ---------- historia emergente ----------
  function puedeAbrirHistoria() {
    if (!abierto || extraActual) return false;
    const f = fotos[actual];
    return esModoArticulo ? itemTieneFicha(f) : Boolean(f);
  }

  function abrirHistoria() {
    if (!puedeAbrirHistoria()) return;
    abiertoHistoriaEn = Date.now();
    if (storyScroll) storyScroll.scrollTop = 0;
    el.classList.add('con-info');
  }

  function cerrarHistoria() {
    el.classList.remove('con-info');
  }

  // ---------- precarga y render ----------
  const precargarUrl = (clave, url) => {
    if (!clave || !url || cache.has(clave)) return;
    const im = new Image();
    im.decoding = 'async';
    im.src = url;
    cache.set(clave, im);
  };

  const precargar = (i) => {
    const f = fotos[i];
    if (f) precargarUrl(f.id, f.g);
  };

  function cargarImagenStage(clave, src, alt, colorFondo) {
    el.style.setProperty('--visor-c', colorFondo || '#242735');
    img.removeAttribute('src');
    img.alt = '';
    img.style.background = colorFondo || '#222';
    precargarUrl(clave, src);
    const im = cache.get(clave);
    const poner = () => {
      const activo = fuenteActiva();
      if (!activo || activo.g !== src) return;
      if (activo.dimAuto && im?.naturalWidth && im?.naturalHeight) {
        activo.w = im.naturalWidth;
        activo.h = im.naturalHeight;
        activo.dimAuto = false;
      }
      img.src = src;
      img.alt = alt || '';
      img.style.background = '';
      ajustar();
    };
    if (im && im.complete && im.naturalWidth) poner();
    else im?.addEventListener('load', poner, { once: true });
    ajustar();
  }

  function actualizarBarraExtra() {
    if (!extraBar || !extraTabs) return;
    const origen = fotos[contextoObraIdx];
    if (!origen || !extraActual) {
      extraBar.hidden = true;
      extraTabs.textContent = '';
      if (compararBtn) compararBtn.hidden = true;
      return;
    }

    extraBar.hidden = false;
    if (compararBtn) compararBtn.hidden = false;
    extraTabs.textContent = '';

    const btnSplash = document.createElement('button');
    btnSplash.type = 'button';
    btnSplash.className = 'visor-extra-tab';
    btnSplash.textContent = `Splash · ${origen.t || 'Principal'}`;
    btnSplash.addEventListener('click', () => mostrar(contextoObraIdx));
    extraTabs.append(btnSplash);

    for (const ex of origen.extras || []) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'visor-extra-tab' + (extraActual.src === ex.src ? ' activo' : '');
      tab.textContent = ex.etiqueta || ex.titulo || 'Extra';
      tab.addEventListener('click', () => abrirExtraDesdeFicha(ex, contextoObraIdx));
      extraTabs.append(tab);
    }
  }

  function abrirExtraDesdeFicha(ex, origenIdx) {
    if (!ex) return;
    const origen = fotos[origenIdx];
    contextoObraIdx = origenIdx;
    extraActual = ex;
    el.classList.add('en-extra');
    S = 1;
    TX = 0;
    TY = 0;
    cerrarHistoria();

    cargarImagenStage(`extra:${ex.src}`, ex.src, ex.alt || ex.titulo, ex.c || origen?.c || '#18181b');

    if (volverObraBtn) {
      volverObraBtn.hidden = false;
      if (volverTxt) volverTxt.textContent = `Volver a ${origen?.t || 'la obra'}`;
    }
    if (albumLink) albumLink.hidden = true;
    if (infoBtn) infoBtn.hidden = true;
    $('.visor-ant').hidden = true;
    $('.visor-sig').hidden = true;
    cuenta.textContent = ex.etiqueta || 'Model Sheet';
    if (hud) hud.hidden = false;
    if (hudSub) {
      hudSub.textContent = `${origen?.t || 'Obra'} · ${ex.etiqueta || 'Model Sheet'}`;
      hudSub.hidden = false;
    }
    if (hudTitulo) {
      hudTitulo.textContent = ex.titulo || 'Hoja adicional';
      hudTitulo.hidden = false;
    }
    if (hudResumen) hudResumen.hidden = true;
    if (hudCue) hudCue.hidden = true;
    if (swipeCue) swipeCue.hidden = true;
    actualizarBarraExtra();

    if (enComparacion) {
      if (compImg && origen) compImg.src = origen.g;
      if (compCapRight) compCapRight.textContent = `${ex.etiqueta || 'Extra'} · ${ex.titulo || ''}`;
    }
  }

  function poblarExtras(f) {
    if (!storyExtrasWrap || !extrasGrid) return;
    extrasGrid.textContent = '';
    const lista = f.extras || [];
    storyExtrasWrap.hidden = lista.length === 0;
    for (const ex of lista) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'visor-extra-card';
      btn.dataset.extraId = ex.id || '';
      btn.dataset.fotoId = ex.fotoId || '';

      const media = document.createElement('div');
      media.className = 'visor-extra-media';
      const thumb = document.createElement('img');
      thumb.src = ex.thumb || ex.src;
      thumb.alt = ex.alt || ex.titulo || '';
      thumb.loading = 'lazy';
      media.append(thumb);

      const meta = document.createElement('div');
      meta.className = 'visor-extra-meta';
      const tag = document.createElement('span');
      tag.className = 'visor-extra-tag';
      tag.textContent = ex.etiqueta || 'Extra';
      const title = document.createElement('strong');
      title.className = 'visor-extra-title';
      title.textContent = ex.titulo || 'Hoja adicional';
      meta.append(tag, title);

      btn.append(media, meta);
      btn.addEventListener('click', () => {
        abrirExtraDesdeFicha(ex, actual);
      });
      extrasGrid.append(btn);
    }
  }

  function mostrar(i) {
    const f = fotos[i];
    if (!f) return;
    desactivarComparacion();
    actual = i;
    contextoObraIdx = -1;
    extraActual = null;
    el.classList.remove('en-extra');
    S = 1;
    TX = 0;
    TY = 0;
    cerrarHistoria();
    if (volverObraBtn) volverObraBtn.hidden = true;
    actualizarBarraExtra();

    cargarImagenStage(f.id, f.g, f.t || '', f.c || '#222');

    const textoCuenta = `${i + 1} / ${fotos.length}`;
    cuenta.textContent = textoCuenta;
    if (storyCuenta) storyCuenta.textContent = textoCuenta;
    if (storyObra) storyObra.textContent = f.t || 'Obra';

    const conFicha = esModoArticulo ? itemTieneFicha(f) : true;
    if (tiraBtn) tiraBtn.hidden = fotos.length < 2;
    if (infoBtn) infoBtn.hidden = !conFicha;

    if (albumLink) {
      if (f.albumUrl) {
        albumLink.href = f.albumUrl;
        albumLink.textContent = `${f.albumTitulo || 'Ver álbum'} ↗`;
        albumLink.hidden = false;
      } else {
        albumLink.hidden = true;
        albumLink.removeAttribute('href');
      }
    }

    // HUD inferior sobre la imagen
    if (hudSub) {
      hudSub.textContent = f.sub || '';
      hudSub.hidden = !f.sub;
    }
    const tituloVisible = f.t || (f.esGaleria !== false ? 'Sin título' : '');
    if (hudTitulo) {
      hudTitulo.textContent = tituloVisible;
      hudTitulo.hidden = !tituloVisible;
    }
    if (hudResumen) {
      hudResumen.textContent = f.resumen || '';
      hudResumen.hidden = !f.resumen;
    }
    if (hudCue) hudCue.hidden = !(conFicha && f.tieneHistoria);
    if (swipeCue) swipeCue.hidden = !(conFicha && f.tieneHistoria);
    if (hud) {
      hud.hidden = !(f.albumUrl || f.sub || tituloVisible || f.resumen || (conFicha && f.tieneHistoria));
    }

    // Panel emergente de ficha/historia
    const subEl = $('.visor-sub');
    if (subEl) {
      const textoSub = f.hs || f.sub || '';
      subEl.textContent = textoSub;
      subEl.hidden = !textoSub;
    }
    $('.visor-titulo').textContent = f.ht || f.t || 'Sin título';

    const fechaTxt = f.f
      ? new Date(`${f.f}T12:00:00`).toLocaleDateString('es', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : '';
    const fechaEl = $('.visor-fecha');
    if (fechaEl) {
      fechaEl.textContent = fechaTxt;
      fechaEl.hidden = !fechaTxt;
    }

    const etq = $('.visor-etq');
    if (etq) {
      const listaEtq = f.e || [];
      etq.textContent = listaEtq.length ? (fechaTxt ? '· ' : '') + listaEtq.join(' · ') : '';
      etq.hidden = listaEtq.length === 0;
    }

    const descEl = $('.visor-desc');
    if (descEl) {
      descEl.innerHTML = f.d || '';
      descEl.hidden = !f.d;
    }
    if (storyVacio) {
      storyVacio.hidden = Boolean(f.d || (f.extras && f.extras.length));
    }

    poblarExtras(f);
    actualizarFilmstrip(i);

    $('.visor-ant').hidden = i === 0;
    $('.visor-sig').hidden = i === fotos.length - 1;
    precargar(i + 1);
    precargar(i - 1);
  }

  function abrir(i) {
    if (!abierto) {
      abierto = true;
      el.hidden = false;
      document.documentElement.classList.add('visor-abierto');
      construirFilmstrip();
    }
    mostrar(i);
  }

  function cerrarVista() {
    if (!abierto) return;
    abierto = false;
    el.hidden = true;
    if (pista) pista.style.transform = '';
    cerrarHistoria();
    desactivarComparacion();
    el.classList.remove('con-tira');
    if (filmstrip) filmstrip.hidden = true;
    extraActual = null;
    contextoObraIdx = -1;
    document.documentElement.classList.remove('visor-abierto');
    img.removeAttribute('src');
    const fallback = esModoArticulo
      ? triggers[actual]
      : document.querySelector(`.foto[data-i="${actual}"]`);
    const foco = disparadorPrevio || fallback;
    foco?.focus({ preventScroll: true });
    if (!esModoArticulo && fallback) fallback.scrollIntoView({ block: 'nearest' });
    disparadorPrevio = null;
  }

  const reducir = matchMedia('(prefers-reduced-motion: reduce)');
  const irA = (i) => {
    if (i < 0 || i >= fotos.length || (i === actual && !extraActual)) return;
    const dir = i > actual ? 1 : -1;
    const nuevoHash = hashDeIdx(i);
    const nuevoEstado = history.state?.visorLocal
      ? { ...history.state, visorFoto: ids[i] }
      : history.state;
    history.replaceState(nuevoEstado, '', `${location.pathname}${location.search}${nuevoHash}`);
    if (pista) pista.style.transform = '';
    if (reducir.matches || enComparacion) {
      mostrar(i);
      return;
    }
    const g = pista.cloneNode(true);
    g.classList.add('visor-fantasma');
    escena.append(g);
    g.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translateX(${-dir * 70}px)`, opacity: 0 },
      ],
      { duration: 220, easing: 'ease-in' },
    ).onfinish = () => g.remove();
    mostrar(i);
    pista.animate(
      [
        { transform: `translateX(${dir * 70}px)`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 240, easing: 'ease-out' },
    );
  };

  const limpiarHashLocal = () => {
    if (location.hash) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  };

  const cerrar = () => {
    if (!abierto) return;
    const deboPop = visorPushed && Boolean(history.state?.visorLocal);
    visorPushed = false;
    cerrarVista();
    if (deboPop) {
      history.back();
      window.setTimeout(() => {
        if (!abierto) limpiarHashLocal();
      }, 120);
    } else {
      limpiarHashLocal();
    }
  };

  const segunHash = () => {
    visorPushed = Boolean(history.state?.visorLocal);
    const hash = decodeURIComponent(location.hash.slice(1));
    if (esModoArticulo) {
      if (hash.startsWith('foto-')) {
        const id = hash.slice(5);
        const i = ids.indexOf(id);
        if (i >= 0) {
          abrir(i);
          return;
        }
      }
      cerrarVista();
      return;
    }
    const i = ids.indexOf(hash);
    if (i >= 0) abrir(i);
    else cerrarVista();
  };

  // ---------- compartir ----------
  let avisoTimeout;
  const decir = (m) => {
    aviso.textContent = m;
    aviso.hidden = false;
    clearTimeout(avisoTimeout);
    avisoTimeout = setTimeout(() => (aviso.hidden = true), 2000);
  };

  async function compartir() {
    const f = fotos[actual];
    if (!f) return;
    const url = urlCompartirItem({
      item: f,
      origin: location.origin,
      pathname: location.pathname,
    });
    if (navigator.share) {
      try {
        await navigator.share({ title: f.t || document.title, url });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      decir('Enlace copiado');
    } catch {
      prompt('Copia el enlace:', url);
    }
  }

  function toggleTira() {
    if (!filmstrip || fotos.length < 2) return;
    construirFilmstrip();
    const visible = el.classList.toggle('con-tira');
    filmstrip.hidden = !visible;
    if (visible) actualizarFilmstrip(actual);
  }

  const abrirDesdeDisparador = (idx, origen) => {
    if (!fotos[idx]) return;
    disparadorPrevio = origen;
    visorPushed = true;
    history.pushState(
      { visorLocal: true, visorFoto: ids[idx] },
      '',
      `${location.pathname}${location.search}${hashDeIdx(idx)}`,
    );
    abrir(idx);
  };

  // ---------- eventos ----------
  if (esModoArticulo) {
    triggers.forEach((tr, idx) => {
      const f = fotos[idx];
      if (!tr.matches('a')) {
        tr.classList.add('art-img-zoomable');
        tr.tabIndex = 0;
        tr.setAttribute('role', 'button');
        tr.setAttribute(
          'aria-label',
          f?.t ? `Ampliar imagen: ${f.t}` : `Ampliar imagen ${idx + 1}`,
        );
        tr.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            abrirDesdeDisparador(idx, tr);
          }
        });
      }
      tr.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        abrirDesdeDisparador(idx, tr);
      });
    });
  } else {
    document.querySelectorAll('.foto').forEach((a) =>
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        const idx = Number(a.dataset.i);
        if (!Number.isFinite(idx) || !fotos[idx]) return;
        e.preventDefault();
        abrirDesdeDisparador(idx, a);
      }),
    );
  }

  addEventListener('popstate', segunHash);
  addEventListener('hashchange', segunHash);
  addEventListener('resize', ajustar);
  new ResizeObserver(ajustar).observe(escena);

  el.addEventListener('click', (e) => {
    const v = e.target.closest('[data-v]')?.dataset.v;
    if (!v) return;
    if (v === 'cerrar') cerrar();
    else if (v === 'ant') irA(actual - 1);
    else if (v === 'sig') irA(actual + 1);
    else if (v === 'info') {
      if (el.classList.contains('con-info')) cerrarHistoria();
      else abrirHistoria();
    } else if (v === 'cerrar-historia') {
      cerrarHistoria();
    } else if (v === 'volver-obra') {
      if (contextoObraIdx >= 0) mostrar(contextoObraIdx);
    } else if (v === 'comparar') {
      toggleComparacion();
    } else if (v === 'tira') {
      toggleTira();
    } else if (v === 'compartir') compartir();
    else if (v === 'mas') zoomEn(S * 1.5);
    else if (v === 'menos') zoomEn(S / 1.5);
  });

  addEventListener('keydown', (e) => {
    if (!abierto) return;
    const k = e.key;
    const historiaAbierta = el.classList.contains('con-info');

    if (k === 'Escape') {
      if (historiaAbierta) {
        cerrarHistoria();
        return;
      }
      if (enComparacion) {
        desactivarComparacion();
        return;
      }
      if (extraActual && contextoObraIdx >= 0) {
        mostrar(contextoObraIdx);
        return;
      }
      cerrar();
      return;
    }

    if (k === 'i' || k === 'I') {
      if (historiaAbierta) cerrarHistoria();
      else abrirHistoria();
      return;
    }

    if (k === 't' || k === 'T') {
      if (!historiaAbierta) toggleTira();
      return;
    }

    if (historiaAbierta) {
      if (k === 'ArrowUp' && storyScroll && storyScroll.scrollTop <= 0) {
        e.preventDefault();
        cerrarHistoria();
      }
      return;
    }

    if (k === ' ') {
      e.preventDefault();
      if (!mano) {
        mano = true;
        escena.classList.add('mano');
      }
      return;
    }

    if (k === '+' || k === '=') zoomEn(S * 1.5);
    else if (k === '-' || k === '_') zoomEn(S / 1.5);
    else if (k === '0') zoomEn(1);
    else if (k.startsWith('Arrow')) {
      if (S > 1) {
        e.preventDefault();
        const p = 90;
        if (k === 'ArrowLeft') TX += p;
        if (k === 'ArrowRight') TX -= p;
        if (k === 'ArrowUp') TY += p;
        if (k === 'ArrowDown') TY -= p;
        aplicar();
      } else if (k === 'ArrowDown' && puedeAbrirHistoria()) {
        e.preventDefault();
        abrirHistoria();
      } else if (!extraActual && k === 'ArrowLeft') irA(actual - 1);
      else if (!extraActual && k === 'ArrowRight') irA(actual + 1);
    }
  });

  addEventListener('keyup', (e) => {
    if (e.key === ' ') {
      mano = false;
      escena.classList.remove('mano');
    }
  });
  addEventListener('blur', () => {
    mano = false;
    escena.classList.remove('mano');
  });

  escena.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (
        !e.ctrlKey &&
        e.deltaY > 18 &&
        S <= 1.001 &&
        puedeAbrirHistoria() &&
        !el.classList.contains('con-info') &&
        Date.now() - ultimoFinZoom > 350
      ) {
        abrirHistoria();
        return;
      }
      const [cx, cy] = centro(e);
      zoomEn(S * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), cx, cy);
    },
    { passive: false },
  );

  if (storyScroll) {
    let sy0 = 0;
    let sx0 = 0;
    let swipeHistoriaActivo = false;

    storyScroll.addEventListener(
      'wheel',
      (e) => {
        if (
          el.classList.contains('con-info') &&
          storyScroll.scrollTop <= 0 &&
          e.deltaY < -36 &&
          Date.now() - abiertoHistoriaEn > 450
        ) {
          e.preventDefault();
          cerrarHistoria();
        }
      },
      { passive: false },
    );

    storyScroll.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || storyScroll.scrollTop > 0) return;
      sy0 = e.clientY;
      sx0 = e.clientX;
      swipeHistoriaActivo = true;
    });

    storyScroll.addEventListener('pointerup', (e) => {
      if (!swipeHistoriaActivo) return;
      swipeHistoriaActivo = false;
      const dy = e.clientY - sy0;
      const dx = e.clientX - sx0;
      if (storyScroll.scrollTop <= 0 && dy > 70 && Math.abs(dy) > Math.abs(dx) * 1.4) {
        cerrarHistoria();
      }
    });
  }

  escena.addEventListener('dblclick', (e) => {
    if (enComparacion) return;
    const [cx, cy] = centro(e);
    zoomEn(S > 1.01 ? 1 : 2.5, cx, cy);
  });

  const punteros = new Map();
  let d0 = 0;
  let inicio = null;
  let ultimoToque = 0;
  let mov = 0;
  let fuePinch = false;
  let deslizando = false;
  let suprimirClickHasta = 0;

  escena.addEventListener('pointerdown', (e) => {
    try {
      escena.setPointerCapture(e.pointerId);
    } catch {}
    if (punteros.size === 0) {
      fuePinch = false;
      deslizando = false;
      inicio = { x: e.clientX, y: e.clientY };
      mov = 0;
    }
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (punteros.size === 2) {
      fuePinch = true;
      deslizando = false;
      if (pista) pista.style.transform = '';
      const [a, b] = [...punteros.values()];
      d0 = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });

  escena.addEventListener('pointermove', (e) => {
    const p = punteros.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    mov += Math.abs(dx) + Math.abs(dy);
    if (punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = escena.getBoundingClientRect();
      const cx = (a.x + b.x) / 2 - r.left - r.width / 2;
      const cy = (a.y + b.y) / 2 - r.top - r.height / 2;
      if (d0) {
        const res = calcularPinch({
          distActual: d,
          distAnterior: d0,
          escalaActual: S,
          min: 1,
          max: MAX,
          cx,
          cy,
          tx: TX,
          ty: TY,
        });
        const estabaConZoom = S > 1.001;
        S = res.escala;
        TX = res.tx;
        TY = res.ty;
        if (S <= 1.001 && estabaConZoom) ultimoFinZoom = Date.now();
        aplicar();
      }
      d0 = d;
    } else if (S > 1.01 || (mano && e.pointerType === 'mouse')) {
      TX += dx;
      TY += dy;
      aplicar();
    } else if (
      punteros.size === 1 &&
      !fuePinch &&
      !enComparacion &&
      !extraActual &&
      !el.classList.contains('con-info') &&
      fotos.length > 1 &&
      inicio &&
      pista
    ) {
      const dxTotal = e.clientX - inicio.x;
      const dyTotal = e.clientY - inicio.y;
      if (deslizando || (Math.abs(dxTotal) > 12 && Math.abs(dxTotal) > Math.abs(dyTotal) * 1.25)) {
        deslizando = true;
        pista.style.transform = `translateX(${dxTotal * 0.45}px)`;
      }
    }
  });

  const soltar = (e) => {
    const p = punteros.get(e.pointerId);
    if (!p) return;
    punteros.delete(e.pointerId);
    if (punteros.size < 2) d0 = 0;

    if (punteros.size === 0) {
      const eraDeslizando = deslizando;
      deslizando = false;
      if (pista) pista.style.transform = '';

      if (inicio && !fuePinch && e.type === 'pointerup') {
        const dx = e.clientX - inicio.x;
        const dy = e.clientY - inicio.y;
        const accion = evaluarDeslizamiento({
          dx,
          dy,
          escala: S,
          permitirHistoria: !enComparacion && puedeAbrirHistoria(),
          umbralHorizontal: 52,
          umbralVertical: 55,
        });
        if (accion === 'historia') {
          suprimirClickHasta = Date.now() + 350;
          abrirHistoria();
        } else if (accion === 'sig' && !extraActual && !enComparacion && fotos.length > 1) {
          suprimirClickHasta = Date.now() + 350;
          irA(actual + 1);
        } else if (accion === 'ant' && !extraActual && !enComparacion && fotos.length > 1) {
          suprimirClickHasta = Date.now() + 350;
          irA(actual - 1);
        } else if (!eraDeslizando && e.pointerType !== 'mouse' && mov < 12 && !enComparacion) {
          suprimirClickHasta = Date.now() + 350;
          const ahora = Date.now();
          if (ahora - ultimoToque < 320) {
            const [cx, cy] = centro(e);
            zoomEn(S > 1.01 ? 1 : 2.5, cx, cy);
            ultimoToque = 0;
          } else {
            ultimoToque = ahora;
          }
        }
      }
      inicio = null;
      window.setTimeout(() => {
        mov = 0;
        fuePinch = false;
      }, 0);
    }
  };

  escena.addEventListener('click', (e) => {
    if (Date.now() < suprimirClickHasta || fuePinch || mov >= 12 || extraActual || el.classList.contains('con-info')) return;
    const r = img.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
    const m = escena.getBoundingClientRect();
    irA(actual + (e.clientX > m.left + m.width / 2 ? 1 : -1));
  });

  escena.addEventListener('pointerup', soltar);
  escena.addEventListener('pointercancel', soltar);

  if (location.hash) segunHash();
}
