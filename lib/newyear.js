/* The New Year look (owner, 26 Dec 2026: "something creative"), 28 Dec to 1 Jan India time (newYearSeason in app.jsx), in place of
   the Christmas one. The story is the app's own name: Sarthi, the charioteer, rides a gold chariot above the clouds and fires the
   Brahmastra. The arrow bursts, its sparks write 2026, and the 6 turns into a 7; the next arrow opens into a lotus. The countdown to
   midnight in India is made of sparks too. At midnight the sun comes up, the sparks write HAPPY NEW YEAR and gold confetti falls.
     const stop = BrahmaNewYear.mount(sceneEl, topEl, { bot })   sceneEl: behind the box; topEl: inside the box's card, on its top edge
     BrahmaNewYear.arrow(name)                                   8 seconds over the app, right after sign in: Sarthi's button fires
                                                                 the arrow and the sparks write a greeting with the person's name
   Everything is drawn here, no pictures are loaded, and clicks pass through it. */
window.BrahmaNewYear = (() => {
"use strict";
const IST = 5.5 * 3600e3, TAU = Math.PI * 2, FONT = "Inter, 'Segoe UI', system-ui, sans-serif";
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const rng = (s) => () => (s = s * 16807 % 2147483647) / 2147483647;
const calm = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
// the year that is coming (or just came), and its first moment in India
function target(now = Date.now()) { const d = new Date(now + IST), y = d.getUTCMonth() < 6 ? d.getUTCFullYear() : d.getUTCFullYear() + 1; return { year: y, at: Date.UTC(y, 0, 1) - IST }; }

/* ---------- fireworks: every spark's place is worked out from its age, so a slow computer only drops frames ---------- */
const NIGHT = { gold: ["#FFC94D", "#FFF0BE"], teal: ["#2BE3C0", "#CFFFF3"], cyan: ["#42C8F5", "#DDF6FF"], rose: ["#FF7E93", "#FFE0E5"] };
const RISE = 1.05, DRAG = 1.75;
function shell(born, x, y, size, color, kind) {
  const n = kind === "willow" ? 90 : kind === "ring" ? 54 : 120, sparks = [], tilt = Math.random() * Math.PI, sq = .35 + Math.random() * .4;
  for (let i = 0; i < n; i++) {
    let a, b;
    if (kind === "ring") { const q = i / n * TAU, u = Math.cos(q), v = Math.sin(q) * sq; a = u * Math.cos(tilt) - v * Math.sin(tilt); b = u * Math.sin(tilt) + v * Math.cos(tilt); }
    else { const z = Math.random() * 2 - 1, q = Math.random() * TAU, r = Math.sqrt(1 - z * z); a = r * Math.cos(q); b = r * Math.sin(q); }   // a ball seen from the front
    const k = kind === "ring" ? 1 : .86 + Math.random() * .16;
    sparks.push([a * k, b * k, Math.random()]);
  }
  if (kind === "ring") for (let i = 0; i < 34; i++) { const q = Math.random() * TAU, r = Math.random() * .36; sparks.push([Math.cos(q) * r, Math.sin(q) * r, Math.random()]); }
  return { born, x, y, size, color, kind, sparks, life: kind === "willow" ? 3.3 : 2.3, lean: (Math.random() - .5) * 60 };
}
const KINDS = ["ball", "willow", "ball", "ring"], COLORS = ["gold", "teal", "gold", "cyan", "gold", "teal", "rose"];
function drawShell(g, s, t, floor, pal, glow) {
  let a = t - s.born;
  const [c1, c2] = pal[s.color];
  g.lineCap = "round";
  if (a < 0) return true;
  if (a < RISE) {   // the rocket going up, with a thin tail
    const at = (u) => { u = Math.max(0, Math.min(1, u)); const e = 1 - (1 - u) * (1 - u); return [s.x + s.lean * (1 - e), floor + (s.y - floor) * e]; };
    for (let k = 0; k < 5; k++) { const p = at(a / RISE - k * .035), q = at(a / RISE - (k + 1) * .035); g.globalAlpha = .75 * (1 - k / 5) * (1.1 - a / RISE * .6); g.strokeStyle = k ? c1 : c2; g.lineWidth = 2.4 - k * .35; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); }
    return true;
  }
  a -= RISE;
  if (a > s.life) return false;
  const out = Math.pow(1 - a / s.life, .8), will = s.kind === "willow", G = (will ? 105 : 62) * Math.max(.6, s.size / 150);
  if (a < .3) {   // the flash
    const r = s.size * (.5 + a * 2.2), f = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
    f.addColorStop(0, c2); f.addColorStop(.25, c1); f.addColorStop(1, c1 + "00");
    g.globalAlpha = (1 - a / .3) * (glow ? .6 : .22); g.fillStyle = f; g.fillRect(s.x - r, s.y - r, r * 2, r * 2);
  }
  const place = (p, u) => { const e = 1 - Math.exp(-DRAG * u); return [s.x + p[0] * s.size * e, s.y + p[1] * s.size * e + G * (u - e / DRAG) / DRAG * 1.7]; };
  const steps = will ? [0, .09, .2, .34, .5] : [0, .045, .1, .17, .25];
  for (let k = steps.length - 2; k >= 0; k--) {
    g.beginPath();
    for (const p of s.sparks) {
      if (a > s.life * .5 && Math.random() < (a / s.life - .5) * 1.3) continue;   // the sparks flicker out
      const u0 = Math.max(0, a - steps[k]), u1 = Math.max(0, a - steps[k + 1]);
      if (u0 > u1) { g.moveTo(...place(p, u0)); g.lineTo(...place(p, u1)); }
    }
    const w = (k ? 2.2 - k * .3 : 2.7) * Math.max(.75, Math.min(1.35, s.size / 150));
    if (glow && k < 2) { g.globalAlpha = out * .16; g.strokeStyle = c1; g.lineWidth = w * 4; g.stroke(); }
    g.globalAlpha = out * [1, .75, .5, .28][k]; g.strokeStyle = k || a > .9 ? c1 : c2; g.lineWidth = w; g.stroke();
  }
  return true;
}

/* ---------- sparks that make shapes ---------- */
const SPARK = ["#FFCB55", "#FFF0C4", "#FFB04A"];
// the points of a line of text (in the middle of 0,0), about n of them, and a soft light behind it
function textShape(lines, wide, size, n) {
  const m = canvas(1, 1).getContext("2d"), rows = lines.map((t, i) => { let s = size * (i ? .74 : 1); m.font = `800 ${s}px ${FONT}`; const w = m.measureText(t).width; if (w > wide) s *= wide / w; return { t, s }; });
  const h = rows.reduce((a, r) => a + r.s * 1.12, 0), W = Math.ceil(wide + 80), H = Math.ceil(h + 80), c = canvas(W, H), g = c.getContext("2d", { willReadFrequently: true });
  const put = (q) => { let y = 40; q.textAlign = "center"; q.textBaseline = "middle"; for (const r of rows) { q.font = `800 ${r.s}px ${FONT}`; q.fillText(r.t, W / 2, y + r.s * .58); y += r.s * 1.12; } };
  g.fillStyle = "#fff"; put(g);
  const d = g.getImageData(0, 0, W, H).data; let area = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 120) area++;
  const step = Math.max(1.6, Math.sqrt(area / n)), pts = [];
  for (let y = step / 2, k = 0; y < H; y += step, k++) for (let x = (k % 2) * step / 2; x < W; x += step) if (d[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 120) pts.push([x - W / 2, y - H / 2]);
  const glow = canvas(W, H), q = glow.getContext("2d"); q.shadowColor = "rgba(255,170,50,.9)"; q.shadowBlur = 24; q.shadowOffsetX = 4000; q.translate(-4000, 0); q.fillStyle = "#fff"; put(q);
  return { pts, glow, w: W, h: H, dot: Math.min(4.4, step * .66) };
}
function lotusShape(R, n) {   // three rings of petals, a round middle and a dotted rim
  const pts = [], petal = (a, r0, r1, wd, k) => { for (let i = 0; i <= k; i++) { const u = i / k, r = r0 + (r1 - r0) * u, w = Math.sin(Math.PI * Math.pow(u, .8)) * wd; for (const s of [-1, 1]) pts.push([Math.cos(a) * r - Math.sin(a) * w * s, Math.sin(a) * r + Math.cos(a) * w * s]); if (i % 3 === 1 && u < .8) pts.push([Math.cos(a) * r, Math.sin(a) * r]); } };
  const k = n / 900;
  for (let i = 0; i < 16; i++) petal((i + .5) / 16 * TAU, R * .5, R * .93, R * .085, Math.round(11 * k));
  for (let i = 0; i < 12; i++) petal(i / 12 * TAU, R * .27, R * .68, R * .095, Math.round(12 * k));
  for (let i = 0; i < 8; i++) petal((i + .5) / 8 * TAU, R * .1, R * .4, R * .075, Math.round(10 * k));
  for (let i = 0; i < 64 * k; i++) pts.push([Math.cos(i / 64 / k * TAU) * R, Math.sin(i / 64 / k * TAU) * R]);
  for (let i = 0; i < 18; i++) pts.push([Math.cos(i / 18 * TAU) * R * .08, Math.sin(i / 18 * TAU) * R * .08]);
  return { pts, glow: null, w: R * 2, h: R * 2 };
}
class Swarm {
  constructor() { this.p = []; this.mode = "gone"; this.lit = 0; }
  burst(x, y, shape, cx, cy, power) {   // everything flies out from one point, then finds its place
    this.shape = shape; this.cx = cx; this.cy = cy; this.mode = "burst"; this.age = 0; this.lit = 0;
    this.p = shape.pts.map(([a, b]) => { const q = Math.random() * TAU, v = power * (.25 + Math.random() * .95); return { x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v - power * .12, tx: cx + a, ty: cy + b, wait: .28 + Math.random() * .5, c: Math.floor(Math.random() * 3), ph: Math.random() * 6.3, s: (shape.dot || 2.2) * (.75 + Math.random() * .5) }; });
  }
  turn(shape, kick, quick = 1) {   // into another shape: only the sparks that have to move do
    const old = this.p.slice(), next = shape.pts.map(([a, b]) => [this.cx + a, this.cy + b]), cell = (x, y) => Math.round(x / 4) + "," + Math.round(y / 4), at = new Map();
    for (const p of old) { const k = cell(p.tx, p.ty); if (!at.has(k)) at.set(k, []); at.get(k).push(p); }
    const kept = new Set(), open = []; for (const [x, y] of next) { const l = at.get(cell(x, y)), p = l && l.pop(); if (p) { kept.add(p); p.tx = x; p.ty = y; } else open.push([x, y]); }
    const free = old.filter((p) => !kept.has(p));
    open.forEach(([x, y], i) => { let p = free[i]; if (!p) { const o = free.length ? free[i % free.length] : old[i % old.length]; p = { ...o }; this.p.push(p); } const q = Math.random() * TAU, v = kick * (.3 + Math.random()); p.vx = Math.cos(q) * v; p.vy = Math.sin(q) * v; p.tx = x; p.ty = y; p.wait = (.15 + Math.random() * .4) * quick; p.quick = quick < 1; });
    for (const p of free.slice(open.length)) p.off = 1;
    this.shape = shape; this.age = 0; this.mode = "burst"; this.lit = 0;
  }
  rain() { if (this.mode === "gone") return; this.mode = "rain"; this.age = 0; for (const p of this.p) { p.vx = (Math.random() - .5) * 40; p.vy = -Math.random() * 45; p.wait = Math.random() * .7; } }
  step(g, dt, t, d = 1) {
    if (this.mode === "gone") return;
    this.age += dt; const rain = this.mode === "rain", fade = rain ? clamp(1 - (this.age - .5) / 1.7) : 1;
    if (rain && !fade) { this.mode = "gone"; this.p = []; return; }
    this.lit += ((rain ? 0 : this.age > .9 ? 1 : 0) - this.lit) * Math.min(1, dt * 4);
    if (this.shape.glow && this.lit > .02) { g.globalAlpha = this.lit * (.72 + .1 * Math.sin(t * 3)); g.drawImage(this.shape.glow, this.cx - this.shape.w / 2, this.cy - this.shape.h / 2); }
    const heap = [[], [], [], [], [], []];
    this.p = this.p.filter((p) => {
      p.wait -= dt;
      if (rain) { if (p.wait < 0) { p.vy += 210 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } }
      else if (p.off) { p.vy += 160 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.o = (p.o || 0) + dt; if (p.o > 1.2) return false; }
      else if (p.wait > 0) { const k = Math.exp(-2.6 * dt); p.vx *= k; p.vy = p.vy * k + 40 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      else { const k = p.quick ? 260 : 60, c = p.quick ? 27 : 13; p.vx += ((p.tx - p.x) * k - p.vx * c) * dt; p.vy += ((p.ty - p.y) * k - p.vy * c) * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      const v = Math.hypot(p.vx, p.vy), tw = .5 + .5 * Math.sin(t * 5 + p.ph * 7); heap[p.c * 2 + (tw > .38 || v > 90 ? 0 : 1)].push(p, v); return true;
    });
    heap.forEach((l, i) => {
      if (!l.length) return; const c = SPARK[i >> 1]; g.fillStyle = g.strokeStyle = c; g.globalAlpha = fade * (i % 2 ? .62 : 1); g.lineWidth = 1.7; g.lineCap = "round"; g.beginPath(); let any = false;
      for (let k = 0; k < l.length; k += 2) { const p = l[k], v = l[k + 1]; if (v > 70) { g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .045, p.y - p.vy * .045); any = true; } else g.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
      if (any) g.stroke();
    });
    g.globalAlpha = 1;
  }
}
/* the Brahmastra in flight: a white-hot head, a gold tail and two threads of light that wind around it */
function drawArrow(g, from, to, u, big, lift = .22) {
  const mx = (from[0] + to[0]) / 2 - (to[1] - from[1]) * 0, my = Math.min(from[1], to[1]) - Math.hypot(to[0] - from[0], to[1] - from[1]) * lift;
  const at = (v) => { v = Math.max(0, v); const a = 1 - v; return [a * a * from[0] + 2 * a * v * mx + v * v * to[0], a * a * from[1] + 2 * a * v * my + v * v * to[1]]; }, dir = (v) => { const p = at(v + .01), q = at(v - .01); return Math.atan2(p[1] - q[1], p[0] - q[0]); };
  g.lineCap = "round"; const n = 26, len = Math.min(u, .5);
  for (const [w, c, al] of [[16, "#FF9E3D", .1], [7, "#FFC44A", .32], [2.6, "#FFF6D8", .95]]) for (let i = 0; i < n; i++) { const a = at(u - len * i / n), b = at(u - len * (i + 1) / n), k = 1 - i / n; g.globalAlpha = al * k * k; g.lineWidth = w * big * (.35 + .65 * k); g.strokeStyle = c; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  for (const s of [-1, 1]) { g.strokeStyle = s > 0 ? "#53E9D0" : "#FFD66E"; g.lineWidth = 1.5 * big; g.globalAlpha = .75; g.beginPath(); for (let i = 0; i <= 44; i++) { const v = u - len * .8 * i / 44, p = at(v), a = dir(Math.max(.02, v)) + Math.PI / 2, r = Math.sin(v * 46) * s * (3 + i * .34) * big; g[i ? "lineTo" : "moveTo"](p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r); } g.stroke(); }
  const p = at(u), a = dir(u), r = 46 * big, f = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); f.addColorStop(0, "#FFFDF2"); f.addColorStop(.14, "#FFE9AE"); f.addColorStop(.4, "rgba(255,170,60,.4)"); f.addColorStop(1, "rgba(255,150,40,0)"); g.globalAlpha = 1; g.fillStyle = f; g.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
  g.save(); g.translate(...p); g.rotate(a); g.scale(big, big); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(24, 0); g.lineTo(-4, -7); g.lineTo(2, 0); g.lineTo(-4, 7); g.closePath(); g.fill(); g.restore();
}
function drawBlast(g, x, y, a, size) {   // the moment it bursts: a flash, a star of light and rings that run out
  if (a < 0 || a > 1.1) return;
  if (a < .5) { const k = 1 - a / .5, r = size * (.5 + a), f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, "#FFFDF0"); f.addColorStop(.2, "rgba(255,214,120,.85)"); f.addColorStop(1, "rgba(255,150,40,0)"); g.globalAlpha = k; g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
    g.fillStyle = "#FFF6D8"; g.beginPath(); for (let i = 0; i < 24; i++) { const q = i / 24 * TAU, l = i % 2 ? size * .035 : size * (i % 6 ? .5 : 1.05) * (.5 + a); g.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); } g.closePath(); g.fill(); }
  for (const [s, c] of [[1, "#FFD98A"], [.62, "#53E9D0"]]) { const e = 1 - Math.pow(1 - a / 1.1, 3); g.globalAlpha = (1 - a / 1.1) * .8; g.strokeStyle = c; g.lineWidth = 5 * (1 - a / 1.1) + .5; g.beginPath(); g.arc(x, y, size * 1.25 * e * s, 0, TAU); g.stroke(); }
}

/* 8 seconds over the app after sign in, in place of the snow */
const SHOW = { secs: 8, fade: 1.1 };
function arrow(name = "") {
  try {
    if (calm() || document.getElementById("login-snow")) return;
    const cv = canvas(1, 1), g = cv.getContext("2d"); if (!g) return;
    cv.id = "login-snow"; cv.setAttribute("aria-hidden", "true"); cv.setAttribute("data-html2canvas-ignore", "true");
    const { year, at } = target(), who = String(name).trim().slice(0, 18), over = Date.now() >= at, swarm = new Swarm();
    let from = null, to, big, stage = 0, shells = [], last = 0, t = 0;
    document.body.appendChild(cv);
    const frame = (now) => {
      const dt = last ? Math.min(.05, Math.max(0, (now - last) / 1000)) : 0; last = now; t += dt;
      if (t >= SHOW.secs) { cv.remove(); return; }
      const W = window.innerWidth, H = window.innerHeight, d = Math.min(1.5, window.devicePixelRatio || 1), cw = Math.round(W * d), ch = Math.round(H * d);
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      if (!from || t < .5) { const b = document.querySelector(".help-fab"), r = b && b.getBoundingClientRect(); from = r && r.width ? [r.left + r.width * .62, r.top + r.height * .3] : [W * .08, H * .85]; to = [W / 2, H * .4]; big = Math.max(.7, Math.min(1.4, W / 1100)); }
      g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
      // the app goes a little dark behind the sparks, so the words are easy to read on every theme
      const veil = ease((t - .3) / .9) * ease((SHOW.secs - .3 - t) / 1.5), f = g.createRadialGradient(W / 2, H * .42, 0, W / 2, H * .42, Math.max(W, H) * .75); f.addColorStop(0, "rgba(4,13,24,.9)"); f.addColorStop(.45, "rgba(4,13,24,.8)"); f.addColorStop(1, "rgba(4,13,24,.5)"); g.globalAlpha = veil; g.fillStyle = f; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = "lighter";
      if (t < .75) { const k = t / .75; g.fillStyle = "#FFE1A0"; for (let i = 0; i < 26; i++) { const q = i * 2.4, u = (k * 1.6 + i / 26) % 1, r = 70 * (1 - u) * big; g.globalAlpha = u * k; g.fillRect(from[0] + Math.cos(q + u) * r - 1.2, from[1] + Math.sin(q + u) * r - 1.2, 2.4, 2.4); } const r = 40 * k * big, l = g.createRadialGradient(...from, 0, ...from, r + 1); l.addColorStop(0, "#fff"); l.addColorStop(.3, "rgba(255,200,90,.7)"); l.addColorStop(1, "rgba(255,160,50,0)"); g.globalAlpha = k; g.fillStyle = l; g.fillRect(from[0] - r, from[1] - r, r * 2, r * 2); }
      else if (t < 1.6) drawArrow(g, from, to, ease((t - .75) / .85) * .999, big * 1.1, .12);
      if (t >= 1.6 && !stage) { stage = 1; const wide = Math.min(W * .86, 980), s = textShape([over ? "Happy New Year" : "Welcome " + year, ...(who ? [who] : [])], wide, Math.min(wide / 7, H * .19), W < 700 ? 900 : 2100); swarm.burst(...to, s, ...to, Math.min(W, 1200) * .95); const R = Math.min(170, H * .2, W * .26); shells = [[2.0, .13, .24, "teal", "ball"], [2.5, .87, .26, "gold", "willow"], [3.3, .2, .62, "gold", "ring"], [3.9, .83, .6, "cyan", "ball"], [4.5, .1, .3, "gold", "ball"], [4.8, .9, .3, "rose", "ball"]].map(([b, x, y, c, k]) => shell(b - .4, W * x, H * y, R, c, k)); }
      if (stage) { drawBlast(g, ...to, t - 1.6, Math.min(W * .4, 420)); shells = shells.filter((s) => drawShell(g, s, t, H + 10, NIGHT, true)); }
      if (t > 5.9 && stage === 1) { stage = 2; swarm.rain(); }
      swarm.step(g, dt, t);
      cv.style.opacity = Math.min(1, (SHOW.secs - t) / SHOW.fade);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } catch (e) { const el = document.getElementById("login-snow"); if (el) el.remove(); }   // never in the way of signing in
}

/* ---------- the chariot (facing right); Sarthi stands between the back and the front picture ---------- */
const CH = [430, 350];
const DEFS = `<defs><linearGradient id="nyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".35" stop-color="#f3bf45"/><stop offset=".75" stop-color="#b87a14"/><stop offset="1" stop-color="#7a4a08"/></linearGradient><linearGradient id="nyT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2bd0b6"/><stop offset="1" stop-color="#064a47"/></linearGradient><linearGradient id="nyW" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffe9ae" stop-opacity=".95"/><stop offset=".4" stop-color="#4fe6d0" stop-opacity=".6"/><stop offset="1" stop-color="#4fe6d0" stop-opacity="0"/></linearGradient><linearGradient id="nyM" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef1f3"/><stop offset="1" stop-color="#858c93"/></linearGradient><radialGradient id="nyF"><stop offset=".62" stop-color="#ffb23e" stop-opacity="0"/><stop offset=".8" stop-color="#ffb23e" stop-opacity=".7"/><stop offset="1" stop-color="#ff7a1e" stop-opacity="0"/></radialGradient><radialGradient id="nyK"><stop offset="0" stop-color="#fffbe8"/><stop offset=".3" stop-color="#ffd05e" stop-opacity=".8"/><stop offset="1" stop-color="#ffa63c" stop-opacity="0"/></radialGradient></defs>`;
const wheel = (x, y, r, dim) => `<g transform="translate(${x} ${y})" ${dim ? 'opacity=".75"' : ""}><circle r="${r * 1.36}" fill="url(#nyF)" class="ny-pulse"/><g class="ny-spin"><circle r="${r}" fill="none" stroke="url(#nyG)" stroke-width="${r * .17}"/><circle r="${r * .86}" fill="none" stroke="#6b4107" stroke-width="1.2"/>${Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i * 30})"><path d="M-2.2 ${-r * .24}L-3.6 ${-r * .56}L0 ${-r * .86}L3.6 ${-r * .56}L2.2 ${-r * .24}Z" fill="url(#nyG)" stroke="#7a4a08" stroke-width=".6"/><circle cy="${-r * 1.0}" r="${r * .045}" fill="#fff3c8"/></g>`).join("")}</g><circle r="${r * .25}" fill="url(#nyG)" stroke="#7a4a08"/><circle r="${r * .11}" fill="url(#nyT)"/></g>`;
const feather = (i) => `<path class="ny-fe" style="animation-delay:${-i * .12}s" d="M112 ${206 + i * 9}C${66 - i * 5} ${182 - i * 3 + i * 9} ${22 - i * 3} ${140 + i * 22} ${-52 + i * 13} ${116 + i * 35}C${4 + i * 3} ${168 + i * 21} ${60} ${214 + i * 11} 112 ${216 + i * 9}Z" fill="url(#nyW)"/>`;
const backPic = `<svg viewBox="0 0 ${CH[0]} ${CH[1]}">${DEFS}<g>${[4, 3, 2, 1, 0].map(feather).join("")}</g>${wheel(236, 262, 46, true)}<path d="M100 214L84 34" stroke="url(#nyG)" stroke-width="4.5" stroke-linecap="round"/><circle cx="84" cy="30" r="6" fill="url(#nyG)"/><path class="ny-flag" d="" fill="url(#nyT)" stroke="#f3bf45" stroke-width="1.6"/><path d="M92 200Q180 222 300 160L292 232L112 238Z" fill="#3a2205"/></svg>`;
const sun = Array.from({ length: 16 }, (_, i) => `<path transform="rotate(${i * 22.5})" d="M-2.6 -12L0 ${i % 2 ? -19 : -24}L2.6 -12Z" fill="#ffe49a"/>`).join("");
const frontPic = `<svg viewBox="0 0 ${CH[0]} ${CH[1]}"><path d="M298 226C330 236 352 224 372 206C384 195 400 196 404 208C407 219 394 224 389 215" fill="none" stroke="url(#nyG)" stroke-width="7" stroke-linecap="round"/>
<path d="M82 188C130 214 214 216 268 192C296 178 300 146 326 126C336 122 344 132 336 140C324 160 330 204 304 236C282 264 138 270 108 248C90 234 84 212 82 188Z" fill="url(#nyG)" stroke="#6b4107" stroke-width="1.2"/>
<path d="M98 206C140 224 220 226 274 203C296 192 304 172 314 156C313 186 310 212 294 230C274 250 146 254 118 239C106 230 101 218 98 206Z" fill="url(#nyT)" stroke="#ffe49a" stroke-width="1.5"/>
<path d="M82 188C130 214 214 216 268 192C296 178 300 146 326 126" fill="none" stroke="#fff6d2" stroke-width="2.6" stroke-linecap="round"/>${Array.from({ length: 9 }, (_, i) => `<circle cx="${122 + i * 20}" cy="${(243 - Math.pow((i - 4) / 4, 2) * 7).toFixed(1)}" r="2.2" fill="#ffe49a"/>`).join("")}
<g transform="translate(256 219) scale(.85)">${sun}<circle r="10" fill="url(#nyG)"/></g>${wheel(176, 268, 56)}
<g class="ny-bow"><path class="ny-aim" d="M0 0H60" stroke="#fff6d8" stroke-width="3" stroke-linecap="round"/><path d="M-10 -82C-2 -86 6 -80 8 -72C22 -52 30 -26 16 -9L16 9C30 26 22 52 8 72C6 80 -2 86 -10 82C-3 78 -1 74 0 68C12 48 14 26 5 9L5 -9C14 -26 12 -48 0 -68C-1 -74 -3 -78 -10 -82Z" fill="url(#nyG)" stroke="#6b4107" stroke-width="1"/><rect x="3" y="-10" width="15" height="20" rx="4" fill="url(#nyT)" stroke="#ffe49a"/><path class="ny-string" d="M-6 -78L-6 78" fill="none" stroke="#bffaf0" stroke-width="1.7"/><circle class="ny-hot" r="30" fill="url(#nyK)"/></g>
<g class="ny-arms" stroke-linecap="round" fill="none"><path class="ny-a1" stroke="url(#nyM)" stroke-width="9"/><path class="ny-a2" stroke="url(#nyM)" stroke-width="9"/><circle class="ny-h1" r="9.5" fill="#f4f0e9" stroke="#c4bcb0"/><circle class="ny-h2" r="8.5" fill="#f4f0e9" stroke="#c4bcb0"/></g></svg>`;

/* ---------- the sky above the clouds, drawn once ---------- */
function sky(W, H, hor, dawn) {
  const c = canvas(W, H), g = c.getContext("2d"), r = rng(77), s = g.createLinearGradient(0, 0, 0, hor + 30);
  (dawn ? [[0, "#071326"], [.42, "#17294a"], [.68, "#4d3c58"], [.86, "#b56a4c"], [1, "#ffd890"]] : [[0, "#030713"], [.4, "#071a30"], [.75, "#0e3a4c"], [.93, "#4a6a66"], [1, "#c99b5c"]]).forEach((q) => s.addColorStop(...q));
  g.fillStyle = s; g.fillRect(0, 0, W, H);
  if (dawn) {   // the first sunrise of the year, with rays
    const x = W / 2; g.globalCompositeOperation = "screen";
    for (let i = 0; i < 34; i++) { const a = -Math.PI * (i + r() * .8) / 34, l = H * (.45 + r() * .5), w = .018 + r() * .035, f = g.createRadialGradient(x, hor, 0, x, hor, l); f.addColorStop(0, "rgba(255,216,140,.3)"); f.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = f; g.beginPath(); g.moveTo(x, hor); g.lineTo(x + Math.cos(a - w) * l, hor + Math.sin(a - w) * l); g.lineTo(x + Math.cos(a + w) * l, hor + Math.sin(a + w) * l); g.fill(); }
    const f = g.createRadialGradient(x, hor, 0, x, hor, H * .5); f.addColorStop(0, "rgba(255,246,214,1)"); f.addColorStop(.2, "rgba(255,214,130,.8)"); f.addColorStop(1, "rgba(255,170,80,0)"); g.fillStyle = f; g.fillRect(0, 0, W, H); return c;
  }
  // the milky way: many soft spots along a slanting band
  g.globalCompositeOperation = "screen";
  for (let i = 0; i < 260; i++) { const u = r(), x = W * (u * 1.2 - .1), y = H * (.62 - u * .62) + (r() + r() + r() - 1.5) * H * .2, R = 14 + r() * 70, f = g.createRadialGradient(x, y, 0, x, y, R), q = r(); f.addColorStop(0, q > .7 ? "rgba(255,196,130,.05)" : q > .35 ? "rgba(70,190,200,.055)" : "rgba(120,130,220,.05)"); f.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = f; g.fillRect(x - R, y - R, R * 2, R * 2); }
  for (let i = 0; i < W * H / 1500; i++) { const band = r() > .5, u = r(), x = W * u, y = band ? H * (.6 - u * .55) + (r() + r() - 1) * H * .17 : r() * hor, b = Math.pow(r(), 3); if (y > hor || y < 0) continue; g.globalAlpha = (.18 + b * .8) * (1 - Math.pow(y / hor, 4)); g.fillStyle = r() > .75 ? "#ffe0b0" : "#dceeff"; g.beginPath(); g.arc(x, y, .35 + b * 1.25, 0, TAU); g.fill(); }
  return c;
}
/* a sea of clouds: rows of soft puffs from far to near, each lit from the horizon behind it */
function clouds(W, H, hor, q0, q1, seed, dawn) {
  const c = canvas(W / 1.5, H / 1.5), g = c.getContext("2d"), r = rng(seed), mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)), rows = 15; g.scale(1 / 1.5, 1 / 1.5);
  const far = dawn ? [255, 226, 170] : [186, 160, 122], mid = dawn ? [226, 150, 116] : [44, 92, 108], near = dawn ? [122, 84, 104] : [10, 32, 50];
  for (let k = 0; k < rows; k++) {
    const q = q0 + (q1 - q0) * k / (rows - 1), y0 = hor + Math.pow(q, 1.5) * (H - hor) * 1.05, R = 9 + q * 100, base = q < .3 ? mix(far, mid, q / .3) : mix(mid, near, (q - .3) / .7), lit = mix(base, dawn ? [255, 240, 205] : [255, 214, 150], .55 * (1 - q * .5));
    if (k === 0 && q0 === 0) { const f = g.createLinearGradient(0, hor - 6, 0, H); f.addColorStop(0, `rgba(${far},0)`); f.addColorStop(.04, `rgba(${far},1)`); f.addColorStop(.35, `rgb(${mid})`); f.addColorStop(1, `rgb(${near})`); g.fillStyle = f; g.fillRect(0, hor - 6, W, H); }
    const ph = r() * 9, puffs = Math.round(W / R * 4.8);
    for (let i = 0; i < puffs; i++) {
      const x = r() * (W + R * 2) - R, heap = .5 + .5 * Math.sin(x / (R * 3.1) + ph) * Math.sin(x / (R * 7.3) + ph * 2), rr = R * (.35 + r() * .65) * (.55 + heap * .6), y = y0 - heap * R * .62 + r() * R * .5;
      const f = g.createRadialGradient(x, y - rr * .5, rr * .08, x, y, rr), al = .34 + .2 * r(); f.addColorStop(0, `rgba(${lit},${al})`); f.addColorStop(.45, `rgba(${mix(lit, base, .7)},${al * .9})`); f.addColorStop(.75, `rgba(${mix(base, near, .25)},${al * .4})`); f.addColorStop(1, `rgba(${base},0)`); g.fillStyle = f; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
  }
  return c;
}

/* ---------- the page ---------- */
const GOLDS = ["#FFD86B", "#F0B93A", "#C98F1E", "#FFF0BE", "#E3A72C", "#FFE59A", "#35CDB6"], ROUND = 21.5;
function mount(scene, topEl, { bot = "" } = {}) {
  const still = calm(), login = scene.parentElement, card = topEl.parentElement, { year, at } = target();
  let W, H, d, hor, raf = 0, last = 0, t = 0, alive = true, timer = 0, party = null, room = false, k = 1, rest = [0, 0], here = [0, 0], shells = [], next = 1, bits = [], embers = [], C, shown = "", slots = [], shapes = null, spot = [0, 0], clock = 0, done = {}, shot = null, blast = null, dig = 40;
  const swarm = new Swarm(), title = new Swarm();
  login.classList.add("ny-on");
  scene.innerHTML = `<canvas class="ny-l"></canvas><canvas class="ny-l ny-dawn"></canvas><canvas class="ny-l"></canvas><canvas class="ny-l ny-dawn"></canvas><canvas class="ny-l"></canvas>
    <div class="ny-ch">${backPic}<div class="ny-rider">${bot}</div>${frontPic}</div><canvas class="ny-l"></canvas><canvas class="ny-l ny-dawn"></canvas><canvas class="ny-l"></canvas>
    <div class="ny-count"><div class="ny-h"></div><div class="ny-gap"></div><div class="ny-t">${["days", "hours", "minutes", "seconds"].map((l) => `<span>${l}</span>`).join("")}</div></div>`;
  const [s1, s2, c1, c2, fx, n1, n2, front] = scene.querySelectorAll("canvas"), ch = scene.querySelector(".ny-ch"), box = scene.querySelector(".ny-count"), el = (q) => ch.querySelector(q);
  const bow = el(".ny-bow"), str = el(".ny-string"), aim = el(".ny-aim"), hot = el(".ny-hot"), a1 = el(".ny-a1"), a2 = el(".ny-a2"), h1 = el(".ny-h1"), h2 = el(".ny-h2"), flag = el(".ny-flag");
  const cap = canvas(1, 1); cap.className = "ny-cap"; topEl.textContent = ""; topEl.append(cap);
  if (still) scene.classList.add("ny-still");
  const put = (a, b) => { a.width = b.width; a.height = b.height; a.getContext("2d").drawImage(b, 0, 0); };
  function layout() {
    W = window.innerWidth; H = window.innerHeight; d = Math.min(1.5, window.devicePixelRatio || 1); hor = Math.round(H * .68);
    for (const c of [s1, s2, c1, c2, fx, n1, n2, front]) { c.style.width = W + "px"; c.style.height = H + "px"; }
    put(s1, sky(W, H, hor, false)); put(s2, sky(W, H, hor, true)); put(c1, clouds(W, H, hor, 0, .62, 31, false)); put(c2, clouds(W, H, hor, 0, .62, 31, true)); put(n1, clouds(W, H, hor, .74, 1, 57, false)); put(n2, clouds(W, H, hor, .74, 1, 57, true));
    for (const c of [fx, front]) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    cap.width = Math.round((card.offsetWidth + 20) * d); cap.height = Math.round(40 * d); cap.style.width = card.offsetWidth + 20 + "px"; C = new Float32Array(Math.ceil(card.offsetWidth / 6) + 1);
    const side = W / 2 - 230; room = side >= 250; ch.style.display = room ? "" : "none";
    k = Math.min(1.05, side * .86 / CH[0], H * .5 / CH[1]); ch.style.width = CH[0] * k + "px"; ch.style.height = CH[1] * k + "px";
    rest = [side * .52, H * .66]; spot = [W / 2 + 230 + side / 2, H * .4];
    const wide = Math.min(side - 36, 420); shapes = room ? { old: textShape([String(year - 1)], wide, 190, 1150), now: textShape([String(year)], wide, 190, 1150), lotus: lotusShape(Math.min(wide * .46, H * .25), 900) } : null;
    slots = []; shown = ""; swarm.mode = "gone"; title.mode = "gone";
  }
  /* the countdown: every digit is a small swarm of its own, so a digit that changes breaks up and builds the next one */
  const digit = new Map(), digitPts = (n) => { const key = n + ":" + dig; if (!digit.has(key)) { const s = textShape([n], dig * 1.5, dig, 175); digit.set(key, s); } return digit.get(key); };
  function count() {
    const left = Math.max(0, at - Date.now()), s = Math.ceil(left / 1000), over = left <= 0;
    if (over && party === null) { party = 0; scene.classList.add("ny-party"); slots.forEach((x) => x.rain()); clock = 0; done = {}; shot = null; }
    const top = login.querySelector(".box").getBoundingClientRect().top, small = top < 190 || W < 560; dig = small ? 38 : 58;
    box.classList.toggle("ny-small", small); box.style.visibility = top < (small ? 84 : 140) ? "hidden" : "visible";
    const y = Math.max(4, (top - (small ? 82 : 128)) * .5); box.style.top = y + "px"; const cy = y + (small ? 40 : 66), cw = dig * .74, gap = dig * .72;
    if (over) { if (party > 1 && title.mode === "gone" && !done.title && top >= 84) { done.title = 1; const wide = Math.min(W * .8, 760), sh = textShape(["Happy New Year"], wide, Math.min(wide / 6.6, top * .5), 1500); title.burst(W / 2, cy, sh, W / 2, Math.max(sh.h / 2 - 34, top * .46), 620); } return; }
    if (!box.firstChild.textContent) box.firstChild.textContent = "Countdown to " + year + ", India time";
    const txt = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(""), total = cw * 8 + gap * 3, spotX = (i) => W / 2 - total / 2 + cw * (i + .5) + gap * Math.floor(i / 2);
    if (!slots.length) { slots = [...txt].map((n, i) => { const w = new Swarm(); w.burst(W / 2, cy, digitPts(n), spotX(i), cy, 380); w.n = n; return w; }); slots.top = cy; }
    slots.forEach((w, i) => { if (Math.abs(slots.top - cy) > .5) { for (const p of w.p) p.ty += cy - slots.top; w.cy = cy; } if (w.n !== txt[i]) { w.n = txt[i]; w.turn(digitPts(txt[i]), 110, .22); } }); slots.top = cy;
    slots.hide = box.style.visibility === "hidden";
  }
  /* Sarthi and the bow. pull: 0 to 1 */
  function pose(x, y, tilt, pull, kick) {
    here = [x, y]; ch.style.transform = `translate(${x - CH[0] * k * .47}px,${y - CH[1] * k * .6}px) rotate(${tilt}deg)`;
    const G = [324, 104], ang = -33 * Math.PI / 180, p = 7 + pull * 60, nock = [G[0] + Math.cos(ang) * (-p), G[1] + Math.sin(ang) * (-p)], sh = [[258, 151], [160, 151]];
    bow.setAttribute("transform", `translate(${G}) rotate(-33)`); str.setAttribute("d", `M-8 -79L${-p + kick * 12} 0L-8 79`); aim.setAttribute("d", `M${-p} 0H${66 - p * .35}`); aim.style.opacity = pull > .02 ? 1 : 0; hot.setAttribute("cx", 66 - p * .35); hot.style.opacity = pull; hot.setAttribute("r", 14 + pull * 30);
    const arm = (e, h, a, b, bend) => { e.setAttribute("d", `M${a}Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 + bend} ${b}`); h.setAttribute("cx", b[0]); h.setAttribute("cy", b[1]); };
    arm(a1, h1, sh[0], [G[0] + 7, G[1] - 2], 9); arm(a2, h2, sh[1], pull > .01 ? nock : [188, 200], pull > .01 ? 26 : 10);
    let top = "", low = ""; for (let i = 0; i <= 8; i++) { const u = i / 8, w = Math.sin(t * 7 - u * 5) * 6 * u, fx_ = 84 - u * 74, y0 = 42 + w - u * 3; top += (i ? "L" : "M") + fx_.toFixed(1) + " " + y0.toFixed(1); low = "L" + (fx_ + (i === 8 ? 16 : 0)).toFixed(1) + " " + (y0 + 34 - u * (i === 8 ? 17 : 6)).toFixed(1) + low; } flag.setAttribute("d", top + low + "Z");
  }
  const tip = () => [here[0] + (324 + 46 - CH[0] * .47) * k, here[1] + (104 - 30 - CH[1] * .6) * k];
  function story(dt, g) {   // one round: ride in, fire (2026 turns into the new year), fire (the lotus), ride off
    clock += dt; const big = party !== null, on = (key, when) => clock >= when && !done[key] && (done[key] = 1);
    if (!big && clock > ROUND) { clock = 0; done = {}; }
    let x = rest[0], y = rest[1] + Math.sin(t * 1.7) * 7, tilt = Math.sin(t * 1.1) * 1.6, pull = 0, kick = 0; const speed = !big && (clock < 2.8 || clock > 16.6);
    if (!big && clock < 2.8) { const u = clock / 2.8, e = 1 - Math.pow(1 - u, 2.6); x = -260 + (rest[0] + 260) * e; y = rest[1] - Math.sin(e * Math.PI) * H * .2 + (1 - e) * H * .03 + Math.sin(t * 1.7) * 7 * e; tilt = -17 * Math.cos(e * Math.PI) * (1 - e * .7) + tilt * e; }
    if (!big && clock > 16.6) { const u = clamp((clock - 16.6) / 3.6), e = u * u * (2 - u); x = rest[0] + (W + 420 - rest[0]) * e; y = y - Math.sin(e * Math.PI * .75) * H * .33; tilt = tilt - 20 * Math.sin(Math.min(1, e * 1.5) * Math.PI) * (e < .7 ? 1 : .6); }
    const fire = (at0, goal, power) => { if (clock > at0 - 1.15 && clock < at0) { pull = ease((clock - at0 + 1.15) / .75); const q = pull; g.fillStyle = "#FFE1A0"; const p = tip(); for (let i = 0; i < 20; i++) { const u = (t * 1.5 + i / 20) % 1, r = 90 * (1 - u) * k, a = i * 2.4 + u; g.globalAlpha = u * q; g.fillRect(p[0] + Math.cos(a) * r - 1.2, p[1] + Math.sin(a) * r - 1.2, 2.4, 2.4); } } if (clock >= at0 && clock < at0 + .35) kick = Math.sin((clock - at0) * 60) * Math.exp(-(clock - at0) * 9); if (on("f" + at0, at0)) shot = { from: tip(), to: goal, a: 0, power }; };
    if (!big) {
      fire(4.2, spot, 1); fire(12, spot, 1);
      if (on("b1", 5.05)) { blast = { x: spot[0], y: spot[1], a: 0, s: 230 }; swarm.burst(...spot, shapes.old, ...spot, 760); }
      if (on("turn", 7.1)) swarm.turn(shapes.now, 210);
      if (on("r1", 11.2)) swarm.rain();
      if (on("b2", 12.85)) { blast = { x: spot[0], y: spot[1], a: 0, s: 230 }; swarm.burst(...spot, shapes.lotus, ...spot, 760); }
      if (on("r2", 17)) swarm.rain();
    } else {   // midnight: the arrow goes up, the sun comes out, and he keeps firing
      const n = Math.floor(Math.max(0, clock - 9) / 7), base = 9 + n * 7;
      if (clock < 9) fire(1.3, [W / 2, H * .16], 1.7); else fire(base + 2, [W * (n % 2 ? .3 : .7), H * .14], 1.2);
      if (on("b0", 2.15)) blast = { x: W / 2, y: H * .16, a: 0, s: 420 };
      if (on("yr", 2.7)) swarm.burst(W / 2, H * .16, shapes.now, ...spot, 820);
      if (clock > base + 2.85 && !done["m" + n] && clock > 9) { done["m" + n] = 1; blast = { x: W * (n % 2 ? .3 : .7), y: H * .14, a: 0, s: 220 }; }
    }
    if (speed || Math.random() < .25) for (let i = 0; i < (speed ? 3 : 1); i++) embers.push({ x: x - 60 * k + (Math.random() - .5) * 90 * k, y: y + (60 + Math.random() * 60) * k, vx: -(speed ? 150 : 40) * Math.random(), vy: (Math.random() - .6) * 50, a: 0, l: .6 + Math.random() * .9 });
    pose(x, y, tilt, pull, kick);
    if (shot) { shot.a += dt; if (shot.a > .85) shot = null; }
  }
  /* gold confetti after midnight; it stays on the box and sinks into the clouds */
  const bit = () => ({ x: Math.random(), y: -20 - Math.random() * 60, v: 62 + Math.random() * 62, w: 4 + Math.random() * 4, l: 6 + Math.random() * 6, c: GOLDS[Math.floor(Math.random() * 7)], ph: Math.random() * 6.3, sp: 2 + Math.random() * 4, sw: 12 + Math.random() * 26, on: Math.random() < .6, a: 0 });
  const dab = (g, b, x, y, flat, al) => { g.save(); g.translate(x, y); g.rotate(b.ph + (flat ? 0 : b.a * b.sp * .35)); const f = flat ? .42 : Math.cos(b.a * b.sp + b.ph); g.scale(1, Math.abs(f) < .08 ? .08 : f); g.fillStyle = b.c; g.globalAlpha = al; g.fillRect(-b.l / 2, -b.w / 2, b.l, b.w); if (f > .75 && !flat) { g.globalAlpha = .55 * al; g.fillStyle = "#fff"; g.fillRect(-b.l / 2, -b.w / 2, b.l, b.w); } g.restore(); };
  function confetti(g, dt) {
    if (bits.length < W * .12) for (let n = W / 1440 * (party < 9 ? 60 : 26) * dt; n > 0; n--) if (Math.random() < n) bits.push(bit());
    const b = card.getBoundingClientRect(), cg = cap.getContext("2d");
    bits = bits.filter((p) => {
      p.a += dt; p.y += p.v * dt; const x = p.x * W + Math.sin(p.a * 1.4 + p.ph) * p.sw;
      if (p.on && x > b.left + 6 && x < b.right - 6 && p.y >= b.top - 4 && p.y < b.top + 12) { const i = Math.round((x - b.left) / 6); if (C[i] < 9) { C[i] += 1.5; cg.setTransform(d, 0, 0, d, 0, 0); dab(cg, p, x - b.left + 10, 37 - C[i], true, .95); } return false; }
      if (p.y > H * .97) return false;
      dab(g, p, x, p.y, false, clamp((H * .97 - p.y) / (H * .12))); return true;
    });
  }
  function paint(dt) {
    t += dt; if (party !== null) party += dt; count();
    const g = fx.getContext("2d"), f = front.getContext("2d"), drift = Math.sin(t / 40) * 14;
    c1.style.transform = c2.style.transform = `translateX(${drift * .5}px) scale(1.03)`; n1.style.transform = n2.style.transform = `translateX(${-drift * 1.6}px) scale(1.05)`;
    for (const q of [g, f]) { q.setTransform(d, 0, 0, d, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, W, H); q.globalCompositeOperation = "lighter"; }
    if (!still && t >= next && (party !== null || !room)) { shells.push(shell(t, W * [.12, .86, .3, .7][shells.length % 4] + (Math.random() - .5) * W * .1, H * (.12 + Math.random() * .25), Math.min(170, H * .2, W * .26) * (.7 + Math.random() * .5), COLORS[Math.floor(Math.random() * 7)], KINDS[Math.floor(Math.random() * 4)])); next = t + (party !== null && party < 14 ? .7 : 1.6) + Math.random() * .7; }
    shells = shells.filter((s) => drawShell(g, s, t, hor, NIGHT, true));
    if (room && !still) story(dt, f);
    if (blast) { blast.a += dt; drawBlast(g, blast.x, blast.y, blast.a, blast.s); if (blast.a > 1.1) blast = null; }
    swarm.step(g, dt, t); if (!slots.hide) for (const w of slots) w.step(g, dt, t); title.step(f, dt, t);
    embers = embers.filter((e) => { e.a += dt; if (e.a > e.l) return false; e.x += e.vx * dt; e.y += e.vy * dt; g.globalAlpha = 1 - e.a / e.l; g.fillStyle = "#FFC44A"; g.fillRect(e.x - 1.2, e.y - 1.2, 2.4, 2.4); return true; });
    if (shot) drawArrow(f, shot.from, shot.to, ease(shot.a / .85) * .999, shot.power * Math.max(.7, k), .16);
    f.globalCompositeOperation = "source-over"; if (party !== null && !still) confetti(f, dt);
  }
  const loop = (now) => { if (!alive) return; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; paint(dt); raf = requestAnimationFrame(loop); };
  const redo = () => { clearTimeout(timer); timer = setTimeout(() => { if (alive) { layout(); if (still) rested(); else { clock = 0; done = {}; shot = null; } } }, 150); };
  const onResize = () => { if (window.innerWidth !== W || W > 700) redo(); };   // a phone's keyboard only changes the height: leave the picture alone then
  // reduce motion: the finished picture, and the clock once a second
  function rested() { if (room) { pose(...rest, 0, 1, 0); if (swarm.mode === "gone") swarm.burst(...spot, shapes.now, ...spot, 0); } for (let i = 0; i < 60; i++) paint(.05); }
  layout();
  let slow = 0;
  if (still) { rested(); slow = setInterval(rested, 1000); } else raf = requestAnimationFrame((n) => { last = n; loop(n); });
  window.addEventListener("resize", onResize);
  return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); clearInterval(slow); window.removeEventListener("resize", onResize); login.classList.remove("ny-on"); scene.classList.remove("ny-party", "ny-still"); scene.textContent = ""; topEl.textContent = ""; };
}
return { mount, arrow, target };
})();
