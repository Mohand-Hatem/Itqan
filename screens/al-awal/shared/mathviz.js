// الأول في الرياضيات · maths drawings computed from the formulas they show (Round 2, home page).
// [data-viz="surface"] is a <canvas>: z = x² − y² + sin(xy), shaded mesh, floor contours, saddle point, gradient.
// [data-viz="calc|linalg|ode|stats"] are <svg> course pictures; each plays its idea while its card is hovered or focused.
// Plain script, no libraries. Under reduced motion every drawing rests in its complete state.
(function () {
  const COL = { deep: '#07262E', board: '#0D3B46', line: '#195361', grid: '#3C6470', paper: '#FAF8F5', amber: '#D97706', soft: '#FDBA74' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const ease = t => 1 - Math.pow(1 - t, 3);
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- hero: the surface ----------
  function surface(canvas) {
    const f = (x, y) => x * x - y * y + Math.sin(x * y);
    const fx = (x, y) => 2 * x + y * Math.cos(x * y);
    const fy = (x, y) => -2 * y + x * Math.cos(x * y);
    const R = 1.5, N = 24, ZS = 0.3, FLOOR = -1.5;
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, az = -0.55, elv = 0.52, rise = reduce ? 1 : 0;
    const FIT = { s: 1, ox: 0, oy: 0 };
    const L = (() => { const v = [-0.35, -0.55, 0.76], n = Math.hypot(...v); return v.map(c => c / n); })();

    const raw = (x, y, z) => {
      const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(elv), se = Math.sin(elv);
      const xr = x * ca - y * sa, yr = x * sa + y * ca;
      return [xr, -(z * ce + yr * se), yr * ce - z * se];
    };
    const proj = (x, y, z) => { const [a, b, d] = raw(x, y, z); return [FIT.ox + a * FIT.s, FIT.oy + b * FIT.s, d]; };
    // scale and centre the finished surface (and its floor) inside the canvas, once per size
    function fit() {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      const take = (x, y, z) => { const [a, b] = raw(x, y, z); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); };
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const x = -R + 2 * R * i / 12, y = -R + 2 * R * j / 12; take(x, y, f(x, y) * ZS); take(x, y, FLOOR); }
      const pad = Math.max(12, W * 0.04);
      FIT.s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
      FIT.ox = W / 2 - (x0 + x1) / 2 * FIT.s; FIT.oy = H / 2 - (y0 + y1) / 2 * FIT.s;
    }
    const zAt = (x, y) => f(x, y) * ZS * rise;

    // floor contours by marching squares, computed once
    const levels = [-2, -1.2, -0.5, 0, 0.5, 1.2, 2], contours = [];
    (() => {
      const M = 48, step = 2 * R / M, val = [];
      for (let i = 0; i <= M; i++) { val[i] = []; for (let j = 0; j <= M; j++) val[i][j] = f(-R + i * step, -R + j * step); }
      for (const lv of levels) for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
        const x0 = -R + i * step, y0 = -R + j * step;
        const c = [[x0, y0, val[i][j]], [x0 + step, y0, val[i + 1][j]], [x0 + step, y0 + step, val[i + 1][j + 1]], [x0, y0 + step, val[i][j + 1]]];
        const pts = [];
        for (let k = 0; k < 4; k++) {
          const a = c[k], b = c[(k + 1) % 4];
          if ((a[2] - lv) * (b[2] - lv) < 0) { const t = (lv - a[2]) / (b[2] - a[2]); pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); }
        }
        if (pts.length >= 2) contours.push([pts[0], pts[1], lv]);
        if (pts.length === 4) contours.push([pts[2], pts[3], lv]);
      }
    })();

    function draw() {
      if (!W) return;
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // floor frame and contours
      const fl = [[-R, -R], [R, -R], [R, R], [-R, R]].map(([x, y]) => proj(x, y, FLOOR));
      ctx.beginPath(); fl.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
      ctx.fillStyle = 'rgba(25,83,97,.18)'; ctx.fill(); ctx.strokeStyle = COL.line; ctx.lineWidth = 1; ctx.stroke();
      ctx.lineWidth = 1;
      for (const [a, b, lv] of contours) {
        const p = proj(a[0], a[1], FLOOR), q = proj(b[0], b[1], FLOOR);
        ctx.strokeStyle = lv === 0 ? 'rgba(253,186,116,.55)' : 'rgba(95,140,150,.45)';
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      }
      // shaded mesh, far quads first
      const step = 2 * R / N, quads = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const x0 = -R + i * step, y0 = -R + j * step, x1 = x0 + step, y1 = y0 + step;
        const P = [proj(x0, y0, zAt(x0, y0)), proj(x1, y0, zAt(x1, y0)), proj(x1, y1, zAt(x1, y1)), proj(x0, y1, zAt(x0, y1))];
        const cx = x0 + step / 2, cy = y0 + step / 2;
        let n = [-ZS * rise * fx(cx, cy), -ZS * rise * fy(cx, cy), 1]; const nl = Math.hypot(...n); n = n.map(c => c / nl);
        const shade = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
        quads.push([P, (P[0][2] + P[1][2] + P[2][2] + P[3][2]) / 4, shade]);
      }
      quads.sort((a, b) => b[1] - a[1]);
      ctx.lineWidth = 0.8;
      for (const [P, , s] of quads) {
        ctx.beginPath(); P.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
        const r = Math.round(lerp(9, 52, s)), g = Math.round(lerp(42, 118, s)), b = Math.round(lerp(51, 132, s));
        ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fill();
        ctx.strokeStyle = 'rgba(7,38,46,.55)'; ctx.stroke();
      }
      // the two cross-sections through the saddle: z = x² along y = 0 (rises), z = −y² along x = 0 (falls)
      const curve = (pt, color, w) => {
        ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath();
        for (let k = 0; k <= 60; k++) { const t = -R + (2 * R * k) / 60, [x, y] = pt(t), p = proj(x, y, zAt(x, y)); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
        ctx.stroke();
      };
      curve(t => [t, 0], COL.amber, 2.4);
      curve(t => [0, t], COL.paper, 1.8);
      // gradient at a point, drawn along the surface: the direction of steepest ascent
      const gx = 0.75, gy = -0.85, g = [fx(gx, gy), fy(gx, gy)], gl = Math.hypot(...g), d = [g[0] / gl * 0.55, g[1] / gl * 0.55];
      const a = proj(gx, gy, zAt(gx, gy)), b = proj(gx + d[0], gy + d[1], zAt(gx + d[0], gy + d[1]));
      ctx.strokeStyle = COL.soft; ctx.fillStyle = COL.soft; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - 9 * Math.cos(ang - 0.45), b[1] - 9 * Math.sin(ang - 0.45)); ctx.lineTo(b[0] - 9 * Math.cos(ang + 0.45), b[1] - 9 * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(a[0], a[1], 3, 0, 7); ctx.fill();
      // the saddle point at the origin
      const o = proj(0, 0, 0);
      ctx.fillStyle = COL.amber; ctx.beginPath(); ctx.arc(o[0], o[1], 5.5, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(217,119,6,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(o[0], o[1], 10, 0, 7); ctx.stroke();
    }

    function resize() {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const keep = [az, elv]; az = -0.55; elv = 0.52; fit(); [az, elv] = keep;
      draw();
    }
    new ResizeObserver(resize).observe(canvas);

    // entrance, once: the flat sheet rises into the surface while turning a little
    if (!reduce) {
      const t0 = performance.now(), az0 = az - 0.5;
      const tick = now => {
        const t = Math.min(1, (now - t0 - 250) / 1600);
        if (t > 0) { rise = ease(t); az = lerp(az0, -0.55, ease(t)); draw(); }
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }

    // turn it: drag, or arrow keys when focused
    let drag = null;
    canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, az, elv]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      az = drag[2] - (e.clientX - drag[0]) * 0.01;
      // on touch, vertical swipes keep scrolling the page (touch-action: pan-y), so only the mouse tilts
      if (e.pointerType === 'mouse') elv = Math.max(0.12, Math.min(1.25, drag[3] + (e.clientY - drag[1]) * 0.006));
      rise = 1; draw();
    });
    ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => { drag = null; }));
    canvas.addEventListener('keydown', e => {
      const k = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key];
      if (!k) return;
      e.preventDefault(); az += k[0]; elv = Math.max(0.12, Math.min(1.25, elv + k[1])); rise = 1; draw();
    });
  }

  // ---------- course pictures (viewBox 180 × 96) ----------
  const VB = '0 0 180 96';
  function frame(svg) { svg.setAttribute('viewBox', VB); svg.setAttribute('fill', 'none'); svg.innerHTML = ''; return svg; }

  // calculus: y = 3x² on [0, 1.2]; midpoint rectangles under [0, 1] (the integral, area 1) and the tangent at x = 0.7
  function calc(svg) {
    frame(svg);
    const X = x => 22 + x * 125, Y = y => 84 - y * 17.5;
    el('path', { d: `M14 84 H172 M${X(0)} 90 V6`, stroke: COL.grid, 'stroke-width': 1.2 }, svg);
    el('path', { d: `M${X(1)} 84 v4`, stroke: COL.grid, 'stroke-width': 1.2 }, svg);
    const rects = el('g', {}, svg);
    let pts = ''; for (let k = 0; k <= 48; k++) { const x = 1.2 * k / 48; pts += `${k ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(3 * x * x).toFixed(1)}`; }
    el('path', { d: pts, stroke: COL.paper, 'stroke-width': 1.6 }, svg);
    const x0 = 0.7, y0 = 3 * x0 * x0, m = 6 * x0;
    const tan = el('path', { d: `M${X(x0 - 0.32)} ${Y(y0 - m * 0.32)} L${X(x0 + 0.38)} ${Y(y0 + m * 0.38)}`, stroke: COL.soft, 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }, svg);
    el('circle', { cx: X(x0), cy: Y(y0), r: 3.2, fill: COL.amber }, svg);
    function setN(n) {
      rects.innerHTML = '';
      const w = 1 / n;
      for (let k = 0; k < n; k++) {
        const xm = (k + 0.5) * w, h = 3 * xm * xm;
        el('rect', { x: X(k * w), y: Y(h), width: X(w) - X(0), height: Y(0) - Y(h), fill: 'rgba(217,119,6,.28)', stroke: n > 16 ? 'none' : 'rgba(253,186,116,.7)', 'stroke-width': 0.8 }, rects);
      }
    }
    setN(6);
    return { play: t => setN([4, 6, 10, 16, 32, 32][Math.min(5, Math.floor(t * 6))]), rest: () => setN(6), tan };
  }

  // linear algebra: A = [[2,1],[1,2]] moves the grid; v = (1,1) stays on its line (Av = 3v), u = (1,0) turns off its line
  function linalg(svg) {
    frame(svg);
    const O = [58, 80], U = 16;
    const P = (x, y) => [O[0] + x * U, O[1] - y * U];
    const id = 'clip' + Math.random().toString(36).slice(2, 7);
    const cp = el('clipPath', { id }, el('defs', {}, svg)); el('rect', { x: 6, y: 4, width: 168, height: 88 }, cp);
    const g = el('g', { 'clip-path': `url(#${id})` }, svg);
    const dyn = el('g', {}, svg);
    const eig = P(-3, -3), eig2 = P(6, 6);
    el('path', { d: `M${eig[0]} ${eig[1]} L${eig2[0]} ${eig2[1]}`, stroke: 'rgba(253,186,116,.45)', 'stroke-width': 1, 'stroke-dasharray': '3 3' }, svg);
    const arrow = (a, b, color, w) => {
      const [x1, y1] = P(...a), [x2, y2] = P(...b), ang = Math.atan2(y2 - y1, x2 - x1);
      el('path', { d: `M${x1} ${y1} L${x2} ${y2}`, stroke: color, 'stroke-width': w, 'stroke-linecap': 'round' }, dyn);
      el('path', { d: `M${x2} ${y2} L${x2 - 6 * Math.cos(ang - 0.5)} ${y2 - 6 * Math.sin(ang - 0.5)} L${x2 - 6 * Math.cos(ang + 0.5)} ${y2 - 6 * Math.sin(ang + 0.5)}Z`, fill: color }, dyn);
    };
    function set(t) {
      const a = 1 + t, b = t; // M(t) = I + t(A − I) = [[1+t, t], [t, 1+t]]
      const M = (x, y) => [a * x + b * y, b * x + a * y];
      g.innerHTML = ''; dyn.innerHTML = '';
      for (let k = -4; k <= 8; k++) {
        const p = P(...M(k, -4)), q = P(...M(k, 8)), r = P(...M(-4, k)), s = P(...M(8, k));
        el('path', { d: `M${p[0]} ${p[1]} L${q[0]} ${q[1]} M${r[0]} ${r[1]} L${s[0]} ${s[1]}`, stroke: k === 0 ? 'rgba(95,140,150,.8)' : 'rgba(60,100,112,.42)', 'stroke-width': k === 0 ? 1.1 : 0.7 }, g);
      }
      const sq = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => P(...M(x, y)).join(' ')).join(' L');
      el('path', { d: `M${sq}Z`, fill: 'rgba(217,119,6,.2)', stroke: 'rgba(217,119,6,.65)', 'stroke-width': 1 }, g);
      arrow([0, 0], M(1, 0), 'rgba(95,140,150,.95)', 1.8);
      arrow([0, 0], M(1, 1), COL.amber, 2.4);
      arrow([0, 0], [1, 1], COL.paper, 2);
      const lab = (pt, s, c, dx) => { const [x, y] = P(...pt); const e = el('text', { x: x + dx, y: y - 3, fill: c, 'font-family': 'JetBrains Mono, monospace', 'font-size': 10, 'text-anchor': 'middle' }, dyn); e.textContent = s; };
      const av = M(1, 1); lab(av, 'Av', COL.soft, 12); lab([1, 1], 'v', COL.paper, -9);
    }
    set(1);
    return { play: t => set(t < 0.15 ? 0 : t > 0.75 ? 1 : ease((t - 0.15) / 0.6)), rest: () => set(1) };
  }

  // differential equations: y″ + ω²y = 0 as a phase portrait (y, y′): the field (y′, −ω²y) and its closed orbits
  function ode(svg) {
    frame(svg);
    const w = 0.6, C0 = [90, 48], S = 22;
    const P = (y, v) => [C0[0] + y * S, C0[1] - v * S];
    el('path', { d: `M8 ${C0[1]} H172 M${C0[0]} 4 V92`, stroke: COL.grid, 'stroke-width': 1.1 }, svg);
    for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) {
      const y = i * 1.15, v = j * 0.75; if (!i && !j) continue;
      const d = [v, -w * w * y], n = Math.hypot(...d), [x0, y0] = P(y, v), dx = d[0] / n * 5, dy = -d[1] / n * 5;
      el('path', { d: `M${x0 - dx} ${y0 - dy} L${x0 + dx} ${y0 + dy}`, stroke: 'rgba(95,140,150,.55)', 'stroke-width': 1, 'stroke-linecap': 'round' }, svg);
      const hx = x0 + dx, hy = y0 + dy, ang = Math.atan2(dy, dx);
      el('path', { d: `M${hx} ${hy} L${hx - 3.2 * Math.cos(ang - 0.6)} ${hy - 3.2 * Math.sin(ang - 0.6)} L${hx - 3.2 * Math.cos(ang + 0.6)} ${hy - 3.2 * Math.sin(ang + 0.6)}Z`, fill: 'rgba(95,140,150,.8)' }, svg);
    }
    [1.2, 2.2, 3.3].forEach((a, i) => el('ellipse', { cx: C0[0], cy: C0[1], rx: a * S, ry: a * w * S, stroke: i === 2 ? COL.paper : COL.grid, 'stroke-width': i === 2 ? 1.6 : 1.2 }, svg));
    const trail = el('path', { stroke: COL.soft, 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
    const dot = el('circle', { r: 3.6, fill: COL.amber }, svg);
    const a = 3.3;
    function set(th) {
      const at = s => P(a * Math.cos(s), -a * w * Math.sin(s));
      const [x, y] = at(th); dot.setAttribute('cx', x); dot.setAttribute('cy', y);
      let d = ''; for (let k = 0; k <= 14; k++) { const [px, py] = at(th - 0.9 * k / 14); d += `${k ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`; }
      trail.setAttribute('d', d);
    }
    set(0.9);
    return { play: t => set(0.9 + t * Math.PI * 2), rest: () => set(0.9) };
  }

  // statistics: P(A|B) = P(A∩B) / P(B). Hovering keeps only B as the new sample space.
  function stats(svg) {
    frame(svg);
    const id = 'b' + Math.random().toString(36).slice(2, 7);
    const defs = el('defs', {}, svg);
    el('circle', { cx: 104, cy: 49, r: 31 }, el('clipPath', { id: id + 'B' }, defs));
    const mask = el('mask', { id: id + 'M' }, defs);
    el('rect', { x: 0, y: 0, width: 180, height: 96, fill: '#fff' }, mask); el('circle', { cx: 104, cy: 49, r: 31, fill: '#000' }, mask);
    el('rect', { x: 10, y: 6, width: 160, height: 84, rx: 4, stroke: COL.grid, 'stroke-width': 1.2 }, svg);
    el('circle', { cx: 104, cy: 49, r: 31, fill: 'rgba(25,83,97,.9)', stroke: COL.paper, 'stroke-width': 1.5 }, svg);
    el('circle', { cx: 76, cy: 49, r: 28, fill: 'rgba(217,119,6,.95)', 'clip-path': `url(#${id}B)` }, svg);
    el('circle', { cx: 76, cy: 49, r: 28, stroke: COL.soft, 'stroke-width': 1.5 }, svg);
    const dim = el('rect', { x: 10, y: 6, width: 160, height: 84, rx: 4, fill: COL.deep, opacity: 0, mask: `url(#${id}M)` }, svg);
    const t = (x, y, s, c) => { const e = el('text', { x, y, fill: c, 'font-family': 'JetBrains Mono, monospace', 'font-size': 10, 'text-anchor': 'middle' }, svg); e.textContent = s; return e; };
    t(56, 26, 'A', COL.soft); t(124, 26, 'B', COL.paper); t(160, 20, 'Ω', COL.grid);
    return { play: k => dim.setAttribute('opacity', (Math.min(1, k * 4) * 0.82).toFixed(2)), rest: () => dim.setAttribute('opacity', 0), hold: true };
  }

  const builders = { calc, linalg, ode, stats };
  document.querySelectorAll('[data-viz]').forEach(node => {
    const kind = node.dataset.viz;
    if (kind === 'surface') return surface(node);
    const viz = builders[kind] && builders[kind](node);
    if (!viz || reduce) return;
    const card = node.closest('article, [data-viz-card]') || node;
    const PERIOD = 3200;
    let raf = 0, t0 = 0;
    const loop = now => {
      const t = ((now - t0) % PERIOD) / PERIOD;
      viz.play(viz.hold ? Math.min(1, (now - t0) / PERIOD) : t);
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(loop); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; viz.rest(); };
    card.addEventListener('pointerenter', start); card.addEventListener('pointerleave', stop);
    card.addEventListener('focusin', start); card.addEventListener('focusout', stop);
  });
})();
