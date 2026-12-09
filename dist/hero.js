import { createHeroModels } from './hero-models.js';

const hero = document.querySelector('.hero');
const video = hero.querySelector('video');
const canvas = hero.querySelector('canvas');
const motionButton = hero.querySelector('.hero-motion-toggle');
const motionLabel = motionButton.querySelector('.motion-label');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const drawModels = createHeroModels(canvas);
let motionEnabled = !motionPreference.matches;
let heroVisible = !('IntersectionObserver' in window);
let videoFailed = false;
let animationFrame = 0;
let lastSample = 0;
let elapsed = 0;
let pointer = 0;
let pointerPosition = 0;

if (drawModels) canvas.parentElement.hidden = false;

function measureModels() {
  if (!drawModels) return;
  const ratio = Math.min(devicePixelRatio, 1.6);
  const bounds = canvas.getBoundingClientRect();
  canvas.width = Math.round(bounds.width * ratio);
  canvas.height = Math.round(bounds.height * ratio);
  drawModels(elapsed, pointerPosition);
}

function animate(timestamp) {
  animationFrame = requestAnimationFrame(animate);
  if (lastSample && timestamp - lastSample < 33) return;
  if (lastSample) elapsed += Math.min(timestamp - lastSample, 70) / 1000;
  lastSample = timestamp;
  pointerPosition += (pointer - pointerPosition) * 0.1;
  drawModels(elapsed, pointerPosition);
}

function syncMotion() {
  const running = motionEnabled && heroVisible && !document.hidden;
  hero.classList.toggle('is-moving', running);
  motionLabel.textContent = motionEnabled ? 'Pause motion' : 'Play motion';

  if (running && !videoFailed) {
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.play().catch(() => {});
  } else {
    video.pause();
  }

  if (running && drawModels && !animationFrame) animationFrame = requestAnimationFrame(animate);
  if (!running && animationFrame) {
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastSample = 0;
  }
}

video.addEventListener('playing', () => video.classList.add('has-frame'));
video.addEventListener('error', () => {
  videoFailed = true;
  video.classList.remove('has-frame');
});
motionButton.hidden = false;
motionButton.addEventListener('click', () => {
  motionEnabled = !motionEnabled;
  syncMotion();
});
motionPreference.addEventListener('change', (event) => {
  motionEnabled = !event.matches;
  if (!motionEnabled) video.classList.remove('has-frame');
  syncMotion();
});
hero.addEventListener('pointermove', (event) => {
  const bounds = hero.getBoundingClientRect();
  pointer = (event.clientX - bounds.left) / bounds.width * 2 - 1;
});
hero.addEventListener('pointerleave', () => { pointer = 0; });
document.addEventListener('visibilitychange', syncMotion);

if ('ResizeObserver' in window) new ResizeObserver(measureModels).observe(canvas);
else window.addEventListener('resize', measureModels);
measureModels();

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    heroVisible = entry.isIntersecting;
    syncMotion();
  }, { threshold: 0.1 });
  observer.observe(hero);
}
syncMotion();
