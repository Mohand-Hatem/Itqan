"use client";

import { useEffect, useId, useRef } from "react";

// Ported directly from screens/al-awal/shared/mathviz.js (approved 2026-11-29).
// Computed mathematical drawings with zero external libraries; under prefers-reduced-motion every
// drawing rests complete.
const COL = {
  deep: "#07262E",
  board: "#0D3B46",
  line: "#195361",
  grid: "#3C6470",
  paper: "#FAF8F5",
  amber: "#D97706",
  soft: "#FDBA74",
};

const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Interactive 3D multivariable surface z = x² − y² + sin(xy) with contours, cross-sections & gradient. */
export function SurfaceCanvas({ ariaLabel }: { ariaLabel: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const f = (x: number, y: number) => x * x - y * y + Math.sin(x * y);
    const fx = (x: number, y: number) => 2 * x + y * Math.cos(x * y);
    const fy = (x: number, y: number) => -2 * y + x * Math.cos(x * y);
    const R = 1.5;
    const N = 24;
    const ZS = 0.3;
    const FLOOR = -1.5;

    let W = 0;
    let H = 0;
    let az = -0.55;
    let elv = 0.52;
    let rise = reduce ? 1 : 0;
    const FIT = { s: 1, ox: 0, oy: 0 };
    const lvRaw = [-0.35, -0.55, 0.76] as const;
    const lvNorm = Math.hypot(...lvRaw);
    const L = lvRaw.map((c) => c / lvNorm) as [number, number, number];

    const raw = (x: number, y: number, z: number): [number, number, number] => {
      const ca = Math.cos(az);
      const sa = Math.sin(az);
      const ce = Math.cos(elv);
      const se = Math.sin(elv);
      const xr = x * ca - y * sa;
      const yr = x * sa + y * ca;
      return [xr, -(z * ce + yr * se), yr * ce - z * se];
    };

    const proj = (x: number, y: number, z: number): [number, number, number] => {
      const [a, b, d] = raw(x, y, z);
      return [FIT.ox + a * FIT.s, FIT.oy + b * FIT.s, d];
    };

    function fit() {
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      const take = (x: number, y: number, z: number) => {
        const [a, b] = raw(x, y, z);
        x0 = Math.min(x0, a);
        x1 = Math.max(x1, a);
        y0 = Math.min(y0, b);
        y1 = Math.max(y1, b);
      };
      for (let i = 0; i <= 12; i++) {
        for (let j = 0; j <= 12; j++) {
          const x = -R + (2 * R * i) / 12;
          const y = -R + (2 * R * j) / 12;
          take(x, y, f(x, y) * ZS);
          take(x, y, FLOOR);
        }
      }
      const pad = Math.max(12, W * 0.04);
      FIT.s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
      FIT.ox = W / 2 - ((x0 + x1) / 2) * FIT.s;
      FIT.oy = H / 2 - ((y0 + y1) / 2) * FIT.s;
    }

    const zAt = (x: number, y: number) => f(x, y) * ZS * rise;

    // Marching-squares floor contours, computed once.
    const levels = [-2, -1.2, -0.5, 0, 0.5, 1.2, 2];
    const contours: Array<[[number, number], [number, number], number]> = [];
    {
      const M = 48;
      const step = (2 * R) / M;
      const val: number[][] = [];
      for (let i = 0; i <= M; i++) {
        val[i] = [];
        for (let j = 0; j <= M; j++) {
          val[i]![j] = f(-R + i * step, -R + j * step);
        }
      }
      for (const lv of levels) {
        for (let i = 0; i < M; i++) {
          for (let j = 0; j < M; j++) {
            const x0 = -R + i * step;
            const y0 = -R + j * step;
            const c: [number, number, number][] = [
              [x0, y0, val[i]![j]!],
              [x0 + step, y0, val[i + 1]![j]!],
              [x0 + step, y0 + step, val[i + 1]![j + 1]!],
              [x0, y0 + step, val[i]![j + 1]!],
            ];
            const pts: [number, number][] = [];
            for (let k = 0; k < 4; k++) {
              const a = c[k]!;
              const b = c[(k + 1) % 4]!;
              if ((a[2] - lv) * (b[2] - lv) < 0) {
                const t = (lv - a[2]) / (b[2] - a[2]);
                pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
              }
            }
            if (pts.length >= 2) contours.push([pts[0]!, pts[1]!, lv]);
            if (pts.length === 4) contours.push([pts[2]!, pts[3]!, lv]);
          }
        }
      }
    }

    function draw() {
      if (!W || !ctx) return;
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Floor frame and contours
      const fl = [
        [-R, -R],
        [R, -R],
        [R, R],
        [-R, R],
      ].map(([x, y]) => proj(x!, y!, FLOOR));
      ctx.beginPath();
      fl.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = "rgba(25,83,97,.18)";
      ctx.fill();
      ctx.strokeStyle = COL.line;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.lineWidth = 1;
      for (const [a, b, lv] of contours) {
        const p = proj(a[0], a[1], FLOOR);
        const q = proj(b[0], b[1], FLOOR);
        ctx.strokeStyle = lv === 0 ? "rgba(253,186,116,.55)" : "rgba(95,140,150,.45)";
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
        ctx.stroke();
      }

      // Shaded mesh, far quads first
      const step = (2 * R) / N;
      const quads: Array<[[number, number, number][], number, number]> = [];
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const x0 = -R + i * step;
          const y0 = -R + j * step;
          const x1 = x0 + step;
          const y1 = y0 + step;
          const P = [
            proj(x0, y0, zAt(x0, y0)),
            proj(x1, y0, zAt(x1, y0)),
            proj(x1, y1, zAt(x1, y1)),
            proj(x0, y1, zAt(x0, y1)),
          ];
          const cx = x0 + step / 2;
          const cy = y0 + step / 2;
          const nx = -ZS * rise * fx(cx, cy);
          const ny = -ZS * rise * fy(cx, cy);
          const nz = 1;
          const nl = Math.hypot(nx, ny, nz);
          const shade = Math.max(0, (nx / nl) * L[0] + (ny / nl) * L[1] + (nz / nl) * L[2]);
          quads.push([P, (P[0]![2] + P[1]![2] + P[2]![2] + P[3]![2]) / 4, shade]);
        }
      }
      quads.sort((a, b) => b[1] - a[1]);
      ctx.lineWidth = 0.8;
      for (const [P, , s] of quads) {
        ctx.beginPath();
        P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        const r = Math.round(lerp(9, 52, s));
        const g = Math.round(lerp(42, 118, s));
        const b = Math.round(lerp(51, 132, s));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fill();
        ctx.strokeStyle = "rgba(7,38,46,.55)";
        ctx.stroke();
      }

      // Cross-sections through the saddle point
      const curve = (pt: (t: number) => [number, number], color: string, w: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        for (let k = 0; k <= 60; k++) {
          const t = -R + (2 * R * k) / 60;
          const [x, y] = pt(t);
          const p = proj(x, y, zAt(x, y));
          if (k) ctx.lineTo(p[0], p[1]);
          else ctx.moveTo(p[0], p[1]);
        }
        ctx.stroke();
      };
      curve((t) => [t, 0], COL.amber, 2.4);
      curve((t) => [0, t], COL.paper, 1.8);

      // Gradient vector along surface
      const gx = 0.75;
      const gy = -0.85;
      const g = [fx(gx, gy), fy(gx, gy)] as const;
      const gl = Math.hypot(g[0], g[1]);
      const d = [(g[0] / gl) * 0.55, (g[1] / gl) * 0.55] as const;
      const a = proj(gx, gy, zAt(gx, gy));
      const b = proj(gx + d[0], gy + d[1], zAt(gx + d[0], gy + d[1]));
      ctx.strokeStyle = COL.soft;
      ctx.fillStyle = COL.soft;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      ctx.beginPath();
      ctx.moveTo(b[0], b[1]);
      ctx.lineTo(b[0] - 9 * Math.cos(ang - 0.45), b[1] - 9 * Math.sin(ang - 0.45));
      ctx.lineTo(b[0] - 9 * Math.cos(ang + 0.45), b[1] - 9 * Math.sin(ang + 0.45));
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(a[0], a[1], 3, 0, Math.PI * 2);
      ctx.fill();

      // Saddle point at origin
      const o = proj(0, 0, 0);
      ctx.fillStyle = COL.amber;
      ctx.beginPath();
      ctx.arc(o[0], o[1], 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(217,119,6,.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(o[0], o[1], 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    function resize() {
      if (!canvas || !ctx) return;
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const keep = [az, elv] as const;
      az = -0.55;
      elv = 0.52;
      fit();
      [az, elv] = keep;
      draw();
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    let entranceRaf = 0;
    if (!reduce) {
      const t0 = performance.now();
      const az0 = az - 0.5;
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0 - 250) / 1600);
        if (t > 0) {
          rise = ease(t);
          az = lerp(az0, -0.55, ease(t));
          draw();
        }
        if (t < 1) entranceRaf = requestAnimationFrame(tick);
      };
      entranceRaf = requestAnimationFrame(tick);
    }

    let drag: [number, number, number, number] | null = null;
    const onDown = (e: PointerEvent) => {
      drag = [e.clientX, e.clientY, az, elv];
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      az = drag[2] - (e.clientX - drag[0]) * 0.01;
      if (e.pointerType === "mouse") {
        elv = Math.max(0.12, Math.min(1.25, drag[3] + (e.clientY - drag[1]) * 0.006));
      }
      rise = 1;
      draw();
    };
    const onUp = () => {
      drag = null;
    };
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, [number, number]> = {
        ArrowLeft: [0.12, 0],
        ArrowRight: [-0.12, 0],
        ArrowUp: [0, 0.08],
        ArrowDown: [0, -0.08],
      };
      const k = map[e.key];
      if (!k) return;
      e.preventDefault();
      az += k[0];
      elv = Math.max(0.12, Math.min(1.25, elv + k[1]));
      rise = 1;
      draw();
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(entranceRaf);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      tabIndex={0}
      role="img"
      aria-label={ariaLabel}
      className="block aspect-[440/270] w-full cursor-grab touch-pan-y active:cursor-grabbing focus-visible:outline-offset-[-3px]"
    />
  );
}

