/* Etapa "huevos": al llegar, el dinosaurio encuentra su nido y el niño ayuda a que nazcan las crías.
   window.ETAPAS.huevos = {tipo:'romper'|'brillo'|'frotar', n:6, segundos:15, golpes:4, cria:'etapas/cria.webp',
                           voz:{go:I, todos:I, algunos:I, dato:I}}
   Huevos.start(ev) — al terminar pone ev.resume.
   v2: entra y sale con fundido, sinIntro (la explicación la da el juego), cáscaras que caen y crías que salen del huevo. */
(() => {
  'use strict';
  const host = () => window.__host;
  const cfg = () => (window.ETAPAS || {}).huevos || {};
  let rubP = null, rubSnd = 0, cv = null, ctx = null, S = null, raf = 0, last = 0, cap = null, AC = null;
  const rr = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dims = () => ({ W: host().W, H: host().H, v: host().orient === 'v' });
  const IMG = {};
  const img = s => { if (!IMG[s]) { const i = new Image(); i.src = s; IMG[s] = i; } return IMG[s]; };
  const buzz = (...p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (_) {} };
  const muted = () => { try { return host().muted(); } catch (_) { return false; } };
  function tone(f0, f1, d, type, vol) { try { host().tone(f0, f1, d, type, vol); } catch (_) {} }

  function make() {
    if (cv) return;
    const stage = document.getElementById('stage');
    cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:none;touch-action:none';
    const ui = document.getElementById('ui');
    if (ui && ui.parentNode === stage) stage.insertBefore(cv, ui); else stage.appendChild(cv);
    ctx = cv.getContext('2d');
    cv.addEventListener('pointerdown', e => { e.preventDefault(); try { host().audio(); } catch (_) {} rubP = toLogical(e); try { cv.setPointerCapture(e.pointerId); } catch (_) {} tap(rubP); });
    cv.addEventListener('pointermove', e => { if (!rubP) return; const p = toLogical(e); rub(p, rubP); rubP = p; });
    ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { rubP = null; }));
  }
  function show(on) {
    make(); cv.style.transition = 'opacity .7s ease';
    if (on) { cv.style.opacity = '0'; cv.style.display = 'block'; requestAnimationFrame(() => requestAnimationFrame(() => { cv.style.opacity = '1'; })); }
    else { cv.style.opacity = '0'; setTimeout(() => { if (!S) cv.style.display = 'none'; }, 750); }
    ['ctrl', 'moveWrap', 'runWrap'].forEach(id => { const el = document.getElementById(id); if (el) { if (on) { el.dataset.hHid = el.hidden ? '1' : ''; el.hidden = true; } else if (el.dataset.hHid !== '1') el.hidden = false; } });
    if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  function fitCanvas() {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    const side = document.body.classList.contains('sideways');
    const pw = Math.round((side ? r.height : r.width) * d), ph = Math.round((side ? r.width : r.height) * d);
    if (pw > 0 && (cv.width !== pw || cv.height !== ph)) { cv.width = pw; cv.height = ph; }
  }
  function toLogical(e) {
    const { W, H } = dims(), r = cv.getBoundingClientRect();
    if (document.body.classList.contains('sideways')) return { x: (e.clientY - r.top) / r.height * W, y: (r.right - e.clientX) / r.width * H };
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function say(i) {
    const h = host(); if (i == null || !h) return 1.5;
    const G = h.G; G.q = []; G.said[i] = false;
    try { h.playLine(i); } catch (_) {}
    const d = (h.AS.vodur && h.AS.vodur[i]) || 3;
    cap = { t: h.AS.lines[i], until: performance.now() / 1000 + d + .5 };
    return d;
  }
  function chirp() { if (muted()) return; try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); const t = AC.currentTime;
    for (let k = 0; k < 3; k++) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; const t0 = t + k * .11; o.frequency.setValueAtTime(rr(1300, 1700), t0); o.frequency.exponentialRampToValueAtTime(rr(2000, 2600), t0 + .07);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.12, t0 + .015); g.gain.exponentialRampToValueAtTime(.001, t0 + .09); o.connect(g).connect(AC.destination); o.start(t0); o.stop(t0 + .1); } } catch (_) {} }
  function crack() { if (muted()) return; try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); const t = AC.currentTime, n = AC.createBufferSource(), b = AC.createBuffer(1, 2200, AC.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 260); n.buffer = b; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rr(1800, 3200); f.Q.value = 1.2;
    const g = AC.createGain(); g.gain.value = .9; n.connect(f).connect(g).connect(AC.destination); n.start(t); } catch (_) {} }

  // ---------- inicio ----------
  const Huevos = {};
  // las fotos se cargan desde el principio y el nido solo aparece cuando ya están listas (nunca huevos de repuesto)
  const fotos = () => { const c = cfg(); return [c.fondo, c.fondoVacio, c.cria, c.huevo, ...(c.cortes || []).map(k => k[0])].filter(Boolean).map(img); };
  Huevos.precargar = () => { fotos().forEach(i => { try { i.decode && i.decode().catch(() => {}); } catch (_) {} }); };
  if (document.readyState === 'complete') setTimeout(Huevos.precargar, 0); else addEventListener('load', Huevos.precargar);
  Huevos.start = function (ev) {
    const h = host(); if (!h) return; h.G.mode = 'etapa';
    const t0 = performance.now(), listo = () => fotos().every(i => i.complete && i.naturalWidth);
    const ver = () => { const c = cfg(), f = c.fondo && img(c.fondo), t = performance.now() - t0;
      if (!listo() && (t < 6000 || (f && !f.naturalWidth && t < 20000))) return setTimeout(ver, 60);
      const go = () => empezar(ev); if (f && f.decode) f.decode().then(go, go); else go(); };
    ver();
  };
  function empezar(ev) {
    const c = cfg(), h = host(); if (!h) return;
    make();
    const n = c.n || 6;
    S = { ev, t: 0, eggs: [], tipo: c.tipo || 'romper', n, golpes: c.golpes || 4, lim: c.segundos || 15, tEnd: null, over: false, born: 0, parts: [], pops: [],
      cria: c.cria ? img(c.cria) : null, glow: 0, glowT: 0, glowEvery: .95 };
    for (let i = 0; i < n; i++) S.eggs.push({ i, heat: 0, hits: 0, born: false, bt: 0, wob: 0, seed: Math.random() * 100, hue: rr(-8, 8) });
    show(true);
    const d = c.sinIntro ? 1.1 : say(c.voz && c.voz.go);
    setTimeout(() => { if (S) { S.tEnd = performance.now() / 1000 + S.lim; S.tick = -1; S.pops.push({ x: dims().W / 2, y: dims().H * .45, t: 0, txt: '¡YA!' }); tone(660, 990, .15, 'triangle', .1); } }, Math.min(d, 7) * 1000);
  }
  let lastBorn = 0;
  function finish() { const ev = S && S.ev; lastBorn = S ? S.born : lastBorn; S = null; cap = null; show(false); const h = host(); h.G.mode = 'play'; if (ev) ev.resume = h.G.t + .4; }
  function photo() { const c = cfg(); return c.fondo ? img(c.fondo) : null; }
  function cover() { const { W, H } = dims(), f = photo(); if (!f || !f.naturalWidth) return null; const s = Math.max(W / f.naturalWidth, H / f.naturalHeight); return { s, x: (W - f.naturalWidth * s) / 2, y: (H - f.naturalHeight * s) / 2, w: f.naturalWidth * s, h: f.naturalHeight * s }; }
  function lay() {   // posición de los huevos dentro del nido
    const cvr = cover(), c = cfg();
    if (cvr && c.huevosPos) { const pos = c.huevosPos.map(([x, y, rx, ry]) => ({ x: cvr.x + x * cvr.w, y: cvr.y + y * cvr.h + ry * cvr.h * .6, cx: cvr.x + x * cvr.w, cy: cvr.y + y * cvr.h, rx: rx * cvr.w, ry: ry * cvr.h, sx: x, sy: y, srx: rx, sry: ry })); return { er: pos[0].ry * 1.25, photo: 1, cvr, pos }; }
    const { W, H, v } = dims(); const cx = W / 2, cy = v ? H * .6 : H * .63, nw = v ? W * .95 : W * .6, nh = nw * .5;
    const er = v ? W * .085 : W * .042;
    const pos = S.eggs.map((e, i) => { const row = i < Math.ceil(S.n / 2) ? 0 : 1, k = row ? i - Math.ceil(S.n / 2) : i, cnt = row ? S.n - Math.ceil(S.n / 2) : Math.ceil(S.n / 2);
      return { x: cx + (k - (cnt - 1) / 2) * er * 2.6 + (row ? er * 1.1 : -er * .3), y: cy - nh * .12 + row * er * 1.55 }; });
    return { cx, cy, nw, nh, er, pos };
  }
  function tap(p) {
    if (!S || S.over || !S.tEnd) return;
    const L = lay();
    S.eggs.forEach((e, i) => { if (e.born) return; const q = L.pos[i]; if (Math.hypot(p.x - q.x, (p.y - (q.y - L.er * .6)) * .8) > L.er * 1.2) return;
      if (S.tipo === 'frotar') { e.wob = Math.max(e.wob, .15); return; }
      if (S.tipo === 'brillo' && S.glow !== i) { e.wob = .25; tone(260, 200, .08, 'triangle', .04); return; }
      e.hits++; e.wob = .35; crack(); buzz(25);
      for (let k = 0; k < 3; k++) shard(q, L, rr(4, 8), 220);
      const need = S.tipo === 'brillo' ? 2 : S.golpes;
      if (e.hits >= need) { e.born = true; e.bt = 0; S.born++; chirp(); try { host().G.stars++; } catch (_) {}
        for (let k = 0; k < 10; k++) shard(q, L, rr(8, 16), 380);
        S.pops.push({ x: q.x, y: q.y - L.er * 2.2, t: 0 });
        if (S.tipo === 'brillo') nextGlow();
        if (S.born === S.n) end(); }
    });
  }
  // frotar: pasar el dedo por encima del huevo lo calienta; al llegar al máximo, nace la cría
  function rub(p, p0) {
    if (!S || S.tipo !== 'frotar' || S.over || !S.tEnd) return;
    const L = lay(), d = Math.hypot(p.x - p0.x, p.y - p0.y); if (d < 1) return;
    S.eggs.forEach((e, i) => { if (e.born) return; const q = L.pos[i], cx = q.cx != null ? q.cx : q.x, cy = q.cy != null ? q.cy : q.y - L.er * .6, rx = q.rx || L.er, ry = q.ry || L.er;
      if (((p.x - cx) / (rx * 1.25)) ** 2 + ((p.y - cy) / (ry * 1.25)) ** 2 > 1) return;
      const before = Math.floor(e.heat * S.golpes);
      e.heat = Math.min(1, e.heat + d / (rx * 16)); e.wob = Math.max(e.wob, .12 + e.heat * .2);
      const now = performance.now(); if (now - rubSnd > 90) { rubSnd = now; tone(180 + e.heat * 260, 150 + e.heat * 240, .07, 'sine', .035); }
      if (Math.random() < .5) S.parts.push({ x: p.x + rr(-12, 12), y: p.y + rr(-12, 12), vx: rr(-40, 40), vy: rr(-120, -50), t: 0, life: .7, rot: 0, vr: 0, spark: 1, r: rr(3, 7) });
      e.hits = Math.floor(e.heat * S.golpes);
      if (e.hits > before && e.hits < S.golpes) { crack(); buzz(20); }
      if (e.heat >= 1) { e.born = true; e.bt = 0; S.born++; chirp(); crack(); buzz(40, 30, 40); try { host().G.stars++; } catch (_) {}
        for (let k = 0; k < 10; k++) shard(q, L, rr(8, 16), 380);
        S.pops.push({ x: cx, y: cy - ry * 2.2, t: 0 });
        if (S.born === S.n) end(); }
    });
  }
  function shard(q, L, size, sp) { const cx = q.cx != null ? q.cx : q.x, cy = q.cy != null ? q.cy : q.y - L.er * .6, ry = q.ry || L.er;
    const pts = []; const n = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rr(-.3, .3); pts.push([Math.cos(a) * size * rr(.6, 1.1), Math.sin(a) * size * rr(.5, .9)]); }
    S.parts.push({ x: cx + rr(-ry * .4, ry * .4), y: cy - ry * rr(.2, .7), vx: rr(-sp, sp) * .7, vy: rr(-sp * 1.3, -sp * .4), t: 0, life: 4.5, rot: rr(0, 6), vr: rr(-12, 12), pts, floor: cy + ry * rr(.5, 1.3), rest: 0, shell: 1 }); }
  function nextGlow() { const left = S.eggs.filter(e => !e.born).map(e => e.i); if (!left.length) return; let g; do g = left[Math.floor(Math.random() * left.length)]; while (left.length > 1 && g === S.glow); S.glow = g; S.glowT = 0; }
  function end() {
    if (S.over) return; S.over = true; const c = cfg();
    const all = S.born === S.n; tone(all ? 660 : 440, all ? 1320 : 660, .4, 'triangle', .07);
    setTimeout(() => { if (!S) return; const d = say(c.voz && (all ? c.voz.todos : c.voz.algunos));
      setTimeout(() => { if (!S) return; const d2 = c.voz && c.voz.dato != null ? say(c.voz.dato) : 0; setTimeout(finish, (d2 + .6) * 1000); }, (d + .4) * 1000); }, 900);
  }
  function step(dt) {
    S.t += dt;
    S.eggs.forEach(e => { e.wob = Math.max(0, e.wob - dt); if (e.born) e.bt += dt; });
    if (S.tEnd && !S.over) {
      const left = S.tEnd - performance.now() / 1000, sec = Math.ceil(left);
      if (sec !== S.tick && sec >= 0) { S.tick = sec; sec <= 3 ? tone(880, 880, .08, 'square', .06) : tone(660, 660, .04, 'triangle', .04); }
      if (S.tipo === 'brillo') { S.glowT += dt; const every = Math.max(.55, S.glowEvery - S.born * .06); if (S.glowT > every) nextGlow(); }
      if (left <= 0) end();
    }
    S.parts.forEach(p => { p.t += dt; if (p.rest) return; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.spark ? -60 : 1100) * dt; p.rot += p.vr * dt;
      if (p.floor && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -.28; p.vx *= .45; p.vr *= .4; if (Math.abs(p.vy) < 60) p.rest = 1; } });
    S.parts = S.parts.filter(p => p.t < p.life);
    S.pops.forEach(p => { p.t += dt; p.y -= 50 * dt; }); S.pops = S.pops.filter(p => p.t < 1.2);
  }

  // ---------- dibujo ----------
  function draw() {
    const { W, H, v } = dims(), L = lay();
    if (cfg().fondo && !cover()) { ctx.clearRect(0, 0, W, H); return; }
    // fondo cálido de atardecer con la escena del juego difuminada encima
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f6b06a'); g.addColorStop(.45, '#e48a4e'); g.addColorStop(.46, '#9a6a44'); g.addColorStop(1, '#5a3a24');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const cvr = cover(); if (cvr) ctx.drawImage(photo(), cvr.x, cvr.y, cvr.w, cvr.h);
    const far = cvr ? null : farImg(); if (far && far.naturalWidth) { const s = Math.max(W / far.naturalWidth, H * 1.1 / far.naturalHeight), w = far.naturalWidth * s, h = far.naturalHeight * s; ctx.save(); ctx.filter = 'blur(3px) brightness(.85)'; ctx.drawImage(far, (W - w) / 2, H * .62 - h * .62, w, h); ctx.restore();
      const gg = ctx.createLinearGradient(0, H * .5, 0, H); gg.addColorStop(0, 'rgba(90,60,35,0)'); gg.addColorStop(.35, 'rgba(90,60,35,.85)'); gg.addColorStop(1, 'rgba(50,32,18,.95)'); ctx.fillStyle = gg; ctx.fillRect(0, H * .5, W, H * .5); }
    ctx.fillStyle = 'rgba(255,240,200,.12)'; for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.ellipse((i * 211) % W, H * .5 + (i * 97) % (H * .5), 30, 6, 0, 0, 7); ctx.fill(); }
    // nido
    if (!L.photo) drawNest(L);
    // huevos
    if (L.photo && cfg().cortes) drawCortes(L, cvr); else if (L.photo) [...S.eggs].sort((a, b) => L.pos[a.i].cy - L.pos[b.i].cy).forEach(e => drawPhotoEgg(e, L.pos[e.i], L)); else S.eggs.forEach((e, i) => drawEgg(e, L.pos[i], L.er, i));
    // cáscaras
    S.parts.forEach(p => { if (!p.spark) return; const a = clamp(1 - p.t / p.life, 0, 1); ctx.fillStyle = `rgba(255,${190 + Math.round(60 * a)},90,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.6 + a * .6), 0, 7); ctx.fill(); });
    S.parts.forEach(p => { if (p.spark) return; const a = clamp((p.life - p.t) / .8, 0, 1); ctx.globalAlpha = a; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); p.pts.forEach(([x, y], i) => i ? ctx.lineTo(x + 2, y + 3) : ctx.moveTo(x + 2, y + 3)); ctx.fill();
      ctx.fillStyle = '#efe3c8'; ctx.beginPath(); p.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,95,60,.7)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(p.pts[0][0] * .3, p.pts[0][1] * .3, 2, 0, 7); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1; });
    S.pops.forEach(p => { ctx.globalAlpha = 1 - p.t / 1.2; ctx.textAlign = 'center'; if (p.txt) { ctx.font = '900 90px Nunito, Arial'; ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(40,20,5,.85)'; ctx.strokeText(p.txt, p.x, p.y); ctx.fillStyle = '#ffd34a'; ctx.fillText(p.txt, p.x, p.y); } else { ctx.font = '40px sans-serif'; ctx.fillText('🐣', p.x, p.y); } ctx.globalAlpha = 1; });
    hud(W, H, v);
  }
  function drawNest(L) {
    const { cx, cy, nw, nh } = L;
    ctx.save(); ctx.translate(cx, cy + nh * .18);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, nh * .32, nw * .55, nh * .3, 0, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(0, -nh * .1, nw * .05, 0, 0, nw * .55); g.addColorStop(0, '#3a2414'); g.addColorStop(.7, '#6a4526'); g.addColorStop(1, '#8a6034');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, nw * .52, nh * .5, 0, 0, 7); ctx.fill();
    // ramitas
    for (let i = 0; i < 90; i++) { const a = (i * 2.399) % 6.283, rad = .82 + ((i * 37) % 18) / 100; const x = Math.cos(a) * nw * .5 * rad, y = Math.sin(a) * nh * .48 * rad;
      ctx.strokeStyle = i % 3 ? '#a77a45' : '#5e3d1f'; ctx.lineWidth = 3 + (i % 3); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a + 1.7) * nw * .09, y + Math.sin(a + 1.7) * nh * .1); ctx.stroke(); }
    // hojas
    for (let i = 0; i < 10; i++) { const a = i * .63 + .3; ctx.fillStyle = i % 2 ? '#6c7a36' : '#8a8a40'; ctx.beginPath(); ctx.ellipse(Math.cos(a) * nw * .46, Math.sin(a) * nh * .46, nw * .04, nw * .015, a, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  function drawEgg(e, q, r, i) {
    ctx.save(); ctx.translate(q.x, q.y);
    if (e.wob > 0) ctx.rotate(Math.sin(S.t * 60) * .12 * e.wob / .35);
    if (S.tipo === 'frotar' && !e.born && e.heat > 0) { const k = e.heat * (.75 + .25 * Math.sin(S.t * 9)); const gg = ctx.createRadialGradient(0, -r * .55, r * .3, 0, -r * .55, r * 1.9); gg.addColorStop(0, `rgba(255,170,60,${.7 * k})`); gg.addColorStop(1, 'rgba(255,120,20,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, -r * .55, r * 1.9, 0, 7); ctx.fill(); }
    const glow = S.tipo === 'brillo' && S.glow === i && !e.born && S.tEnd && !S.over;
    if (glow) { const k = .6 + .4 * Math.sin(S.t * 14); const gg = ctx.createRadialGradient(0, -r * .4, r * .3, 0, -r * .4, r * 2); gg.addColorStop(0, `rgba(255,240,120,${.9 * k})`); gg.addColorStop(1, 'rgba(255,200,40,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, -r * .4, r * 2, 0, 7); ctx.fill(); }
    const EI = cfg().huevo ? img(cfg().huevo) : null, CI = cfg().cria ? img(cfg().cria) : null;
    if ((!e.born || e.bt < .15) && EI && EI.naturalWidth) { const eh = r * 2.05, ew = eh * EI.naturalWidth / EI.naturalHeight; ctx.drawImage(EI, -ew / 2, -eh * .98, ew, eh); crackLines(e, r); }
    else if (!e.born || e.bt < .15) {
      const eg = ctx.createRadialGradient(-r * .3, -r * .9, r * .1, 0, -r * .5, r * 1.3); eg.addColorStop(0, '#fffaf0'); eg.addColorStop(.6, '#e9dcc0'); eg.addColorStop(1, '#a8916a');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.ellipse(0, -r * .55, r * .78, r, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(120,80,40,.35)'; for (let k = 0; k < 9; k++) { const a = e.seed + k * 2.1; ctx.beginPath(); ctx.arc(Math.cos(a) * r * .5, -r * .55 + Math.sin(a * 1.3) * r * .7, r * (.04 + (k % 3) * .02), 0, 7); ctx.fill(); }
      // grietas según los golpes
      const need = S.tipo === 'brillo' ? 2 : S.golpes, st = e.hits / need;
      if (st > 0) { ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
        const segs = Math.ceil(st * 7); ctx.beginPath(); let x = -r * .55, y = -r * .6; ctx.moveTo(x, y);
        for (let k = 0; k < segs; k++) { x += r * .16; y += (k % 2 ? -1 : 1) * r * .14 * (1 + (e.seed * (k + 1)) % .5); ctx.lineTo(x, y); }
        if (st > .5) { ctx.moveTo(-r * .1, -r * .55); ctx.lineTo(r * .05, -r * .25); ctx.lineTo(-r * .08, -r * .05); }
        ctx.stroke(); }
    }
    if (e.born && CI && CI.naturalWidth) { const k = clamp(e.bt / .45, 0, 1), bh = r * 2.6 * (.85 + .15 * k), bw = bh * CI.naturalWidth / CI.naturalHeight, bob = Math.sin(e.bt * 5) * r * .03; ctx.drawImage(CI, -bw * .45, -bh * .98 + bob, bw, bh); }
    else if (e.born) { // la cría sale del huevo
      const k = clamp(e.bt / .5, 0, 1), bob = Math.sin(e.bt * 6) * r * .05;
      ctx.fillStyle = '#e9dcc0'; ctx.beginPath(); ctx.moveTo(-r * .78, -r * .45); for (let j = 0; j <= 8; j++) ctx.lineTo(-r * .78 + j * r * .195, -r * .45 + (j % 2 ? -r * .18 : 0)); ctx.lineTo(r * .78, -r * .3); ctx.ellipse(0, -r * .4, r * .78, r * .6, 0, 0, Math.PI); ctx.fill();
      const im = S.cria && S.cria.naturalWidth ? S.cria : (window.__game && null);
      const baby = babyImg();
      if (baby && baby.naturalWidth) { const bw = r * 3.2, bh = bw * baby.naturalHeight / baby.naturalWidth; ctx.drawImage(baby, -bw * .5, -r * .5 - bh * k + bob - bh * .05, bw, bh); }
      else { ctx.font = `${r * 1.6}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('🦖', 0, -r * .5 - r * .8 * k); }
      ctx.fillStyle = '#e9dcc0'; ctx.beginPath(); ctx.ellipse(0, -r * .25, r * .8, r * .42, 0, 0, Math.PI); ctx.fill();
    }
    ctx.restore();
  }
  function crackLines(e, r) { const need = S.tipo === 'brillo' ? 2 : S.golpes, st = e.hits / need; if (st <= 0) return;
    ctx.strokeStyle = 'rgba(40,28,16,.9)'; ctx.lineWidth = Math.max(1.5, r * .035); ctx.lineJoin = 'round';
    const segs = Math.ceil(st * 7); ctx.beginPath(); let x = -r * .5, y = -r * 1.05; ctx.moveTo(x, y);
    for (let k = 0; k < segs; k++) { x += r * .15; y += (k % 2 ? -1 : 1) * r * .13; ctx.lineTo(x, y); }
    if (st > .5) { ctx.moveTo(-r * .05, -r * 1.0); ctx.lineTo(r * .08, -r * .7); ctx.lineTo(-r * .06, -r * .45); }
    if (st > .74) { ctx.moveTo(r * .2, -r * 1.1); ctx.lineTo(r * .35, -r * .85); }
    ctx.stroke(); }
  // cada huevo recortado aparte: el nido vacío de fondo, y huevos, cáscaras y crías de atrás hacia adelante
  function drawCortes(L, cvr) {
    const c = cfg(), vac = img(c.fondoVacio), CI = img(c.cria), any = S.eggs.some(e => e.born || e.wob > 0 || e.hits > 0);
    if (any) { S.vacA = Math.min(1, (S.vacA || 0) + .12); ctx.globalAlpha = S.vacA; ctx.drawImage(vac, cvr.x, cvr.y, cvr.w, cvr.h); ctx.globalAlpha = 1; }
    if (!S.zz) S.zz = S.eggs.map(() => { let y = 0; return Array.from({ length: 23 }, (_, j) => { y = y * .35 + rr(-1, 1) * .8; return [j / 22 + (j && j < 22 ? rr(-.014, .014) : 0), y]; }); });
    [...S.eggs].sort((a, b) => L.pos[a.i].cy - L.pos[b.i].cy).forEach(e => {
      const k = c.cortes[e.i], im = img(k[0]), q = L.pos[e.i], x = cvr.x + k[1] * cvr.w, y = cvr.y + k[2] * cvr.h, w = k[3] * cvr.w, h = k[4] * cvr.h, cx = x + w / 2, by = y + h;
      const glow = S.tipo === 'brillo' && S.glow === e.i && !e.born && S.tEnd && !S.over;
      if (!e.born) {
        if (any || glow) { ctx.save(); ctx.translate(cx, by); if (e.wob > 0) ctx.rotate(Math.sin(S.t * 55) * .09 * e.wob / .35); ctx.translate(-cx, -by); ctx.drawImage(im, x, y, w, h);
          if (glow) { const g = .5 + .5 * Math.sin(S.t * 12); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .16 + .28 * g; ctx.drawImage(im, x, y, w, h); ctx.globalAlpha = 1; const gg = ctx.createRadialGradient(cx, y + h / 2, h * .3, cx, y + h / 2, w * .95); gg.addColorStop(0, `rgba(255,205,110,${.35 + .25 * g})`); gg.addColorStop(1, 'rgba(255,170,60,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(cx, y + h / 2, w * .95, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
          if (e.hits > 0) { ctx.lineJoin = 'round'; const z = S.zz[e.i], n = Math.round(6 + 10 * e.hits / (S.tipo === 'brillo' ? 2 : S.golpes)); for (const [col, lw, dy] of [['rgba(255,248,230,.5)', .012, .008], ['rgba(48,32,20,.85)', .009, 0]]) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, w * lw); ctx.beginPath(); for (let j = 0; j < n; j++) { const X = x + w * (.14 + .72 * z[j][0]), Y = y + h * (.42 + .07 * z[j][1] + dy); j ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke(); } }
          ctx.restore(); }
        return; }
      const rim = z => [x + w * z[0], y + h * (.52 + .055 * z[1])], Z = S.zz[e.i];
      // interior del cascarón (pared de atrás, en sombra)
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, y + h * .54, w * .47, h * .13, 0, 0, 7); ctx.fillStyle = 'rgba(70,48,32,.9)'; ctx.fill(); ctx.restore();
      const u = clamp(e.bt / 1, 0, 1), kk = 1 - Math.pow(1 - u, 3), cw = q.rx * (c.criaTam || 1.9) * (.55 + .45 * kk), ch = cw * CI.naturalHeight / CI.naturalWidth;
      const baby = () => { ctx.save(); ctx.translate(cx - w * .02, y + h * .93 + (1 - kk) * ch * .55); ctx.rotate(e.bt < 1 ? Math.sin(e.bt * 20) * .06 * (1 - u) : Math.sin(e.bt * 2.4 + e.seed) * .025); ctx.drawImage(CI, -cw * .5, -ch * .97, cw, ch); ctx.restore(); };
      baby();
      // mitad de abajo de la cáscara real, por delante de la cría
      ctx.save(); ctx.beginPath(); ctx.moveTo(x - 4, by + 4); Z.forEach(z => ctx.lineTo(...rim(z))); ctx.lineTo(x + w + 4, by + 4); ctx.closePath(); ctx.clip(); ctx.drawImage(im, x, y, w, h);
      const sh = ctx.createLinearGradient(0, y + h * .45, 0, y + h * .72); sh.addColorStop(0, 'rgba(60,40,22,.32)'); sh.addColorStop(1, 'rgba(60,40,22,0)'); ctx.fillStyle = sh; ctx.globalCompositeOperation = 'source-atop'; ctx.beginPath(); ctx.ellipse(cx, y + h / 2, w * .49, h * .49, 0, 0, 7); ctx.fill(); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, y + h / 2, w * .495, h * .495, 0, 0, 7); ctx.clip(); ctx.beginPath(); Z.forEach((z, j) => j ? ctx.lineTo(...rim(z)) : ctx.moveTo(...rim(z))); ctx.strokeStyle = 'rgba(248,238,216,.9)'; ctx.lineWidth = Math.max(1.4, w * .013); ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
    });
  }
  function drawPhotoEgg(e, q, L) {
    const f = photo(), CI = cfg().cria ? img(cfg().cria) : null, fw = f.naturalWidth, fh = f.naturalHeight;
    const glow = S.tipo === 'brillo' && S.glow === e.i && !e.born && S.tEnd && !S.over;
    if (glow) { const k = .6 + .4 * Math.sin(S.t * 14); const gg = ctx.createRadialGradient(q.cx, q.cy, q.ry * .4, q.cx, q.cy, q.rx * 1.9); gg.addColorStop(0, `rgba(255,240,130,${.75 * k})`); gg.addColorStop(1, 'rgba(255,200,40,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(q.cx, q.cy, q.rx * 1.9, 0, 7); ctx.fill(); }
    if (S.tipo === 'frotar' && !e.born && e.heat > 0) { const k = e.heat * (.75 + .25 * Math.sin(S.t * 9)); const gg = ctx.createRadialGradient(q.cx, q.cy, q.ry * .3, q.cx, q.cy, q.rx * 1.8); gg.addColorStop(0, `rgba(255,170,60,${.7 * k})`); gg.addColorStop(1, 'rgba(255,120,20,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(q.cx, q.cy, q.rx * 1.8, q.ry * 1.8, 0, 0, 7); ctx.fill(); }
    if (!e.born) {
      if (e.wob > 0) {   // el huevo de la foto se tambalea: lo recortamos y lo giramos un poquito
        const a = Math.sin(S.t * 55) * .1 * e.wob / .35;
        ctx.save(); ctx.translate(q.cx, q.cy + q.ry); ctx.rotate(a); ctx.translate(-q.cx, -(q.cy + q.ry));
        ctx.beginPath(); ctx.ellipse(q.cx, q.cy, q.rx * 1.04, q.ry * 1.06, 0, 0, 7); ctx.clip();
        ctx.drawImage(f, (q.sx - q.srx * 1.1) * fw, (q.sy - q.sry * 1.1) * fh, q.srx * 2.2 * fw, q.sry * 2.2 * fh, q.cx - q.rx * 1.1, q.cy - q.ry * 1.1, q.rx * 2.2, q.ry * 2.2);
        ctx.restore(); }
      const need = S.tipo === 'brillo' ? 2 : S.golpes, st = e.hits / need;
      if (st > 0) { ctx.save(); ctx.translate(q.cx, q.cy); ctx.strokeStyle = 'rgba(45,30,18,.9)'; ctx.lineWidth = Math.max(1.6, q.rx * .03); ctx.lineJoin = 'round';
        const segs = Math.ceil(st * 7); ctx.beginPath(); let x = -q.rx * .6, y = -q.ry * .15; ctx.moveTo(x, y);
        for (let k = 0; k < segs; k++) { x += q.rx * .18; y += (k % 2 ? -1 : 1) * q.ry * .16; ctx.lineTo(x, y); }
        if (st > .5) { ctx.moveTo(-q.rx * .1, -q.ry * .1); ctx.lineTo(q.rx * .05, q.ry * .25); ctx.lineTo(-q.rx * .08, q.ry * .5); }
        if (st > .74) { ctx.moveTo(q.rx * .25, -q.ry * .2); ctx.lineTo(q.rx * .4, -q.ry * .55); ctx.moveTo(-q.rx * .35, -q.ry * .05); ctx.lineTo(-q.rx * .5, -q.ry * .45); }
        ctx.stroke(); ctx.restore(); }
    } else if (CI && CI.naturalWidth) {
      const u = clamp(e.bt / 1.1, 0, 1), k = 1 - Math.pow(1 - u, 3), w = q.rx * 2.9, h = w * CI.naturalHeight / CI.naturalWidth;
      const hop = e.bt > 1.1 ? Math.abs(Math.sin((e.bt - 1.1) * 4)) * q.ry * .12 * Math.max(0, 1 - (e.bt - 1.1) / 3) : 0, wig = e.bt < 1.2 ? Math.sin(e.bt * 24) * .08 * (1 - u) : Math.sin(e.bt * 3) * .03;
      const vac = cfg().fondoVacio ? img(cfg().fondoVacio) : null, cvr2 = cover();
      if (vac && vac.naturalWidth && cvr2) {   // donde estaba el huevo queda el nido vacío
        ctx.save(); ctx.beginPath(); ctx.ellipse(q.cx, q.cy, q.rx * 1.1, q.ry * 1.12, 0, 0, 7); ctx.clip(); ctx.drawImage(vac, cvr2.x, cvr2.y, cvr2.w, cvr2.h); ctx.restore();
      } else { ctx.save(); ctx.filter = 'blur(6px)'; ctx.fillStyle = 'rgba(105,70,40,.85)'; ctx.beginPath(); ctx.ellipse(q.cx, q.cy + q.ry * .2, q.rx * .95, q.ry * .9, 0, 0, 7); ctx.fill(); ctx.restore(); }
      // la cría sube desde dentro del huevo
      if (!(vac && vac.naturalWidth)) {
      ctx.save(); ctx.beginPath(); ctx.rect(q.cx - w, q.cy - h * 2, w * 2, h * 2 + q.ry * 1.05); ctx.clip();
      ctx.translate(q.cx, q.cy + q.ry * 1.05); ctx.rotate(wig); ctx.drawImage(CI, -w * .5, -h + (1 - k) * h * .75 - hop, w, h); ctx.restore(); }
      // la mitad de abajo de la cáscara de la foto tapa a la cría mientras sale
      if (vac && vac.naturalWidth) {   // la mitad de abajo del cascarón queda, con el borde quebrado
        const rimY = q.cy + q.ry * .12, zz = []; for (let j = 0; j <= 14; j++) { const r1 = Math.sin(e.seed * 7.3 + j * 12.9) * .5 + .5; zz.push([q.cx - q.rx * 1.05 + j * q.rx * 2.1 / 14, rimY + (j % 2 ? -q.ry * (.05 + .16 * r1) : q.ry * (.02 + .06 * r1))]); }
        ctx.save(); ctx.beginPath(); ctx.moveTo(q.cx - q.rx * 1.2, q.cy + q.ry * 1.3); ctx.lineTo(q.cx + q.rx * 1.2, q.cy + q.ry * 1.3); zz.slice().reverse().forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.clip();
        ctx.beginPath(); ctx.ellipse(q.cx, q.cy, q.rx * 1.01, q.ry * 1.02, 0, 0, 7); ctx.clip();
        ctx.drawImage(f, (q.sx - q.srx * 1.1) * fw, (q.sy - q.sry * 1.1) * fh, q.srx * 2.2 * fw, q.sry * 2.2 * fh, q.cx - q.rx * 1.1, q.cy - q.ry * 1.1, q.rx * 2.2, q.ry * 2.2);
        const sh = ctx.createLinearGradient(0, rimY - q.ry * .2, 0, rimY + q.ry * .35); sh.addColorStop(0, 'rgba(60,40,20,.55)'); sh.addColorStop(1, 'rgba(60,40,20,0)'); ctx.fillStyle = sh; ctx.fillRect(q.cx - q.rx * 1.2, rimY - q.ry * .3, q.rx * 2.4, q.ry * .7); ctx.restore();
        ctx.save(); ctx.beginPath(); zz.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.strokeStyle = 'rgba(243,232,208,.85)'; ctx.lineWidth = Math.max(1.5, q.rx * .02); ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
        if (CI && CI.naturalWidth) {   // la cría salta fuera del cascarón y se queda delante
          const u = clamp(e.bt / .9, 0, 1), k = 1 - Math.pow(1 - u, 3), w = q.rx * (cfg().criaTam || 2.4) * (.45 + .55 * k), h = w * CI.naturalHeight / CI.naturalWidth;
          const footY = rimY + (q.ry * 1.05 - q.ry * .1) * k - Math.sin(u * Math.PI) * q.ry * .9, hop = e.bt > .9 ? Math.abs(Math.sin((e.bt - .9) * 5)) * q.ry * .1 * Math.max(0, 1 - (e.bt - .9) / 3) : 0;
          ctx.save(); ctx.translate(q.cx + q.rx * .1 * k, footY - hop); ctx.rotate(e.bt < 1 ? Math.sin(e.bt * 20) * .06 * (1 - u) : Math.sin(e.bt * 3) * .02);
          ctx.fillStyle = 'rgba(30,20,10,.3)'; ctx.beginPath(); ctx.ellipse(0, 2 + hop, w * .3, h * .08, 0, 0, 7); ctx.fill();
          ctx.drawImage(CI, -w * .55, -h * .97, w, h); ctx.restore(); }
        return; }
      const sa = clamp(1 - (e.bt - 1.0) / .6, 0, 1);
      if (sa > 0) { ctx.save(); ctx.globalAlpha = sa; ctx.beginPath(); ctx.rect(q.cx - q.rx * 1.2, q.cy + q.ry * .05, q.rx * 2.4, q.ry * 1.3); ctx.clip(); ctx.beginPath(); ctx.ellipse(q.cx, q.cy, q.rx * 1.02, q.ry * 1.04, 0, 0, 7); ctx.clip();
        ctx.drawImage(f, (q.sx - q.srx * 1.1) * fw, (q.sy - q.sry * 1.1) * fh, q.srx * 2.2 * fw, q.sry * 2.2 * fh, q.cx - q.rx * 1.1, q.cy - q.ry * 1.1, q.rx * 2.2, q.ry * 2.2);
        ctx.strokeStyle = 'rgba(50,35,20,.9)'; ctx.lineWidth = 2; ctx.beginPath(); for (let j = 0; j <= 10; j++) { const xx = q.cx - q.rx + j * q.rx * .2, yy = q.cy + q.ry * .08 + (j % 2 ? -q.ry * .12 : q.ry * .02); j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke(); ctx.restore(); }
    }
  }
  let farCache = null;
  function farImg() { if (farCache) return farCache; try { const s = (window.ETAPAS.huevos || {}).fondo || host().AS.far; if (s) { farCache = new Image(); farCache.src = s; } } catch (_) {} return farCache; }
  let babyCache = null;
  function babyImg() { if (S.cria) return S.cria; if (babyCache) return babyCache; try { const s = host().AS.still; if (s) { babyCache = new Image(); babyCache.src = s; } } catch (_) {} return babyCache; }
  function hud(W, H, v) {
    // contador y reloj
    ctx.fillStyle = 'rgba(30,18,8,.55)'; ctx.beginPath(); ctx.roundRect(W / 2 - 150, H * (v ? .2 : .19) - 26, 300, 52, 26); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 28px Nunito, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let t = `🐣 ${S.born} / ${S.n}`; if (S.tEnd && !S.over) t += `   ⏱️ ${Math.max(0, Math.ceil(S.tEnd - performance.now() / 1000))}`;
    ctx.fillText(t, W / 2, H * (v ? .2 : .19));
    if (S.over) { ctx.font = `900 ${v ? 40 : 46}px Nunito, Arial`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(40,20,5,.8)'; const m = S.born === S.n ? '¡Nacieron todas!' : `¡Nacieron ${S.born}!`; ctx.strokeText(m, W / 2, H * .34); ctx.fillStyle = '#ffd34a'; ctx.fillText(m, W / 2, H * .34); }
    if (cap && performance.now() / 1000 < cap.until) {
      ctx.font = `700 ${v ? 28 : 24}px Nunito, Arial`; const words = cap.t.split(' '), lines = [], mw = W * .8; let cur = '';
      for (const w of words) { const n = cur ? cur + ' ' + w : w; if (ctx.measureText(n).width > mw && cur) { lines.push(cur); cur = w; } else cur = n; } if (cur) lines.push(cur);
      const lh = v ? 34 : 30, y0 = H * (v ? .115 : .07);
      lines.forEach((l, i) => { const y = y0 + i * lh; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,10,5,.85)'; ctx.strokeText(l, W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(l, W / 2, y); });
    }
    ctx.textBaseline = 'alphabetic';
  }
  function frame(t) {
    raf = 0; if (!S) { cv && (cv.style.display = 'none'); return; }
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    fitCanvas(); const { W } = dims(), k = cv.width / W; ctx.setTransform(k, 0, 0, k, 0, 0);
    step(dt); if (S) draw();
    raf = requestAnimationFrame(frame);
  }
  window.Huevos = Huevos;
  window.__huevos = { get S() { return S; }, get born() { return S ? S.born : lastBorn; }, tap, lay };
})();
