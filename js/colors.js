/* Finds the main colours of a picture, and measures how alike two sets of colours are. */
'use strict';
window.Colors = (() => {
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  function lab(r, g, b) { // OKLab
    r = lin(r); g = lin(g); b = lin(b);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  }
  function hex([L, A, B]) {
    const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
    return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
      .map(v => Math.round(255 * Math.max(0, Math.min(1, v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055))).toString(16).padStart(2, '0')).join('');
  }
  // Hue counts more than lightness, so a dim photo still finds its match.
  const gap = (a, b) => Math.hypot((a[0] - b[0]) * .8, (a[1] - b[1]) * 2.2, (a[2] - b[2]) * 2.2);

  function read(image, { skipWhite = false } = {}) {
    const k = Math.min(1, 96 / Math.max(image.naturalWidth, image.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(image.naturalWidth * k)); c.height = Math.max(1, Math.round(image.naturalHeight * k));
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data, dots = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && !(skipWhite && Math.min(d[i], d[i + 1], d[i + 2]) > 236)) dots.push(lab(d[i], d[i + 1], d[i + 2]));
    if (!dots.length) return [];
    // Start from colours that are far apart, then let each settle in the middle of its group.
    let mid = [dots.reduce((s, p) => s.map((v, i) => v + p[i] / dots.length), [0, 0, 0])];
    while (mid.length < 5) mid.push(dots.reduce((best, p) => { const far = Math.min(...mid.map(m => gap(p, m))); return far > best[0] ? [far, p] : best; }, [-1, dots[0]])[1]);
    let size = [];
    for (let n = 0; n < 12; n++) {
      const sum = mid.map(() => [0, 0, 0, 0]);
      for (const p of dots) { let j = 0, near = 9; mid.forEach((m, i) => { const g = gap(p, m); if (g < near) { near = g; j = i; } }); const s = sum[j]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
      mid = mid.map((m, i) => sum[i][3] ? sum[i].slice(0, 3).map(v => v / sum[i][3]) : m); size = sum.map(s => s[3] / dots.length);
    }
    return mid.map((m, i) => ({ hex: hex(m), part: +size[i].toFixed(3) })).filter(x => x.part > .01).sort((a, b) => b.part - a.part);
  }
  const point = c => lab(...[1, 3, 5].map(i => parseInt(c.hex.slice(i, i + 2), 16)));
  function distance(a, b) { const one = (x, y) => x.reduce((s, c) => s + c.part * Math.min(...y.map(d => gap(point(c), point(d)))), 0); return one(a, b) + one(b, a); }
  return { read, distance };
})();
