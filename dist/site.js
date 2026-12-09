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
