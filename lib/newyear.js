/* The New Year look (owner, 26 Dec 2026), 28 Dec to 1 Jan India time (newYearSeason in app.jsx), in place of the Christmas one.
   Sign-in page: 2026 hangs there as a string of firecrackers and burns; its ashes fall and build 2027 on the ground. How much is burnt
   and built follows the real time: half on 28 Dec, full at midnight of 31 Dec in India. Each time the page opens, the burning runs
   fast up to today's point, then goes on slowly. At midnight the last ones go off, 2027 glows in gold and confetti falls.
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

// how much of the old year is burnt, and of the new one built: half when 28 Dec starts, all of it at midnight of 31 Dec
function progress(now, at) { return Math.max(.5, Math.min(1, 1 - (at - now) / (4 * 86400e3) * .5)); }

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

/* ---------- the pictures, drawn once ---------- */
const DIGIT = { 0: "M31 12C14 12 11 30 11 50C11 70 14 88 31 88C48 88 51 70 51 50C51 30 48 12 31 12Z", 1: "M17 26L34 13V88", 2: "M12 30C12 6 50 6 50 31C50 50 18 64 12 87H51", 3: "M13 22C22 6 49 10 47 30C46 44 34 47 27 47C38 47 51 53 50 68C49 91 20 94 11 77", 4: "M41 88V13L10 64H53", 5: "M48 13H18L14 46C28 38 51 43 51 65C51 91 20 94 11 78", 6: "M46 14C24 20 11 42 12 64C13 94 51 95 51 66C51 42 20 42 13 62", 7: "M10 14H51C38 36 28 60 26 88", 8: "M31 47C10 45 12 12 31 12C50 12 52 45 31 47C8 49 8 88 31 88C54 88 54 49 31 47Z", 9: "M16 86C38 80 51 58 50 36C49 6 11 5 11 34C11 58 42 58 49 38" };
const pathOf = (n) => { const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", DIGIT[n]); return p; };
// one firecracker lying on its side: red paper, gold bands, a twisted wick; or what is left of it after it went off
function cracker(k, burnt, seed) {
  const L = 14.5, T = 4.7, c = canvas((L + 8) * k * 2, (T + 5) * k * 2), g = c.getContext("2d"), r = rng(seed * 97 + 5); g.scale(k * 2, k * 2); g.translate((L + 8) / 2, (T + 5) / 2);
  const f = g.createLinearGradient(0, -T / 2, 0, T / 2);
  if (!burnt) {
    const reds = [["#ff8a72", "#e0241f", "#7c0a10"], ["#ff7a66", "#cf1a1c", "#6c070d"], ["#ff9a7a", "#e8372a", "#8a1010"]][seed % 3];
    f.addColorStop(0, reds[1]); f.addColorStop(.28, reds[0]); f.addColorStop(.55, reds[1]); f.addColorStop(1, reds[2]); g.fillStyle = f; g.fillRect(-L / 2, -T / 2, L, T);
    const b = g.createLinearGradient(0, -T / 2, 0, T / 2); b.addColorStop(0, "#c98a1c"); b.addColorStop(.28, "#fff0b0"); b.addColorStop(.6, "#e3a72c"); b.addColorStop(1, "#7a4a08"); g.fillStyle = b; for (const x of [-L / 2, L / 2 - 2.2, -1.6]) g.fillRect(x, -T / 2, x === -1.6 ? 3.2 : 2.2, T);
    g.fillStyle = "rgba(40,0,4,.55)"; g.fillRect(L / 2 - .5, -T / 2, .5, T); g.strokeStyle = "#cfc4ae"; g.lineWidth = .8; g.beginPath(); g.moveTo(L / 2, 0); g.quadraticCurveTo(L / 2 + 2, -1.6, L / 2 + 3.6, .4); g.stroke();
  } else {   // torn open, black and grey, with a little fire still in it
    f.addColorStop(0, "#4a4442"); f.addColorStop(.3, "#77706a"); f.addColorStop(.6, "#3a3432"); f.addColorStop(1, "#151212"); g.fillStyle = f; g.beginPath(); const a = -L / 2 + r() * 2, b = L / 2 - 1.5 - r() * 3.5; g.moveTo(a, -T * .4); for (let i = 0; i <= 5; i++) g.lineTo(b + (i % 2 ? 3 : 0) * r(), -T * .42 + T * .84 * i / 5); g.lineTo(a, T * .4); g.closePath(); g.fill();
    for (let i = 0; i < 9; i++) { g.fillStyle = i < 3 ? "rgba(255,120,40,.85)" : r() > .5 ? "rgba(190,182,172,.5)" : "rgba(10,8,8,.6)"; g.fillRect(a + r() * (b - a), -T * .38 + r() * T * .7, .6 + r() * 1.6, .5 + r() * .5); }
  }
  return c;
}
function sky(W, H, hor) {
  const c = canvas(W, H), g = c.getContext("2d"), r = rng(77), s = g.createLinearGradient(0, 0, 0, hor + 20);
  [[0, "#04070f"], [.5, "#0a1a2c"], [.85, "#1d3444"], [1, "#4a4c4c"]].forEach((q) => s.addColorStop(...q)); g.fillStyle = s; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 3000; i++) { const y = r() * hor * .95, b = Math.pow(r(), 3); g.globalAlpha = (.2 + b * .75) * (1 - Math.pow(y / hor, 3)); g.fillStyle = r() > .75 ? "#ffe0b0" : "#dceeff"; g.beginPath(); g.arc(r() * W, y, .4 + b * 1.1, 0, TAU); g.fill(); }
  return c;
}
function city(W, h) {   // a see-through strip, h high, with its feet on the lower edge
  const c = canvas(W, h), g = c.getContext("2d"), r = rng(4217);
  const row = (tall, wide, top, foot, lit, win) => {
    for (let x = -r() * 30; x < W;) {
      const w = wide * (.6 + r() * .9), hill = .55 + .45 * Math.sin(x / W * 9 + tall) * Math.sin(x / W * 4.1 + 1), b = h * tall * (.45 + .55 * hill) * (.7 + r() * .45), y = h - b;
      const s = g.createLinearGradient(0, y, 0, h); s.addColorStop(0, top); s.addColorStop(1, foot); g.fillStyle = s;
      const kind = r(), parts = [[x, y, w, b]];
      if (kind > .78) parts.push([x + w * .2, y - b * .13, w * .6, b * .13 + 1], [x + w * .36, y - b * .2, w * .28, b * .08]);
      else if (kind > .6) { g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x + w * .5, y - w * .45); g.lineTo(x + w, y + 1); g.fill(); }
      else if (kind > .45) { g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x + w, y - w * .4); g.lineTo(x + w, y + 1); g.fill(); }
      for (const p of parts) g.fillRect(...p);
      if (win && kind > .78) { const ay = y - b * .2 - 26; g.fillRect(x + w / 2 - .8, ay, 1.6, 27); g.fillStyle = "#ff5a4d"; g.beginPath(); g.arc(x + w / 2, ay, 1.5, 0, TAU); g.fill(); }
      // windows: whole floors lit in offices, single rooms in homes
      const office = r() > .55, cw = office ? 5.5 : 6.5, ch = office ? 7 : 8.5, warm = r() > .3;
      for (let yy = y + 7; yy < h - 6; yy += ch) { const floor = r() < lit * 1.1;
        for (let xx = x + 4; xx < x + w - 5; xx += cw) if (office ? (floor ? r() < .82 : r() < lit * .25) : r() < lit) { const v = r(); g.globalAlpha = (win ? .45 : .2) + v * (win ? .5 : .2); g.fillStyle = warm ? (v > .75 ? "#fff0cc" : "#ffc873") : (v > .6 ? "#dff4ff" : "#9fd6ea"); g.fillRect(xx, yy, office ? 4 : 2.8, office ? 2.6 : 4); } }
      g.globalAlpha = 1; if (win) { g.fillStyle = "rgba(150,210,220,.13)"; g.fillRect(x, y, 1.2, b); }
      x += w + (win ? r() * 9 : r() * 3);
    }
  };
  row(1.0, 46, "#1c3d4c", "#4b6563", .16, false); row(.8, 58, "#10283a", "#2c4650", .2, false); row(.6, 70, "#071420", "#132a38", .3, true);
  return c;
}
function yard(W, H, hor, strip, cx, foot, d) {   // far houses, and the stone yard in front, lit by the fire over it, with torn red paper all around
  const c = canvas(W * d, H * d), g = c.getContext("2d"), r = rng(909), deep = H - hor; g.setTransform(d, 0, 0, d, 0, 0);
  g.globalAlpha = .8; g.drawImage(strip, 0, hor - strip.height); g.globalAlpha = 1;
  const haze = g.createLinearGradient(0, hor - strip.height * .8, 0, hor); haze.addColorStop(0, "rgba(60,62,66,0)"); haze.addColorStop(1, "rgba(88,78,70,.6)"); g.fillStyle = haze; g.fillRect(0, hor - strip.height, W, strip.height);
  const s = g.createLinearGradient(0, hor, 0, H); s.addColorStop(0, "#2b2f33"); s.addColorStop(.3, "#24292e"); s.addColorStop(1, "#0f1317"); g.fillStyle = s; g.fillRect(0, hor, W, deep);
  const rows = [0, .07, .17, .31, .5, .75, 1.08], px = (u, q) => W / 2 + u * (.7 + q * 1.5);
  for (let i = 0; i < rows.length - 1; i++) for (let u = -Math.ceil(W / 100) * 60 - (i % 2) * 42; u < W * .75; u += 84) {
    const a = rows[i], b = rows[i + 1], v = r(); g.fillStyle = v > .5 ? `rgba(200,196,186,${(v - .5) * .14})` : `rgba(0,3,8,${(.5 - v) * .4})`;
    g.beginPath(); g.moveTo(px(u, a), hor + a * deep); g.lineTo(px(u + 84, a), hor + a * deep); g.lineTo(px(u + 84, b), hor + b * deep); g.lineTo(px(u, b), hor + b * deep); g.closePath(); g.fill(); g.strokeStyle = "rgba(3,6,10,.6)"; g.lineWidth = .8 + a * 1.4; g.stroke();
  }
  for (let i = 0; i < W * 2; i++) { g.fillStyle = r() > .5 ? "rgba(220,215,205,.06)" : "rgba(0,0,0,.18)"; g.fillRect(r() * W, hor + r() * deep, 1 + r() * 1.6, 1); }
  g.save(); g.translate(cx, foot); g.scale(1, .2); const R = Math.min(W * .42, 520), f = g.createRadialGradient(0, 0, 0, 0, 0, R); f.addColorStop(0, "rgba(255,156,60,.5)"); f.addColorStop(.5, "rgba(235,110,40,.2)"); f.addColorStop(1, "rgba(200,80,30,0)"); g.globalCompositeOperation = "lighter"; g.fillStyle = f; g.fillRect(-R, -R, R * 2, R * 2); g.restore();
  for (let i = 0; i < 420; i++) { const q = r() * r(), x = cx + (r() + r() + r() - 1.5) * Math.min(W * .5, 620), y = foot - (foot - hor) * .75 + r() * (H - foot + (foot - hor) * .7), k = .5 + (y - hor) / deep; g.save(); g.translate(x, y); g.scale(1, .5); g.rotate(r() * 6.3); g.fillStyle = r() > .8 ? "#c99b3a" : ["#a51a1c", "#7d1216", "#c22b26", "#5a1013"][Math.floor(r() * 4)]; g.globalAlpha = .55 + q * .4; g.fillRect(0, 0, (2 + r() * 5) * k, (1.5 + r() * 2.5) * k); g.restore(); }
  return c;
}