export type SubjectVizKind = "calc" | "linalg" | "ode" | "stats";

const NS = "http://www.w3.org/2000/svg";
function svgEl(tag: string, attrs: Record<string, string | number>, parent?: Element): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

type VizController = { play: (t: number) => void; rest: () => void; hold?: boolean };

function buildCalc(svg: SVGSVGElement): VizController {
  const X = (x: number) => 22 + x * 125;
  const Y = (y: number) => 84 - y * 17.5;
  svgEl("path", { d: `M14 84 H172 M${X(0)} 90 V6`, stroke: COL.grid, "stroke-width": 1.2 }, svg);
  svgEl("path", { d: `M${X(1)} 84 v4`, stroke: COL.grid, "stroke-width": 1.2 }, svg);
  const rects = svgEl("g", {}, svg);
  let pts = "";
  for (let k = 0; k <= 48; k++) {
    const x = (1.2 * k) / 48;
    pts += `${k ? "L" : "M"}${X(x).toFixed(1)} ${Y(3 * x * x).toFixed(1)}`;
  }
  svgEl("path", { d: pts, stroke: COL.paper, "stroke-width": 1.6 }, svg);
  const x0 = 0.7;
  const y0 = 3 * x0 * x0;
  const m = 6 * x0;
  svgEl(
    "path",
    {
      d: `M${X(x0 - 0.32)} ${Y(y0 - m * 0.32)} L${X(x0 + 0.38)} ${Y(y0 + m * 0.38)}`,
      stroke: COL.soft,
      "stroke-width": 1.4,
      "stroke-dasharray": "4 3",
    },
    svg,
  );
  svgEl("circle", { cx: X(x0), cy: Y(y0), r: 3.2, fill: COL.amber }, svg);

  function setN(n: number) {
    rects.replaceChildren();
    const w = 1 / n;
    for (let k = 0; k < n; k++) {
      const xm = (k + 0.5) * w;
      const h = 3 * xm * xm;
      svgEl(
        "rect",
        {
          x: X(k * w),
          y: Y(h),
          width: X(w) - X(0),
          height: Y(0) - Y(h),
          fill: "rgba(217,119,6,.28)",
          stroke: n > 16 ? "none" : "rgba(253,186,116,.7)",
          "stroke-width": 0.8,
        },
        rects,
      );
    }
  }
  setN(6);
  const steps = [4, 6, 10, 16, 32, 32] as const;
  return { play: (t) => setN(steps[Math.min(5, Math.floor(t * 6))]!), rest: () => setN(6) };
}

