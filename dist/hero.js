const hero = document.querySelector('.hero');
const video = hero.querySelector('video');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const connection = navigator.connection;
const useLightVideo = connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
const fullSource = video.dataset.fullSrc;
const lightSource = video.dataset.lightSrc;
let source = useLightVideo ? lightSource : fullSource;
let unavailable = false;
let bufferingTimer;

const heroBounds = hero.getBoundingClientRect();
let heroVisible = heroBounds.top < innerHeight && heroBounds.bottom > 0;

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
    video.src = source;
  }
  if (video.paused) {
    video.play().catch((error) => {
      if (error.name === 'NotAllowedError') {
        document.addEventListener('click', syncPlayback, { once: true });
      }
    });
  }
}

function useLightSource() {
  clearTimeout(bufferingTimer);
  const resumeTime = video.currentTime;
  source = lightSource;
  video.classList.remove('has-frame');
  if (resumeTime > 0) {
    video.addEventListener('loadedmetadata', () => {
      video.currentTime = Math.min(resumeTime, video.duration);
    }, { once: true });
  }
  syncPlayback();
}

video.addEventListener('playing', () => {
  clearTimeout(bufferingTimer);
  if (video.classList.contains('has-frame')) return;
  function showVideo() {
    if (!video.paused && !video.error && !motionPreference.matches) {
      video.classList.add('has-frame');
    }
  }
  if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(showVideo);
  else showVideo();
});

video.addEventListener('waiting', () => {
  if (source !== fullSource || !video.autoplay) return;
  clearTimeout(bufferingTimer);
  bufferingTimer = setTimeout(() => {
    if (!video.paused && video.autoplay && video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
      useLightSource();
    }
  }, 2800);
});

video.addEventListener('error', () => {
  video.classList.remove('has-frame');
  if (source === fullSource) useLightSource();
  else unavailable = true;
});

window.addEventListener('online', () => {
  if (!unavailable) return;
  unavailable = false;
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