/* ---------- the page ---------- */
const GOLDS = ["#FFD86B", "#F0B93A", "#C98F1E", "#FFF0BE", "#E3A72C", "#FFE59A", "#D8302A"], ASH = ["#8f8a84", "#bdb5aa", "#6a6562", "#d8d0c4"], FIRE = ["#FFB347", "#FFD98A", "#FF7F32", "#FFC85C"];
function mount(scene, topEl, { bot = "" } = {}) {
  const still = calm(), login = scene.parentElement, card = topEl.parentElement, { year, at } = target(), QUICK = 5.2, WAIT = .7;
  let W, H, d, hor, S, X0, Y1, Y2, foot, gap, wide, raf = 0, last = 0, t = 0, alive = true, timer = 0, party = null, shells = [], next = 3, bits = [], pops = [], shreds = [], smoke = [], fall = [], C, shown = "", slots = [], clock = 0, dig = 40, tubes = [], grains = [], laid = 0, sent = 0, burnt = 0, nextPop = 0, done = {}, gone = false, sprites = null, crumbs = 0, lit = -1, golden = false;
  const title = new Swarm();
  login.classList.add("ny-on");
  scene.innerHTML = `${`<canvas class="ny-l"></canvas>`.repeat(7)}<div class="ny-bot">${bot}</div><canvas class="ny-l"></canvas>
    <div class="ny-count"><div class="ny-h"></div><div class="ny-gap"></div><div class="ny-t">${["days", "hours", "minutes", "seconds"].map((l) => `<span>${l}</span>`).join("")}</div></div><div class="ny-pc"></div>`;
  const [skyCv, far, land, litter, ghost, built, blur, fx] = scene.querySelectorAll("canvas"), botEl = scene.querySelector(".ny-bot"), box = scene.querySelector(".ny-count"), pc = scene.querySelector(".ny-pc");
  const cap = canvas(1, 1); cap.className = "ny-cap"; topEl.textContent = ""; topEl.append(cap);
  if (still) scene.classList.add("ny-still");
  const put = (a, b) => { a.width = b.width; a.height = b.height; a.getContext("2d").drawImage(b, 0, 0); };
  function layout() {
    W = window.innerWidth; H = window.innerHeight; d = Math.min(1.5, window.devicePixelRatio || 1); wide = W >= 1040 && H >= 540;
    login.classList.toggle("ny-wide", wide); login.classList.toggle("ny-tall", !wide);
    const b = login.querySelector(".box").getBoundingClientRect();
    // the place for the two numbers: right of the box, or under it on a phone
    const l = wide ? b.right + 36 : W * .06, r = wide ? W - 28 : W * .94, top = wide ? Math.max(30, H * .07) : b.bottom + 26; hor = Math.round(H * (wide ? .81 : .9)); foot = H - (H - hor) * (wide ? .5 : .55);
    S = Math.min((r - l) / 300, (foot - top) * (wide ? .385 : .4) / 100); gap = 76 * S; X0 = (l + r) / 2 - (gap * 3 + 62 * S) / 2; Y1 = top + 8 * S; Y2 = foot - 99 * S; gone = S < .5;
    ghost.classList.add("ny-ghost"); blur.classList.add("ny-glow"); lit = -1; golden = false;
    for (const c of [skyCv, far, land, litter, ghost, built, blur, fx]) { c.style.width = W + "px"; c.style.height = H + "px"; }
    put(skyCv, sky(W, H, hor)); put(land, yard(W, H, hor, city(W, Math.round(H * .2)), (l + r) / 2, foot, d));
    for (const c of [far, fx, litter, built, ghost]) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    blur.width = Math.ceil(W / 9); blur.height = Math.ceil(H / 9);
    cap.width = Math.round((card.offsetWidth + 20) * d); cap.height = Math.round(40 * d); cap.style.width = card.offsetWidth + 20 + "px"; C = new Float32Array(Math.ceil(card.offsetWidth / 6) + 1);
    const bs = Math.min(150, (foot - b.bottom) * .95); botEl.style.display = wide && bs > 84 ? "" : "none"; botEl.style.cssText += `;width:${bs}px;height:${bs * 1.04}px;left:${b.left - 8}px;top:${foot + 12 - bs * 1.04}px`;
    // the firecrackers sit across the line of each digit, from the first digit to the last
    sprites = [0, 1, 2].map((i) => [cracker(S * d, false, i), cracker(S * d, true, i)]); tubes = [];
    String(year - 1).split("").forEach((n, i) => { const p = pathOf(n), len = p.getTotalLength(), m = Math.round(len / 4.9); for (let j = 0; j < m; j++) { const u = (j + .5) / m * len, a = p.getPointAtLength(u), q = p.getPointAtLength(Math.min(len, u + .6)), z = p.getPointAtLength(Math.max(0, u - .6)); tubes.push({ i, x: a.x * S, y: a.y * S, a: Math.atan2(q.y - z.y, q.x - z.x) + Math.PI / 2 + (j % 2 ? .13 : -.13), k: (i * 7 + j) % 3, lost: (j * 7 + i) % 9 === 0 }); } });
    // the ash number: many grains, laid from the ground up, a little uneven like a heap
    const m = canvas(gap * 3 + 90 * S, 124 * S), g = m.getContext("2d", { willReadFrequently: true }), o = ghost.getContext("2d"), rr = rng(31);
    const strokes = (q, w, ox, oy) => { q.lineCap = q.lineJoin = "round"; q.lineWidth = w; String(year).split("").forEach((n, i) => { q.save(); q.translate(ox + i * gap, oy); q.scale(S, S); q.stroke(new Path2D(DIGIT[n])); q.restore(); }); };
    g.strokeStyle = "#fff"; strokes(g, 19, 14 * S, 12 * S);
    o.setTransform(d, 0, 0, d, 0, 0); o.clearRect(0, 0, W, H); o.strokeStyle = "rgba(255,214,140,.85)"; strokes(o, 20.5, X0, Y2); o.globalCompositeOperation = "destination-out"; o.strokeStyle = "#000"; strokes(o, 19, X0, Y2); o.globalCompositeOperation = "source-over"; o.strokeStyle = "rgba(255,190,110,.1)"; strokes(o, 19, X0, Y2);
    const px = g.getImageData(0, 0, m.width, m.height).data, step = Math.max(2, S * 1.2); grains = [];
    for (let y = 0; y < m.height; y += step) for (let x = 0; x < m.width; x += step) { const gx = x + rr() * step, gy = y + rr() * step; if (px[(Math.min(m.height - 1, Math.floor(gy)) * m.width + Math.min(m.width - 1, Math.floor(gx))) * 4 + 3] > 120) { const hot = rr(); grains.push({ x: X0 - 14 * S + gx, y: Y2 - 12 * S + gy, o: gy + Math.sin(gx / S / 9) * 3 * S + Math.sin(gx / S / 3.7) * 1.5 * S + rr() * 5 * S, c: hot < .4 ? ASH[Math.floor(rr() * 4)] : FIRE[Math.floor(rr() * 4)], s: step * (.75 + rr() * .7) }); } }
    grains.sort((a, z) => z.o - a.o); laid = sent = 0; burnt = 0; clock = 0; fall = []; pops = []; shreds = []; smoke = []; done = {}; slots = []; shown = ""; title.mode = "gone";
    pc.style.cssText = `left:${(l + r) / 2 - 160}px;top:${Math.min(H - 24, foot + 14 * S)}px`; pc.style.display = gone ? "none" : "";
    if (still) { laid = sent = Math.round(grains.length * progress(Date.now(), at)); burnt = Math.floor(tubes.length * progress(Date.now(), at)); lay(0, laid); clock = 99; }
  }
  function lay(a, b) { const g = built.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); for (let i = a; i < b; i++) { const p = grains[i]; g.fillStyle = p.c; g.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); } }
  const sway = (i) => Math.sin(t * 1.1 + i * .8) * .012, spotOf = (u) => { const a = sway(u.i), ox = X0 + u.i * gap + 31 * S, oy = Y1 - 6 * S, x = u.x - 31 * S, y = u.y + 6 * S; return [ox + x * Math.cos(a) - y * Math.sin(a), oy + x * Math.sin(a) + y * Math.cos(a), a]; };
  /* the countdown: every digit is a small swarm of its own, so a digit that changes breaks up and builds the next one */
  const digit = new Map(), digitPts = (n) => { const key = n + ":" + dig; if (!digit.has(key)) digit.set(key, textShape([n], dig * 1.5, dig, 175)); return digit.get(key); };
  function count() {
    const left = Math.max(0, at - Date.now()), s = Math.ceil(left / 1000), over = left <= 0;
    if (over && party === null) { party = 0; done = {}; scene.classList.add("ny-party"); slots.forEach((x) => x.rain()); }
    const b = login.querySelector(".box").getBoundingClientRect(), top = b.top, small = top < 190 || W < 560, cx = b.left + b.width / 2; dig = small ? 38 : 58;
    box.classList.toggle("ny-small", small); box.style.visibility = top < (small ? 84 : 140) ? "hidden" : "visible"; slots.hide = box.style.visibility === "hidden";
    const y = Math.max(4, (top - (small ? 82 : 128)) * .5); box.style.top = y + "px"; box.style.left = cx - 280 + "px"; const cy = y + (small ? 40 : 66), cw = dig * .74, sp = dig * .72;
    const pct = Math.min(99, Math.floor(progress(Date.now(), at) * Math.min(1, laid / Math.max(1, grains.length * progress(Date.now(), at))) * 100 + .001)), say = over ? "" : year + " is " + pct + "% ready"; if (pc.textContent !== say) pc.textContent = say;
    if (over) return;
    if (!box.firstChild.textContent) box.firstChild.textContent = "Countdown to " + year + ", India time";
    const txt = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(""), total = cw * 8 + sp * 3, spotX = (i) => cx - total / 2 + cw * (i + .5) + sp * Math.floor(i / 2);
    if (!slots.length) { slots = [...txt].map((n, i) => { const w = new Swarm(); w.burst(cx, cy, digitPts(n), spotX(i), cy, 380); w.n = n; return w; }); slots.top = cy; slots.x = cx; }
    slots.forEach((w, i) => { if (Math.abs(slots.top - cy) > .5 || Math.abs(slots.x - cx) > .5) { for (const p of w.p) { p.ty += cy - slots.top; p.tx += cx - slots.x; } w.cy = cy; w.cx += cx - slots.x; } if (w.n !== txt[i]) { w.n = txt[i]; w.turn(digitPts(txt[i]), 110, .22); } }); slots.top = cy; slots.x = cx;
  }
  /* one firecracker goes off: a flash, sparks, torn paper and smoke */
  function pop(u, big) {
    const [x, y] = spotOf(u); pops.push({ x, y, a: 0, b: big, r: Math.random() * 6 });
    for (let i = 0; i < (big > .9 ? 4 : 1); i++) { const q = Math.random() * TAU, v = 60 + Math.random() * 190; shreds.push({ x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v - 60, a: 0, ph: Math.random() * 6.3, sp: 3 + Math.random() * 7, l: (2 + Math.random() * 3.5) * Math.max(.7, S * .6), c: ["#d8302a", "#a51a1c", "#e8523f", "#e3a72c"][Math.floor(Math.random() * 4)], end: hor + (H - hor) * (.12 + Math.random() * .85) }); }
    if (smoke.length < 46 && Math.random() < .5) smoke.push({ x, y, a: 0, l: 2.6 + Math.random() * 2, r: (9 + Math.random() * 10) * S * .6, vx: 8 + Math.random() * 16, k: Math.random() });
  }
  function burn(dt) {
    const p = progress(Date.now(), at), goalT = party !== null ? tubes.length : Math.floor(tubes.length * p), goalG = party !== null ? grains.length : Math.round(grains.length * p);
    const e = clamp((clock - WAIT) / QUICK), run = party !== null ? Math.min(tubes.length, burnt + Math.max(1, dt * 60)) : Math.floor(goalT * (e * .75 + e * e * .25));
    while (burnt < Math.min(goalT, run)) { pop(tubes[burnt], 1); burnt++; }
    const front = tubes[Math.min(tubes.length - 1, burnt)], quick = e < 1 || (party !== null && burnt < tubes.length);
    if (party === null && clock > WAIT + QUICK && clock > nextPop) { nextPop = clock + .16 + Math.random() * (Math.random() < .3 ? 1.5 : .35); pop(Math.random() < .75 ? front : tubes[Math.max(0, burnt - 1 - Math.floor(Math.random() * 14))], .55); }
    // the ashes: they leave what is burning and fall to their place in the new number
    const want = Math.min(goalG, party !== null ? sent + Math.ceil(grains.length * dt * .8) : Math.round(goalG * clamp((clock - WAIT - .25) / QUICK)));
    for (; sent < want; sent++) { const u = tubes[Math.max(0, Math.min(tubes.length - 1, burnt - Math.floor(Math.random() * 16)))], q = spotOf(u); fall.push({ g: grains[sent], n: sent, x0: q[0] + (Math.random() - .5) * 16 * S, y0: q[1], a: -Math.random() * .12, l: .95 + Math.random() * .75, w: (Math.random() - .5) * 60, ph: Math.random() * 6 }); }
    crumbs += quick ? 0 : dt * 26; for (; crumbs > 1; crumbs--) { const u = tubes[Math.floor(Math.random() * Math.max(1, burnt))], q = spotOf(u), gr = grains[Math.max(0, laid - 1 - Math.floor(Math.random() * grains.length * .05))]; if (gr) fall.push({ g: gr, n: -1, x0: q[0], y0: q[1], a: 0, l: 2.2 + Math.random() * 1.6, w: (Math.random() - .5) * 90, ph: Math.random() * 6 }); }
    return front;
  }
  function draw(g, dt) {
    // the rope and the strings the number hangs on
    const rx0 = X0 - 14 * S, rx1 = X0 + gap * 3 + 76 * S, ry = Y1 - 13 * S; if (!done.off) {
      g.strokeStyle = "#8c6f45"; g.lineWidth = Math.max(1.5, 1.5 * S); g.beginPath(); g.moveTo(rx0 - 26 * S, wide ? -8 : ry - 9 * S); g.quadraticCurveTo(rx0, ry - 2 * S, rx0 + 40 * S, ry - 2 * S); g.quadraticCurveTo((rx0 + rx1) / 2, ry + 3 * S, rx1 - 40 * S, ry - 2 * S); g.quadraticCurveTo(rx1, ry - 2 * S, rx1 + 26 * S, wide ? -8 : ry - 9 * S); g.stroke();
      g.lineWidth = 1; g.strokeStyle = "#a88b5c"; for (let i = 0; i < 4; i++) for (const k of [22, 40]) { const q = spotOf({ i, x: k * S, y: 13 * S }); g.beginPath(); g.moveTo(X0 + i * gap + k * S, ry - 3 * S); g.lineTo(q[0], q[1]); g.stroke(); }
      const fw = sprites[0][0].width / d / 2, fh = sprites[0][0].height / d / 2;
      tubes.forEach((u, n) => { const b = n < burnt; if (b && u.lost) return; const [x, y, a] = spotOf(u); g.save(); g.translate(x, y); g.rotate(u.a + a); g.globalAlpha = b ? .92 : 1; g.drawImage(sprites[u.k][b ? 1 : 0], -fw, -fh, fw * 2, fh * 2); g.restore(); });
      g.globalAlpha = 1; g.globalCompositeOperation = "lighter"; for (let n = 0; n < burnt; n++) { const f = .5 + .5 * Math.sin(t * 2.6 + n * 2.399); if (f > .55 && !tubes[n].lost) { const [x, y] = spotOf(tubes[n]); g.globalAlpha = (f - .55) * 1.3 * (burnt - n < 14 ? 1.5 : .7); g.fillStyle = "#ff7a2e"; g.fillRect(x - 2.2 * S + (n % 5) * S * .8, y - .7 * S, 2.6 * S, 1.2 * S); } }
      g.globalCompositeOperation = "source-over";
    }
  }
  function drawNew(g) {
    if (party !== null && !golden && laid >= grains.length && party > 1.6) {   // the ashes turn to gold
      golden = true; lit = -1; const b = built.getContext("2d"), f = b.createLinearGradient(0, Y2, 0, foot); f.addColorStop(0, "#FFE48F"); f.addColorStop(.5, "#F5B932"); f.addColorStop(1, "#E08A1E"); b.setTransform(d, 0, 0, d, 0, 0); b.globalCompositeOperation = "source-atop"; b.globalAlpha = .72; b.fillStyle = f; b.fillRect(0, 0, W, H); b.globalAlpha = 1; b.globalCompositeOperation = "source-over";
    }
    // the glow is a very small copy, drawn large by the page; made again only while the number grows
    if (laid !== lit && t - (drawNew.at || -1) > .2) { drawNew.at = t; lit = laid; const b = blur.getContext("2d"); b.clearRect(0, 0, blur.width, blur.height); b.imageSmoothingQuality = "medium"; b.drawImage(built, 0, 0, blur.width, blur.height); }
    if (laid) for (let i = 0; i < (golden ? 150 : 55); i++) { const p = grains[Math.floor(Math.random() * laid)], s = p.s * 1.25; g.globalAlpha = .35 + Math.random() * .6; g.fillStyle = i % 3 ? "#FFC45A" : "#FFF3D0"; g.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
    g.globalAlpha = 1;
  }
  function effects(g, dt, front) {
    smoke = smoke.filter((s) => { s.a += dt; if (s.a > s.l) return false; const k = s.a / s.l, r = s.r * (1 + k * 3.2), x = s.x + s.vx * s.a, y = s.y - 26 * s.a - k * 12, f = g.createRadialGradient(x, y, 0, x, y, r), hot = Math.max(0, 1 - s.a * 1.8), c = [150 + hot * 90, 146 + hot * 10, 146 - hot * 60].map(Math.round); f.addColorStop(0, `rgba(${c},${.2 * (1 - k)})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); return true; });
    fall = fall.filter((p) => {
      p.a += dt; if (p.a < 0) return true; const u = p.a / p.l; if (u >= 1) { if (p.n >= 0) { lay(p.n, p.n + 1); laid = Math.max(laid, p.n + 1); } return false; }
      const e = u * u * (1.6 - .6 * u), side = ease(u), x = p.x0 + (p.g.x - p.x0) * side + Math.sin(u * 7 + p.ph) * p.w * (1 - u) * .35, y = p.y0 + (p.g.y - p.y0) * e, hot = u < .3 || FIRE.includes(p.g.c);
      g.globalAlpha = p.n < 0 ? .85 * Math.min(1, (1 - u) * 5) : 1; g.fillStyle = hot ? (u < .25 ? "#FFE9AE" : FIRE.includes(p.g.c) ? p.g.c : "#FF8A3C") : p.g.c; const s = p.g.s * (p.n < 0 ? .95 : 1); g.fillRect(x - s / 2, y - s / 2, s, s); return true;
    });
    g.globalAlpha = 1; g.globalCompositeOperation = "lighter";
    pops = pops.filter((p) => { p.a += dt; const l = .34; if (p.a > l) return false; const k = 1 - p.a / l, r = (24 + p.a * 60) * p.b * Math.max(.7, S * .62), f = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); f.addColorStop(0, "#FFFDF0"); f.addColorStop(.25, "rgba(255,206,110,.8)"); f.addColorStop(1, "rgba(255,120,30,0)"); g.globalAlpha = k; g.fillStyle = f; g.fillRect(p.x - r, p.y - r, r * 2, r * 2); g.strokeStyle = "#FFE3A0"; g.lineWidth = 1.3; g.beginPath(); for (let i = 0; i < 9; i++) { const q = p.r + i * .7, a = r * (.25 + p.a * 1.9), z = a + r * .3 * k * (i % 2 ? 1 : 1.7); g.moveTo(p.x + Math.cos(q) * a, p.y + Math.sin(q) * a); g.lineTo(p.x + Math.cos(q) * z, p.y + Math.sin(q) * z); } g.stroke(); return true; });
    if (front && clock > .2 && burnt < tubes.length) {   // the burning point
      const [x, y] = spotOf(front), k = Math.max(.7, S * .6), R = (46 + Math.random() * 12) * k, f = g.createRadialGradient(x, y, 0, x, y, R * 2.2); f.addColorStop(0, "rgba(255,240,200,.95)"); f.addColorStop(.12, "rgba(255,196,96,.6)"); f.addColorStop(1, "rgba(255,120,30,0)"); g.globalAlpha = .85; g.fillStyle = f; g.fillRect(x - R * 2.2, y - R * 2.2, R * 4.4, R * 4.4);
      for (const [n, c, w] of [[16, "#FFC95E", 1.4], [9, "#FFF6DC", 1.7]]) { g.globalAlpha = .95; g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); for (let i = 0; i < n; i++) { const q = Math.random() * TAU, a = Math.random() * R * .35, z = a + R * (.15 + Math.random() * .6), dy = Math.random() * 7; g.moveTo(x + Math.cos(q) * a, y + Math.sin(q) * a); g.lineTo(x + Math.cos(q) * z, y + Math.sin(q) * z + dy); } g.stroke(); }
    }
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; const lg = litter.getContext("2d");
    shreds = shreds.filter((p) => { p.a += dt; p.vx *= Math.exp(-1.7 * dt); p.vy = p.vy * Math.exp(-1.7 * dt) + 230 * dt; p.x += (p.vx + Math.sin(p.a * 4 + p.ph) * 26) * dt; p.y += p.vy * dt; const down = p.y >= p.end, q = down ? lg : g; if (down) q.setTransform(d, 0, 0, d, 0, 0); q.save(); q.translate(p.x, down ? p.end : p.y); if (down) q.scale(1, .5); q.rotate(p.ph + p.a * p.sp); if (!down) q.scale(1, Math.max(.15, Math.abs(Math.cos(p.a * p.sp)))); q.fillStyle = p.c; q.fillRect(-p.l, -p.l * .4, p.l * 2, p.l * .8); q.restore(); return !down; });
  }
  /* gold confetti after midnight: it stays on the box and on the ground */
  const bit = () => ({ x: Math.random(), y: -20 - Math.random() * 60, v: 62 + Math.random() * 62, w: 4 + Math.random() * 4, l: 6 + Math.random() * 6, c: GOLDS[Math.floor(Math.random() * 7)], ph: Math.random() * 6.3, sp: 2 + Math.random() * 4, sw: 12 + Math.random() * 26, on: Math.random() < .6, a: 0, end: hor + (H - hor) * (.08 + Math.random() * .9) });
  const dab = (g, b, x, y, flat) => { g.save(); g.translate(x, y); g.rotate(b.ph + (flat ? 0 : b.a * b.sp * .35)); const f = flat ? .42 : Math.cos(b.a * b.sp + b.ph); g.scale(1, Math.abs(f) < .08 ? .08 : f); g.fillStyle = b.c; g.globalAlpha = .96; g.fillRect(-b.l / 2, -b.w / 2, b.l, b.w); if (f > .75 && !flat) { g.globalAlpha = .55; g.fillStyle = "#fff"; g.fillRect(-b.l / 2, -b.w / 2, b.l, b.w); } g.restore(); };
  function confetti(g, dt) {
    if (bits.length < W * .12) for (let n = W / 1440 * (party < 12 ? 70 : 26) * dt; n > 0; n--) if (Math.random() < n) bits.push(bit());
    const b = card.getBoundingClientRect(), cg = cap.getContext("2d"), lg = litter.getContext("2d");
    bits = bits.filter((p) => {
      p.a += dt; p.y += p.v * dt; const x = p.x * W + Math.sin(p.a * 1.4 + p.ph) * p.sw;
      if (p.on && x > b.left + 6 && x < b.right - 6 && p.y >= b.top - 4 && p.y < b.top + 12) { const i = Math.round((x - b.left) / 6); if (C[i] < 9) { C[i] += 1.5; cg.setTransform(d, 0, 0, d, 0, 0); dab(cg, p, x - b.left + 10, 37 - C[i], true); } return false; }
      if (p.y >= p.end) { if (party < 120) { lg.setTransform(d, 0, 0, d, 0, 0); dab(lg, p, x, p.end, true); } return false; }
      dab(g, p, x, p.y, false); return true;
    });
  }
  function paint(dt) {
    t += dt; clock += dt; if (party !== null) party += dt; count();
    const g = fx.getContext("2d"), f = far.getContext("2d");
    for (const q of [g, f]) { q.setTransform(d, 0, 0, d, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, W, H); }
    // rockets far behind the houses: few before midnight, many after it
    if (!still && t >= next) { const x = [.1, .9, .3, .7, .5][shells.length % 5]; shells.push(shell(t, W * (x + (Math.random() - .5) * .12), H * (.12 + Math.random() * .3), Math.min(180, H * .2, W * .26) * (party !== null ? .8 + Math.random() * .5 : .4 + Math.random() * .3), COLORS[Math.floor(Math.random() * 7)], KINDS[Math.floor(Math.random() * 4)])); next = t + (party === null ? 3.5 + Math.random() * 3 : (party < 16 ? .5 : 1.3) + Math.random() * .6); }
    f.globalCompositeOperation = "lighter"; shells = shells.filter((s) => drawShell(f, s, t, hor, NIGHT, true));
    if (gone) { if (!slots.hide) { g.globalCompositeOperation = "lighter"; for (const w of slots) w.step(g, dt, t); } if (party !== null && !still) confetti(g, dt); return; }
    drawNew(g);
    let front = tubes[Math.min(tubes.length - 1, burnt)]; if (!still) front = burn(dt);
    draw(g, dt);
    if (party !== null && !done.off && burnt >= tubes.length && party > 1.5) {   // midnight: what is left of the old year blows apart, and its place gets the greeting
      done.off = 1; for (let i = 0; i < tubes.length; i += 2) pop(tubes[i], 1.5);
      const w = gap * 3 + 74 * S, sh = textShape(["Happy", "New Year"], w, 58 * S, 1900); sh.pts.length && title.burst(X0 + w / 2 - 6 * S, Y1 + 50 * S, sh, X0 + w / 2 - 6 * S, Y1 + 48 * S, 700);
    }
    if (done.off) drawBlast(g, X0 + gap * 1.5 + 31 * S, Y1 + 50 * S, (done.a = (done.a || 0) + dt), 200 * S);
    effects(g, dt, front);
    g.globalCompositeOperation = "lighter"; if (!slots.hide) for (const w of slots) w.step(g, dt, t); title.step(g, dt, t); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    if (party !== null && !still) confetti(g, dt);
  }
  const loop = (now) => { if (!alive) return; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; paint(dt); raf = requestAnimationFrame(loop); };
  const redo = () => { clearTimeout(timer); timer = setTimeout(() => { if (alive) { layout(); if (still) rested(); } }, 150); };
  const onResize = () => { if (window.innerWidth !== W || W > 700) redo(); };   // a phone's keyboard only changes the height: leave the picture alone then
  function rested() { for (let i = 0; i < 60; i++) paint(.05); }   // reduce motion: the picture of today, and the clock once a second
  layout();
  let slow = 0;
  if (still) { rested(); slow = setInterval(rested, 1000); } else raf = requestAnimationFrame((n) => { last = n; loop(n); });
  window.addEventListener("resize", onResize);
  return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); clearInterval(slow); window.removeEventListener("resize", onResize); login.classList.remove("ny-on", "ny-wide", "ny-tall"); scene.classList.remove("ny-party", "ny-still"); scene.textContent = ""; topEl.textContent = ""; };
}
return { mount, arrow, target, progress };
})();