function buildLinalg(svg: SVGSVGElement, uid: string): VizController {
  const O: [number, number] = [58, 80];
  const U = 16;
  const P = (x: number, y: number): [number, number] => [O[0] + x * U, O[1] - y * U];
  const clipId = `clip-${uid}`;
  const defs = svgEl("defs", {}, svg);
  const cp = svgEl("clipPath", { id: clipId }, defs);
  svgEl("rect", { x: 6, y: 4, width: 168, height: 88 }, cp);
  const g = svgEl("g", { "clip-path": `url(#${clipId})` }, svg);
  const dyn = svgEl("g", {}, svg);
  const eig = P(-3, -3);
  const eig2 = P(6, 6);
  svgEl(
    "path",
    {
      d: `M${eig[0]} ${eig[1]} L${eig2[0]} ${eig2[1]}`,
      stroke: "rgba(253,186,116,.45)",
      "stroke-width": 1,
      "stroke-dasharray": "3 3",
    },
    svg,
  );

  const arrow = (a: [number, number], b: [number, number], color: string, w: number) => {
    const [x1, y1] = P(a[0], a[1]);
    const [x2, y2] = P(b[0], b[1]);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    svgEl("path", { d: `M${x1} ${y1} L${x2} ${y2}`, stroke: color, "stroke-width": w, "stroke-linecap": "round" }, dyn);
    svgEl(
      "path",
      {
        d: `M${x2} ${y2} L${x2 - 6 * Math.cos(ang - 0.5)} ${y2 - 6 * Math.sin(ang - 0.5)} L${x2 - 6 * Math.cos(ang + 0.5)} ${y2 - 6 * Math.sin(ang + 0.5)}Z`,
        fill: color,
      },
      dyn,
    );
  };

  function set(t: number) {
    const a = 1 + t;
    const b = t;
    const M = (x: number, y: number): [number, number] => [a * x + b * y, b * x + a * y];
    g.replaceChildren();
    dyn.replaceChildren();
    for (let k = -4; k <= 8; k++) {
      const p = P(...M(k, -4));
      const q = P(...M(k, 8));
      const r = P(...M(-4, k));
      const s = P(...M(8, k));
      svgEl(
        "path",
        {
          d: `M${p[0]} ${p[1]} L${q[0]} ${q[1]} M${r[0]} ${r[1]} L${s[0]} ${s[1]}`,
          stroke: k === 0 ? "rgba(95,140,150,.8)" : "rgba(60,100,112,.42)",
          "stroke-width": k === 0 ? 1.1 : 0.7,
        },
        g,
      );
    }
    const sq = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]
      .map(([x, y]) => P(...M(x!, y!)).join(" "))
      .join(" L");
    svgEl("path", { d: `M${sq}Z`, fill: "rgba(217,119,6,.2)", stroke: "rgba(217,119,6,.65)", "stroke-width": 1 }, g);
    arrow([0, 0], M(1, 0), "rgba(95,140,150,.95)", 1.8);
    arrow([0, 0], M(1, 1), COL.amber, 2.4);
    arrow([0, 0], [1, 1], COL.paper, 2);
    const lab = (pt: [number, number], s: string, c: string, dx: number) => {
      const [x, y] = P(pt[0], pt[1]);
      const e = svgEl(
        "text",
        { x: x + dx, y: y - 3, fill: c, "font-family": "var(--f-code), monospace", "font-size": 10, "text-anchor": "middle" },
        dyn,
      );
      e.textContent = s;
    };
    lab(M(1, 1), "Av", COL.soft, 12);
    lab([1, 1], "v", COL.paper, -9);
  }
  set(1);
  return { play: (t) => set(t < 0.15 ? 0 : t > 0.75 ? 1 : ease((t - 0.15) / 0.6)), rest: () => set(1) };
}

