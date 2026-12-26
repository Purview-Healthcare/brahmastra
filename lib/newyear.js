/* The New Year look (owner, 26 Dec 2026), 28 Dec to 1 Jan India time (newYearSeason in app.jsx), in place of the Christmas one:
   a sign-in page with a city by the water at night, fireworks, a countdown to midnight in India, gold balloons with the year and
   Sarthi in a party hat; at midnight it turns to "Happy New Year" and gold confetti falls and stays on the ground and the box.
     const stop = BrahmaNewYear.mount(sceneEl, topEl, { bot })   sceneEl: behind the box; topEl: inside the box's card, on its top edge
     BrahmaNewYear.fireworks()                                   8 seconds over the app, right after sign in
   Everything is drawn here, no pictures are loaded, and clicks pass through it. */
window.BrahmaNewYear = (() => {
"use strict";
const IST = 5.5 * 3600e3, TAU = Math.PI * 2;
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const rng = (s) => () => (s = s * 16807 % 2147483647) / 2147483647;
const calm = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
// the year that is coming (or just came), and its first moment in India
function target(now = Date.now()) { const d = new Date(now + IST), y = d.getUTCMonth() < 6 ? d.getUTCFullYear() : d.getUTCFullYear() + 1; return { year: y, at: Date.UTC(y, 0, 1) - IST }; }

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

/* 8 seconds over the app after sign in, in place of the snow */
const SHOW = { secs: 8, fade: 1.6 };
function fireworks() {
  try {
    if (calm() || document.getElementById("login-snow")) return;
    const cv = canvas(1, 1), g = cv.getContext("2d"); if (!g) return;
    cv.id = "login-snow"; cv.setAttribute("aria-hidden", "true"); cv.setAttribute("data-html2canvas-ignore", "true");
    const dark = !!document.documentElement.getAttribute("data-theme"), small = window.innerWidth < 700;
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
      cv.style.opacity = Math.min(1, (SHOW.secs - t) / SHOW.fade);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } catch (e) { const el = document.getElementById("login-snow"); if (el) el.remove(); }   // never in the way of signing in
}

/* ---------- gold foil balloons: thick rounded digits, lit like a puffed-up shiny surface ---------- */
const DIGIT = { 0: "M31 12C14 12 11 30 11 50C11 70 14 88 31 88C48 88 51 70 51 50C51 30 48 12 31 12Z", 1: "M17 26L34 13V88", 2: "M12 30C12 6 50 6 50 31C50 50 18 64 12 87H51", 3: "M13 22C22 6 49 10 47 30C46 44 34 47 27 47C38 47 51 53 50 68C49 91 20 94 11 77", 4: "M41 88V13L10 64H53", 5: "M48 13H18L14 46C28 38 51 43 51 65C51 91 20 94 11 78", 6: "M46 14C24 20 11 42 12 64C13 94 51 95 51 66C51 42 20 42 13 62", 7: "M10 14H51C38 36 28 60 26 88", 8: "M31 47C10 45 12 12 31 12C50 12 52 45 31 47C8 49 8 88 31 88C54 88 54 49 31 47Z", 9: "M16 86C38 80 51 58 50 36C49 6 11 5 11 34C11 58 42 58 49 38" };
const balloon = (n) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 78 118" width="312" height="472"><defs>
<linearGradient id="g" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".4" stop-color="#e8b13a"/><stop offset=".75" stop-color="#c98a1c"/><stop offset="1" stop-color="#e9bd55"/></linearGradient>
<filter id="f" x="-50%" y="-30%" width="200%" height="160%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="4.2" result="b"/>
<feTurbulence type="fractalNoise" baseFrequency=".05 .11" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .22 0 0 0 0" result="na"/><feComposite in="b" in2="na" operator="arithmetic" k2="1" k3="-.55" result="h"/>
<feDiffuseLighting in="h" surfaceScale="9" diffuseConstant="1.12" lighting-color="#fff3d2" result="d"><feDistantLight azimuth="235" elevation="50"/></feDiffuseLighting>
<feSpecularLighting in="h" surfaceScale="9" specularConstant="1.15" specularExponent="26" lighting-color="#fffbe8" result="s"><feDistantLight azimuth="235" elevation="52"/></feSpecularLighting>
<feSpecularLighting in="h" surfaceScale="8" specularConstant=".5" specularExponent="14" lighting-color="#59e6d0" result="s2"><feDistantLight azimuth="40" elevation="28"/></feSpecularLighting>
<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.05" k2=".12" result="l"/><feComposite in="l" in2="s" operator="arithmetic" k2="1" k3=".95" result="m"/><feComposite in="m" in2="s2" operator="arithmetic" k2="1" k3=".55" result="q"/><feComposite in="q" in2="SourceAlpha" operator="in"/></filter></defs>
<path d="M29 97l-4 8h10l-4 -8z" fill="#a8720f"/><g filter="url(#f)"><path d="${DIGIT[n]}" fill="none" stroke="url(#g)" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`);

/* ---------- the city by the water, drawn once ---------- */
function sky(W, H, hor) {
  const c = canvas(W, H), g = c.getContext("2d"), r = rng(77), s = g.createLinearGradient(0, 0, 0, hor);
  s.addColorStop(0, "#040a14"); s.addColorStop(.45, "#08192a"); s.addColorStop(.8, "#123648"); s.addColorStop(1, "#3a5558");
  g.fillStyle = s; g.fillRect(0, 0, W, H);
  const w = g.createRadialGradient(W * .5, hor + 40, 0, W * .5, hor + 40, W * .6); w.addColorStop(0, "rgba(240,178,84,.4)"); w.addColorStop(.5, "rgba(190,140,80,.13)"); w.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = w; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 5200; i++) { const y = r() * r() * hor * .85, b = r(); g.globalAlpha = (.2 + b * .7) * (1 - y / hor); g.fillStyle = b > .8 ? "#ffe9c4" : "#dcecff"; g.beginPath(); g.arc(r() * W, y, .4 + b * b * .9, 0, TAU); g.fill(); }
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
function shore(W, H, hor, quay, strip, d) {   // the city, its reflection in the water and the stone walk in front
  const c = canvas(W * d, H * d), g = c.getContext("2d"), r = rng(909), sh = strip.height, wh = quay - hor;
  g.setTransform(d, 0, 0, d, 0, 0); g.drawImage(strip, 0, hor - sh);
  const w = g.createLinearGradient(0, hor, 0, quay); w.addColorStop(0, "#2c4850"); w.addColorStop(.25, "#122a38"); w.addColorStop(1, "#050f1a"); g.fillStyle = w; g.fillRect(0, hor, W, wh);
  g.save(); g.beginPath(); g.rect(0, hor, W, wh); g.clip();
  for (let y = 0; y < wh; y++) {   // each line of water shows the city upside down, pushed a little by the waves
    const q = y / wh, sy = sh - 1 - y * sh / wh * .95, push = (Math.sin(y * .9) + Math.sin(y * .37 + 2) * 1.6) * (.6 + q * 5);
    g.globalAlpha = .62 * (1 - q * .72); g.drawImage(strip, 0, Math.max(0, sy), strip.width, 1.4, push, hor + y, W, 1.4);
    g.globalAlpha = .2 * (1 - q); g.drawImage(strip, 0, Math.max(0, sy), strip.width, 1.4, -push * 1.8 - 3, hor + y, W + 6, 1.4);
  }
  for (let i = 0; i < W * .55; i++) { const q = r(), y = hor + q * q * wh, l = 5 + q * 42 * r(); g.globalAlpha = .05 + r() * .12; g.fillStyle = r() > .5 ? "#a8dbe0" : "#020912"; g.fillRect(r() * W, y, l, .7 + q); }
  g.restore(); g.globalAlpha = 1;
  // the far bank: a thin line of street lights
  g.fillStyle = "#0a1a26"; g.fillRect(0, hor - 3, W, 4);
  for (let x = 9; x < W; x += 26) { const f = g.createRadialGradient(x, hor - 5, 0, x, hor - 5, 8); f.addColorStop(0, "rgba(255,214,140,.95)"); f.addColorStop(.2, "rgba(255,190,96,.45)"); f.addColorStop(1, "rgba(255,190,96,0)"); g.fillStyle = f; g.fillRect(x - 8, hor - 13, 16, 16); g.globalAlpha = .28; g.fillStyle = "#ffc873"; for (let k = 0; k < 9; k++) g.fillRect(x - 1.5 + Math.sin(k * 2.1 + x) * 2, hor + 3 + k * 4, 3, 1.6); g.globalAlpha = 1; }
  // the stone walk: slabs in perspective, with a lit edge
  const s = g.createLinearGradient(0, quay, 0, H); s.addColorStop(0, "#3b4a53"); s.addColorStop(.12, "#2a3841"); s.addColorStop(1, "#111b23"); g.fillStyle = s; g.fillRect(0, quay, W, H - quay);
  const deep = H - quay, rows = [0, .13, .3, .54, .86, 1.3], px = (u, q) => W / 2 + u * (1 + q * 1.5);
  for (let i = 0; i < rows.length - 1; i++) for (let u = -Math.ceil(W / 160) * 80 - (i % 2) * 40; u < W / 2 + 80; u += 80) {
    const a = rows[i], b = rows[i + 1], v = r(); g.fillStyle = v > .5 ? `rgba(180,205,215,${(v - .5) * .13})` : `rgba(0,6,12,${(.5 - v) * .3})`;
    g.beginPath(); g.moveTo(px(u, a), quay + 7 + a * deep); g.lineTo(px(u + 80, a), quay + 7 + a * deep); g.lineTo(px(u + 80, b), quay + 7 + b * deep); g.lineTo(px(u, b), quay + 7 + b * deep); g.closePath(); g.fill(); g.strokeStyle = "rgba(3,9,15,.55)"; g.lineWidth = 1 + a; g.stroke();
  }
  for (let i = 0; i < W * 2.2; i++) { g.fillStyle = r() > .5 ? "rgba(210,228,235,.07)" : "rgba(0,0,0,.16)"; g.fillRect(r() * W, quay + 7 + r() * deep, 1 + r() * 1.6, 1); }
  g.fillStyle = "#5b6c74"; g.fillRect(0, quay, W, 2); g.fillStyle = "#1a262e"; g.fillRect(0, quay + 5.5, W, 1.6);
  return c;
}

/* ---------- the page ---------- */
const GOLDS = ["#FFD86B", "#F0B93A", "#C98F1E", "#FFF0BE", "#E3A72C", "#FFE59A", "#35CDB6"];
function mount(scene, topEl, { bot = "" } = {}) {
  const still = calm(), login = scene.parentElement, card = topEl.parentElement, { year, at } = target();
  let W, H, d, hor, quay, raf = 0, last = 0, t = 0, alive = true, timer = 0, next = .2, spot = 0, shells = [], bits = [], party = null, side = 0, G, C, shown = "";
  login.classList.add("ny-on");
  scene.innerHTML = `<canvas class="ny-l"></canvas><canvas class="ny-l"></canvas><canvas class="ny-l"></canvas><div class="ny-bot"></div>
    <div class="ny-bal"><svg class="ny-str"></svg>${String(year).split("").map((n, i) => `<img alt="" src="${balloon(n)}" style="left:${i * 25}%;animation-delay:${-i * .9}s">`).join("")}<i class="ny-wt"></i></div>
    <canvas class="ny-l"></canvas><div class="ny-count"><div class="ny-h"></div><div class="ny-t">${["Days", "Hours", "Minutes", "Seconds"].map((l) => `<div><b></b><span>${l}</span></div>`).join("")}</div><div class="ny-n">to midnight in India</div></div>`;
  const [skyCv, fx, land, front] = scene.querySelectorAll("canvas"), botEl = scene.querySelector(".ny-bot"), bal = scene.querySelector(".ny-bal"), box = scene.querySelector(".ny-count"), nums = box.querySelectorAll("b");
  botEl.innerHTML = bot;
  // what lies on the box, on its own canvas so it moves with the box
  const cap = canvas(1, 1), rest = canvas(1, 1); cap.className = "ny-cap"; topEl.textContent = ""; topEl.append(cap);
  if (still) scene.classList.add("ny-still");
  const put = (el, c) => { el.width = c.width; el.height = c.height; el.getContext("2d").drawImage(c, 0, 0); };
  function layout() {
    W = window.innerWidth; H = window.innerHeight; d = Math.min(1.5, window.devicePixelRatio || 1);
    quay = H - Math.max(58, Math.min(96, H * .115)); hor = Math.round(H * .7);
    for (const el of [skyCv, land, fx, front]) { el.style.width = W + "px"; el.style.height = H + "px"; }
    put(skyCv, sky(W, H, hor)); put(land, shore(W, H, hor, quay, city(W, Math.round(Math.min(H * .34, 300))), d));
    for (const el of [fx, front, rest]) { el.width = Math.round(W * d); el.height = Math.round(H * d); }
    cap.width = Math.round((card.offsetWidth + 20) * d); cap.height = Math.round(40 * d); cap.style.width = card.offsetWidth + 20 + "px";
    side = W / 2 - 230;   // the room on each side of the box
    const bw = Math.min(360, side - 60), room = side >= 250; bal.style.display = botEl.style.display = room ? "" : "none";
    if (room) {
      const bs = Math.min(250, side * .52, H * .32), bh = bw * .378, top = Math.max(H * .3, 120), foot = H - 34;
      botEl.style.cssText = `width:${bs}px;height:${bs * 1.09}px;left:${side * .5 - bs / 2}px;bottom:${22}px`;
      bal.style.cssText = `width:${bw}px;height:${foot - top}px;left:${W / 2 + 230 + (side - bw) / 2}px;top:${top}px`;
      const h = foot - top, svg = bal.firstChild; svg.setAttribute("viewBox", `0 0 ${bw} ${h}`);
      svg.innerHTML = [0, 1, 2, 3].map((i) => { const x = bw * (i * .25 + .122), y = bh * .985; return `<path d="M${x} ${y}C${x + (i - 1.5) * 6} ${y + (h - y) * .45} ${bw / 2 + (i - 1.5) * 14} ${h * .8} ${bw / 2} ${h - 34}"/>`; }).join("");
    }
    G = new Float32Array(Math.ceil(W / 6) + 1); C = new Float32Array(Math.ceil(card.offsetWidth / 6) + 1);
    if (party !== null) for (let i = 0; i < W * .5 * (still ? 1 : Math.min(1, party / 25)); i++) land_(bit(), Math.random() * W);
  }
  /* confetti */
  const bit = () => ({ x: Math.random(), y: -20 - Math.random() * 60, v: 62 + Math.random() * 62, w: 5 + Math.random() * 5, l: 7 + Math.random() * 7, c: GOLDS[Math.floor(Math.random() * 7)], ph: Math.random() * 6.3, sp: 2 + Math.random() * 4, sw: 12 + Math.random() * 26, on: Math.random() < .6 });
  const dab = (g, b, x, y, a, flat) => { g.save(); g.translate(x, y); g.rotate(b.ph + (flat ? 0 : a * b.sp * .35)); const f = flat ? .42 : Math.cos(a * b.sp + b.ph); g.scale(1, Math.abs(f) < .08 ? .08 : f); g.fillStyle = b.c; g.globalAlpha = flat ? .95 : 1; g.fillRect(-b.l / 2, -b.w / 2, b.l, b.w); if (f > .75 && !flat) { g.globalAlpha = .55; g.fillStyle = "#fff"; g.fillRect(-b.l / 2, -b.w / 2, b.l, b.w); } g.restore(); };
  function land_(b, x) { const i = Math.min(G.length - 1, Math.max(0, Math.round(x / 6))), y = quay + 12 + Math.random() * (H - quay - 14) - G[i]; if (G[i] < 9) G[i] += .22; const g = rest.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); dab(g, b, x, y, 0, true); }
  function confetti(g, dt) {
    if (party < 60 || bits.length < W * .12) for (let n = W / 1440 * (party < 6 ? 95 : 45) * dt; n > 0; n--) if (Math.random() < n) bits.push(bit());
    const b = card.getBoundingClientRect(), cg = cap.getContext("2d");
    bits = bits.filter((p) => {
      p.a = (p.a || 0) + dt; p.y += p.v * dt; const x = p.x * W + Math.sin(p.a * 1.4 + p.ph) * p.sw;
      if (p.on && x > b.left + 6 && x < b.right - 6 && p.y >= b.top - 4 && p.y < b.top + 12) { const i = Math.round((x - b.left) / 6); if (C[i] < 9) { C[i] += 1.5; cg.setTransform(d, 0, 0, d, 0, 0); dab(cg, p, x - b.left + 10, 37 - C[i], 0, true); } return false; }
      if (p.y >= (p.end = p.end || quay + 10 + Math.random() * (H - quay - 14))) { if (party < 90) land_(p, x); return false; }
      dab(g, p, x, p.y, p.a); return true;
    });
  }
  /* the countdown */
  function count() {
    const left = Math.max(0, at - Date.now()), s = Math.ceil(left / 1000), v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60], over = left <= 0;
    if (over && party === null) { party = 0; next = t; if (still) layout(); }
    const key = v.join(":") + over;
    if (key !== shown) { shown = key; box.classList.toggle("ny-over", over); box.firstChild.textContent = (over ? "Happy New Year " : "Welcome ") + year; v.forEach((n, i) => { nums[i].textContent = String(n).padStart(2, "0"); }); }
    // it stands in the middle of the space above the box; no room there: not shown
    const top = login.querySelector(".box").getBoundingClientRect().top, small = top < 190 || W < 560, need = over ? 50 : small ? 116 : 160;
    box.classList.toggle("ny-small", small); box.style.visibility = top < need ? "hidden" : "visible"; box.style.top = Math.max(over ? 8 : 6, (top - box.offsetHeight) * .56) + "px";
  }
  function paint(dt) {
    t += dt; count();
    const g = fx.getContext("2d"), f = front.getContext("2d");
    if (!still && t >= next && shells.length < 9) {   // the left and the right in turn, now and then two together; the middle is where the box is
      const xs = [.13, .83, .28, .74, .2, .9, .08], big = party !== null, one = (at_) => { const x = xs[spot % 7]; shells.push(shell(at_, W * (x + (Math.random() - .5) * .08), H * (.13 + Math.random() * .25), Math.min(200, H * .23, W * .3) * (.7 + Math.random() * .5), COLORS[(spot * 3 + 1) % 7], KINDS[spot % 4])); spot++; };
      one(t); if (big || Math.random() < .35) one(t + .28); next = t + (big && party < 12 ? .55 : big ? 1.1 : 1.35) + Math.random() * .8;
    }
    g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.globalCompositeOperation = "lighter";
    shells = shells.filter((s) => drawShell(g, s, t, hor - 20, NIGHT, true));
    f.setTransform(d, 0, 0, d, 0, 0); f.globalAlpha = 1; f.clearRect(0, 0, W, H);
    // the fireworks in the water: the sky upside down, broken up by the waves
    f.save(); f.globalCompositeOperation = "lighter"; const wh = quay - hor, step = 3;
    if (shells.length) for (let y = 0; y < wh; y += step) { const q = y / wh, sy = (hor - 30) * (1 - q); f.globalAlpha = .5 * (1 - q * .5); f.drawImage(fx, 0, Math.max(0, sy - 9) * d, W * d, 9 * d, Math.sin(y * .5 + t * 2.4) * (1.5 + q * 7), hor + y, W, step * .72); }
    f.restore();
    if (party !== null) { party += dt; f.drawImage(rest, 0, 0, W, H); if (!still) confetti(f, dt); }
  }
  const loop = (now) => { if (!alive) return; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; paint(dt); raf = requestAnimationFrame(loop); };
  const redo = () => { clearTimeout(timer); timer = setTimeout(() => { if (alive) { layout(); paint(0); } }, 150); };
  const onResize = () => { if (window.innerWidth !== W || W > 700) redo(); };   // a phone's keyboard only changes the height: leave the picture alone then
  layout();
  let slow = 0;
  if (still) { t = 5; shells = [shell(3.1, W * .16, H * .22, H * .17, "gold", "ball"), shell(3.3, W * .84, H * .17, H * .15, "teal", "ball")]; paint(0); slow = setInterval(() => count(), 1000); }
  else raf = requestAnimationFrame((n) => { last = n; loop(n); });
  window.addEventListener("resize", onResize);
  return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); clearInterval(slow); window.removeEventListener("resize", onResize); login.classList.remove("ny-on"); scene.textContent = ""; topEl.textContent = ""; };
}
return { mount, fireworks, target };
})();
