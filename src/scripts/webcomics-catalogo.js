// Controlador interactivo del catálogo digital de webcomics:
// slides del escaparate principal (con arrastre, teclado y pausa),
// inclinación 3D sutil en portadas flotantes, filtros y carrusel de estantería.

const reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
const esTactil = window.matchMedia('(hover: none), (pointer: coarse)');

function iniciarShowcase(showcase) {
  const slides = Array.from(showcase.querySelectorAll('[data-wc-slide]'));
  const backdrops = Array.from(showcase.querySelectorAll('[data-wc-backdrop]'));
  const puntos = Array.from(showcase.querySelectorAll('[data-wc-dot]'));
  const prevBtn = showcase.querySelector('[data-wc-prev]');
  const nextBtn = showcase.querySelector('[data-wc-next]');
  const playBtn = showcase.querySelector('[data-wc-autoplay]');
  const contadorEl = showcase.querySelector('[data-wc-counter]');
  const total = slides.length;
  if (total === 0) return;

  let actual = Math.max(
    0,
    slides.findIndex((s) => s.classList.contains('activa')),
  );
  let pausado = reducirMovimiento.matches || total < 2;
  let timer = null;
  const DURACION = 6800;

  const sincronizarAcento = (slide) => {
    const color = slide?.dataset.color || 'morado';
    showcase.style.setProperty('--wc-accent', `var(--c-${color})`);
    showcase.style.setProperty('--wc-accent-ink', `var(--t-${color}, #121212)`);
  };

  const formatearIndice = (n) => `${String(n + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;

  const actualizarAutoplayUI = () => {
    if (!playBtn) return;
    playBtn.setAttribute('aria-pressed', String(pausado));
    playBtn.setAttribute(
      'aria-label',
      pausado ? 'Reanudar rotación automática' : 'Pausar rotación automática',
    );
    playBtn.dataset.estado = pausado ? 'pausado' : 'activo';
  };

  const detenerTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const programarSiguiente = () => {
    detenerTimer();
    showcase.classList.remove('wc-ticking');
    if (pausado || total < 2 || reducirMovimiento.matches) return;
    void showcase.offsetWidth;
    showcase.classList.add('wc-ticking');
    timer = window.setTimeout(() => {
      irA(actual + 1, { desdeAuto: true });
    }, DURACION);
  };

  const irA = (indice, { desdeAuto = false } = {}) => {
    const destino = ((indice % total) + total) % total;
    if (destino === actual && !desdeAuto) return;
    actual = destino;

    slides.forEach((s, i) => {
      const esActiva = i === actual;
      s.classList.toggle('activa', esActiva);
      s.setAttribute('aria-hidden', String(!esActiva));
      if (esActiva) s.removeAttribute('inert');
      else s.setAttribute('inert', '');
    });

    backdrops.forEach((b, i) => {
      b.classList.toggle('activa', i === actual);
    });

    puntos.forEach((p, i) => {
      const esActivo = i === actual;
      p.classList.toggle('activo', esActivo);
      p.setAttribute('aria-selected', String(esActivo));
    });

    if (contadorEl) contadorEl.textContent = formatearIndice(actual);
    sincronizarAcento(slides[actual]);
    programarSiguiente();
  };

  // Inicializa atributos de accesibilidad y acento inicial
  slides.forEach((s, i) => {
    const esActiva = i === actual;
    s.setAttribute('aria-hidden', String(!esActiva));
    if (esActiva) s.removeAttribute('inert');
    else s.setAttribute('inert', '');
  });
  sincronizarAcento(slides[actual]);
  if (contadorEl) contadorEl.textContent = formatearIndice(actual);
  showcase.style.setProperty('--wc-auto-ms', `${DURACION}ms`);
  actualizarAutoplayUI();

  if (total > 1) {
    prevBtn?.addEventListener('click', () => irA(actual - 1));
    nextBtn?.addEventListener('click', () => irA(actual + 1));
    puntos.forEach((p, i) => {
      p.addEventListener('click', () => irA(i));
    });

    playBtn?.addEventListener('click', () => {
      pausado = !pausado;
      actualizarAutoplayUI();
      if (pausado) {
        detenerTimer();
        showcase.classList.remove('wc-ticking');
      } else {
        programarSiguiente();
      }
    });

    // Navegación con teclado cuando el foco está dentro del escaparate
    showcase.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        irA(actual + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        irA(actual - 1);
      }
    });

    // Arrastre horizontal con puntero (swipe natural en trackpad / táctil / ratón)
    let startX = null;
    let startY = null;
    const areaSwipe = showcase.querySelector('[data-wc-swipe]') || showcase;
    areaSwipe.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button')) return;
      startX = e.clientX;
      startY = e.clientY;
    });
    areaSwipe.addEventListener('pointerup', (e) => {
      if (startX === null || startY === null) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      startX = null;
      startY = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        irA(dx < 0 ? actual + 1 : actual - 1);
      }
    });
    areaSwipe.addEventListener('pointercancel', () => {
      startX = null;
      startY = null;
    });

    // Pausa suave al pasar el cursor o enfocar dentro
    showcase.addEventListener('mouseenter', () => {
      detenerTimer();
      showcase.classList.remove('wc-ticking');
    });
    showcase.addEventListener('mouseleave', () => {
      if (!pausado) programarSiguiente();
    });
    showcase.addEventListener('focusin', () => {
      detenerTimer();
      showcase.classList.remove('wc-ticking');
    });
    showcase.addEventListener('focusout', () => {
      if (!pausado && !showcase.contains(document.activeElement)) programarSiguiente();
    });

    programarSiguiente();
  }

  // Efecto de inclinación 3D sutil sobre la pila flotante de portadas
  if (!reducirMovimiento.matches && !esTactil.matches) {
    const stacks = showcase.querySelectorAll('[data-wc-tilt]');
    stacks.forEach((stack) => {
      const reset = () => {
        stack.style.setProperty('--rx', '0deg');
        stack.style.setProperty('--ry', '0deg');
        stack.style.setProperty('--px', '0px');
        stack.style.setProperty('--py', '0px');
      };
      stack.addEventListener('pointermove', (e) => {
        const r = stack.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        stack.style.setProperty('--ry', `${(nx * 10).toFixed(2)}deg`);
        stack.style.setProperty('--rx', `${(-ny * 8).toFixed(2)}deg`);
        stack.style.setProperty('--px', `${(nx * 12).toFixed(1)}px`);
        stack.style.setProperty('--py', `${(ny * 8).toFixed(1)}px`);
      });
      stack.addEventListener('pointerleave', reset);
    });
  }
}

function iniciarDeck(deckRoot) {
  const filtros = Array.from(deckRoot.querySelectorAll('[data-wc-filter]'));
  const cards = Array.from(deckRoot.querySelectorAll('[data-wc-card]'));
  const conteoEl = deckRoot.querySelector('[data-wc-deck-count]');
  const vacioEl = deckRoot.querySelector('[data-wc-deck-empty]');
  const rail = deckRoot.querySelector('[data-wc-rail]');
  const scrollPrev = deckRoot.querySelector('[data-wc-scroll-prev]');
  const scrollNext = deckRoot.querySelector('[data-wc-scroll-next]');
  const scrollWrap = deckRoot.querySelector('[data-wc-scroll-nav]');

  const actualizarScrollBtns = () => {
    if (!rail || !scrollWrap) return;
    const hayOverflow = rail.scrollWidth > rail.clientWidth + 8;
    scrollWrap.hidden = !hayOverflow;
    if (!hayOverflow) return;
    if (scrollPrev) scrollPrev.disabled = rail.scrollLeft <= 4;
    if (scrollNext) scrollNext.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
  };

  if (filtros.length > 0) {
    filtros.forEach((btn) => {
      btn.addEventListener('click', () => {
        const valor = btn.dataset.wcFilter || 'todos';
        filtros.forEach((b) => {
          const activo = b === btn;
          b.classList.toggle('activo', activo);
          b.setAttribute('aria-pressed', String(activo));
        });
        let visibles = 0;
        cards.forEach((card) => {
          const match = valor === 'todos' || card.dataset.modo === valor;
          card.hidden = !match;
          if (match) visibles += 1;
        });
        if (conteoEl) {
          const singular = conteoEl.dataset.sing || 'elemento';
          const plural = conteoEl.dataset.plur || 'elementos';
          conteoEl.textContent = `${visibles} ${visibles === 1 ? singular : plural}`;
        }
        if (vacioEl) vacioEl.hidden = visibles > 0;
        if (rail) rail.scrollLeft = 0;
        requestAnimationFrame(actualizarScrollBtns);
      });
    });
  }

  if (rail && (scrollPrev || scrollNext)) {
    const paso = () => Math.max(300, Math.round(rail.clientWidth * 0.78));
    scrollPrev?.addEventListener('click', () => {
      rail.scrollBy({ left: -paso(), behavior: reducirMovimiento.matches ? 'auto' : 'smooth' });
    });
    scrollNext?.addEventListener('click', () => {
      rail.scrollBy({ left: paso(), behavior: reducirMovimiento.matches ? 'auto' : 'smooth' });
    });
    rail.addEventListener('scroll', actualizarScrollBtns, { passive: true });
    window.addEventListener('resize', actualizarScrollBtns);
    requestAnimationFrame(actualizarScrollBtns);
  }
}

document.querySelectorAll('[data-wc-showcase]').forEach(iniciarShowcase);
document.querySelectorAll('[data-wc-deck]').forEach(iniciarDeck);
