/* The collection: filter, look closely, keep favourites, send them on WhatsApp. */
'use strict';
(() => {
  const $ = s => document.querySelector(s), wall = $('.wall'), tabs = $('.tabs'), viewer = $('.viewer'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const byId = id => ITEMS.find(i => i.id === id), src = i => `images/catalog/${i.id}.webp`;
  const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1 6.4 20.2l1.2-6.3L3 9.6l6.3-.8z"/></svg>';
  let type = new URLSearchParams(location.search).get('type'); if (!TYPES[type]) type = '';
  let picks = []; try { picks = JSON.parse(localStorage.getItem('timber-picks') || '[]').filter(byId); } catch { /* storage is off */ }
  const shown = () => ITEMS.filter(i => !type || i.type === type);

  // Tabs
  for (const [key, label] of [['', 'Everything'], ...Object.entries(TYPES)]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.type = key;
    b.onclick = () => { if (key === type) return; type = key; history.replaceState(null, '', key ? `?type=${key}` : location.pathname); glide(draw); }; tabs.append(b);
  }
  const glide = change => document.startViewTransition && !still.matches ? document.startViewTransition(change) : change();

  // Wall
  const pieces = new Map(ITEMS.map(item => {
    const box = document.createElement('div'); box.className = `piece ${item.type === 'furniture' ? 'white' : ''}`;
    const look = document.createElement('button'); look.className = 'look'; look.type = 'button';
    const img = new Image(...item.size); img.src = src(item); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
    const name = document.createElement('span'); name.textContent = item.name; look.append(img, name); look.onclick = () => open(item);
    const pick = document.createElement('button'); pick.className = 'pick'; pick.type = 'button'; pick.innerHTML = star; pick.setAttribute('aria-label', `Pick ${item.name}`); pick.onclick = () => toggle(item.id);
    box.append(look, pick); return [item.id, { box, pick, look }];
  }));
  function draw() {
    wall.replaceChildren(...shown().map(i => pieces.get(i.id).box));
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.type === type));
    $('#count').textContent = `${shown().length} pieces`;
  }

  // Favourites
  const link = i => new URL(`catalog.html#${i.id}`, location.href).href;
  function toggle(id) { picks = picks.includes(id) ? picks.filter(p => p !== id) : [...picks, id]; try { localStorage.setItem('timber-picks', JSON.stringify(picks)); } catch { /* fine */ } mark(); }
  function mark() {
    pieces.forEach((p, id) => p.pick.setAttribute('aria-pressed', picks.includes(id)));
    $('.picked').classList.toggle('up', picks.length > 0);
    if (picks.length) { $('.picked span').textContent = `${picks.length} picked`; $('.picked a').href = whatsapp(`Hi, I like these styles for my website:\n${picks.map(id => `${byId(id).name}: ${link(byId(id))}`).join('\n')}`); }
    if (current) $('.mark').textContent = picks.includes(current.id) ? 'Picked' : 'Pick this';
  }

  // Close look
  let current = null;
  function fill(item) {
    current = item; const img = viewer.querySelector('img'); img.src = src(item); img.width = item.size[0]; img.height = item.size[1]; img.alt = item.name; $('#viewerName').textContent = item.name;
    $('.ask').href = whatsapp(`Hi, I would like a website in this style: ${item.name}\n${link(item)}`); history.replaceState(null, '', `${location.search}#${item.id}`); mark();
  }
  function open(item) {
    const small = pieces.get(item.id).box.querySelector('img'), big = viewer.querySelector('img');
    if (!document.startViewTransition || still.matches || !small.isConnected) { fill(item); viewer.showModal(); return; }
    small.style.viewTransitionName = 'photo';
    document.startViewTransition(() => { small.style.viewTransitionName = ''; big.style.viewTransitionName = 'photo'; fill(item); viewer.showModal(); }).finished.finally(() => { big.style.viewTransitionName = ''; });
  }
  const step = by => { const list = shown().includes(current) ? shown() : ITEMS; fill(list[(list.indexOf(current) + by + list.length) % list.length]); };
  $('.back').onclick = () => step(-1); $('.next').onclick = () => step(1); $('.x').onclick = () => viewer.close(); $('.mark').onclick = () => toggle(current.id);
  viewer.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
  viewer.addEventListener('click', e => { if (e.target.tagName === 'FIGURE') viewer.close(); });
  viewer.addEventListener('close', () => { history.replaceState(null, '', location.pathname + location.search); const p = pieces.get(current.id); if (p.box.isConnected) p.look.focus(); current = null; });

  draw(); mark();
  const asked = byId(location.hash.slice(1)); if (asked) open(asked);
})();
