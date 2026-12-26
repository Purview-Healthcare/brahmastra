/* The New Year look (owner, 26 Dec 2026), 28 Dec to 1 Jan India time (newYearSeason in app.jsx), in place of the Christmas one.
   Sign-in page: every end is a new start. The four numbers of 2026 are sparklers that burn slowly; their ash falls softly and fills 2027
   below them. How far it is follows the real time: half on 28 Dec, full at midnight of 31 Dec in India. On every visit the last bit of
   today's level is filled while the person looks. The owner wants it smooth and easy on the eyes: no flashes, no quick start, a plain clock.
     const stop = BrahmaNewYear.mount(sceneEl, topEl, { bot })   sceneEl: behind the box; topEl: inside the box's card, on its top edge
     BrahmaNewYear.welcome(name)                                 8 seconds over the app, right after sign in: soft ash falls and
                                                                 writes a greeting with the person's first name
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

/* 8 seconds over the app after sign in, in place of the snow: soft ash falls, and the ash itself writes the greeting, grain by
   grain from the bottom up, the way 2027 is built on the sign-in page. Then a soft wind takes it away.
   Calm on purpose (owner): nothing flies fast, nothing flashes, the app is not darkened. */
const SHOW = { secs: 8, fade: 1.2 };
const DAYS = ["", "Last day of 2026. Tomorrow is a new start", "Two days to a new start", "Three days to a new start", "Four days to a new start"];
function welcome(name = "") {
  try {
    if (calm() || document.getElementById("login-snow")) return;
    const cv = canvas(1, 1), g = cv.getContext("2d"); if (!g) return;
    cv.id = "login-snow"; cv.setAttribute("aria-hidden", "true"); cv.setAttribute("data-html2canvas-ignore", "true");
    const { at } = target(), who = String(name).trim().slice(0, 18), over = Date.now() >= at;
    const big = (over ? "Happy New Year" : "Welcome") + (who ? ", " + who : ""), small = over ? "Every end is a new start" : DAYS[Math.max(1, Math.min(4, Math.ceil((at - Date.now()) / 86400e3)))];
    const WORD = over ? ["#FFE7A6", "#F3BE4C", "#FFD98A", "#E9A93C"] : ["#FFE2A6", "#F3BE4C", "#d8d0c4", "#FFB347", "#FFD98A", "#bdb5aa"], AIR = over ? WORD : ["#8f8a84", "#bdb5aa", "#FFB347", "#d8d0c4", "#FFD98A", "#6a6562"];
    let flakes = [], grains = null, box, due = 0, last = 0, t = 0, W0 = 0;
    document.body.appendChild(cv);
    // the words as grains: each one knows where it lands and when, the lowest first
    const write = (W, H) => {
      const m = canvas(1, 1).getContext("2d"); let fs = Math.max(26, Math.min(46, W / 24)); m.font = `700 ${fs}px ${FONT}`; let tw = m.measureText(big).width; if (tw > W - 90) { fs *= (W - 90) / tw; tw = W - 90; }
      const ss = Math.max(12.5, Math.min(16, fs * .42)); m.font = `500 ${ss}px ${FONT}`; const sw = m.measureText(small).width, w = Math.min(W - 20, Math.max(tw, sw) + fs * 2.2), h = fs * 2 + ss * 2.2, x = W / 2 - w / 2, y = Math.max(64, H * .15);
      const c = canvas(Math.ceil(tw + 8), Math.ceil(fs * 1.4)), q = c.getContext("2d", { willReadFrequently: true }); q.font = `700 ${fs}px ${FONT}`; q.textBaseline = "middle"; q.fillStyle = "#fff"; q.fillText(big, 4, c.height / 2);
      const px = q.getImageData(0, 0, c.width, c.height).data, step = Math.max(1.5, fs / 24), ox = W / 2 - c.width / 2, oy = y + fs * .32, list = [];
      for (let b = 0; b < c.height; b += step) for (let a = 0; a < c.width; a += step) { const gx = a + Math.random() * step, gy = b + Math.random() * step; if (px[(Math.min(c.height - 1, Math.floor(gy)) * c.width + Math.min(c.width - 1, Math.floor(gx))) * 4 + 3] > 130) list.push({ x: ox + gx, y: oy + gy, o: gy + Math.random() * fs * .3, s: step * (.8 + Math.random() * .5), c: WORD[Math.floor(Math.random() * WORD.length)], up: 90 + Math.random() * 90, w: 5 + Math.random() * 12, f: 1.5 + Math.random() * 2, ph: Math.random() * TAU, go: (gx / c.width) * .9 + Math.random() * .5, r: Math.random() }); }
      list.sort((p, z) => z.o - p.o); list.forEach((p, i) => { p.at = 1.1 + 2.6 * i / list.length; });
      grains = list; box = { x, y, w, h, fs, ss }; W0 = W;
    };
    const frame = (now) => {
      const dt = last ? Math.min(.05, Math.max(0, (now - last) / 1000)) : 0; last = now; t += dt;
      if (t >= SHOW.secs) { cv.remove(); return; }
      const W = window.innerWidth, H = window.innerHeight, d = Math.min(1.5, window.devicePixelRatio || 1), cw = Math.round(W * d), ch = Math.round(H * d);
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      if (!grains || W !== W0) write(W, H);
      g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
      // a little ash in the air over the whole page; no new flakes near the end, so it empties by itself
      if (t < SHOW.secs - 3.4) { due += dt * Math.min(30, W / 40); for (; due > 1; due--) flakes.push({ x: Math.random() * W, y: -8, v: 70 + Math.random() * 80, w: 8 + Math.random() * 22, f: .7 + Math.random() * 1.3, ph: Math.random() * TAU, s: 1.6 + Math.random() * 1.8, big: Math.random() < .2, c: AIR[Math.floor(Math.random() * AIR.length)], a: 0, sp: (Math.random() - .5) * 1.4 }); }
      flakes = flakes.filter((p) => {
        p.a += dt; p.y += p.v * dt; if (p.y > H + 8) return false; const x = p.x + Math.sin(p.a * p.f + p.ph) * p.w;
        g.globalAlpha = Math.min(1, p.a * 2) * .8; g.fillStyle = p.c;
        if (p.big) { g.save(); g.translate(x, p.y); g.rotate(p.ph + p.a * p.sp); g.scale(1, .35 + .3 * Math.abs(Math.sin(p.a * p.f + p.ph))); g.beginPath(); g.arc(0, 0, p.s * 1.2, 0, TAU); g.fill(); g.restore(); } else g.fillRect(x - p.s / 2, p.y - p.s / 2, p.s, p.s);
        return true;
      });
      // a small dark plate, so the words read the same on every theme
      const k = ease((t - .3) / 1) * ease((SHOW.secs - .5 - t) / 1.2), b = box;
      if (k > 0) { g.globalAlpha = k * .9; g.fillStyle = "#0c1215"; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 16); g.fill(); g.globalAlpha = k * .45; g.strokeStyle = "#E9B55C"; g.lineWidth = 1; g.stroke();
        g.globalAlpha = k * ease((t - 3.4) / 1.2); g.fillStyle = "#d9c49c"; g.font = `500 ${b.ss}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(small, W / 2, b.y + b.fs * 1.72 + b.ss * .8, b.w - 24); }
      // the greeting: each grain floats down to its place, rests, then leaves with the wind, left to right
      const FALL = 1.3, LEAVE = 5.9;
      for (const p of grains) {
        const u = (t - p.at + FALL) / FALL; if (u <= 0) continue; let x = p.x, y = p.y, al = 1;
        if (u < 1) { const e = u * (.5 + .5 * u); y = p.y - p.up * (1 - e); x = p.x + Math.sin(u * 3 * p.f + p.ph) * p.w * (1 - u); al = Math.min(1, u * 5); }
        const a = t - LEAVE - p.go; if (a > 0) { if (a > 1.3) continue; x += 50 * a + 70 * a * a; y += (p.r - .62) * 46 * a + Math.sin(a * 5 + p.ph) * 4; al = 1 - a / 1.3; }
        else if (u >= 1) al = .82 + .18 * Math.sin(t * 1.6 + p.ph * 3);
        g.globalAlpha = al; g.fillStyle = p.c; g.fillRect(x - p.s / 2, y - p.s / 2, p.s, p.s);
      }
      cv.style.opacity = Math.min(1, (SHOW.secs - t) / SHOW.fade);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } catch (e) { const el = document.getElementById("login-snow"); if (el) el.remove(); }   // never in the way of signing in
}

/* ---------- the sign-in page ---------- */
const DIGIT = { 0: "M31 12C14 12 11 30 11 50C11 70 14 88 31 88C48 88 51 70 51 50C51 30 48 12 31 12Z", 1: "M17 26L34 13V88", 2: "M12 30C12 6 50 6 50 31C50 50 18 64 12 87H51", 3: "M13 22C22 6 49 10 47 30C46 44 34 47 27 47C38 47 51 53 50 68C49 91 20 94 11 77", 4: "M41 88V13L10 64H53", 5: "M48 13H18L14 46C28 38 51 43 51 65C51 91 20 94 11 78", 6: "M46 14C24 20 11 42 12 64C13 94 51 95 51 66C51 42 20 42 13 62", 7: "M10 14H51C38 36 28 60 26 88", 8: "M31 47C10 45 12 12 31 12C50 12 52 45 31 47C8 49 8 88 31 88C54 88 54 49 31 47Z", 9: "M16 86C38 80 51 58 50 36C49 6 11 5 11 34C11 58 42 58 49 38" };
const pathOf = (n) => { const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", DIGIT[n]); return p; };
const ASH = ["#8f8a84", "#bdb5aa", "#6a6562", "#d8d0c4"], FIRE = ["#FFB347", "#FFD98A", "#F08A3C", "#FFC85C"];
function backdrop(W, H, cx, foot) {   // a dark evening with soft, out-of-focus lights
  const c = canvas(W, H), g = c.getContext("2d"), r = rng(2027), s = g.createLinearGradient(0, 0, 0, H);
  s.addColorStop(0, "#0b1013"); s.addColorStop(.6, "#10181a"); s.addColorStop(1, "#0a0d0f"); g.fillStyle = s; g.fillRect(0, 0, W, H);
  const small = canvas(W / 3, H / 3), q = small.getContext("2d"); q.scale(1 / 3, 1 / 3); q.globalCompositeOperation = "lighter";
  for (let i = 0; i < 46; i++) {
    const x = r() * W, y = H * (.04 + r() * .9), R = 12 + r() * r() * 58, k = r(), col = k < .5 ? "62,168,146" : k < .82 ? "214,150,74" : "196,205,190", al = .05 + r() * .13;
    const f = q.createRadialGradient(x, y, 0, x, y, R); f.addColorStop(0, `rgba(${col},${al * .8})`); f.addColorStop(.82, `rgba(${col},${al})`); f.addColorStop(1, `rgba(${col},0)`); q.fillStyle = f; q.fillRect(x - R, y - R, R * 2, R * 2);
  }
  g.imageSmoothingQuality = "high"; g.drawImage(small, 0, 0, W, H);
  g.save(); g.translate(cx, foot); g.scale(1, .13); const R = Math.min(W * .4, 480), f = g.createRadialGradient(0, 0, 0, 0, 0, R); f.addColorStop(0, "rgba(255,178,92,.3)"); f.addColorStop(1, "rgba(255,150,60,0)"); g.fillStyle = f; g.fillRect(-R, -R, R * 2, R * 2); g.restore();
  return c;
}
function mount(scene, topEl) {
  const still = calm(), login = scene.parentElement, { year, at } = target(), STEP = 1.2;
  let W, H, d, S, X0, Y1, Y2, foot, gap, wide, raf = 0, last = 0, t = 0, alive = true, timer = 0, over = null, wires = [], grains = [], laid = 0, sent = 0, falling = [], sparks = [], dust = 0, wired = -9, lit = -9, shown = "", none = false, from = 0;
  login.classList.add("ny-on"); topEl.textContent = "";
  scene.innerHTML = `<canvas class="ny-l"></canvas><div class="ny-in">${`<canvas class="ny-l"></canvas>`.repeat(6)}
    <div class="ny-count"><div class="ny-h">Countdown to ${year}</div><div class="ny-t">${["days", "hours", "minutes", "seconds"].map((l) => `<div><b></b><span>${l}</span></div>`).join("")}</div></div>
    <div class="ny-hny"><b>Happy New Year</b></div><div class="ny-pc"></div></div>`;
  const [back, wire, ghost, glow, built, gold, fx] = scene.querySelectorAll("canvas"), box = scene.querySelector(".ny-count"), nums = box.querySelectorAll("b"), pc = scene.querySelector(".ny-pc"), hny = scene.querySelector(".ny-hny");
  glow.classList.add("ny-glow"); wire.classList.add("ny-old"); fx.classList.add("ny-fx"); ghost.classList.add("ny-old"); gold.classList.add("ny-gold");
  // today's level; when the page opens it is a little lower and rises softly while the person looks
  const level = (ahead = 0) => { const p = progress(Date.now() + ahead * 1000, at); if (over !== null) return Math.min(1, from + (1 - from) * ease(over / 3.5)); return still ? p : Math.max(0, p - .07 * Math.exp(-(t + ahead) / 22)); };
  function layout() {
    W = window.innerWidth; H = window.innerHeight; d = Math.min(1.5, window.devicePixelRatio || 1); wide = W >= 1040 && H >= 540;
    login.classList.toggle("ny-wide", wide); login.classList.toggle("ny-tall", !wide);
    // the place for the two numbers: right of the box, or under it on a phone
    const b = login.querySelector(".box").getBoundingClientRect(), l = wide ? b.right + 44 : W * .08, r = wide ? W - 44 : W * .92, top = wide ? Math.max(44, H * .085) : b.bottom + 34; foot = H - (wide ? Math.max(64, H * .1) : 42);
    S = Math.min((r - l) / 300, (foot - top) * (wide ? .385 : .39) / 100); none = S < .5; gap = 76 * S; X0 = (l + r) / 2 - (gap * 3 + 62 * S) / 2; Y1 = top; Y2 = foot - 99 * S;
    for (const c of [back, wire, ghost, glow, built, gold, fx]) { c.style.width = W + "px"; c.style.height = H + "px"; }
    const bg = backdrop(W, H, (l + r) / 2, foot + 4 * S); back.width = W; back.height = H; back.getContext("2d").drawImage(bg, 0, 0);
    for (const c of [wire, ghost, built, gold, fx]) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    glow.width = Math.ceil(W / 9); glow.height = Math.ceil(H / 9);
    // the old year: every digit is one bent wire, kept as points along its line
    wires = String(year - 1).split("").map((n, i) => { const p = pathOf(n), len = p.getTotalLength(), pts = []; for (let u = 0; u <= len; u += STEP) { const q = p.getPointAtLength(u); pts.push([X0 + i * gap + q.x * S, Y1 + q.y * S]); } let low = 0; pts.forEach((q, k) => { if (q[1] - Math.abs(q[0] - X0 - i * gap - 31 * S) * .5 > pts[low][1] - Math.abs(pts[low][0] - X0 - i * gap - 31 * S) * .5) low = k; }); return { pts, low: pts[low] }; });
    // the new year: many grains of ash, laid from the ground up, a little uneven like a heap
    const m = canvas(gap * 3 + 90 * S, 124 * S), g = m.getContext("2d", { willReadFrequently: true }), o = ghost.getContext("2d"), rr = rng(31);
    const strokes = (q, w, ox, oy) => { q.lineCap = q.lineJoin = "round"; q.lineWidth = w; String(year).split("").forEach((n, i) => { q.save(); q.translate(ox + i * gap, oy); q.scale(S, S); q.stroke(new Path2D(DIGIT[n])); q.restore(); }); };
    g.strokeStyle = "#fff"; strokes(g, 19, 14 * S, 12 * S);
    o.setTransform(d, 0, 0, d, 0, 0); o.clearRect(0, 0, W, H); o.strokeStyle = "rgba(255,214,150,.6)"; strokes(o, 20.2, X0, Y2); o.globalCompositeOperation = "destination-out"; o.strokeStyle = "#000"; strokes(o, 19, X0, Y2); o.globalCompositeOperation = "source-over"; o.strokeStyle = "rgba(255,205,140,.07)"; strokes(o, 19, X0, Y2);
    const px = g.getImageData(0, 0, m.width, m.height).data, step = Math.max(1.7, S * .95); grains = [];
    for (let y = 0; y < m.height; y += step) for (let x = 0; x < m.width; x += step) { const gx = x + rr() * step, gy = y + rr() * step; if (px[(Math.min(m.height - 1, Math.floor(gy)) * m.width + Math.min(m.width - 1, Math.floor(gx))) * 4 + 3] > 120) grains.push({ x: X0 - 14 * S + gx, y: Y2 - 12 * S + gy, i: Math.max(0, Math.min(3, Math.floor((gx - 7 * S) / gap))), o: gy + Math.sin(gx / S / 9) * 2.4 * S + Math.sin(gx / S / 3.7) * 1.2 * S + rr() * 4 * S, c: rr() < .5 ? ASH[Math.floor(rr() * 4)] : FIRE[Math.floor(rr() * 4)], s: step * (.75 + rr() * .6), ph: rr() * 6.3 }); }
    grains.sort((a, z) => z.o - a.o);
    box.style.left = b.left + b.width / 2 - 180 + "px"; const ch = wide ? 104 : 84; box.style.visibility = b.top < ch ? "hidden" : "visible"; box.style.top = Math.max(6, (b.top - ch) * .5) + "px";
    pc.style.cssText = `left:${(l + r) / 2 - 170}px;top:${Math.min(H - 24, foot + 15 * S)}px`; hny.style.cssText = `left:${l}px;width:${r - l}px;top:${Y1 + 26 * S}px;font-size:${Math.min(58, 27 * S)}px`; pc.style.display = hny.style.display = none ? "none" : "";
    falling = []; sparks = []; wired = lit = -9; from = level();
    laid = sent = Math.round(grains.length * level()); lay(0, laid); if (over !== null && over > 3) turnGold();
    if (!still && over === null) for (let k = 0; k < 90; k++) drop(null, Math.random());   // some ash is in the air already
  }
  function lay(a, b) { const g = built.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); for (let i = a; i < b; i++) { const p = grains[i]; g.fillStyle = p.c; g.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); } }
  const tip = (i) => { const w = wires[i], k = clamp(level()) * (w.pts.length - 1), a = Math.floor(k), p = w.pts[a], q = w.pts[Math.min(w.pts.length - 1, a + 1)]; return [p[0] + (q[0] - p[0]) * (k - a), p[1] + (q[1] - p[1]) * (k - a)]; };
  // one flake of ash: from a burning tip down to its place in the number below. n: the grain it becomes; null: it only joins the heap
  function drop(n, u = 0) {
    const gr = n === null ? grains[Math.max(0, Math.min(grains.length - 1, laid - 1 - Math.floor(Math.random() * grains.length * .035)))] : grains[n]; if (!gr) return;
    const q = tip(gr.i); falling.push({ g: gr, n, x: q[0] + (Math.random() - .5) * 7 * S, y: q[1] + 2 * S, a: 0, u, l: 5 + Math.random() * 2.6, w: 7 + Math.random() * 12, f: 1.2 + Math.random() * 1.4, ph: Math.random() * 6.3, big: Math.random() < .16, c: Math.random() < .2 ? FIRE[Math.floor(Math.random() * 4)] : ASH[Math.floor(Math.random() * 4)], s: 1.5 + Math.random() * 1.1, sp: (Math.random() - .5) * 1.6 });
  }
  function drawWires() {   // copper where it still has to burn, thin grey wire where it is over, and a warm piece just behind the fire
    const g = wire.getContext("2d"), lv = clamp(level()); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = "round";
    const line = (p, a, b, ox = 0, oy = 0) => { g.beginPath(); for (let k = a; k <= b; k++) g[k === a ? "moveTo" : "lineTo"](p[k][0] + ox, p[k][1] + oy); g.stroke(); };
    for (const w of wires) {
      const n = w.pts.length - 1, c = Math.round(lv * n);
      if (c > 0) { g.strokeStyle = "#1c1a19"; g.lineWidth = 3.1 * S; line(w.pts, 0, c); g.strokeStyle = "#5d5752"; g.lineWidth = 1.9 * S; line(w.pts, 0, c); g.strokeStyle = "rgba(190,182,172,.45)"; g.lineWidth = .6 * S; line(w.pts, 0, c, -.5 * S, -.5 * S); }
      if (c < n) { for (const [col, wd, o] of [["#4d2410", 5.6, 0], ["#a85a2a", 4.8, 0], ["#d98a4c", 3, -.45], ["#ffd2a0", .95, -1.15]]) { g.strokeStyle = col; g.lineWidth = wd * S; line(w.pts, c, n, o * S, o * S); } }
      const warm = Math.round(15 / STEP); for (let k = Math.max(0, c - warm); k < c; k++) { const e = 1 - (c - k) / warm; g.strokeStyle = `rgba(${255},${Math.round(90 + e * 130)},${Math.round(30 + e * 90)},${e * .9})`; g.lineWidth = 2.6 * S; line(w.pts, k, k + 1); }
    }
  }
  function turnGold() { const b = gold.getContext("2d"), f = b.createLinearGradient(0, Y2 * d, 0, foot * d); f.addColorStop(0, "#FFE7A6"); f.addColorStop(.5, "#F3BE4C"); f.addColorStop(1, "#D98A2A"); b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "source-over"; b.clearRect(0, 0, gold.width, gold.height); b.drawImage(built, 0, 0); b.globalCompositeOperation = "source-atop"; b.globalAlpha = .74; b.fillStyle = f; b.fillRect(0, 0, gold.width, gold.height); b.globalAlpha = 1; scene.classList.add("ny-new"); }
  function count() {
    const left = Math.max(0, at - Date.now()), s = Math.ceil(left / 1000);
    if (left <= 0 && over === null) { from = level(); over = 0; scene.classList.add("ny-party"); }
    const v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")), key = v.join(); if (key !== shown) { shown = key; v.forEach((n, i) => { if (nums[i].textContent !== n) nums[i].textContent = n; }); }
    const say = "Every end is a new start"; if (pc.textContent !== say) pc.textContent = say;
  }
  function paint(dt) {
    t += dt; if (over !== null) over += dt; count(); const g = fx.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); if (none) return;
    if (t - wired > .12 && (over === null || over < 5)) { wired = t; drawWires(); }
    // ash: as many flakes leave now as the level needs when they land, and always a little more, so it can be seen on every visit
    if (!still && over === null) { const want = Math.round(grains.length * level(6)); for (let k = 0; sent < want && k < 6; k++) drop(sent++); dust += dt * 15; for (; dust > 1; dust--) drop(null); }
    if (over !== null) { const want = Math.round(grains.length * level()); if (laid < want) { lay(laid, want); laid = sent = want; } if (laid >= grains.length && !scene.classList.contains("ny-new")) turnGold(); }
    falling = falling.filter((p) => {
      p.a += dt; const k = p.u + p.a / p.l; if (k >= 1) { if (p.n !== null && p.n >= laid - 400) { lay(p.n, p.n + 1); laid = Math.max(laid, p.n + 1); } return false; }
      const e = k * (.55 + .45 * k), x = p.x + (p.g.x - p.x) * ease(k) + Math.sin(k * p.l * p.f + p.ph) * p.w * Math.sin(Math.PI * k), y = p.y + (p.g.y - p.y) * e;
      g.globalAlpha = Math.min(1, k * 9) * (p.n === null ? Math.min(1, (1 - k) * 8) : 1) * .9; g.fillStyle = k < .07 ? "#FFC98A" : p.n === null ? p.c : p.g.c;
      if (p.big) { g.save(); g.translate(x, y); g.rotate(p.ph + p.a * p.sp); g.scale(1, .35 + .3 * Math.abs(Math.sin(p.a * p.f + p.ph))); g.beginPath(); g.arc(0, 0, p.s * 1.25, 0, TAU); g.fill(); g.restore(); } else g.fillRect(x - p.s / 2, y - p.s / 2, p.s, p.s);
      return true;
    });
    // a slow shimmer in the new number
    for (let i = 0; i < 70 && laid; i++) { const p = grains[(i * 7919) % laid], a = Math.sin(t * .9 + p.ph * 3); if (a > .55) { g.globalAlpha = (a - .55) * 1.5; g.fillStyle = "#FFE3AE"; g.fillRect(p.x - p.s * .6, p.y - p.s * .6, p.s * 1.2, p.s * 1.2); } }
    if (t - lit > .5) { lit = t; const b = glow.getContext("2d"); b.clearRect(0, 0, glow.width, glow.height); b.imageSmoothingQuality = "medium"; b.drawImage(built, 0, 0, glow.width, glow.height); }
    // the four sparklers: a steady soft light, and thin sparks that run out and fade
    const on = over === null ? Math.min(1, t / 1.5) : clamp(1 - over / 3); if (!on) return;
    g.globalCompositeOperation = "lighter"; g.lineCap = "round"; const K = Math.max(.6, Math.min(1.5, S * .55));
    wires.forEach((w, i) => {
      const [x, y] = tip(i), R = 62 * K * (1 + .05 * Math.sin(t * 1.7 + i * 2)), f = g.createRadialGradient(x, y, 0, x, y, R); f.addColorStop(0, "rgba(255,246,226,.95)"); f.addColorStop(.07, "rgba(255,226,170,.7)"); f.addColorStop(.3, "rgba(255,176,92,.2)"); f.addColorStop(1, "rgba(255,150,60,0)"); g.globalAlpha = on; g.fillStyle = f; g.fillRect(x - R, y - R, R * 2, R * 2);
      if (!still || sparks.length < 100) { w.n = (w.n || 0) + (still ? 3 : dt * 34) * on; for (; w.n > 1; w.n--) { const q = Math.random() * TAU; sparks.push({ x, y, q, r: (16 + Math.random() * Math.random() * 46) * K, a: still ? .25 : 0, l: .5 + Math.random() * .5, star: Math.random() < .3, w: .7 + Math.random() * .6 }); } }
    });
    sparks = sparks.filter((p) => {
      if (!still) p.a += dt; const k = p.a / p.l; if (k >= 1) return false; const e = 1 - Math.pow(1 - k, 2.4), r1 = p.r * e, r0 = p.r * Math.max(0, e - .34 * (1 - k * .5)), cx = Math.cos(p.q), cy = Math.sin(p.q), dy = 9 * k * k * K;
      g.globalAlpha = on * Math.sin(Math.PI * Math.min(1, k * 1.15 + .12)) * .8; g.strokeStyle = k < .5 ? "#FFF3DC" : "#FFD79A"; g.lineWidth = p.w; g.beginPath(); g.moveTo(p.x + cx * r0, p.y + cy * r0 + dy * .6); g.lineTo(p.x + cx * r1, p.y + cy * r1 + dy);
      if (p.star && k > .35) for (let j = 0; j < 5; j++) { const a = p.q + j * TAU / 5, z = 5.5 * K * (k - .35) * 1.8; g.moveTo(p.x + cx * r1, p.y + cy * r1 + dy); g.lineTo(p.x + cx * r1 + Math.cos(a) * z, p.y + cy * r1 + dy + Math.sin(a) * z); }
      g.stroke(); return true;
    });
  }
  const loop = (now) => { if (!alive) return; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; paint(dt); raf = requestAnimationFrame(loop); };
  const redo = () => { clearTimeout(timer); timer = setTimeout(() => { if (alive) { layout(); paint(0); } }, 150); };
  const onResize = () => { if (window.innerWidth !== W || W > 700) redo(); };   // a phone's keyboard only changes the height: leave the picture alone then
  if (Date.now() >= at) { over = 9; scene.classList.add("ny-party"); }   // opened on 1 January: the new year is there already
  layout();
  let slow = 0;
  if (still) { scene.classList.add("ny-still"); paint(.01); slow = setInterval(() => paint(1), 1000); } else raf = requestAnimationFrame((n) => { last = n; loop(n); });
  window.addEventListener("resize", onResize);
  return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); clearInterval(slow); window.removeEventListener("resize", onResize); login.classList.remove("ny-on", "ny-wide", "ny-tall"); scene.classList.remove("ny-party", "ny-new", "ny-still"); scene.textContent = ""; topEl.textContent = ""; };
}
return { mount, welcome, target, progress };
})();