function buildOde(svg: SVGSVGElement): VizController {
  const w = 0.6;
  const C0: [number, number] = [90, 48];
  const S = 22;
  const P = (y: number, v: number): [number, number] => [C0[0] + y * S, C0[1] - v * S];
  svgEl("path", { d: `M8 ${C0[1]} H172 M${C0[0]} 4 V92`, stroke: COL.grid, "stroke-width": 1.1 }, svg);
  for (let i = -3; i <= 3; i++) {
    for (let j = -1; j <= 1; j++) {
      if (!i && !j) continue;
      const y = i * 1.15;
      const v = j * 0.75;
      const d = [v, -w * w * y] as const;
      const n = Math.hypot(d[0], d[1]);
      const [x0, y0] = P(y, v);
      const dx = (d[0] / n) * 5;
      const dy = (-d[1] / n) * 5;
      svgEl(
        "path",
        { d: `M${x0 - dx} ${y0 - dy} L${x0 + dx} ${y0 + dy}`, stroke: "rgba(95,140,150,.55)", "stroke-width": 1, "stroke-linecap": "round" },
        svg,
      );
      const hx = x0 + dx;
      const hy = y0 + dy;
      const ang = Math.atan2(dy, dx);
      svgEl(
        "path",
        {
          d: `M${hx} ${hy} L${hx - 3.2 * Math.cos(ang - 0.6)} ${hy - 3.2 * Math.sin(ang - 0.6)} L${hx - 3.2 * Math.cos(ang + 0.6)} ${hy - 3.2 * Math.sin(ang + 0.6)}Z`,
          fill: "rgba(95,140,150,.8)",
        },
        svg,
      );
    }
  }
  [1.2, 2.2, 3.3].forEach((a, i) =>
    svgEl(
      "ellipse",
      { cx: C0[0], cy: C0[1], rx: a * S, ry: a * w * S, stroke: i === 2 ? COL.paper : COL.grid, "stroke-width": i === 2 ? 1.6 : 1.2 },
      svg,
    ),
  );
  const trail = svgEl("path", { stroke: COL.soft, "stroke-width": 2, "stroke-linecap": "round" }, svg);
  const dot = svgEl("circle", { r: 3.6, fill: COL.amber }, svg);
  const a = 3.3;
  function set(th: number) {
    const at = (s: number) => P(a * Math.cos(s), -a * w * Math.sin(s));
    const [x, y] = at(th);
    dot.setAttribute("cx", String(x));
    dot.setAttribute("cy", String(y));
    let d = "";
    for (let k = 0; k <= 14; k++) {
      const [px, py] = at(th - (0.9 * k) / 14);
      d += `${k ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`;
    }
    trail.setAttribute("d", d);
  }
  set(0.9);
  return { play: (t) => set(0.9 + t * Math.PI * 2), rest: () => set(0.9) };
}

