/* The New Year look (owner, 26 Dec 2026), 26 Dec to 1 Jan India time (newYearSeason in app.jsx), in place of the Christmas one.
   Sign-in page: every end is a new start. The four numbers of 2026 are sparklers that burn slowly; their ash falls softly and fills 2027
   below them. How far it is follows the real time: half on 26 Dec, full at midnight of 31 Dec in India. On every visit the last bit of
   today's level is filled while the person looks. The owner wants it smooth and easy on the eyes: no flashes, no quick start, a plain clock.
     const stop = BrahmaNewYear.mount(sceneEl, topEl, { bot })   sceneEl: behind the box; topEl: inside the box's card, on its top edge
     BrahmaNewYear.fireworks()                                   8 seconds over the app, right after sign in: fireworks and
                                                                 "3 days to go" in the middle
   Behind it all: a lake at night with paper lanterns that rise slowly (owner, 28 Dec 2026): see lake() and lanterns().
   Under the sign-in box stand four firecrackers with a "Light it" button; on 1 January a lantern for a wish stands there first: see crackers().
     BrahmaNewYear.wishBack(year, text, done)                    31 December of that year: the lantern comes back with the wish
   Everything is drawn here, no pictures are loaded, and clicks pass through it, except on the firecrackers. */
window.BrahmaNewYear = (() => {
"use strict";
const IST = 5.5 * 3600e3, TAU = Math.PI * 2, FONT = "Inter, 'Segoe UI', system-ui, sans-serif";
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const rng = (s) => () => (s = s * 16807 % 2147483647) / 2147483647;
const calm = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
// the year that is coming (or just came), and its first moment in India
function target(now = Date.now()) { const d = new Date(now + IST), y = d.getUTCMonth() < 6 ? d.getUTCFullYear() : d.getUTCFullYear() + 1; return { year: y, at: Date.UTC(y, 0, 1) - IST }; }
// which day of its year it is in India, out of how many (owner, 30 Dec 2026: "364/365"): 30 Dec 2026 is 364 of 365, 1 Jan 2027 is 1 of 365
function dayOf(now = Date.now()) { const y = new Date(now + IST).getUTCFullYear(), a = Date.UTC(y, 0, 1); return { year: y, day: Math.floor((now + IST - a) / 86400e3) + 1, of: (Date.UTC(y + 1, 0, 1) - a) / 86400e3 }; }

// how much of the old year is burnt, and of the new one built: half when 26 Dec starts, all of it at midnight of 31 Dec
function progress(now, at) { return Math.max(.5, Math.min(1, 1 - (at - now) / (6 * 86400e3) * .5)); }

/* ---------- fireworks: every spark's place is worked out from its age, so a slow computer only drops frames ---------- */
const NIGHT = { gold: ["#FFC94D", "#FFF0BE"], teal: ["#2BE3C0", "#CFFFF3"], cyan: ["#42C8F5", "#DDF6FF"], rose: ["#FF7E93", "#FFE0E5"] };
const DAY = { gold: ["#D9980F", "#F0B93A"], teal: ["#0EA893", "#35CDB6"], cyan: ["#1C92C6", "#54BCE6"], rose: ["#DB4A66", "#F08497"] };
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

/* 8 seconds over the app after sign in, in place of the snow: the first fireworks (the owner picked them), and in the middle
   how many days are left: "3 days to go" */
const SHOW = { secs: 8, fade: 1.6 };
function fireworks() {
  try {
    if (calm() || document.getElementById("login-snow")) return;
    const cv = canvas(1, 1), g = cv.getContext("2d"); if (!g) return;
    cv.id = "login-snow"; cv.setAttribute("aria-hidden", "true"); cv.setAttribute("data-html2canvas-ignore", "true");
    const dark = !!document.documentElement.getAttribute("data-theme"), small = window.innerWidth < 700;
    const { year, at } = target(), left = Math.ceil((at - Date.now()) / 86400e3), say = left <= 0 ? "Here is " + year : left === 1 ? "1 day to go" : left + " days to go", sub = left <= 0 ? "Cheers to the possibilities" : "";   // the owner's words
    // left, right, middle in turn, so no two open on the same spot; a big finish near the end
    const spots = [.2, .78, .5, .12, .88, .36, .66, .24, .8, .5, .16, .84, .38, .64], born = [0, .45, 1.05, 1.6, 1.95, 2.5, 2.9, 3.5, 3.8, 4.35, 4.7, 4.8, 4.95, 5.05];
    let list = null;
    document.body.appendChild(cv);
    const t0 = performance.now();
    const frame = (now) => {
      const t = Math.max(0, (now - t0) / 1000);
      if (t >= SHOW.secs) { cv.remove(); return; }
      const W = window.innerWidth, H = window.innerHeight, d = Math.min(1.5, window.devicePixelRatio || 1), cw = Math.round(W * d), ch = Math.round(H * d);
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      if (!list) list = spots.map((x, i) => shell(born[i], W * (x + (Math.random() - .5) * .06), H * (.2 + Math.random() * .26), Math.min(W * .3, H * .27) * (i > 8 ? 1.15 : .75 + Math.random() * .35), COLORS[i % 7], KINDS[i % 4])).filter((s, i) => !small || i % 2 === 0);
      g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
      g.globalCompositeOperation = dark ? "lighter" : "source-over";
      for (const s of list) drawShell(g, s, t, H + 10, dark ? NIGHT : DAY, dark);
      // in the middle: how many days are left (owner), plain words with a dark edge so they read on every theme
      const k = ease((t - .5) / .9) * ease((SHOW.secs - .6 - t) / 1.3);
      if (k > 0) { const fs = Math.max(30, Math.min(72, W / 15)), y = H * .46; g.globalCompositeOperation = "source-over"; g.globalAlpha = k; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
        for (const [txt, size, wt, dy, col] of [[say, fs, 800, 0, "#FFD877"], [sub, fs * .4, 600, fs * .9, "#FFF1CF"]]) { if (!txt) continue; g.font = `${wt} ${size}px ${FONT}`; g.strokeStyle = "rgba(8,14,18,.82)"; g.lineWidth = Math.max(4, size * .16); g.strokeText(txt, W / 2, y + dy, W - 30); g.fillStyle = col; g.fillText(txt, W / 2, y + dy, W - 30); } }
      cv.style.opacity = Math.min(1, (SHOW.secs - t) / SHOW.fade);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } catch (e) { const el = document.getElementById("login-snow"); if (el) el.remove(); }   // never in the way of signing in
}

/* ---------- the lantern sky (owner, 28 Dec 2026) ---------- */
function lake(W, H, HZ) {   // the still picture: evening sky, stars, hills, dark water from HZ down
  const c = canvas(W, H), b = c.getContext("2d"), R = rng(7), hill = Math.min(1, W / 900);
  let f = b.createLinearGradient(0, 0, 0, HZ); f.addColorStop(0, "#060d1c"); f.addColorStop(.55, "#10233a"); f.addColorStop(.85, "#2a3b4d"); f.addColorStop(1, "#5a4a48"); b.fillStyle = f; b.fillRect(0, 0, W, HZ);
  for (let i = 0; i < 260; i++) { const y = R() * R() * HZ * .95; b.globalAlpha = (.2 + R() * .7) * (1 - y / HZ); b.fillStyle = "#fff"; const z = R() < .08 ? 2 : 1.1; b.fillRect(R() * W, y, z, z); } b.globalAlpha = 1;
  for (const [col, base, a, q] of [["#1d2c3b", 46, 34, .006], ["#121d29", 18, 26, .011]]) { b.fillStyle = col; b.beginPath(); b.moveTo(0, HZ); for (let x = 0; x <= W + 4; x += 4) b.lineTo(x, HZ - (base + a * Math.sin(x * q / hill + base * 14) + a * .4 * Math.sin(x * q * 2.7 / hill + 1) + 3 * Math.sin(x * .09)) * (.6 + .4 * hill)); b.lineTo(W, HZ); b.fill(); }
  f = b.createLinearGradient(0, HZ, 0, H); f.addColorStop(0, "#33363f"); f.addColorStop(.25, "#152331"); f.addColorStop(1, "#070e17"); b.fillStyle = f; b.fillRect(0, HZ, W, H - HZ);
  for (let i = 0; i < 150; i++) { const y = HZ + 3 + R() * R() * (H - HZ); b.globalAlpha = .05 + R() * .08; b.fillStyle = "#bcd"; b.fillRect(R() * W, y, 20 + R() * 70, 1); }
  return c;
}
// one paper lantern, 200 wide and 250 high, its middle at 0,0. lit: 0 dark to 1 burning
function paper(g, lit) {
  const mix = (a, z) => `rgb(${a.map((v, i) => Math.round(v + (z[i] - v) * lit))})`, all = () => g.fillRect(-130, -140, 260, 280);
  g.save(); g.beginPath(); g.moveTo(-62, 112); g.bezierCurveTo(-84, 60, -112, 0, -100, -58); g.bezierCurveTo(-92, -112, -46, -126, 0, -126); g.bezierCurveTo(46, -126, 92, -112, 100, -58); g.bezierCurveTo(112, 0, 84, 60, 62, 112); g.quadraticCurveTo(0, 130, -62, 112); g.closePath(); g.clip();
  let f = g.createLinearGradient(0, -126, 0, 125); f.addColorStop(0, mix([122, 62, 30], [196, 84, 26])); f.addColorStop(.35, mix([160, 92, 48], [240, 138, 44])); f.addColorStop(.72, mix([190, 124, 68], [255, 188, 88])); f.addColorStop(1, mix([200, 140, 84], [255, 236, 176])); g.fillStyle = f; all();
  f = g.createRadialGradient(0, 78, 4, 0, 60, 150); f.addColorStop(0, `rgba(255,250,220,${.25 + .7 * lit})`); f.addColorStop(.45, `rgba(255,214,120,${.1 + .4 * lit})`); f.addColorStop(1, "rgba(255,180,80,0)"); g.fillStyle = f; all();
  f = g.createLinearGradient(-106, 0, 106, 0); f.addColorStop(0, "rgba(80,22,4,.5)"); f.addColorStop(.22, "rgba(80,22,4,0)"); f.addColorStop(.78, "rgba(80,22,4,0)"); f.addColorStop(1, "rgba(80,22,4,.5)"); g.fillStyle = f; all();
  g.lineWidth = 1.6; for (const x of [-.62, -.22, .22, .62]) for (const [o, col] of [[0, "rgba(110,40,8,.28)"], [1.6, "rgba(255,240,200,.16)"]]) { g.beginPath(); g.moveTo(x * 70 + o, -126); g.bezierCurveTo(x * 170 + o, -60, x * 160 + o, 20, x * 92 + o, 122); g.strokeStyle = col; g.stroke(); }
  g.restore(); g.beginPath(); g.ellipse(0, 113, 62, 8, 0, 0, TAU); g.fillStyle = mix([90, 50, 28], [255, 244, 206]); g.fill(); g.strokeStyle = "#7a3c14"; g.lineWidth = 2.4; g.stroke();
}
// a burning lantern in three sizes, and its light: made once, then only copied
let ART = null;
function art() {
  if (ART) return ART;
  const big = canvas(240, 280), q = big.getContext("2d"); q.translate(120, 140); paper(q, 1);
  const small = [.5, .25].map((k) => { const c = canvas(240 * k, 280 * k), z = c.getContext("2d"); z.imageSmoothingQuality = "high"; z.drawImage(big, 0, 0, c.width, c.height); return c; });
  const halo = canvas(256, 256), h = halo.getContext("2d"), f = h.createRadialGradient(128, 128, 0, 128, 128, 128); f.addColorStop(0, "rgba(255,190,96,.6)"); f.addColorStop(.3, "rgba(255,160,70,.24)"); f.addColorStop(1, "rgba(255,140,50,0)"); h.fillStyle = f; h.fillRect(0, 0, 256, 256);
  return (ART = { big, small, halo });
}
// the wish in lines that fit on the paper; a very long word is cut
function wrap(g, text, max) {
  const out = []; let l = "";
  for (let w of text.trim().split(/\s+/)) {
    if (l && g.measureText(l + " " + w).width > max) { out.push(l); l = ""; }
    while (g.measureText(w).width > max && w.length > 1) { let n = w.length - 1; while (n > 1 && g.measureText(w.slice(0, n)).width > max) n--; out.push(w.slice(0, n)); w = w.slice(n); }
    l = l ? l + " " + w : w;
  }
  if (l) out.push(l); return out;
}
function lantern(g, x, y, s, lit, tilt, text, al, HZ) {
  const { big, small, halo } = art(), r = 290 * s;
  g.globalCompositeOperation = "lighter"; g.globalAlpha = al * lit * (s > .4 ? .75 : 1); g.drawImage(halo, x - r, y - r + 20 * s, r * 2, r * 2);
  if (HZ && s < .75) { g.globalAlpha = al * lit * .22 * Math.min(1, s * 3 + .25); g.drawImage(halo, x - 60 * s - 8, HZ - 4, 120 * s + 16, 110); }   // its light on the water
  g.globalCompositeOperation = "source-over"; g.globalAlpha = al; g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s);
  if (lit >= 1 && s < .5) { g.imageSmoothingQuality = "high"; g.drawImage(s < .17 ? small[1] : s < .3 ? small[0] : big, -120, -140, 240, 280); } else paper(g, lit);
  if (text) { const z = text.length > 34 ? 20 : 26; g.fillStyle = "#4a1d06"; g.font = `600 ${z}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; const l = wrap(g, text, 156); l.forEach((q, i) => g.fillText(q, 0, -14 + (i - (l.length - 1) / 2) * z * 1.24)); }
  g.restore(); g.globalAlpha = 1;
}
// many small lanterns that rise slowly, again and again. quiet: places with words, where they fade out
function lanterns(cv, many) {
  const g = cv.getContext("2d"), R = rng(77), list = Array.from({ length: 40 }, () => ({ x: R(), y: R(), s: .05 + R() * R() * .17, p: R() * 6 }));
  let W = 1, H = 1, HZ = 1, quiet = [], last = -9, n = 20;
  return {
    size(w, h, hz, zones, day) { W = cv.width = w; H = cv.height = h; HZ = hz; cv.style.width = w + "px"; cv.style.height = h + "px"; quiet = zones; last = -9; n = Math.round(Math.max(9, Math.min(1.15, W * H / 1.05e6) * (day ? many * 1.7 : many))); },
    draw(t) {
      if (t - last < .03) return; last = t; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
      for (let i = 0; i < n && i < list.length; i++) {
        const f = list[i], x = 20 + f.x * (W - 40), y = ((f.y * HZ - t * (5 + f.s * 50)) % HZ + HZ) % HZ; let a = clamp(y / 70) * clamp((HZ - y) / 40) * .95;
        for (const [x0, x1, y0, y1] of quiet) a = Math.min(a, clamp(Math.max(x0 - x, x - x1, y0 - y, y - y1) / 45)); if (a > .01) lantern(g, x + Math.sin(t * .4 + f.p) * 8, y, f.s, 1, Math.sin(t * .7 + f.p) * .05, "", a, HZ);
      }
    },
  };
}
/* On 31 December the wish of 1 January comes back (owner, 28 Dec 2026): over the app, after sign in. done(answer): "yes", "way" or "seen" */
function wishBack(year, text, done) {
  if (document.querySelector(".ny-back")) return;
  const el = document.createElement("div"), still = calm(), before = document.activeElement; el.className = "ny-back"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Your wish from 1 January"); el.setAttribute("data-html2canvas-ignore", "true");
  el.innerHTML = `<canvas></canvas><canvas></canvas><canvas></canvas><div class="ny-bt"><h2></h2><p>On 1 January you made this wish</p></div><div class="ny-bq"><span>Did it come true?</span><button type="button" data-a="yes">Yes, it did</button><button type="button" data-a="way" class="o">Still on its way</button></div><button type="button" class="ny-shut" data-a="seen" aria-label="Close">&times;</button><div class="ny-read"></div>`;
  el.querySelector("h2").textContent = "31 December " + year; el.querySelector(".ny-read").textContent = "Your wish: " + text;
  const [a, b, c] = el.querySelectorAll("canvas"), g = c.getContext("2d"), sky = lanterns(b, 18); let W, H, HZ, d, t = 0, last = 0, gone = false;
  const size = () => { W = window.innerWidth; H = window.innerHeight; HZ = Math.round(H * .82); d = Math.min(1.5, window.devicePixelRatio || 1); a.width = W; a.height = H; a.getContext("2d").drawImage(lake(W, H, HZ), 0, 0); c.width = Math.round(W * d); c.height = Math.round(H * d); for (const x of [a, c]) { x.style.width = W + "px"; x.style.height = H + "px"; } sky.size(W, H, HZ, [[W / 2 - 230, W / 2 + 230, 0, 130]], false); };
  const paint = () => { sky.draw(t); const k = still ? 1 : ease(t / 3.4), S = Math.min(1.05, (H - 300) / 270, W / 260); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); lantern(g, W * (.5 + .17 * (1 - k)) - Math.sin(k * 3.14) * 60, H * .14 + k * (H * .47 - H * .14) + Math.sin(t * 1.5) * 4 * k, S * Math.pow(.1, 1 - k), 1, Math.sin(t * 1.3) * .03, text, still ? 1 : clamp(t * 2), HZ); };
  const close = (answer) => { if (gone) return; gone = true; window.removeEventListener("resize", onSize); document.removeEventListener("keydown", key, true); el.classList.add("ny-out"); setTimeout(() => el.remove(), 500); if (before && before.focus) before.focus(); done(answer); };
  const onSize = () => { size(); paint(); };
  const key = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close("seen"); return; } if (e.key !== "Tab") return; const f = [...el.querySelectorAll("button")], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); };
  el.addEventListener("click", (e) => { const x = e.target.closest("[data-a]"); if (x) close(x.dataset.a); });
  document.body.appendChild(el); size(); paint(); window.addEventListener("resize", onSize); document.addEventListener("keydown", key, true); el.querySelector("[data-a]").focus({ preventScroll: true });
  if (!still) requestAnimationFrame(function loop(n) { if (gone) return; if (last) t += Math.min(.05, (n - last) / 1000); last = n; paint(); requestAnimationFrame(loop); });
}

/* ---------- the firecrackers under the box (owner, 28 Dec 2026): "Light it" ----------
   A chakri, an anar, a string of red crackers and a rocket. A click on one lights it; the "Light it" button lights the next one. First the
   fuse burns, then it goes off, and a fresh one comes back. The sparks are drawn behind the box, so nothing covers what is typed.
   They hide when there is no room under the box (a long list of names, a small phone), and are not shown with reduce motion. */
const LIT = [{ k: "chakri", say: "Light the chakri", secs: 5.5 }, { k: "anar", say: "Light the anar", secs: 6 }, { k: "ladi", say: "Light the red crackers", secs: 4.2 }, { k: "rocket", say: "Light the rocket", secs: 4.6 }], FUSE = .9, BACK = 1.1, ROOM = 120, MORE = 150;
// how far each one reaches left and right of its middle, and the space between two
const SPAN = [[33, 45], [25, 25], [56, 50], [17, 30]], GAP = 14;
/* On 1 January a lit cracker also gives a fortune for the year (owner, 28 Dec 2026): a paper slip floats out of it and opens. Always a good one,
   and no promise about pay, posts or health. One for the whole year: this browser keeps it, so every cracker gives the same one again. */
const FORTUNES = ["A small good habit will take you further than you think.", "Someone will thank you this year for help you have already forgotten.", "The thing you are putting off will turn out easy. Start it.", "You will laugh a lot more than you worry this year.", "A new skill will find you, and you will be good at it.", "Your calm will be the reason a hard day goes well.", "Good people are on their way into your life.", "This is the year you surprise yourself.", "Your patience will pay you back, with interest.", "A door you thought was closed will open with one more knock.",
  "The best story you tell next December has not happened yet.", "Your kind words will travel further than you know.", "A quiet morning will bring you your best idea of the year.", "You will finish something you are proud of.", "An old friend will bring you a new smile.", "What felt heavy last year will feel light this year.", "You will be the one people are happy to see.", "A small risk will turn into a big smile.", "The right answer will come to you just in time.", "This year, your hard work will be seen.",
  "You will find time for the thing you love.", "A trip you did not plan will become a favourite memory.", "Your questions this year will be better than most answers.", "Good news likes you. Keep a chair ready for it.", "You will teach someone something they never forget.", "Every small step will count double this year.", "Someone is learning from you, and it is going well.", "You will say yes at the right time, and no at the right time.", "A tough week will end with a wonderful evening.", "Your smile will fix more than you expect.",
  "The year has a surprise with your name on it.", "What you start with care will end with cheers.", "You will need less luck this year. You are ready.", "The people around you will bring out your best.", "One brave conversation will change things for the better.", "You will look back and be glad you kept going.", "Rest will be your secret strength this year.", "Something you lost hope in will come back better.", "Your good work will light the way for others.", "Many small wins are coming. Celebrate each one."];
function fortune(year) {
  const key = "brahmastra:fortune"; let n = -1;
  try { const v = JSON.parse(localStorage.getItem(key) || "null"); if (v && v.y === year && FORTUNES[v.n]) n = v.n; } catch (e) { n = -1; }
  if (n < 0) { n = Math.floor(Math.random() * FORTUNES.length); try { localStorage.setItem(key, JSON.stringify({ y: year, n })); } catch (e) { /* private window: a new one next time */ } }
  return FORTUNES[n];
}
/* The wish (owner, 28 Dec 2026): on 1 January a lantern stands under the box. The person writes a wish and lets it go; it flies up to the
   others. Nobody is signed in yet, so it waits in this tab and the app saves it to the account right after sign in (WISH_KEY, app.jsx
   sendWish). Then the firecrackers come back. A browser that sent one today starts with the firecrackers, with a "Make a wish" button. */
const WISH_KEY = "brahmastra:wish", WISHED_KEY = "brahmastra:wished", WISH_MAX = 60;
function crackers(login, cv, year, still) {
  const bar = document.createElement("div"); bar.className = "ny-lit";
  bar.innerHTML = LIT.map((c) => `<button type="button" class="ny-crk" aria-label="${c.say}" title="${c.say}"></button>`).join("") + `<div class="ny-acts"><button type="button" class="ny-light">Light it</button><button type="button" class="ny-light ny-more">Make a wish</button></div><div class="ny-slip" role="status"></div>
    <form class="ny-wish" autocomplete="off"><label for="ny-wish">Make a wish for ${year}</label><div><input id="ny-wish" maxlength="${WISH_MAX}" placeholder="Write your wish"><button type="submit">Let it go</button></div><small>Only you can see it.${still ? "" : ` <button type="button">Light a cracker</button>`}</small></form><div class="ny-sent" role="status"></div>`;
  const over = document.createElement("canvas"); over.className = "ny-front"; if (!still) bar.prepend(over); login.appendChild(bar);
  // two layers: the crackers stand behind the box; their light and sparks are in front of it, so nothing hides them (owner, 30 Dec 2026: "small effect, difficult to notice")
  const under = cv.getContext("2d"), front = over.getContext("2d"); let g = under, wet = false;
  const wipe = () => { if (wet) { front.setTransform(1, 0, 0, 1, 0, 0); front.clearRect(0, 0, over.width, over.height); wet = false; } };
  const btns = [...bar.querySelectorAll(".ny-crk")], go = bar.querySelector(".ny-light"), slip = bar.querySelector(".ny-slip"), boxEl = login.querySelector(".box");
  // each cracker: at = when it was lit (null: waiting), born = when this fresh one came
  const all = LIT.map((c) => ({ ...c, at: null, born: -9, x: 0, done: 0, due: 0 })), rnd = (a, b) => a + Math.random() * (b - a);
  let W = 0, H = 0, d = 1, t = 0, u = 1, y0 = 0, top = 0, right = 0, limit = 0, wide = false, on = false, bits = [], smoke = [], shells = [], hot = -1, drawn = -9, shots = 0, day = false, spot = null, room = false, bx = null, sent = null, edge = 0;
  const acts = bar.querySelector(".ny-acts"), again = bar.querySelector(".ny-more"), form = bar.querySelector(".ny-wish"), typed = form.querySelector("input"), said = bar.querySelector(".ny-sent");
  let mode = "off", gone = 0;   // on 1 January: "write", then "fly", then "off" (the firecrackers)
  const wishing = () => day && mode !== "off";
  function show() {
    on = room && !still && !wishing(); for (const b of btns) b.style.display = on ? "" : "none"; acts.style.display = on ? "" : "none"; again.style.display = day ? "" : "none";
    form.style.display = room && day && mode === "write" ? "" : "none"; said.style.display = room && day && mode === "fly" ? "" : "none"; drawn = -9;
    if (!on) { for (const c of all) { c.at = null; c.due = 0; } bits = []; smoke = []; shells = []; wipe(); }
    if (wishing()) slip.textContent = "";
  }
  form.onsubmit = (e) => {
    e.preventDefault(); const text = typed.value.trim().replace(/\s+/g, " "); if (!text) { typed.focus(); return; }
    try { sessionStorage.setItem(WISH_KEY, JSON.stringify({ y: year, text, at: Date.now() })); localStorage.setItem(WISHED_KEY, String(year)); } catch (e2) { said.textContent = "Your wish could not be kept. Please sign in from a normal window."; mode = "fly"; gone = t - 99; show(); return; }
    sent = text; gone = t; mode = "fly"; said.innerHTML = "<b>Your wish is in the sky</b><span></span>"; said.querySelector("span").textContent = "Sign in to keep it. It comes back to you on 31 December " + year + "."; show(); if (still) draw(0);
  };
  const other = form.querySelector("small button"); if (other) other.onclick = () => { mode = "off"; for (const c of all) c.born = t; show(); };
  again.onclick = () => { mode = "write"; typed.value = ""; sent = null; show(); typed.focus(); };
  typed.oninput = () => { drawn = -9; if (still) draw(0); };
  // the wish lantern: where it stands (left of the words), and its way up when it is let go
  function drawWish() {
    if (!room || !bx) return; const up = mode === "write" ? 0 : still ? 1 : (t - gone) / 4.6, k = ease(up), m = 1 - k, x = bx.left + bx.lw / 2, y = bx.mid, lit = mode === "write" ? .42 : still ? 1 : .42 + .58 * clamp((t - gone) / .7);
    const p = wide ? [[x, y], [bx.left + 178, y - 82], [right + 88, y], [right + 40, H * .125]] : [[x, y], [x, y - 60], [W * .95, y - 160], [W * .84, 64]], at = (i) => m * m * m * p[0][i] + 3 * m * m * k * p[1][i] + 3 * m * k * k * p[2][i] + k * k * k * p[3][i];
    g.setTransform(d, 0, 0, d, 0, 0); lantern(g, at(0), at(1) + (still ? 0 : Math.sin(t * 1.5) * 3), bx.s * Math.pow(.17 / bx.s, k), lit > .995 ? 1 : lit, still ? 0 : Math.sin(t * 1.3) * .035, sent === null ? typed.value.trim() : sent, 1, 0);
  }
  function light(i) { const c = all[i]; if (!on || c.at !== null || t - c.born < .3) return; c.at = t; c.done = 0; c.due = 0; }
  btns.forEach((b, i) => { b.onclick = () => light(i); b.onmouseenter = b.onfocus = () => { hot = i; }; b.onmouseleave = b.onblur = () => { hot = -1; }; });
  go.onclick = () => { let n = 0; for (const c of all) if (c.at === null && !c.due) c.due = t + .01 + n++ * .7; };   // the button lights all four, one after the other
  // the fortune: it leaves the cracker at x, y, floats to its place and opens; it stays till it is closed or the person is in
  function open(x, y) {
    if (!day || !spot || slip.firstChild) return;
    slip.innerHTML = `<div class="ny-paper"><button type="button" class="ny-shut" aria-label="Close">&times;</button><span></span><p></p></div>`;
    slip.querySelector("span").textContent = "Your fortune for " + year; slip.querySelector("p").textContent = fortune(year);
    slip.style.cssText = `left:${spot.x - spot.w / 2}px;top:${spot.y}px;width:${spot.w}px;--fx:${x - spot.x}px;--fy:${y - spot.y - 45}px`;
    slip.querySelector("button").onclick = () => { slip.textContent = ""; };
  }
  // k: the new year is there; at: the middle of the slip, its top and its width
  function setDay(k, at) { if (k && !day) { let had = ""; try { had = localStorage.getItem(WISHED_KEY); } catch (e) { had = ""; } mode = !still && had === String(year) ? "off" : "write"; } day = k; spot = at; go.textContent = day ? "Light it for your fortune" : "Light it"; show(); if (slip.firstChild) { slip.style.left = spot.x - spot.w / 2 + "px"; slip.style.top = spot.y + "px"; slip.style.width = spot.w + "px"; } }
  function place(max = limit, big = wide, end = edge) {
    limit = max; wide = big; edge = end; const b = boxEl.getBoundingClientRect(), dd = Math.min(1.5, window.devicePixelRatio || 1);
    if (W !== window.innerWidth || H !== window.innerHeight || d !== dd) { W = window.innerWidth; H = window.innerHeight; d = dd; cv.style.width = W + "px"; cv.style.height = H + "px"; cv.width = Math.round(W * d); cv.height = Math.round(H * d); over.style.width = W + "px"; over.style.height = H + "px"; over.width = cv.width; over.height = cv.height; }
    top = b.bottom; right = b.right; room = limit - b.bottom >= ROOM; if (!room) slip.textContent = ""; show(); if (!room) return;
    { const free = Math.min(limit - b.bottom, 190), s = Math.min(.62, (free - 12) / 255), lw = 200 * s + 16; bx = { left: b.left, lw, s, mid: b.bottom + free / 2 + 4 * s }; form.style.cssText += `;left:${b.left + lw}px;width:${b.width - lw}px;top:${b.bottom + free / 2 - 50}px`; said.style.cssText += `;left:${b.left}px;width:${b.width}px;top:${b.bottom + free / 2 - 34}px`; }
    // as big as the place allows: side by side by their own widths, in the middle under the box, not over the numbers
    const mid = b.left + b.width / 2, all4 = SPAN.reduce((n, q) => n + q[0] + q[1] + GAP, -GAP), half = Math.min(mid - 10, edge - mid);
    y0 = Math.min(limit - 48, b.bottom + 235); u = Math.max(.6, Math.min(1.9, (y0 - top + 8) / 116, half * 2 / all4));
    let x = mid - all4 * u / 2; const h = Math.min(112 * u, y0 - top - 2);
    all.forEach((c, i) => { const [l, r] = SPAN[i]; c.x = x + l * u; btns[i].style.cssText = `left:${x - 4}px;top:${y0 - h + 6}px;width:${(l + r) * u + 8}px;height:${h}px`; x += (l + r + GAP) * u; });
    acts.style.left = b.left + b.width / 2 + "px"; acts.style.top = y0 + 13 + "px";
  }
  const bit = (x, y, vx, vy, l, c, w = 1.5, o = {}) => { if (bits.length < (wide ? 2200 : 900)) bits.push({ x, y, vx, vy, a: 0, l, c, w, g: 300, r: 1, ...o }); };
  const puff = (x, y, r, k = .1) => { if (smoke.length < 40) smoke.push({ x, y, r, k, a: 0, l: rnd(1.6, 2.6), vx: rnd(-6, 6) }); };
  /* the shapes, drawn from the ground up at 0,0 */
  const tube = (x, y, w, h, c1, c2, c3) => { const f = g.createLinearGradient(x, 0, x + w, 0); f.addColorStop(0, c3); f.addColorStop(.3, c1); f.addColorStop(.42, c2); f.addColorStop(1, c3); g.fillStyle = f; g.fillRect(x, y, w, h); };
  const shade = (rx) => { g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.ellipse(0, 1, rx, rx * .16, 0, 0, TAU); g.fill(); };
  // the fuse is a short curve; k: how much of it is burnt. Gives back the place of its burning end
  function fuse(p, k) {
    const at = (v) => { const m = 1 - v; return [m * m * p[0] + 2 * m * v * p[2] + v * v * p[4], m * m * p[1] + 2 * m * v * p[3] + v * v * p[5]]; };
    if (k < 1) { g.beginPath(); for (let i = 0; i <= 12; i++) { const q = at(k + (1 - k) * i / 12); g[i ? "lineTo" : "moveTo"](...q); } g.lineCap = "round"; g.strokeStyle = "#3a3026"; g.lineWidth = 2.6; g.stroke(); g.strokeStyle = "#b9a27c"; g.lineWidth = 1.5; g.stroke(); }
    return at(Math.min(1, k));
  }
  const SHAPE = {
    anar(c, k) {
      shade(25); const cone = (y1, y2, col) => { const w = (y) => 21 * (1 - y / 60) + 2.6, f = g.createLinearGradient(-22, 0, 22, 0); col.forEach((q, i) => f.addColorStop(i / (col.length - 1), q)); g.fillStyle = f; g.beginPath(); g.moveTo(-w(y1), -y1); g.quadraticCurveTo(0, -y1 + w(y1) * .28, w(y1), -y1); g.lineTo(w(y2), -y2); g.quadraticCurveTo(0, -y2 + w(y2) * .28, -w(y2), -y2); g.fill(); };
      const red = ["#5d0f14", "#d8323a", "#ff7a6e", "#b51d28", "#4b0a10"], gold = ["#7a4a10", "#f0b63e", "#fff0b8", "#d08e22", "#6a3e0c"], teal = ["#063c38", "#149a88", "#6fe6d0", "#0c7a6c", "#04302c"];
      cone(0, 60, red); cone(0, 7, gold); cone(17, 21, gold); cone(21, 33, teal); cone(33, 37, gold); cone(51, 60, gold);
      return fuse([10, -76, 9, -66, 0, -59], k);
    },
    chakri(c, k, spin) {
      shade(33); g.save(); g.translate(0, -7); g.scale(1, .42); g.fillStyle = "#3b1016"; g.beginPath(); g.arc(0, 7, 29, 0, TAU); g.fill();
      g.rotate(spin); g.lineCap = "butt"; g.lineWidth = 4.6; const n = 5;
      for (let i = 0; i < n * 24; i++) { const a = i / 24 * TAU, r = 3 + i / 24 * 5.1; g.strokeStyle = ["#e23b45", "#e23b45", "#f2bd48", "#1ba692"][Math.floor(i / 6) % 4]; g.beginPath(); g.arc(0, 0, r, a, a + TAU / 24 + .04); g.stroke(); }
      g.strokeStyle = "rgba(20,4,6,.55)"; g.lineWidth = .9; g.beginPath(); for (let i = 0; i <= n * 24; i++) { const a = i / 24 * TAU, r = 5.5 + i / 24 * 5.1; g[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } g.stroke();
      g.fillStyle = "#f6d27a"; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill(); g.restore();
      return fuse([42, -20, 38, -7, 27, -8], k);
    },
    ladi(c, k, spin, gone) {   // pairs of red crackers on one cord; gone: how many pairs have burst already
      shade(38); const P = 9;
      g.strokeStyle = "#cdb58a"; g.lineWidth = 2; g.beginPath(); for (let i = Math.min(P, gone); i <= P; i++) { const q = ladiAt(i); g[i === Math.min(P, gone) ? "moveTo" : "lineTo"](...q); } g.stroke();
      for (let i = P - 1; i >= gone; i--) for (const s of [1, -1]) { const [x, y] = ladiAt(i); g.save(); g.translate(x, y); g.rotate(s < 0 ? -.42 : 2.02); if (s > 0) g.scale(1, .5); tube(-3.7, -25, 7.4, 23, "#e0313b", "#ff9a8c", "#7c0f18"); g.fillStyle = "#f3c35a"; g.fillRect(-3.7, -21, 7.4, 2); g.fillStyle = "#4a0a10"; g.beginPath(); g.ellipse(0, -25, 3.7, 1.5, 0, 0, TAU); g.fill(); g.restore(); }
      return fuse([-52, -17, -46, -2, ...ladiAt(0)], k);
    },
    rocket(c, k, spin, gone) {   // a rocket on its stick, in a glass bottle
      shade(17);
      const body = () => { g.save(); g.rotate(.2); g.translate(0, -12); tube(-1.2, -66, 2.4, 74, "#c79a62", "#edcb98", "#7c5a30"); rocketBody(); g.restore(); }; if (!gone) body();
      const f = g.createLinearGradient(-13, 0, 13, 0); f.addColorStop(0, "rgba(160,220,205,.6)"); f.addColorStop(.25, "rgba(120,190,175,.2)"); f.addColorStop(.75, "rgba(90,160,150,.22)"); f.addColorStop(1, "rgba(190,240,228,.55)"); g.fillStyle = f; g.strokeStyle = "rgba(200,240,230,.55)"; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-11, 0); g.lineTo(-11, -22); g.quadraticCurveTo(-11, -30, -5, -34); g.lineTo(-5, -43); g.lineTo(6, -43); g.lineTo(6, -34); g.quadraticCurveTo(12, -30, 12, -22); g.lineTo(12, 0); g.closePath(); g.fill(); g.stroke();
      return gone ? [0, 0] : fuse([2, -56, 5, -72, 14, -70], k);
    },
  };
  const ladiAt = (i) => [-30 + i * 8, -9 + Math.sin(i * .8) * 1.5];
  function rocketBody() { g.save(); g.translate(0, -64); tube(-6, -24, 12, 30, "#e0313b", "#ff9a8c", "#7c0f18"); g.fillStyle = "#f3c35a"; g.fillRect(-6, -19, 12, 3); g.fillRect(-6, 1, 12, 3); g.fillStyle = "#1ba692"; g.fillRect(-6, -13, 12, 9); const f = g.createLinearGradient(-8, 0, 8, 0); f.addColorStop(0, "#a86f16"); f.addColorStop(.4, "#fff0b8"); f.addColorStop(1, "#a86f16"); g.fillStyle = f; g.beginPath(); g.moveTo(-8, -23.5); g.lineTo(0, -40); g.lineTo(8, -23.5); g.closePath(); g.fill(); g.restore(); }
  // the rocket's way: on a computer out past the corner of the box and up over the numbers; on a phone straight up behind the box
  function way(c, k) { const x1 = c.x + 14 * u, y1 = y0 - 72 * u, tx = wide ? right + (W - right) * c.tx : W * c.tx, ty = wide ? H * c.ty : 58, mx = x1 + (tx - x1) * (wide ? .7 : .1), my = y1 - (y1 - ty) * (wide ? .25 : .5), m = 1 - k; return [m * m * x1 + 2 * m * k * mx + k * k * tx, m * m * y1 + 2 * m * k * my + k * k * ty]; }
  function light0(x, y, r, a, col = "255,190,100") { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(255,248,226,${a})`); f.addColorStop(.12, `rgba(${col},${a * .6})`); f.addColorStop(1, `rgba(${col},0)`); g.globalAlpha = 1; g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const GOLDS = ["#FFF3D0", "#FFD98A", "#FFB648", "#FFE3AE"];
  // what one cracker does at a (seconds after its fuse is over)
  function burn(c, a, dt) {
    const end = clamp((c.secs - .8 - a) / 1.1) * clamp(a / .35), many = (n) => { c.done += n * dt * end; const k = Math.floor(c.done); c.done -= k; return k; };
    const some = wide ? 1 : .45;   // a phone draws fewer sparks
    if (c.k === "anar") {   // a tall fountain of gold, in front of the box
      const y = y0 - 60 * u, up = Math.min(y - 70, wide ? H * .62 : H * .42), v = Math.sqrt(2 * 520 * up);
      for (let i = many(560 * some); i > 0; i--) { const s = rnd(-1, 1) * rnd(.3, 1); bit(c.x + rnd(-3, 3), y, s * v * .34, -v * rnd(.6, 1), rnd(1.1, 2.1), i % 8 ? GOLDS[i % 4] : "#7FF0D8", rnd(1.5, 3.2), { star: Math.random() < .2, g: 520 }); }
      light0(c.x, y, 130 * u, .9 * end); light0(c.x, y - up * .4, Math.min(W * .5, up * .85), .22 * end); if (Math.random() < dt * 5 * end) puff(c.x, y - 30, 24, .08);
    } else if (c.k === "chakri") {   // it turns on the ground and throws a wide ring of sparks
      const a1 = spinOf(c, a);
      for (let i = many(480 * some); i > 0; i--) { const q = a1 + rnd(-.3, .05) + (i % 2) * Math.PI, sp = rnd(120, 330) * u, x = Math.cos(q) * 27 * u, y = Math.sin(q) * 27 * u, vx = -Math.sin(q) * sp + Math.cos(q) * sp * .75, vy = Math.cos(q) * sp + Math.sin(q) * sp * .75; bit(c.x + x, y0 - 9 * u + y * .42, vx, vy * .42 - rnd(0, 170) * u, rnd(.45, 1.05), i % 5 ? GOLDS[i % 4] : "#FF9E7A", rnd(1.4, 2.8), { g: 190, star: i % 7 === 0 }); }
      light0(c.x, y0 - 8 * u, 170 * u, .6 * end);
    } else if (c.k === "ladi") {   // one pair after the other: a soft light, red paper, and from each pair a small star that opens in the sky
      const n = Math.min(9, Math.floor(a / .3));
      while (c.done < n) {
        const j = c.done++, [px, py] = ladiAt(j), x = c.x + px * u, y = y0 + (py - 8) * u; c.pop = [x, y, t];
        for (let i = 0; i < 46 * some; i++) { const q = rnd(0, TAU), v = rnd(90, 380) * u; bit(x, y, Math.cos(q) * v, Math.sin(q) * v - 90, rnd(.4, .9), GOLDS[i % 4], rnd(1.6, 3)); }
        for (let i = 0; i < 18 * some; i++) bit(x, y, rnd(-190, 190) * u, rnd(-420, -120) * u, rnd(1.4, 2.6), i % 4 ? "#E0414A" : "#F3C35A", 2.4, { paper: rnd(0, 6), g: 330, r: .985 });
        if (j % 2 === 0) shells.push(shell(t, c.x + (j - 4) * (wide ? 46 : 26) * u + rnd(-14, 14), Math.max(70, y0 - rnd(250, 330) * (wide ? u : .9)), rnd(62, 84) * u, ["rose", "gold", "teal", "gold", "cyan"][j / 2], "ball")); puff(x, y, 18, .12);
      }
      if (c.pop && t - c.pop[2] < .26) light0(c.pop[0], c.pop[1], 120 * u, .8 * (1 - (t - c.pop[2]) / .26));
    } else {
      const k = a / 1.3;
      if (k < 1) { const e = k * k * .55 + k * .45, [x, y] = way(c, e), [x2, y2] = way(c, Math.min(1, e + .02)), q = Math.atan2(x2 - x, y - y2);
        g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.save(); g.translate(x, y); g.rotate(q); g.scale(u, u); g.translate(0, 58); tube(-1.2, -66, 2.4, 74, "#c79a62", "#edcb98", "#7c5a30"); rocketBody(); g.restore(); g.globalCompositeOperation = "lighter"; light0(x, y, 80 * u, .9);
        for (let i = 0; i < 9; i++) bit(x, y, Math.sin(q) * -130 + rnd(-40, 40), Math.cos(q) * 130 + rnd(-40, 40), rnd(.5, 1.2), GOLDS[i % 4], rnd(1.5, 3), { g: 60 }); if (Math.random() < dt * 14) puff(x, y, 12, .1); }
      else if (!c.done) {   // one big burst, then four more across the whole sky
        c.done = 1; const [x, y] = way(c, 1), size = Math.min(wide ? W * .24 : W * .46, H * .36), two = [["gold", "willow"], ["teal", "ball"], ["rose", "ball"], ["cyan", "ball"]][shots % 4]; shots++;
        shells.push(shell(t - RISE, x, y, size, two[0], two[1]), shell(t - RISE - .02, x, y, size * .55, two[0] === "gold" ? "teal" : "gold", "ball"));
        [[.2, "rose"], [.82, "cyan"], [.45, "gold"], [.66, "teal"]].forEach(([px, col], i) => shells.push(shell(t - .1 + i * .45, W * (px + rnd(-.05, .05)), H * rnd(.18, .36), size * rnd(.55, .75), col, i === 2 ? "willow" : "ball"))); open(x, y);
      }
    }
  }
  const spinOf = (c, a) => { const m = c.secs - .8, k = Math.min(a, m); return 11 * (k - (1 - Math.exp(-k * 1.6)) / 1.6) + (a > m ? 11 * (1 - Math.exp(-(a - m) * 1.8)) / 1.8 : 0); };
  function draw(dt) {
    t += dt;
    if (wishing() && room) { if (mode === "fly" && !still && t - gone > 10) { mode = "off"; for (const c of all) c.born = t; show(); } else { drawn = t; g = under; wipe(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, cv.width, cv.height); drawWish(); return; } }
    if (!on) { if (drawn !== -8) { drawn = -8; g = under; wipe(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); } return; }
    all.forEach((c, i) => { if (c.due && t >= c.due) light(i); });
    const busy = bits.length || smoke.length || shells.length || all.some((c) => c.at !== null || c.due || t - c.born < 1); if (!busy && t - drawn < .1) return; drawn = t; g = under; wipe();
    g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H);
    { const m = (all[0].x + all[3].x) / 2, R = Math.max(150, boxEl.offsetWidth * .56), f = g.createRadialGradient(0, 0, 0, 0, 0, R); g.save(); g.translate(m, y0); g.scale(1, .1); f.addColorStop(0, "rgba(255,184,98,.3)"); f.addColorStop(1, "rgba(255,150,60,0)"); g.fillStyle = f; g.fillRect(-R, -R, R * 2, R * 2); g.restore(); }   // warm light on the ground
    if (day && sent !== null) { drawWish(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }   // the wish stays up there
    smoke = smoke.filter((p) => { p.a += dt; const k = p.a / p.l; if (k >= 1) return false; const x = p.x + p.vx * p.a, y = p.y - 26 * p.a, r = p.r * (1 + k * 2.4), f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(205,200,195,${p.k * (1 - k) * Math.min(1, k * 8)})`); f.addColorStop(1, "rgba(205,200,195,0)"); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); return true; });
    const tips = [];
    all.forEach((c, i) => {
      let a = c.at === null ? -FUSE : t - c.at - FUSE; if (a > c.secs) { c.at = null; c.born = t + BACK; c.done = 0; c.pop = null; a = -FUSE; }
      const fresh = ease((t - c.born) / .7), k = c.at === null ? 0 : clamp((a + FUSE) / FUSE), gone = a >= 0 && (c.k === "ladi" ? Math.min(9, Math.floor(a / .3)) : c.k === "rocket"), out = a > 0 ? clamp((c.secs - a) / .7) : 1;
      if (c.at !== null && c.tx === undefined) { c.tx = wide ? rnd(.3, .7) : rnd(.35, .65); c.ty = rnd(.24, .34); } if (c.at === null) c.tx = undefined;
      g.save(); g.globalAlpha = fresh * out; g.translate(c.x, y0); g.scale(u, u); const p = SHAPE[c.k](c, k, a > 0 && c.k === "chakri" ? spinOf(c, a) : 0, +gone); g.restore();
      if (a < 0 && fresh > .5) tips.push([c.x + p[0] * u, y0 + p[1] * u, c.at !== null, i]);
    });
    g.globalCompositeOperation = "lighter";
    for (const [x, y, lit, i] of tips) {   // a waiting fuse glows softly (more under the mouse); a lit one spits small sparks
      if (lit) { light0(x, y, 30 * u, .95); for (let n = 0; n < 2; n++) { const q = rnd(0, TAU), v = rnd(30, 120); bit(x, y, Math.cos(q) * v, Math.sin(q) * v - 20, rnd(.15, .4), GOLDS[n], 1.2); } }
      else light0(x, y, (i === hot ? 24 : 13) * u, (i === hot ? .8 : .38) + .14 * Math.sin(t * 2.2 + i * 1.7));
    }
    if (bits.length || shells.length || all.some((c) => c.at !== null)) { g = front; wet = true; g.setTransform(d, 0, 0, d, 0, 0); }
    for (const c of all) if (c.at !== null && t - c.at > FUSE) { if (day && c.k !== "rocket" && t - c.at > FUSE + .9) open(c.x, y0 - 30 * u); g.globalCompositeOperation = "lighter"; burn(c, t - c.at - FUSE, dt); }
    g.globalCompositeOperation = "lighter"; g.lineCap = "round";
    bits = bits.filter((p) => {
      p.a += dt; const k = p.a / p.l; if (k >= 1) return false; p.vy += p.g * dt; const f = Math.pow(p.r, dt * 60); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > y0 + 4) { p.y = y0 + 4; p.vy *= -.25; p.vx *= .5; }
      g.globalAlpha = (1 - k * k) * .95;
      if (p.paper !== undefined) { g.globalCompositeOperation = "source-over"; g.save(); g.translate(p.x, p.y); g.rotate(p.paper + p.a * 5); g.fillStyle = p.c; const n = Math.max(1, u), m = Math.abs(Math.cos(p.a * 7 + p.paper)); g.fillRect(-2.8 * n, -1.5 * n * m, 5.6 * n, 3 * n * m + .4); g.restore(); g.globalCompositeOperation = "lighter"; return true; }
      g.strokeStyle = p.c; g.lineWidth = p.w * (1 - k * .4); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .034, p.y - p.vy * .034); g.stroke();
      if (p.star && k > .6) { const z = 4.5 * u * Math.sin((k - .6) / .4 * Math.PI); g.lineWidth = .9; g.beginPath(); for (let j = 0; j < 3; j++) { const q = j * Math.PI / 3 + p.x; g.moveTo(p.x - Math.cos(q) * z, p.y - Math.sin(q) * z); g.lineTo(p.x + Math.cos(q) * z, p.y + Math.sin(q) * z); } g.stroke(); }
      return true;
    });
    shells = shells.filter((s) => drawShell(g, s, t, y0, NIGHT, true)); g.globalAlpha = 1; g = under;
  }
  const eye = window.ResizeObserver ? new ResizeObserver(() => place()) : null; if (eye) eye.observe(boxEl);   // the box grows with a list of names
  return { place, setDay, draw, stop: () => { if (eye) eye.disconnect(); bar.remove(); } };
}

/* ---------- the sign-in page ---------- */
const DIGIT = { 0: "M31 12C14 12 11 30 11 50C11 70 14 88 31 88C48 88 51 70 51 50C51 30 48 12 31 12Z", 1: "M17 26L34 13V88", 2: "M12 30C12 6 50 6 50 31C50 50 18 64 12 87H51", 3: "M13 22C22 6 49 10 47 30C46 44 34 47 27 47C38 47 51 53 50 68C49 91 20 94 11 77", 4: "M41 88V13L10 64H53", 5: "M48 13H18L14 46C28 38 51 43 51 65C51 91 20 94 11 78", 6: "M46 14C24 20 11 42 12 64C13 94 51 95 51 66C51 42 20 42 13 62", 7: "M10 14H51C38 36 28 60 26 88", 8: "M31 47C10 45 12 12 31 12C50 12 52 45 31 47C8 49 8 88 31 88C54 88 54 49 31 47Z", 9: "M16 86C38 80 51 58 50 36C49 6 11 5 11 34C11 58 42 58 49 38" };
const pathOf = (n) => { const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", DIGIT[n]); return p; };
const ASH = ["#8f8a84", "#bdb5aa", "#6a6562", "#d8d0c4"], FIRE = ["#FFB347", "#FFD98A", "#F08A3C", "#FFC85C"];
function mount(scene, topEl) {
  const still = calm(), login = scene.parentElement, { year, at } = target(), STEP = 1.2;
  let W, H, d, S, X0, Y1, Y2, foot, gap, wide, raf = 0, last = 0, t = 0, alive = true, timer = 0, over = null, wires = [], grains = [], laid = 0, sent = 0, falling = [], sparks = [], dust = 0, wired = -9, lit = -9, shown = "", none = false, from = 0, slipAt = null, zones = null, skyAt = null, dayAt = null, dayNow = "";
  login.classList.add("ny-on"); topEl.textContent = "";
  scene.innerHTML = `<canvas class="ny-l"></canvas><canvas class="ny-l"></canvas><div class="ny-in">${`<canvas class="ny-l"></canvas>`.repeat(7)}
    <div class="ny-count"><div class="ny-h"><em></em>Countdown to ${year}</div><div class="ny-t">${["days", "hours", "minutes", "seconds"].map((l) => `<div><b></b><span>${l}</span></div>`).join("")}</div></div>
    <div class="ny-hny"><b>Happy New Year</b></div><div class="ny-day"><b></b><span></span></div></div>`;
  const [back, air, wire, ghost, glow, built, gold, fx, crk] = scene.querySelectorAll("canvas"), lit4 = crackers(login, crk, year, still), sky = lanterns(air, 20), box = scene.querySelector(".ny-count"), nums = box.querySelectorAll("b"), hny = scene.querySelector(".ny-hny"), dayEl = scene.querySelector(".ny-day"), dayIn = scene.querySelector(".ny-h em");
  glow.classList.add("ny-glow"); wire.classList.add("ny-old"); fx.classList.add("ny-fx"); ghost.classList.add("ny-old"); gold.classList.add("ny-gold"); for (const c of [glow, built, gold, fx]) c.classList.add("ny-rise");
  // today's level; when the page opens it is a little lower and rises softly while the person looks
  const level = (ahead = 0) => { const p = progress(Date.now() + ahead * 1000, at); if (over !== null) return Math.min(1, from + (1 - from) * ease(over / 3.5)); return still ? p : Math.max(0, p - .07 * Math.exp(-(t + ahead) / 22)); };
  function layout() {
    W = window.innerWidth; H = window.innerHeight; d = Math.min(1.5, window.devicePixelRatio || 1); wide = W >= 1040 && H >= 540;
    login.classList.toggle("ny-wide", wide); login.classList.toggle("ny-tall", !wide);
    // on a computer the box stands a little higher, so the firecrackers get a big place under it (owner, 30 Dec 2026: "crackers are so small")
    { const h = login.querySelector(".box").offsetHeight, mid = (H - h) / 2; login.style.setProperty("--ny-top", Math.max(Math.min(112, mid), still ? mid : Math.min(mid, H - h - 330)) + "px"); }
    // the place for the two numbers: right of the box, or under it on a phone
    const b = login.querySelector(".box").getBoundingClientRect(), l = wide ? b.right + 44 : W * .08, r = wide ? W - 44 : W * .92, top0 = wide ? Math.max(44, H * .085) : b.bottom + 34, foot0 = H - (wide ? 0 : 42);
    // on a phone the firecrackers stand between the box and the numbers, if the numbers still have their place
    const fits = (n) => (foot0 - top0 - n) * .39 / 100 >= .5, more = wide || (over === null && (still || !fits(ROOM))) ? 0 : fits(MORE) ? MORE : ROOM, top = top0 + more; foot = H - (wide ? Math.max(64, H * .1) : 42);
    S = Math.min((r - l) / 300, (foot - top) * (wide ? .385 : .39) / 100); none = S < .5; scene.classList.toggle("ny-none", none); gap = 76 * S; X0 = (l + r) / 2 - (gap * 3 + 62 * S) / 2; Y1 = top; Y2 = foot - 99 * S;
    lit4.place(wide ? H - 8 : more ? Math.min(H - 4, b.bottom + more + 4) : 0, wide, wide && !none ? X0 - 16 : W - 8);
    for (const c of [back, wire, ghost, glow, built, gold, fx]) { c.style.width = W + "px"; c.style.height = H + "px"; }
    const HZ = Math.round(H * .87); back.width = W; back.height = H; back.getContext("2d").drawImage(lake(W, H, HZ), 0, 0);
    for (const c of [wire, ghost, built, gold, fx]) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    glow.width = Math.ceil(W / 9); glow.height = Math.ceil(H / 9);
    // the old year: every digit is one bent wire, kept as points along its line
    wires = String(year - 1).split("").map((n, i) => { const p = pathOf(n), len = p.getTotalLength(), pts = []; for (let u = 0; u <= len; u += STEP) { const q = p.getPointAtLength(u); pts.push([X0 + i * gap + q.x * S, Y1 + q.y * S]); } let low = 0; pts.forEach((q, k) => { if (q[1] - Math.abs(q[0] - X0 - i * gap - 31 * S) * .5 > pts[low][1] - Math.abs(pts[low][0] - X0 - i * gap - 31 * S) * .5) low = k; }); return { pts, low: pts[low] }; });
    // the new year: many grains of ash, laid from the ground up, a little uneven like a heap
    const m = canvas(gap * 3 + 90 * S, 124 * S), g = m.getContext("2d", { willReadFrequently: true }), o = ghost.getContext("2d"), rr = rng(31);
    const strokes = (q, w, ox, oy) => { q.lineCap = q.lineJoin = "round"; q.lineWidth = w; String(year).split("").forEach((n, i) => { q.save(); q.translate(ox + i * gap, oy); q.scale(S, S); q.stroke(new Path2D(DIGIT[n])); q.restore(); }); };
    g.strokeStyle = "#fff"; strokes(g, 19, 14 * S, 12 * S);
    o.setTransform(d, 0, 0, d, 0, 0); o.clearRect(0, 0, W, H); { const R = Math.min(W * .4, 480), f = o.createRadialGradient(0, 0, 0, 0, 0, R); o.save(); o.translate((l + r) / 2, foot + 4 * S); o.scale(1, .13); f.addColorStop(0, "rgba(255,178,92,.3)"); f.addColorStop(1, "rgba(255,150,60,0)"); o.fillStyle = f; o.fillRect(-R, -R, R * 2, R * 2); o.restore(); }   // warm light on the ground under the number; it goes with the old year
    o.strokeStyle = "rgba(255,214,150,.6)"; strokes(o, 20.2, X0, Y2); o.globalCompositeOperation = "destination-out"; o.strokeStyle = "#000"; strokes(o, 19, X0, Y2); o.globalCompositeOperation = "source-over"; o.strokeStyle = "rgba(255,205,140,.07)"; strokes(o, 19, X0, Y2);
    const px = g.getImageData(0, 0, m.width, m.height).data, step = Math.max(1.7, S * .95); grains = [];
    for (let y = 0; y < m.height; y += step) for (let x = 0; x < m.width; x += step) { const gx = x + rr() * step, gy = y + rr() * step; if (px[(Math.min(m.height - 1, Math.floor(gy)) * m.width + Math.min(m.width - 1, Math.floor(gx))) * 4 + 3] > 120) grains.push({ x: X0 - 14 * S + gx, y: Y2 - 12 * S + gy, i: Math.max(0, Math.min(3, Math.floor((gx - 7 * S) / gap))), o: gy + Math.sin(gx / S / 9) * 2.4 * S + Math.sin(gx / S / 3.7) * 1.2 * S + rr() * 4 * S, c: rr() < .5 ? ASH[Math.floor(rr() * 4)] : FIRE[Math.floor(rr() * 4)], s: step * (.75 + rr() * .6), ph: rr() * 6.3 }); }
    grains.sort((a, z) => z.o - a.o);
    box.style.left = b.left + b.width / 2 - 180 + "px"; const ch = wide ? 104 : 84; box.style.visibility = b.top < ch ? "hidden" : "visible"; box.style.top = Math.max(6, (b.top - ch) * .5) + "px";
    // when the new year is there (owner, 27 Dec 2026): 2027 moves up and "Happy New Year" stands under it, the two in the middle of their place
    const hf = Math.min(58, 27 * S), tall = 99 * S + 12 * S + hf * 1.2, up = (wide ? H / 2 : (top + foot) / 2) - tall / 2; scene.style.setProperty("--ny-up", Math.min(0, up - Y2) + "px");
    hny.style.cssText = `left:${l}px;width:${r - l}px;top:${Math.min(Y2, up) + 111 * S}px;font-size:${hf}px`; hny.style.display = none && over === null ? "none" : ""; if (none && over !== null) hny.style.cssText = `left:${b.left}px;width:${b.width}px;top:${Math.max(8, b.top - 62)}px;font-size:34px`;   // a small phone: no place for 2027, so the words stand above the box
    // the day of the year: between the old number and the new one, in the falling ash; on a phone in the line over the clock. In the new year it takes the clock's place
    { const g0 = Y1 + 99 * S, room = Y2 - 12 * S - g0, big = Math.min(66, room * .42), mid = wide && !none; scene.classList.toggle("ny-dayin", !mid);
      dayAt = (now) => { const small = now && none, fs = now ? (small ? 17 : wide ? 46 : 34) : big; dayEl.style.cssText = now ? `left:${b.left}px;width:${b.width}px;top:${small ? Math.max(4, b.top - 88) : Math.max(4, (b.top - fs * 1.1 - 20) * (wide ? .5 : .4))}px;font-size:${fs}px` : `left:${l}px;width:${r - l}px;top:${g0 + (room - fs * 1.1 - 22) / 2}px;font-size:${fs}px`; dayEl.classList.toggle("ny-line", small); dayEl.style.display = now ? (b.top < 84 ? "none" : "") : mid ? "" : "none"; }; dayAt(over !== null); }
    zones = (day) => [[b.left + 80, b.right - 80, 0, b.top], [b.left - 15, b.right + 15, b.bottom - 20, b.bottom + (wide ? 300 : more + 20)], ...(day && !none ? [[X0 - 20, X0 + gap * 3 + 62 * S + 20, Math.min(Y2, up) - 20, Math.min(Y2, up) + 111 * S + hf * 1.3]] : [])]; if (wide && !none) { const z0 = zones; zones = (day) => [...z0(day), day ? [b.left + 80, b.right - 80, 0, b.top] : [(l + r) / 2 - 150, (l + r) / 2 + 150, Y1 + 99 * S, Y2 - 10 * S]]; } sky.size(W, H, HZ, zones(over !== null), over !== null); skyAt = [HZ];
    slipAt = wide ? { x: (l + r) / 2, y: Math.min(H - 118, Math.min(Y2, up) + 111 * S + hf * 1.2 + 22), w: Math.min(430, r - l) } : { x: W / 2, y: b.bottom + 6, w: Math.min(430, W - 32) }; lit4.setDay(over !== null, slipAt);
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
  // the clock's numbers roll like an odometer (owner, 27 Dec 2026): each digit has its own window, the old one slides up and out
  // and the new one comes up from below. With reduce motion, or the first time, the number is just written.
  function roll(el, n) {
    if (el.dataset.n === n) return; const old = el.dataset.n || ""; el.dataset.n = n; el.setAttribute("aria-label", n);
    if (still || old.length !== n.length) { el.innerHTML = [...n].map((c) => `<i class="ny-d"><em><u>${c}</u></em></i>`).join(""); return; }
    [...n].forEach((c, k) => { if (c === old[k]) return; const cell = el.children[k], strip = document.createElement("em"); strip.className = "ny-roll"; strip.innerHTML = `<u>${old[k]}</u><u>${c}</u>`; cell.replaceChildren(strip); });
  }
  function sayDay() { const q = dayOf(), k = q.day + "/" + q.of; if (k === dayNow) return; dayNow = k; dayEl.querySelector("b").textContent = k; dayEl.querySelector("span").textContent = "days of " + q.year; dayIn.textContent = "Day " + k; }
  function count() {
    sayDay();
    const left = Math.max(0, at - Date.now()), s = Math.ceil(left / 1000);
    if (left <= 0 && over === null) { from = level(); over = 0; scene.classList.add("ny-party"); dayAt(true); if (!still && dayEl.animate) dayEl.animate([{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }], 3500); lit4.setDay(true, slipAt); sky.size(W, H, skyAt[0], zones(true), true); }
    const v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")), key = v.join(); if (key !== shown) { shown = key; v.forEach((n, i) => roll(nums[i], n)); }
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
    // the new year shines (owner, 27 Dec 2026): a soft band of light runs over the gold number, left to right, again and again,
    // and small stars blink on it
    if (over !== null && laid >= grains.length) {
      const span = gap * 3 + 62 * S, wide2 = 26 * S, k = (t % 3.6) / 2.1, bx = X0 - wide2 * 2 + k * (span + wide2 * 4);
      if (k < 1) { g.fillStyle = "#FFFBEA"; for (const p of grains) { const dd = Math.abs(p.x + (p.y - Y2) * .45 - bx); if (dd < wide2) { g.globalAlpha = (1 - dd / wide2) * .95; g.fillRect(p.x - p.s * .55, p.y - p.s * .55, p.s * 1.1, p.s * 1.1); } } }
      g.strokeStyle = "#FFFDF2"; g.lineCap = "round";
      for (let i = 0; i < 14; i++) { const ph = t * .55 + i * .37, n = Math.floor(ph), u = ph - n, p = grains[(i * 7919 + n * 2731) % grains.length], a = Math.sin(Math.PI * u), R = (3 + 6 * a) * Math.max(.7, S * .5); g.globalAlpha = a * .95; g.lineWidth = 1.1; g.beginPath(); g.moveTo(p.x - R, p.y); g.lineTo(p.x + R, p.y); g.moveTo(p.x, p.y - R); g.lineTo(p.x, p.y + R); g.stroke(); g.fillStyle = "#fff"; g.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4); }
    }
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
  const loop = (now) => { if (!alive) return; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; paint(dt); lit4.draw(dt); sky.draw(t); raf = requestAnimationFrame(loop); };
  const redo = () => { clearTimeout(timer); timer = setTimeout(() => { if (alive) { layout(); paint(0); sky.draw(t); lit4.draw(0); } }, 150); };
  const onResize = () => { if (window.innerWidth !== W || W > 700) redo(); };   // a phone's keyboard only changes the height: leave the picture alone then
  if (Date.now() >= at) { over = 9; scene.classList.add("ny-party", "ny-now"); }   // opened on 1 January: the new year is there already
  layout();
  let slow = 0;
  if (still) { scene.classList.add("ny-still"); paint(.01); sky.draw(0); lit4.draw(0); slow = setInterval(() => paint(1), 1000); } else raf = requestAnimationFrame((n) => { last = n; loop(n); });
  window.addEventListener("resize", onResize);
  return () => { alive = false; lit4.stop(); cancelAnimationFrame(raf); clearTimeout(timer); clearInterval(slow); window.removeEventListener("resize", onResize); login.classList.remove("ny-on", "ny-wide", "ny-tall"); scene.classList.remove("ny-none", "ny-dayin", "ny-party", "ny-new", "ny-now", "ny-still"); scene.textContent = ""; topEl.textContent = ""; };
}
return { dayOf, mount, fireworks, wishBack, target, progress, FORTUNES };
})();
