/* The top bar and the phone menu. */
'use strict';
(() => {
  const menu = document.querySelector('.menu'), links = document.querySelector('.links');
  const set = open => { menu.setAttribute('aria-expanded', open); links.classList.toggle('open', open); document.documentElement.style.overflow = open ? 'hidden' : ''; };
  menu.addEventListener('click', () => set(menu.getAttribute('aria-expanded') !== 'true'));
  links.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { set(false); menu.focus(); } });
  matchMedia('(min-width: 761px)').addEventListener('change', () => set(false));
  const hero = document.querySelector('.hero'), bar = document.querySelector('.bar');
  if (hero) new IntersectionObserver(([e]) => bar.classList.toggle('over', e.isIntersecting), { rootMargin: '-75px 0px 0px' }).observe(hero);
})();
