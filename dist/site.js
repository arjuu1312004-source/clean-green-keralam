const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
if ('IntersectionObserver' in window && !motionPreference.matches) {
  document.documentElement.classList.add('motion');
  const revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in-view');
      revealObserver.unobserve(entry.target);
    }
  }, { threshold: 0.09 });
  document.querySelectorAll('.reveal').forEach((item) => revealObserver.observe(item));
}

const menu = document.querySelector('.menu-toggle');
const nav = document.getElementById('main-nav');
document.documentElement.classList.add('enhanced');
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
nav.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
document.addEventListener('click', (event) => {
  if (menu.getAttribute('aria-expanded') === 'true' && !nav.contains(event.target) && !menu.contains(event.target)) {
    setMenu(false);
  }
});
matchMedia('(min-width: 671px)').addEventListener('change', (event) => {
  if (event.matches) setMenu(false);
});

const dialog = document.getElementById('film-dialog');
const player = dialog.querySelector('video');
const filmError = dialog.querySelector('.film-error');
let activeFilm;
if (typeof dialog.showModal === 'function') {
  document.querySelectorAll('[data-film]').forEach((film) => {
    film.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      activeFilm = film;
      dialog.querySelector('h2').textContent = film.dataset.title;
      filmError.hidden = true;
      filmError.querySelector('a').href = film.href;
      player.poster = film.dataset.poster;
      player.src = film.href;
      dialog.showModal();
      player.play().catch(() => {});
    });
  });
  player.addEventListener('error', () => {
    if (dialog.open) filmError.hidden = false;
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    player.pause();
    player.removeAttribute('src');
    player.load();
    activeFilm?.focus();
  });
}

/* Inkwell-inspired damped scroll choreography from hero to footer */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (p, a, b) => clamp((p - a) / (b - a));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (dt, tau) => 1 - Math.exp(-dt / tau);

