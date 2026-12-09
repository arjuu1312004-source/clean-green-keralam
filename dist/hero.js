const hero = document.querySelector('.hero');
const video = hero.querySelector('video');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let heroVisible = !('IntersectionObserver' in window);
let videoFailed = false;

function syncMotion() {
  const reduced = motionPreference.matches;
  const running = !reduced && heroVisible && !document.hidden;
  hero.classList.toggle('is-moving', running);
  if (reduced) video.classList.remove('has-frame');

  if (running && !videoFailed) {
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.play().catch(() => {});
  } else {
    video.pause();
  }
}

video.addEventListener('playing', () => video.classList.add('has-frame'));
video.addEventListener('error', () => {
  videoFailed = true;
  video.classList.remove('has-frame');
});
motionPreference.addEventListener('change', syncMotion);
document.addEventListener('visibilitychange', syncMotion);

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    heroVisible = entry.isIntersecting;
    syncMotion();
  }, { threshold: 0.1 });
  observer.observe(hero);
}
syncMotion();
