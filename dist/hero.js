(() => {
  const hero = document.querySelector('.hero');
  const video = hero?.querySelector('video');
  if (!hero || !video) return;

  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const useLightVideo = connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
  const uhdSource = video.dataset.uhdSrc;
  const fullSource = video.dataset.fullSrc;
  const lightSource = video.dataset.lightSrc;
  const sources = [uhdSource, fullSource, lightSource].filter(Boolean);
  function getInitialSourceIndex() {
    if (useLightVideo) return sources.length - 1;
    const effectiveWidth = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2);
    if (effectiveWidth <= 960 && lightSource) return sources.indexOf(lightSource);
    return 0;
  }
  let sourceIndex = getInitialSourceIndex();
  let source = sources[sourceIndex];
  let unavailable = false;
  let bufferingTimer;

  const heroBounds = hero.getBoundingClientRect();
  let heroVisible = heroBounds.top < innerHeight && heroBounds.bottom > 0;

  function revealFrame() {
    if (!video.paused && !video.error && !motionPreference.matches) {
      video.classList.add('has-frame');
    }
  }

  function syncPlayback() {
    const reduced = motionPreference.matches;
    const running = !reduced && heroVisible && !document.hidden;
    hero.classList.toggle('is-moving', running);
    video.autoplay = running;
    if (reduced) video.classList.remove('has-frame');

    if (!running || unavailable) {
      video.pause();
      return;
    }

    if (video.getAttribute('src') !== source) {
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.loop = true;
      video.src = source;
    }
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !video.paused) {
      revealFrame();
    }
    if (video.paused) {
      video.play().then(revealFrame).catch((error) => {
        if (error.name === 'NotAllowedError') {
          document.addEventListener('click', syncPlayback, { once: true });
        }
      });
    }
  }

  function stepDownSource() {
    if (sourceIndex >= sources.length - 1) return false;
    clearTimeout(bufferingTimer);
    const resumeTime = video.currentTime;
    sourceIndex += 1;
    source = sources[sourceIndex];
    video.classList.remove('has-frame');
    if (resumeTime > 0) {
      video.addEventListener('loadedmetadata', () => {
        video.currentTime = Math.min(resumeTime, video.duration);
      }, { once: true });
    }
    syncPlayback();
    return true;
  }

  video.addEventListener('playing', () => {
    clearTimeout(bufferingTimer);
    if (video.classList.contains('has-frame')) return;
    if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(revealFrame);
    else revealFrame();
  });

  video.addEventListener('loadeddata', () => {
    if (!video.paused) revealFrame();
  });

  video.addEventListener('waiting', () => {
    if (sourceIndex >= sources.length - 1 || !video.autoplay) return;
    clearTimeout(bufferingTimer);
    bufferingTimer = setTimeout(() => {
      if (!video.paused && video.autoplay && video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
        stepDownSource();
      }
    }, 2800);
  });

  video.addEventListener('error', () => {
    video.classList.remove('has-frame');
    if (!stepDownSource()) unavailable = true;
  });

  window.addEventListener('online', () => {
    if (!unavailable) return;
    unavailable = false;
    sourceIndex = getInitialSourceIndex();
    source = sources[sourceIndex];
    video.removeAttribute('src');
    syncPlayback();
  });
  motionPreference.addEventListener('change', syncPlayback);
  document.addEventListener('visibilitychange', syncPlayback);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      syncPlayback();
    });
    observer.observe(hero);
  }
  syncPlayback();
})();
