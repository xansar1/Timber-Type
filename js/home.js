/* Movement on the home page. With reduced motion everything is simply shown finished. */
'use strict';
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), part = (v, a, b) => clamp((v - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t), settle = t => 1 - Math.pow(1 - t, 3);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  still.addEventListener('change', () => location.reload());

  document.fonts.load('100px Ultra', 'Timber').catch(() => {}).then(() => {
    carve($('.hero'), { seconds: 2.7 });
    carve($('.contact'), { seconds: 2.4, tone: 3, when: .35 });
  });

  /* Cabinet doors open one after another when the cabinet is in view. */
  const bays = $$('.bay');
  if (still.matches || !('IntersectionObserver' in window)) bays.forEach(b => b.classList.add('open'));
  else {
    const watch = new IntersectionObserver(list => list.filter(e => e.isIntersecting).forEach((e, i) => { watch.unobserve(e.target); setTimeout(() => e.target.classList.add('open'), 150 + i * 260); }), { threshold: .45 });
    bays.forEach(b => watch.observe(b));
  }

  /* Before and after: drag, or use the arrow keys. It shows itself once. */
  const rooms = $('.rooms'), slide = $('input', rooms);
  const split = v => rooms.style.setProperty('--split', `${v}%`);
  let touched = false;
  slide.addEventListener('input', () => { touched = true; split(slide.value); });
  slide.addEventListener('pointerdown', () => { touched = true; });
  if (!still.matches) new IntersectionObserver(([e], me) => {
    if (!e.isIntersecting) return; me.disconnect();
    const start = performance.now();
    requestAnimationFrame(function go(now) { const t = clamp((now - start) / 2600); if (touched) return; const v = 50 + Math.sin(ease(t) * Math.PI * 2) * 38; split(v); slide.value = v; if (t < 1) requestAnimationFrame(go); });
  }, { threshold: .6 }).observe(rooms);

  if (still.matches) return;
  document.documentElement.classList.add('is-live');

  const planing = $('.planing'), curl = $('.curl'), making = $('.making'), steps = $$('.steps li'), site = $('.site'), phone = $('.phone'), bubbles = $$('.phone p');
  // Where each board lies before it is joined: x, y in % of the site, z in px, then three turns in degrees.
  const boards = [['.p-nav', -6, 150, 160, 58, 4, -9], ['.p-text', -14, 58, 40, 62, -8, 13], ['.p-photo', 8, 46, 90, 60, 6, -16], ['.p-a', 40, -4, 130, 64, 3, 24], ['.p-b', -34, 10, 10, 61, -4, -30], ['.p-c', -10, -10, 60, 63, 8, 8]]
    .map(([s, ...from]) => { const el = $(s); return { el, from, board: $('.board', el), done: $('.done', el), left: 0, width: 1 }; });
  let small = false;
  const measure = () => { small = innerWidth <= 1000; boards.forEach(b => { b.left = b.el.offsetLeft / site.offsetWidth; b.width = b.el.offsetWidth / site.offsetWidth; }); };
  const progress = el => { const r = el.getBoundingClientRect(); return r.bottom < -200 || r.top > innerHeight + 200 ? null : clamp(-r.top / (r.height - innerHeight)); };

  function plane(p) {
    const at = ease(part(p, .03, .72)) * 112 - 4;
    planing.style.setProperty('--at', `${at.toFixed(2)}%`);
    curl.style.setProperty('--roll', `${(-at * 9).toFixed(1)}px`);
  }
  let shown = -1;
  function make(p) {
    const now = p < .16 ? 0 : p < .47 ? 1 : p < .74 ? 2 : 3;
    if (now !== shown) { shown = now; steps.forEach((s, i) => { s.classList.toggle('now', i === now); s.classList.toggle('past', i < now); }); }
    const sweep = part(p, .5, .72) * 1.12, open = ease(part(p, .76, .9)), drift = part(p, 0, .2);
    boards.forEach((b, i) => {
      const t = settle(part(p, .1 + i * .042, .27 + i * .042)), f = 1 - t, [x, y, z, rx, ry, rz] = b.from;
      const lift = Math.sin(t * Math.PI) * 90;
      b.el.style.transform = `translate3d(${x * f * (small ? .6 : 1)}%, ${y * f + (1 - drift) * f * 14}%, ${z * f + lift}px) rotateX(${rx * f}deg) rotateY(${ry * f}deg) rotateZ(${rz * f}deg)`;
      b.el.style.setProperty('--planed', part(p, .34 + i * .012, .46 + i * .012).toFixed(3));
      b.done.style.setProperty('--hide', `${(100 - clamp((sweep - b.left) / b.width) * 100).toFixed(2)}%`);
    });
    site.style.setProperty('--sheen', sweep > 0 && sweep < 1.11 ? `${(sweep * 100 - 7).toFixed(2)}%` : '140%');
    site.style.transform = `rotateY(${(-15 * open).toFixed(2)}deg) rotateX(${(7 * open).toFixed(2)}deg) scale(${1 - .1 * open})`;
    const rise = settle(part(p, .8, .9));
    phone.style.transform = `translate3d(0, ${(1 - rise) * 130}%, 70px) rotateZ(${(1 - rise) * 14}deg)`; phone.style.opacity = part(rise, 0, .25);
    bubbles.forEach((q, i) => { const t = settle(part(p, .87 + i * .035, .9 + i * .035)); q.style.opacity = t; q.style.transform = `scale(${.6 + t * .4})`; });
  }
  let queued = false;
  const update = () => { queued = false; const a = progress(planing), b = progress(making); if (a !== null) plane(a); if (b !== null) make(b); };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { measure(); ask(); });
  measure(); plane(0); make(0); update();
  // The page grew when the scenes went live, so a link to a section must be followed again.
  if (location.hash.length > 1) { const to = document.getElementById(location.hash.slice(1)); if (to) requestAnimationFrame(() => to.scrollIntoView({ behavior: 'instant' })); }
})();
