'use strict';

/* The stage: an aircraft made of blocks above a landscape, taken over from flight.js, scene.js and field.js of nichwebsite.de.
   makeStage(canvas) returns { set({ type, theme, mode, progress, still }), destroy() }, with mode fly, check or install.
   Without WebGL2 the canvas stays empty. */
window.makeStage = cv => {
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) return { set() {}, destroy() {} };
  const T = Math.tan(Math.PI / 6), CUBE = 1.155, MAX = 26000, AWAY = 15;
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return v - Math.floor(v); };
  const soft = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = soft(x - i), v = soft(y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const some = (list, r) => list[Math.floor(r * list.length)], mod = (v, n) => ((v % n) + n) % n;
  const WATER = [.2, .46, .72], SAND = [.82, .74, .54], ROCK = [.5, .5, .5], SNOW = [.93, .95, .98], TAR = [.27, .29, .32], WHITE = [.95, .95, .95], GLASS = [.12, .15, .2], LAMP = [3, 2.78, 2.36], BLUE = [.05, .43, .99], HULL = [.95, .96, .97], WING = [.76, .79, .82];
  const ROOFS = [[.68, .27, .19], [.55, .25, .2], [.42, .36, .34]], MEADOW = [.42, .6, .29], FIELDS = [[.85, .74, .36], [.5, .66, .3], [.6, .46, .3], [.72, .74, .34]], WOOD = [[.14, .34, .19], [.18, .4, .21]];

  /* The ground: height and colour of a spot, with an airport every 330 blocks */
  const LAP = 330, STRIP = 104, HOME = 24;
  const ground = (A, b) => {
    const r = hash(A, b), mid = b - 500, lap = mod(A - HOME, LAP), near = Math.max(Math.abs(lap - STRIP / 2) - STRIP / 2, Math.abs(mid) - 9), flat = soft(near / 14);
    const alps = soft((noise(A / 95, 7) - .5) * 4), e = .55 * noise(A / 36, b / 36) + .32 * noise(A / 15 + 40, b / 15) + .13 * noise(A / 6, b / 6 + 90);
    let h = (e - .34) * (14 + alps * 34) * flat + 1.6 * (1 - flat);
    if (near < 0) {
      if (Math.abs(mid) < 3) { const line = Math.abs(mid) < .6 && lap % 7 < 4 || (lap < 5 || lap > STRIP - 5) && lap > 1 && lap < STRIP - 1 && Math.floor(mid + 9) % 2; return [1.6, Math.abs(mid) > 2 && Math.floor(lap) % 6 === 0 ? LAMP : line ? WHITE : TAR]; }
      if (Math.abs(mid - 5.5) < 1 && lap > 14 && lap < STRIP - 14) return [1.6, [.38, .4, .43]];
      if (mid < -5 && lap > 34 && lap < 66) return mid < -6.5 ? [4.4, Math.floor(lap) % 3 ? [.78, .8, .82] : LAMP] : [1.6, [.46, .47, .5]];
      if (mid < -4.5 && lap > 70 && lap < 74) return [mid < -6 ? 9 : 1.6, mid < -6 ? [.86, .87, .88] : MEADOW];
      return [1.6, MEADOW];
    }
    if (flat > .6 && (e < .36 || Math.abs(noise(A / 58 + 9, b / 58) - .5) < .018 && h < 7)) return [.5, WATER];
    h = Math.max(.9, h);
    if (h < 1.1) return [h, SAND];
    if (h > 15 + r * 3) return [h, SNOW];
    if (h > 10.5 + r * 2) return [h, ROCK];
    const vx = Math.floor(A / 48), vy = Math.floor(b / 34), town = Math.hypot(A - vx * 48 - 12 - hash(vx, vy) * 24, b - vy * 34 - 10 - hash(vy, vx) * 14);
    if (h < 7 && hash(vx + 3, vy) > .35 && town < 8.5 + r * 2) {
      const p = mod(A, 5), q = mod(b, 5); h = Math.round(h);
      if (p < 3 && q < 3 && hash(Math.floor(A / 5), Math.floor(b / 5)) > .22) return [h + 2.2 + (q === 1 ? .9 : 0), some(ROOFS, hash(Math.floor(A / 5) + 9, Math.floor(b / 5)))];
      return [h, r > .72 ? LAMP : [.55, .54, .52]];
    }
    if (noise(A / 12 + 50, b / 12) > .6) return [h + 1.4 + r * 2, some(WOOD, hash(b, A))];
    if (h < 6.5 && noise(A / 40 + 20, b / 40) > .42) return [h, some(FIELDS, hash(Math.floor((A + 3 * hash(Math.floor(b / 8), 1)) / 11), Math.floor(b / 8) + 5))];
    return [h, MEADOW];
  };

  /* The aircraft: length, wingspan, engines on each side, a third one in the tail */
  const jet = ([L, span, jets, third]) => {
    const v = new Map(), put = (a, b, z, c) => v.set(`${a},${b},${z}`, [a - L / 2, b, z, c]), root = Math.round(L * .62);
    for (let s = -1; s < 2; s += 2) {
      for (let k = 2; k <= span / 2; k++) { const t = k / span * 2, lead = Math.round(root - k * .62), z = Math.floor(t * 2.2); for (let i = 0; i < Math.max(2, Math.round((1 - t) * L * .22)); i++) put(lead - i, s * k, z, WING); if (k > span / 2 - 1) for (let i = 1; i < 3; i++) put(lead - 1, s * k, z + i, BLUE); }
      for (const j of jets) { const lead = Math.round(root - j * .62), z = Math.floor(j / span * 4.4) - 1; for (let i = -1; i < 4; i++) for (const o of [0, 1]) put(lead + i, s * (j + o), z, i === 3 ? GLASS : BLUE); }
      for (let k = 1; k <= span * .2; k++) for (let i = 0; i < 4 - k * .3; i++) put(Math.round(5 - k * .6) - i, s * k, 2, WING);
    }
    for (let a = 0; a < L; a++) for (let b = -1; b < 2; b++) for (let z = 0; z < 3; z++) {
      if (a < 3 && (b || z < 2) || a < 7 && z < 1 || a === L - 1 && (b || z !== 1) || a === L - 2 && z > 1) continue;
      put(a, b, z, a === L - 3 && z === 2 ? GLASS : b === 1 && z === 1 && a > 8 && a < L - 4 && a % 2 ? LAMP : z === 0 ? BLUE : HULL);
    }
    for (let z = 3; z < 10; z++) for (let i = 0; i < 6 - z * .35; i++) put(Math.round(7 - z * .8) - i, 0, z, BLUE);
    if (third) for (let i = 0; i < 7; i++) for (let b = -1; b < 2; b++) for (const z of [4, 5]) put(i - 3, b, z, i === 6 ? GLASS : BLUE);
    return Object.assign([...v.values()].sort((p, q) => p[1] - p[0] + p[2] - q[1] + q[0] - q[2]), { L });
  };
  const fleet = [[34, 27, [5]], [42, 36, [6, 11]], [33, 31, [6]], [37, 32, [6], true]].map(jet);
  const puff = seed => { const out = []; for (let a = -9; a < 10; a++) for (let b = -5; b < 6; b++) for (let z = 0; z < 2; z++) if ([[0, 0, 6, 4.4], [-5, 1, 4.5, 2.6], [4, -2, 5.5, 2.8]].some(([p, q, r, s]) => ((a - p) / r) ** 2 + ((b - q) / s) ** 2 + (z / 2) ** 2 < .75 + hash(a + seed, b) * .3)) out.push([a, b, z]); return out.sort((p, q) => p[1] - p[0] + p[2] - q[1] + q[0] - q[2]); };
  const clouds = [[0, -62], [70, 44], [125, -56]].map(([a, b], i) => ({ list: puff(i * 9), a, b }));

  /* Drawing: every block is an isometric prism, 30° */
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, `#version 300 es
    layout(location=0) in vec4 v; layout(location=1) in vec4 cell; layout(location=2) in vec4 tone;
    uniform vec2 res, size; uniform vec3 ground; flat out vec3 col;
    void main() {
      vec2 p = cell.xy + v.xy * size; p.y -= cell.w * v.z;
      bool night = ground.r < .3; float a = tone.a;
      vec3 g = tone.r > 1.5 ? (night ? tone.rgb - 2. : vec3(.25, .3, .36)) : tone.rgb * (night ? mix(vec3(.23, .28, .42), vec3(1.), max(a - 1., 0.) / 2.) : vec3(1.));
      vec3 c = mix(ground, g + (cell.z - .5) * (night ? .02 : .05), min(a, 1.)); float lum = mix(0., night ? .85 : .35, min(a, 1.));
      if (v.w > 1.5) c *= mix(night ? 1.25 : .76, .4, lum); else if (v.w > .5) c *= mix(night ? 1.8 : .88, .66, lum);
      col = c; gl_Position = vec4(p / res * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
    }`));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float; flat in vec3 col; out vec4 o; void main() { o = vec4(col, 1.); }`));
  gl.linkProgram(pr); gl.useProgram(pr);
  const quad = (a, b, c, d) => [a, b, c, a, c, d].flat(), N = [0, -1], E = [1, 0], S = [0, 1], W0 = [-1, 0], f = (p, up, face) => [...p, up, face];
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...quad(f(W0, 1, 1), f(S, 1, 1), f(S, 0, 1), f(W0, 0, 1)), ...quad(f(S, 1, 2), f(E, 1, 2), f(E, 0, 2), f(S, 0, 2)), ...quad(f(N, 1, 0), f(E, 1, 0), f(S, 1, 0), f(W0, 1, 0))]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [loc, at] of [[1, 0], [2, 16]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 32, at); gl.vertexAttribDivisor(loc, 1); }
  const U = n => gl.getUniformLocation(pr, n), uRes = U('res'), uSize = U('size'), uGround = U('ground'), data = new Float32Array(MAX * 8);

  let W = 0, H = 0, u = 4, x0 = 0, y0 = 0, cells = [], land = new Map(), n = 0, raf = 0, last = 0, dist = 0, time = 0;
  let o = { type: 0, theme: 'dark', mode: 'fly', progress: 0, still: false }, from = 0, turned = -1e5;
  const add = (x, y, h, c, on, r) => { if (n >= MAX) return; data.set([x, y, r, h, c[0], c[1], c[2], on], n++ * 8); };
  const block = (a, b, z, c) => add(x0 + (a + b) * u, y0 + (b - a) * T * u - z * CUBE * u, CUBE * u, c, 2, .5);
  const fit = () => {
    const box = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth || box.width; H = cv.clientHeight || box.height; if (!W || !H) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl.viewport(0, 0, cv.width, cv.height);
    /* large enough for the aircraft, and never more than about 20000 blocks */
    u = Math.max(3.4, Math.min(H / 62, W / 205)); while (.62 * W * (H + 30 * u) / (2 * u * u * T) > 20000) u *= 1.05;
    x0 = W * .7; y0 = H * .46 + AWAY * CUBE * u; cells = []; land.clear();
    /* only the blocks that can be seen, from back to front */
    const q0 = Math.floor(-y0 / T / u) - 1, q1 = Math.ceil((H - y0 + 26 * u) / T / u), p0 = Math.floor((W * .38 - x0) / u), p1 = Math.ceil((W - x0) / u) + 2;
    for (let q = q0; q <= q1; q++) for (let p = p0 + mod(p0 + q, 2); p <= p1; p += 2) cells.push([(p - q) / 2, (p + q) / 2]);
  };
  const draw = now => {
    if (!W) fit(); if (!W) return;
    const dt = Math.min((now - last) / 16.67, 4); last = now; n = 0;
    if (!o.still) { dist += (o.mode === 'install' ? .15 : .07) * dt; time += dt / 60; }
    const whole = Math.floor(dist), part = dist - whole, t = time, list = fleet[o.type], old = fleet[from], span = (now - turned) / 1100;
    const bob = Math.sin(t * .9) * .5, sway = Math.sin(t * .47) * 2.4, shade = new Set(list.map(([a, b]) => Math.round(a + part) * 1000 + Math.round(b + sway + 2)));
    for (const [a, b] of cells) {
      const A = a + whole + 60, B = b + 500, key = A * 1000 + B, r = hash(A, B), x = x0 + (a - part + b) * u, y = y0 + (b - a + part) * T * u, k = soft((x - W * .4 - r * 130) / 70); if (k < .03) continue;
      let g = land.get(key); if (!g) land.set(key, g = ground(A, B));
      const c = g[1]; add(x, y, Math.max(0, (Math.min(g[0], 11) + (c === WATER ? .25 * Math.sin(t * 2 + A * .7 + b * .4) : 0)) * k * u), shade.has(a * 1000 + b) && c !== LAMP ? c.map(v => v * .5) : c, Math.min(1, k * 1.6), r);
    }
    if (land.size > cells.length * 3) land.clear();
    for (const q of clouds) { const a0 = mod(q.a - dist * 1.7, 190) - 95; for (const [a, b, z] of q.list) if (x0 + (a + a0 + b + q.b) * u > W * .46) block(a + a0, b + q.b, z + 8, WHITE); }
    /* An installation builds the aircraft from nose to tail with the progress, a change of profile does it in a second */
    const turning = span < 1 && !o.still, L = list.L, front = o.mode === 'install' ? L / 2 + 1 - o.progress * (L + 3) : turning ? 24 - span * 50 : -99;
    const plane = (blocks, fresh, grey) => { for (const [a, b, z, c] of blocks) {
      const gap = a - front; if (fresh ? gap < 0 : gap >= 0) continue;
      const scan = o.mode === 'check' && Math.abs(a - Math.cos(t * 2.2) * L * .55) < 1.4;
      block(a, b + sway, z + AWAY + bob + (fresh ? Math.max(0, 1 - gap / 6) ** 2 * 7 : 0), scan || !fresh && gap > -2 ? BLUE : grey ? [.56, .58, .61].map((v, i) => v * (.7 + c[i] * .3 / Math.max(1, c[i]))) : c);
    } };
    if (front > -99) plane(o.mode === 'install' ? list : old, false, o.mode === 'install'); plane(list, true, false);
    const G = o.theme === 'light' ? [.831, .824, .824] : [.0627, .0667, .0745];
    gl.clearColor(...G, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(uRes, W, H); gl.uniform2f(uSize, u + .25, (u + .25) * T); gl.uniform3f(uGround, ...G);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 8), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, n);
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const loop = now => { raf = 0; if (now - last > 30) draw(now); if (!o.still) raf = requestAnimationFrame(loop); };
  const wake = () => { if (!raf) raf = requestAnimationFrame(o.still ? now => { raf = 0; draw(now); } : loop); };
  /* A lost context leaves the canvas empty: destroy() stops the drawing for good */
  cv.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); raf = -1; });
  let asked = false; const moved = () => { o.still = asked || calm.matches; wake(); };
  const ro = new ResizeObserver(() => { fit(); wake(); }); ro.observe(cv); calm.addEventListener('change', moved);
  return {
    set(next) { if (next.type !== undefined && next.type !== o.type) { from = o.type; turned = performance.now(); } asked = !!next.still; o = { ...o, ...next }; moved(); },
    destroy() { cancelAnimationFrame(raf); raf = -1; ro.disconnect(); calm.removeEventListener('change', moved); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
};
