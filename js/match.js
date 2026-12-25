/* Style match: runs fully in the browser, nothing is uploaded. */
'use strict';
(() => {
  const $ = s => document.querySelector(s), drop = $('.drop'), file = $('.drop input'), scan = $('.scan'), bad = $('.bad'), result = $('.result');
  let own = '';
  const fail = text => { bad.textContent = text; bad.hidden = false; scan.hidden = true; result.hidden = true; };
  function show(url) {
    bad.hidden = true; const img = $('.scan img');
    img.onerror = () => fail('This photo could not be opened. Try a JPG or PNG.');
    img.onload = () => {
      scan.hidden = false; scan.classList.remove('go'); void scan.offsetWidth; scan.classList.add('go');
      const colors = Colors.read(img); if (!colors.length) return fail('This picture has no colours to read. Try another photo.');
      const rank = type => ITEMS.filter(i => i.type === type).map(i => [Colors.distance(colors, i.colors), i]).sort((a, b) => a[0] - b[0])[0][1];
      const best = ['room', 'wood', 'workspace'].map(rank);
      setTimeout(() => {
        $('.colors').replaceChildren(...colors.map((c, i) => { const s = document.createElement('span'); s.style.cssText = `--c:${c.hex};--part:${c.part};--i:${i}`; s.title = c.hex; return s; }));
        $('.near').replaceChildren(...best.map(i => { const a = document.createElement('a'); a.href = `catalog.html#${i.id}`; const m = new Image(); m.src = `images/catalog/${i.id}.webp`; m.alt = ''; a.append(m, i.name); return a; }));
        $('.result .button').href = whatsapp(`Hi, I tried style match for my website.\nMy colours: ${colors.map(c => c.hex).join(', ')}\nClosest styles: ${best.map(i => i.name).join(', ')}`);
        result.hidden = false; if (matchMedia('(max-width: 1000px)').matches) result.scrollIntoView({ block: 'start' });
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900);
    };
    img.src = url;
  }
  function take(f) { if (!f) return; if (!f.type.startsWith('image/')) return fail('Please choose a photo, such as a JPG or PNG.'); if (own) URL.revokeObjectURL(own); own = URL.createObjectURL(f); show(own); }
  file.addEventListener('change', () => { take(file.files[0]); file.value = ''; });
  for (const e of ['dragenter', 'dragover']) drop.addEventListener(e, x => { x.preventDefault(); drop.classList.add('over'); });
  for (const e of ['dragleave', 'drop']) drop.addEventListener(e, x => { x.preventDefault(); drop.classList.remove('over'); });
  drop.addEventListener('drop', e => take(e.dataTransfer.files[0]));
  document.querySelectorAll('[data-src]').forEach(b => b.addEventListener('click', () => show(b.dataset.src)));
})();
