/* Carves real page text into a plank of wood and fills it with gold leaf.
   One WebGL2 canvas behind the text, no library. Without WebGL2 the text stays as normal gold letters.

   carve(section, { words: '.carved', scale: 1, tone: 0 }) */
'use strict';
window.carve = (() => {
  const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

  const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for(int i=0;i<4;i++){ v += a*noise(p); p = p*2.03 + 17.1; a *= .5; } return v; }`;

  // Drawn once per size: colour in rgb, height of the grain in a.
  const WOOD = `#version 300 es
precision highp float; out vec4 o; uniform vec2 size; uniform float dpr, tone, plank;
${NOISE}
void main(){
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / dpr;
  float row = floor(p.y / plank), y = fract(p.y / plank), seed = hash(vec2(row, 7.3 + tone));
  p.x += seed * 4000.;
  vec2 q = vec2(p.x, y * plank + seed * 900.);
  // Two knots per plank at most: the grain bends around them.
  float knot = 0.;
  for(int i=0;i<2;i++){
    float cell = floor(p.x / 900.) + float(i);
    vec2 k = vec2((cell + .2 + .6*hash(vec2(cell, row))) * 900. - 450., (.25 + .5*hash(vec2(row, cell+3.))) * plank);
    vec2 d = (vec2(p.x, y*plank) - k) * vec2(.34, 1.);
    float r = length(d), on = step(.62, hash(vec2(cell*1.7, row+.5)));
    q.y += on * sign(d.y + .001) * 26. * exp(-r / 26.);
    knot = max(knot, on * smoothstep(13., 5., r + 4.*noise(d*.2)));
  }
  float bend = fbm(q * vec2(.0016, .011)) * 7.;
  float rings = .5 + .5 * sin((q.y * .16 + bend * 6.2));
  rings = pow(rings, 1.7);
  float fibre = noise(q * vec2(.012, .9)) * .6 + noise(q * vec2(.03, 2.1)) * .4;
  float pore = smoothstep(.70, .86, noise(q * vec2(.028, 1.25))) * smoothstep(.25, .7, rings);
  float wide = fbm(q * vec2(.0011, .006) + 40.);
  vec3 dark = vec3(.115, .058, .028), mid = vec3(.33, .175, .085), pale = vec3(.52, .30, .15);
  vec3 c = mix(dark, mid, .25 + .75*rings*.8 + (fibre-.5)*.5);
  c = mix(c, pale, smoothstep(.45, .8, wide) * .42 * (.5 + rings*.5));
  c *= .82 + .36 * seed;
  c = mix(c, dark*.5, pore*.75);
  c = mix(c, dark*.42, knot);
  float edge = min(y, 1.-y) * plank, joint = smoothstep(0., 2.2, edge);
  c *= mix(.12, 1., joint) * mix(.8, 1., smoothstep(0., 9., edge));
  o = vec4(c, clamp(.62 + .16*rings + (fibre-.5)*.22 - pore*.3 - (1.-joint)*.5, 0., 1.));
}`;

  const LIGHT = `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D wood, depth; uniform vec2 size; uniform vec4 box; uniform vec3 lamp;
uniform float dpr, rows, rowH, cut, gold, power, reach, time;
${NOISE}
vec2 toBox(vec2 p){ return (p - box.xy) / box.zw; }
float front(vec2 p){ // how far the chisel has come at this point, below 0 = not yet
  vec2 b = toBox(p); float row = clamp(floor((p.y - box.y) / rowH - .04), 0., rows - 1.);
  return clamp(cut * rows - row, 0., 1.) * 1.12 - .04 - b.x;
}
float deep(vec2 p){
  vec2 b = toBox(p); if(b.x < 0. || b.y < 0. || b.x > 1. || b.y > 1.) return 0.;
  return texture(depth, b).r * smoothstep(0., .035, front(p));
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / dpr, uv = gl_FragCoord.xy / size;
  vec4 w = texture(wood, uv); vec2 t = 1. / size;
  float d = deep(p), e = 1.1;
  vec2 slope = vec2(deep(p+vec2(e,0)) - deep(p-vec2(e,0)), deep(p+vec2(0,e)) - deep(p-vec2(0,e))) / (2.*e);
  vec2 grain = vec2(texture(wood, uv+vec2(t.x,0)).a - texture(wood, uv-vec2(t.x,0)).a,
                    texture(wood, uv-vec2(0,t.y)).a - texture(wood, uv+vec2(0,t.y)).a);
  float inside = smoothstep(.15, 1.1, d);
  vec3 n = normalize(vec3(slope * 1.15 - grain * mix(1.5, .16, inside), 1.));
  vec3 toLamp = vec3(lamp.xy - p, lamp.z + d); float far = length(toLamp); vec3 l = toLamp / far;
  float fall = power / (1. + pow(far / reach, 2.4));

  // Does the rim of the cut stand between this point and the lamp?
  float shade = 1.;
  if(d > .3){ vec2 dir = normalize(l.xy + 1e-5); float rise = l.z / max(length(l.xy), .05);
    for(int i=1;i<9;i++){ float s = float(i*i) * .75; float over = (-deep(p + dir*s)) - (-d + s*rise); shade = min(shade, 1. - smoothstep(0., 3., over)); } }
  // The rim darkens the wood just beside it a little.
  vec3 raw = mix(vec3(.80,.55,.31), vec3(.62,.38,.19), noise(p*vec2(.05,.8))) * (.75 + .5*w.a);
  vec3 body = mix(w.rgb, raw, inside);
  float diff = max(dot(n, l), 0.); vec3 h = normalize(l + vec3(0,0,1));
  vec3 warm = vec3(1., .86, .66);
  vec3 c = body * (vec3(.10,.095,.10) + warm * diff * fall * 2.1 * mix(1., shade, .85));
  c += warm * pow(max(dot(n, h), 0.), 46.) * .20 * fall * (1.-inside) * w.a;   // oil finish

  // Gold leaf: laid from left to right with a torn edge, then burnished.
  float sweep = gold * 1.35 - toBox(p).x - .16*fbm(p*.02);
  float leaf = inside * smoothstep(0., .015, sweep);
  vec2 dent = vec2(noise(p*.16) - .5, noise(p*.16 + 31.) - .5) * .20 + vec2(noise(p*.7)-.5, noise(p*.7+9.)-.5) * .07;
  vec3 gn = normalize(vec3(n.xy / max(n.z,.2) + dent, 1.)); vec3 gh = normalize(l + vec3(0,0,1));
  float facing = max(dot(gn, l), 0.), glint = pow(max(dot(gn, gh), 0.), 22.);
  vec3 room = mix(vec3(.20,.080,.015), vec3(1.0,.60,.19), smoothstep(-.75, .8, -gn.y + gn.x*.35)); // warm sky above, dark floor below
  vec3 leafC = room * (.30 + .10*fall) + vec3(1.,.655,.20) * facing * fall * 1.05 * mix(.35, 1., shade) + vec3(1.,.90,.62) * glint * fall * 1.15 * shade;
  leafC *= .92 + .16*noise(p*.35);
  leafC += vec3(1.,.85,.5) * exp(-pow(sweep*16., 2.)) * .8 * step(gold, .999); // bright edge while it is being laid
  c = mix(c, leafC, leaf);
  // Fresh cut glows a little at the chisel.
  float f = front(p); c += vec3(1.,.72,.42) * inside * exp(-pow(max(f,0.)*22., 2.)) * .35 * step(cut, .999);
  c = c / (1. + c*.32); c = pow(c, vec3(.86));
  o = vec4(c + (hash(p + time) - .5) * .012, 1.);
}`;

  const FAR = 1e10;
  // Exact distance transform (Felzenszwalb and Huttenlocher), one line at a time.
  function pass(grid, offset, stride, n, f, v, z) {
    v[0] = 0; z[0] = -FAR; z[1] = FAR; f[0] = grid[offset];
    for (let q = 1, k = 0, s = 0; q < n; q++) {
      f[q] = grid[offset + q * stride];
      do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
      k++; v[k] = q; z[k] = s; z[k + 1] = FAR;
    }
    for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k], d = q - r; grid[offset + q * stride] = f[r] + d * d; }
  }

  // A light 3 by 3 blur takes the pixel ridges out of round letters.
  function soften(g, W, H) {
    const o = g.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (o[i]) g[i] = (o[i] * 4 + (o[i - 1] + o[i + 1] + o[i - W] + o[i + W]) * 2 + o[i - W - 1] + o[i - W + 1] + o[i + W - 1] + o[i + W + 1]) / 16; }
  }

  function measure(words, base) {
    const lines = words.map(el => {
      const r = el.getBoundingClientRect(), s = getComputedStyle(el);
      return { text: el.textContent, x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, font: `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, size: parseFloat(s.fontSize), spacing: s.letterSpacing };
    });
    return lines;
  }

  function depthMap(lines, scale) {
    const pad = 14;
    const x0 = Math.min(...lines.map(l => l.x)) - pad, x1 = Math.max(...lines.map(l => l.x + l.w)) + pad;
    const y0 = lines[0].y, y1 = lines.at(-1).y + lines.at(-1).h + lines[0].size * .22;
    const W = Math.ceil((x1 - x0) * scale), H = Math.ceil((y1 - y0) * scale);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true }); g.scale(scale, scale); g.fillStyle = '#fff';
    lines.forEach(l => {
      g.font = l.font; if ('letterSpacing' in g && l.spacing !== 'normal') g.letterSpacing = l.spacing;
      const m = g.measureText(l.text), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent;
      g.fillText(l.text, l.x - x0, l.y - y0 + (l.h - a - d) / 2 + a);
    });
    const px = g.getImageData(0, 0, W, H).data, grid = new Float64Array(W * H), n = Math.max(W, H);
    for (let i = 0; i < W * H; i++) { const a = px[i * 4 + 3] / 255; grid[i] = a === 0 ? 0 : a === 1 ? FAR : Math.max(0, a - .5) ** 2; }
    const f = new Float64Array(n), z = new Float64Array(n + 1), v = new Uint16Array(n);
    for (let x = 0; x < W; x++) pass(grid, x, W, H, f, v, z);
    for (let y = 0; y < H; y++) pass(grid, y * W, 1, W, f, v, z);
    for (let i = 0; i < grid.length; i++) grid[i] = Math.sqrt(grid[i]);
    soften(grid, W, H); soften(grid, W, H);
    const out = new Float32Array(W * H), most = lines[0].size * .1;
    for (let i = 0; i < out.length; i++) { const d = grid[i] / scale; out[i] = most * (1 - Math.exp(-d / most * 1.25)) * .95; }
    return { data: out, W, H, box: [x0, y0, x1 - x0, y1 - y0] };
  }

  return function carve(section, options = {}) {
    const words = [...section.querySelectorAll(options.words || '.carved')];
    const canvas = document.createElement('canvas'); canvas.className = 'wood'; canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl || !words.length) return null;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const program = source => {
      const pr = gl.createProgram();
      for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, source]]) {
        const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(pr, s);
      }
      gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      const at = {}; return { pr, u: name => at[name] ??= gl.getUniformLocation(pr, name) };
    };
    let wood, light;
    try { wood = program(WOOD); light = program(LIGHT); } catch (error) { console.error('Carving is off:', error.message); return null; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const woodTexture = texture(0); texture(1); const buffer = gl.createFramebuffer();

    section.prepend(canvas);
    const chips = document.createElement('canvas'); chips.className = 'chips'; chips.setAttribute('aria-hidden', 'true'); canvas.after(chips);
    const ink = chips.getContext('2d');
    section.classList.add('is-carved');

    let pixels = 2.3e6, slow = 0, w = 0, h = 0, dpr = 1, lines = [], box = [0, 0, 1, 1];
    function size() {
      const base = section.getBoundingClientRect();
      if (!base.width) return;
      w = base.width; h = base.height;
      dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(pixels / (w * h)));
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      chips.width = canvas.width; chips.height = canvas.height;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, woodTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, woodTexture, 0);
      gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(wood.pr);
      gl.uniform2f(wood.u('size'), canvas.width, canvas.height); gl.uniform1f(wood.u('dpr'), dpr);
      gl.uniform1f(wood.u('tone'), options.tone || 0); gl.uniform1f(wood.u('plank'), Math.max(110, h / Math.round(h / 185)));
      gl.activeTexture(gl.TEXTURE1); // the wood texture must not be read while it is drawn
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      lines = measure(words, base); const map = depthMap(lines, Math.min(dpr, 1.4)); box = map.box;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, map.W, map.H, 0, gl.RED, gl.FLOAT, map.data);
      draw();
    }

    const state = { cut: still ? 1 : 0, gold: still ? 1 : 0, power: still ? 1 : 0, lx: 0, ly: 0, time: 0 };
    const pointer = { on: false, x: 0, y: 0 };
    function draw() {
      if (!w) return;
      gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(light.pr);
      gl.uniform1i(light.u('wood'), 0); gl.uniform1i(light.u('depth'), 1);
      gl.uniform2f(light.u('size'), canvas.width, canvas.height); gl.uniform4f(light.u('box'), ...box);
      gl.uniform1f(light.u('dpr'), dpr); gl.uniform1f(light.u('rows'), lines.length); gl.uniform1f(light.u('rowH'), lines.length > 1 ? lines[1].y - lines[0].y : box[3]);
      gl.uniform1f(light.u('cut'), state.cut); gl.uniform1f(light.u('gold'), state.gold); gl.uniform1f(light.u('power'), state.power);
      const reach = Math.max(330, Math.min(w, h * 1.5) * .52);
      gl.uniform1f(light.u('reach'), reach); gl.uniform3f(light.u('lamp'), state.lx || w * .62, state.ly || h * .22, reach * .42);
      gl.uniform1f(light.u('time'), state.time % 10);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /* Shavings: thin curls that fly off at the chisel. */
    let curls = [], owed = 0;
    function shavings(dt, now) {
      if (state.cut > 0 && state.cut < 1) {
        const n = lines.length, row = Math.min(n - 1, Math.floor(state.cut * n)), l = lines[row], f = (state.cut * n - row) * 1.12 - .04;
        const x = box[0] + f * box[2];
        if (x > l.x && x < l.x + l.w) {
          owed += dt * (w < 700 ? 26 : 60);
          while (owed > 1) { owed--; curls.push({ x, y: l.y + l.h * (.2 + Math.random() * .6), vx: 60 + Math.random() * 260, vy: -120 - Math.random() * 280, r: 3 + Math.random() * 7, a: Math.random() * 7, va: (Math.random() - .3) * 12, turns: .8 + Math.random() * 1.7, life: 0, tint: Math.random() }); }
        }
      }
      if (!curls.length) return;
      ink.setTransform(dpr, 0, 0, dpr, 0, 0); ink.clearRect(0, 0, w, h); ink.lineCap = 'round';
      curls = curls.filter(c => c.y < h + 30 && c.life < 4);
      for (const c of curls) {
        c.life += dt; c.vy += 900 * dt; c.vx *= 1 - .7 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt;
        const near = Math.exp(-Math.pow(Math.hypot(c.x - state.lx, c.y - state.ly) / (w * .4), 2));
        ink.save(); ink.translate(c.x, c.y); ink.rotate(c.a); ink.scale(1, .62);
        for (const [width, dark] of [[c.r * .8, .5], [c.r * .55, 1]]) {
          const b = (.4 + near * .6) * dark; ink.strokeStyle = `rgb(${(225 + c.tint * 25) * b},${(165 + c.tint * 35) * b},${(100 + c.tint * 40) * b})`; ink.lineWidth = width;
          ink.beginPath(); for (let t = 0; t <= c.turns; t += .25) { const r = c.r * (.35 + t * .22); ink[t ? 'lineTo' : 'moveTo'](Math.cos(t * 1.9) * r, Math.sin(t * 1.9) * r); } ink.stroke();
        }
        ink.restore();
      }
      if (!curls.length) ink.clearRect(0, 0, w, h);
    }

    const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), clamp = t => Math.max(0, Math.min(1, t));
    const CUT = options.seconds || 2.7;
    let started = 0, last = 0, seen = false, running = false;
    function frame(now) {
      if (!seen || document.hidden) { running = false; return; }
      requestAnimationFrame(frame);
      const gap = now - last, dt = Math.min(.05, gap / 1000 || 0); last = now; state.time += dt;
      // A phone that cannot keep up gets a smaller picture, at most twice.
      slow = gap > 34 && gap < 400 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24 && pixels > 6e5) { pixels *= .5; slow = 0; size(); }
      const t = state.time - .35;
      state.power = ease(state.time / 1.1); state.cut = clamp(t / CUT); state.gold = clamp((t - CUT * .78) / 1.7);
      // The lamp follows the chisel, then the cursor, and otherwise drifts.
      let gx, gy;
      if (state.cut < 1 && lines.length) { const n = lines.length, row = Math.min(n - 1, Math.floor(state.cut * n)); gx = box[0] + (state.cut * n - row) * box[2]; gy = lines[row].y - 30; }
      else if (pointer.on) { gx = pointer.x; gy = pointer.y; }
      else { gx = w * (.5 + .36 * Math.sin(state.time * .42)); gy = h * (.34 + .16 * Math.sin(state.time * .31 + 1)); }
      const k = state.lx ? 1 - Math.exp(-dt * (pointer.on && state.cut >= 1 ? 7 : 3.2)) : 1;
      state.lx += (gx - state.lx) * k; state.ly += (gy - state.ly) * k;
      draw(); shavings(dt, now);
    }
    section.addEventListener('pointermove', e => { const r = section.getBoundingClientRect(); pointer.on = true; pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; }, { passive: true });
    section.addEventListener('pointerleave', () => { pointer.on = false; });

    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.remove(); chips.remove(); section.classList.remove('is-carved'); seen = false; });
    let wait = 0, was = '';
    new ResizeObserver(() => { const now = `${section.clientWidth}x${section.clientHeight}`; if (now === was) return; was = now; clearTimeout(wait); wait = setTimeout(size, w ? 120 : 0); }).observe(section);
    const wake = () => { if (seen && !running && !still && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting && e.intersectionRatio > (state.time ? 0 : options.when || .05); wake(); }, { threshold: [0, .05, .35, .6] }).observe(section);
    document.addEventListener('visibilitychange', wake);
    return { state, draw };
  };
})();