function buildStats(svg: SVGSVGElement, uid: string): VizController {
  const defs = svgEl("defs", {}, svg);
  const clipB = `stats-b-${uid}`;
  const maskM = `stats-m-${uid}`;
  svgEl("circle", { cx: 104, cy: 49, r: 31 }, svgEl("clipPath", { id: clipB }, defs));
  const mask = svgEl("mask", { id: maskM }, defs);
  svgEl("rect", { x: 0, y: 0, width: 180, height: 96, fill: "#fff" }, mask);
  svgEl("circle", { cx: 104, cy: 49, r: 31, fill: "#000" }, mask);
  svgEl("rect", { x: 10, y: 6, width: 160, height: 84, rx: 4, stroke: COL.grid, "stroke-width": 1.2 }, svg);
  svgEl("circle", { cx: 104, cy: 49, r: 31, fill: "rgba(25,83,97,.9)", stroke: COL.paper, "stroke-width": 1.5 }, svg);
  svgEl("circle", { cx: 76, cy: 49, r: 28, fill: "rgba(217,119,6,.95)", "clip-path": `url(#${clipB})` }, svg);
  svgEl("circle", { cx: 76, cy: 49, r: 28, stroke: COL.soft, "stroke-width": 1.5 }, svg);
  const dim = svgEl("rect", { x: 10, y: 6, width: 160, height: 84, rx: 4, fill: COL.deep, opacity: 0, mask: `url(#${maskM})` }, svg);
  const txt = (x: number, y: number, s: string, c: string) => {
    const e = svgEl("text", { x, y, fill: c, "font-family": "var(--f-code), monospace", "font-size": 10, "text-anchor": "middle" }, svg);
    e.textContent = s;
  };
  txt(56, 26, "A", COL.soft);
  txt(124, 26, "B", COL.paper);
  txt(160, 20, "Ω", COL.grid);
  return {
    play: (k) => dim.setAttribute("opacity", (Math.min(1, k * 4) * 0.82).toFixed(2)),
    rest: () => dim.setAttribute("opacity", "0"),
    hold: true,
  };
}

/** Interactive SVG math diagram for each Al-Awal subject card (plays on hover/focus of parent card). */
export function SubjectViz({ kind, ariaLabel }: { kind: SubjectVizKind; ariaLabel: string }) {
  const ref = useRef<SVGSVGElement | null>(null);
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    svg.replaceChildren();

    const viz =
      kind === "calc"
        ? buildCalc(svg)
        : kind === "linalg"
          ? buildLinalg(svg, uid)
          : kind === "ode"
            ? buildOde(svg)
            : buildStats(svg, uid);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    const card = svg.closest("article") ?? svg;
    const PERIOD = 3200;
    let raf = 0;
    let t0 = 0;

    const loop = (now: number) => {
      const t = ((now - t0) % PERIOD) / PERIOD;
      viz.play(viz.hold ? Math.min(1, (now - t0) / PERIOD) : t);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!raf) {
        t0 = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      viz.rest();
    };

    card.addEventListener("pointerenter", start);
    card.addEventListener("pointerleave", stop);
    card.addEventListener("focusin", start);
    card.addEventListener("focusout", stop);

    return () => {
      cancelAnimationFrame(raf);
      card.removeEventListener("pointerenter", start);
      card.removeEventListener("pointerleave", stop);
      card.removeEventListener("focusin", start);
      card.removeEventListener("focusout", stop);
    };
  }, [kind, uid]);

  return <svg ref={ref} viewBox="0 0 180 96" fill="none" role="img" aria-label={ariaLabel} className="block h-auto w-full" />;
}