function initScrollComic() {
  if (motionPreference.matches) return;

  const main = document.getElementById('main');
  const hero = document.querySelector('.hero');
  const heroEvent = document.querySelector('.hero-event');
  const heroHint = document.querySelector('.hero-scroll-hint');
  const footer = document.querySelector('.footer');
  if (!main || !hero) return;

  document.querySelectorAll('.reveal').forEach((el) => el.setAttribute('data-comic-managed', ''));

  const typeItems = Array.from(document.querySelectorAll('[data-typewriter]')).map((el) => {
    const text = el.textContent.trim();
    el.textContent = '';
    el.classList.add('isc-type');
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = text;
    const ghost = document.createElement('span');
    ghost.className = 'isc-type-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.textContent = text;
    const liveWrap = document.createElement('span');
    liveWrap.setAttribute('aria-hidden', 'true');
    const typed = document.createElement('span');
    const caret = document.createElement('i');
    caret.className = 'isc-caret';
    liveWrap.append(typed, caret);
    el.append(sr, ghost, liveWrap);
    return { el, text, typed, caret, lastN: -1, isHero: el.classList.contains('hero-intro') };
  });

  const impact = document.querySelector('[data-comic-panel="impact"]');
  const missionIntro = document.querySelector('[data-comic-surface="mission"]');
  const pillars = Array.from(document.querySelectorAll('.pillar'));
  const launchCard = document.querySelector('[data-comic-surface="launch"]');
  const poster = document.querySelector('.poster');
  const guestCards = Array.from(document.querySelectorAll('.guest-card'));
  const filmsHeading = document.querySelector('[data-comic-surface="films"]');
  const films = Array.from(document.querySelectorAll('.film'));
  const coverage = document.querySelector('.coverage');
  const peopleCard = document.querySelector('[data-comic-surface="people"]');
  const portraitMain = document.querySelector('.portrait > img:first-child');
  const participateCard = document.querySelector('[data-comic-surface="participate"]');

  let vh = window.innerHeight || 900;
  let vw = window.innerWidth || 1280;
  let maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
  let heroHeight = hero.offsetHeight || 620;
  let targetY = window.scrollY;
  let smoothY = targetY;
  let lastNow = performance.now();
  let startNow = lastNow;
  let rafId = 0;

  const trackedEls = [
    impact, missionIntro, ...pillars, launchCard, poster, ...guestCards,
    filmsHeading, ...films, coverage, peopleCard, participateCard, footer,
    ...typeItems.map((t) => t.el),
  ].filter(Boolean);
  const metrics = new Map();

  const measure = () => {
    vh = window.innerHeight || 900;
    vw = window.innerWidth || 1280;
    maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    heroHeight = hero.offsetHeight || 620;
    const scrollY = window.scrollY;
    for (const el of trackedEls) {
      const prevTransform = el.style.transform;
      el.style.transform = '';
      const rect = el.getBoundingClientRect();
      metrics.set(el, { top: rect.top + scrollY, height: rect.height });
      el.style.transform = prevTransform;
    }
  };

  /* Progress of an element relative to current smoothed scroll position using cached metrics (zero reflow per frame). */
  const elementEnter = (el, lead = 0.92, finish = 0.48) => {
    const m = el ? metrics.get(el) : null;
    if (!m) return 1;
    const viewTop = m.top - smoothY;
    return easeOut(clamp((vh * lead - viewTop) / (vh * (lead - finish))));
  };

  const elementExit = (el) => {
    const m = el ? metrics.get(el) : null;
    if (!m) return 0;
    const viewBottom = m.top + m.height - smoothY;
    return easeInOut(clamp((vh * 0.32 - viewBottom) / (vh * 0.45)));
  };

  const setBox = (el, x, y, s = 1, rx = 0, rz = 0, op = 1) => {
    if (!el) return;
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(4)}) rotateX(${rx.toFixed(2)}deg) rotate(${rz.toFixed(2)}deg)`;
    el.style.opacity = op.toFixed(3);
  };

  const render = (now) => {
    if (motionPreference.matches) {
      rafId = 0;
      return;
    }
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    const intro = clamp((now - startNow) / 1100);
    smoothY += (targetY - smoothY) * damp(dt, 0.14);
    const mobile = vw < 670;
    const progress = clamp(smoothY / maxScroll);

    /* Ch I: Hero page-open, camera pull-back & tilt-away */
    const open = easeOut(span(intro, 0.02, 0.62));
    hero.style.setProperty('--isc-open', open.toFixed(4));
    const heroOut = easeInOut(span(smoothY, 0, Math.max(360, heroHeight * 0.95)));
    const heroZoom = lerp(1.12, 1.0, easeOut(intro)) + heroOut * 0.08;
    hero.style.setProperty('--isc-hero-zoom', heroZoom.toFixed(4));
    setBox(hero, 0, -heroOut * (mobile ? 12 : 26), lerp(1, 0.97, heroOut), heroOut * (mobile ? 4 : 9), 0, 1);

    if (heroEvent && !mobile) {
      const evIn = easeOut(span(intro, 0.35, 0.95));
      setBox(heroEvent, (1 - evIn) * 42 + heroOut * 28, (1 - evIn) * 16 - heroOut * 14, 1, 0, (1 - evIn) * 2.5, evIn);
    } else if (heroEvent) {
      heroEvent.style.transform = '';
      heroEvent.style.opacity = '';
    }
    if (heroHint) {
      heroHint.style.opacity = String(0.72 * span(intro, 0.7, 1) * (1 - span(smoothY, 8, 90)));
    }

    if (impact) {
      const impIn = elementEnter(impact, 0.96, 0.65);
      setBox(impact, 0, (1 - impIn) * 26, lerp(0.985, 1, impIn), (1 - impIn) * -4, 0, lerp(0.35, 1, impIn));
    }

    /* Ch II: Mission heading + alternating side-sliding pillars */
    if (missionIntro) {
      const mIn = elementEnter(missionIntro, 0.95, 0.55);
      const mOut = elementExit(missionIntro);
      setBox(missionIntro, 0, (1 - mIn) * 28 - mOut * 18, lerp(0.98, 1, mIn), (1 - mIn) * -6 + mOut * 5, 0, lerp(0.25, 1, mIn));
    }
    pillars.forEach((p, idx) => {
      const k = elementEnter(p, 0.96 - idx * 0.02, 0.62 - idx * 0.02);
      const dir = idx % 2 === 0 ? -1 : 1;
      const sx = mobile ? 0 : (1 - k) * dir * 28;
      const rz = mobile ? 0 : (1 - k) * dir * 1.8;
      setBox(p, sx, (1 - k) * 30, lerp(0.96, 1, k), 0, rz, lerp(0.2, 1, k));
    });

    /* Ch III: Inauguration panel + poster inset + opposite-sliding guest cards */
    if (launchCard) {
      const lIn = elementEnter(launchCard, 0.95, 0.52);
      const lOut = elementExit(launchCard);
      setBox(launchCard, 0, (1 - lIn) * 36 - lOut * 20, lerp(0.97, 1, lIn), (1 - lIn) * -7 + lOut * 6, 0, lerp(0.25, 1, lIn));
    }
    if (poster) {
      const pIn = elementEnter(poster, 0.95, 0.52);
      setBox(poster, mobile ? 0 : (1 - pIn) * 34, (1 - pIn) * 18, lerp(0.95, 1, pIn), 0, mobile ? 0 : (1 - pIn) * 2.2, lerp(0.35, 1, pIn));
    }
    guestCards.forEach((g, idx) => {
      const gk = elementEnter(g, 0.96, 0.58);
      const dir = idx === 0 ? -1 : 1;
      setBox(g, mobile ? 0 : (1 - gk) * dir * 32, (1 - gk) * 22, lerp(0.97, 1, gk), 0, mobile ? 0 : (1 - gk) * dir * 1.4, lerp(0.25, 1, gk));
    });

    /* Ch IV: Campaign films & coverage */
    if (filmsHeading) {
      const fhIn = elementEnter(filmsHeading, 0.95, 0.62);
      setBox(filmsHeading, 0, (1 - fhIn) * 24, 1, (1 - fhIn) * -5, 0, lerp(0.25, 1, fhIn));
    }
    films.forEach((f, idx) => {
      const fk = elementEnter(f, 0.95, 0.56);
      const dir = idx === 0 ? -1 : 1;
      setBox(f, mobile ? 0 : (1 - fk) * dir * 24, (1 - fk) * 28, lerp(0.97, 1, fk), 0, 0, lerp(0.25, 1, fk));
    });
    if (coverage) {
      const ck = elementEnter(coverage, 0.97, 0.66);
      setBox(coverage, 0, (1 - ck) * 20, 1, 0, 0, lerp(0.25, 1, ck));
    }

    /* Ch V: Leadership panel + portrait parallax */
    if (peopleCard) {
      const pk = elementEnter(peopleCard, 0.96, 0.62);
      const pOut = elementExit(peopleCard);
      setBox(peopleCard, 0, (1 - pk) * 32 - pOut * 18, lerp(0.97, 1, pk), (1 - pk) * -7 + pOut * 6, 0, lerp(0.25, 1, pk));
      const pm = metrics.get(peopleCard);
      if (portraitMain && pm) {
        const travel = clamp((vh - (pm.top - smoothY)) / (vh + pm.height));
        const zoom = lerp(1.06, 1.0, pk) + (0.5 - travel) * 0.03;
        portraitMain.style.transform = `scale(${zoom.toFixed(4)})`;
      }
    }

    /* Ch VI: Final push into Get Involved & Footer glide */
    const endBoost = span(progress, 0.9, 0.985);
    if (participateCard) {
      const fin = Math.max(elementEnter(participateCard, 0.96, 0.58), endBoost);
      setBox(participateCard, 0, (1 - fin) * 40, lerp(0.94, 1, fin), (1 - fin) * -8, 0, lerp(0.3, 1, fin));
    }
    if (footer) {
      const footIn = Math.max(elementEnter(footer, 1.04, 0.9), endBoost);
      setBox(footer, 0, (1 - footIn) * 22, 1, 0, 0, lerp(0.3, 1, footIn));
    }

    /* Typewriter captions */
    typeItems.forEach((item) => {
      const t = item.isHero ? span(intro, 0.38, 0.96) : Math.max(elementEnter(item.el, 0.94, 0.68), span(progress, 0.93, 0.99));
      const n = Math.round(item.text.length * clamp(t));
      if (n !== item.lastN) {
        item.lastN = n;
        item.typed.textContent = item.text.slice(0, n);
      }
      item.caret.classList.toggle('is-typing', t > 0 && t < 1);
    });

    const settled = intro >= 1 && Math.abs(targetY - smoothY) < 0.35;
    if (!settled && !document.hidden) {
      rafId = requestAnimationFrame(render);
    } else {
      smoothY = targetY;
      rafId = 0;
    }
  };

  const wake = () => {
    if (!rafId && !document.hidden) rafId = requestAnimationFrame(render);
  };

  window.addEventListener('scroll', () => {
    targetY = window.scrollY;
    wake();
  }, { passive: true });
  window.addEventListener('resize', () => {
    measure();
    targetY = window.scrollY;
    wake();
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      lastNow = performance.now();
      wake();
    }
  });
  window.addEventListener('load', () => {
    measure();
    wake();
  });
  motionPreference.addEventListener('change', () => {
    if (motionPreference.matches) {
      document.documentElement.classList.remove('motion');
      for (const el of [hero, heroEvent, portraitMain, ...trackedEls]) {
        if (el) { el.style.transform = ''; el.style.opacity = ''; }
      }
      typeItems.forEach((item) => {
        item.typed.textContent = item.text;
        item.caret.classList.remove('is-typing');
      });
    } else {
      document.documentElement.classList.add('motion');
      measure();
      wake();
    }
  });

  measure();
  rafId = requestAnimationFrame(render);
  return () => {
    startNow = performance.now();
    lastNow = startNow;
    wake();
  };
}

function initPreloader(onReveal) {
  const preloader = document.getElementById('preloader');
  if (!preloader) return;
  if (motionPreference.matches || window.scrollY > 40 || window.location.hash) {
    preloader.hidden = true;
    return;
  }

  preloader.classList.add('is-managed');
  const born = performance.now();
  let dismissed = false;

  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    preloader.classList.add('is-leaving');
    onReveal?.();
    const finish = () => { preloader.hidden = true; };
    preloader.addEventListener('transitionend', (e) => {
      if (e.target === preloader) finish();
    }, { once: true });
    setTimeout(finish, 700);
  };

  const scheduleDismiss = () => {
    const wait = Math.max(0, 760 - (performance.now() - born));
    setTimeout(dismiss, wait);
  };

  if (document.readyState === 'complete') scheduleDismiss();
  else window.addEventListener('load', scheduleDismiss, { once: true });

  setTimeout(dismiss, 1650);
}

const restartHeroIntro = initScrollComic();
initPreloader(restartHeroIntro);

const pillarCards = Array.from(document.querySelectorAll('.pillar'));
pillarCards.forEach((card) => {
  card.addEventListener('click', () => {
    const wasActive = card.classList.contains('is-active');
    pillarCards.forEach((c) => c.classList.remove('is-active'));
    if (!wasActive) card.classList.add('is-active');
  });
});

const brochureCard = document.getElementById('brochure-card');
const brochureHint = document.getElementById('brochure-hint');
const brochureTabs = Array.from(document.querySelectorAll('[data-brochure-side]'));
if (brochureCard) {
  let brochureManual = false;
  let brochureFlipped = false;

  const setBrochureFlipped = (flipped) => {
    brochureFlipped = flipped;
    brochureCard.classList.toggle('is-flipped', flipped);
    brochureCard.setAttribute('aria-pressed', String(flipped));
    brochureCard.setAttribute(
      'aria-label',
      flipped
        ? 'Clean Green Keralam campaign brochure. Currently showing back invitation. Click to flip to the front cover.'
        : 'Clean Green Keralam campaign brochure. Currently showing front cover. Click to flip to the back invitation.'
    );
    brochureTabs.forEach((tab) => {
      const active = (tab.dataset.brochureSide === 'back') === flipped;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-pressed', String(active));
    });
    if (brochureHint) {
      brochureHint.textContent = flipped
        ? 'Showing back invitation · Tap card or tabs to return to the front'
        : 'Scrolls to flip automatically · Tap card or tabs to switch';
    }
  };

  brochureCard.addEventListener('click', () => {
    brochureManual = true;
    setBrochureFlipped(!brochureFlipped);
  });

  brochureTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      brochureManual = true;
      setBrochureFlipped(tab.dataset.brochureSide === 'back');
    });
  });

  if (!motionPreference.matches) {
    let brochureTicking = false;
    const syncBrochureOnScroll = () => {
      brochureTicking = false;
      if (brochureManual) return;
      const rect = brochureCard.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      if (!brochureFlipped && rect.top < vh * 0.42 && rect.bottom > vh * 0.15) {
        setBrochureFlipped(true);
      } else if (brochureFlipped && rect.top > vh * 0.58) {
        setBrochureFlipped(false);
      }
    };
    window.addEventListener('scroll', () => {
      if (brochureTicking || brochureManual) return;
      brochureTicking = true;
      requestAnimationFrame(syncBrochureOnScroll);
    }, { passive: true });
  }
}
