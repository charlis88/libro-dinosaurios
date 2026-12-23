/* Etapas comunes de los juegos del libro de dinosaurios:
   - huesos: reto veloz de armar el esqueleto en 10 segundos (a mitad del juego)
   - fosil:  (v2: roca más real, la arena sale de a poco, brocha de verdad, polvo y sonido de cepillado) limpiar con la brocha el fósil del próximo dinosaurio, adivinarlo y verlo revivir (al final)
   Cada juego define window.ETAPAS (configuración) y window.__host (acceso a su voz y estado). */
(() => {
  'use strict';
  const E = {};
  let cv = null, ctx = null, S = null, raf = 0, last = 0, cap = null, video = null;
  const host = () => window.__host;
  const cfg = () => window.ETAPAS || {};
  const IMG = {};
  function img(src) { if (!src) return null; if (!IMG[src]) { const i = new Image(); i.src = src; IMG[src] = i; } return IMG[src]; }
  const rr = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dims = () => ({ W: host().W, H: host().H, v: host().orient === 'v' });

  function make() {
    if (cv) return;
    const stage = document.getElementById('stage');
    cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:none;touch-action:none';
    const ui = document.getElementById('ui');
    if (ui && ui.parentNode === stage) stage.insertBefore(cv, ui); else stage.appendChild(cv);
    ctx = cv.getContext('2d');
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  function show(on) {
    make(); cv.style.opacity = 1; cv.style.display = on ? 'block' : 'none';
    ['ctrl', 'moveWrap'].forEach(id => { const el = document.getElementById(id); if (el) { if (on) { el.dataset.etHid = el.hidden ? '1' : ''; el.hidden = true; } else if (el.dataset.etHid !== '1') el.hidden = false; } });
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
  // ---- voice: the game's own narrator lines ----
  function say(i) {
    const h = host(); if (i == null || !h) return 1.5;
    const G = h.G; G.q = []; G.said[i] = false;
    try { h.playLine(i); } catch (_) {}
    const d = (h.AS.vodur && h.AS.vodur[i]) || 3;
    cap = { t: h.AS.lines[i], until: performance.now() / 1000 + d + .6 };
    G.cap = null; return d;
  }
  const after = (s, fn) => setTimeout(fn, s * 1000);
  function sfx(f0, f1, d, type, vol) { try { host().tone(f0, f1, d, type || 'triangle', vol || .06); } catch (_) {} }
  function buzz(...p) { try { navigator.vibrate && navigator.vibrate(p); } catch (_) {} }

  // =========================== HUESOS ===========================
  E.huesos = function (ev) {
    const c = cfg().huesos, h = host();
    if (!c) { ev.resume = h.G.t + .2; return; }
    make(); const sk = img(c.img);
    const G = h.G; G.mode = 'etapa'; show(true);
    S = { k: 'huesos', ev, t: 0, done: 0, pieces: null, limit: c.segundos || 10, tEnd: null, over: false, win: false, drag: null };
    const go = () => {
      const { W, H, v } = dims(), iw = sk.naturalWidth, ih = sk.naturalHeight;
      const sc = Math.min(W * .88 / iw, H * (v ? .36 : .5) / ih), ox = (W - iw * sc) / 2, oy = v ? H * .22 : H * .16;
      S.lay = { sc, ox, oy };
      if (Array.isArray(c.piezas)) {
        const pcs = c.piezas.map(p => ({ ...p, im: img(p.img) }));
        const slots = v ? [[.22, .66], [.5, .69], [.78, .66], [.22, .84], [.5, .87], [.78, .84]] : [[.1, .8], [.28, .84], [.46, .8], [.64, .84], [.82, .8], [.92, .62]];
        const sc2 = sc * iw / (c.W || iw);
        S.pieces = pcs.sort(() => Math.random() - .5).map((p, i) => ({ k: i, im: p.im, w: p.w * sc2, h: p.h * sc2, tx: ox + p.x * sc2, ty: oy + p.y * sc2, x: Math.max(6, Math.min(W - p.w * sc2 - 6, W * slots[i % 6][0] - p.w * sc2 / 2)), y: Math.min(H - p.h * sc2 - 6, H * slots[i % 6][1] - p.h * sc2 / 2), ok: false }));
      } else {
      const n = c.piezas || 5, cuts = c.cortes || Array.from({ length: n + 1 }, (_, i) => i / n);
      const slots = v ? [[.22, .66], [.5, .69], [.78, .66], [.22, .84], [.5, .87], [.78, .84]] : [[.1, .8], [.28, .84], [.46, .8], [.64, .84], [.82, .8], [.92, .62]];
      const order = [...Array(n).keys()].sort(() => Math.random() - .5);
      S.pieces = order.map((k, i) => {
        const sx = cuts[k] * iw, sw = (cuts[k + 1] - cuts[k]) * iw, w = sw * sc, hh = ih * sc;
        return { k, sx, sw, w, h: hh, tx: ox + sx * sc, ty: oy, x: W * slots[i][0] - w / 2, y: H * slots[i][1] - hh / 2, ok: false };
      });
      }
      const d = say(c.voz.go);
      after(Math.min(d, 6.5), () => { if (S && S.k === 'huesos' && !S.over && !S.win) { S.tEnd = performance.now() / 1000 + S.limit; S.tick = -1; } });
    };
    if (sk.complete && sk.naturalWidth) go(); else { sk.onload = go; sk.onerror = () => finishHuesos(); }
  };
  function finishHuesos() {
    const ev = S && S.ev; S = null; cap = null; show(false);
    const h = host(); h.G.mode = 'play'; if (ev) ev.resume = h.G.t + .4;
  }
  function stepHuesos() {
    if (!S.tEnd || S.over || S.win) return;
    const left = S.tEnd - performance.now() / 1000, sec = Math.ceil(left);
    if (sec !== S.tick && sec >= 0) { S.tick = sec; sec <= 3 ? sfx(880, 880, .08, 'square', .07) : sfx(660, 660, .05, 'triangle', .05); }
    if (left <= 0) { S.over = true; S.drag = null; sfx(300, 150, .4, 'sawtooth', .08); buzz(200); const d = say(cfg().huesos.voz.fail); after(d + .3, finishHuesos); }
  }
  function drawHuesos() {
    const { W, H, v } = dims(), c = cfg().huesos, sk = img(c.img);
    const g = ctx.createRadialGradient(W / 2, H * .4, 50, W / 2, H * .45, Math.max(W, H) * .8); g.addColorStop(0, '#4a3b2a'); g.addColorStop(1, '#140f0a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (!S.pieces) return;
    const L = S.lay, iw = sk.naturalWidth, ih = sk.naturalHeight;
    ctx.globalAlpha = .16; ctx.drawImage(sk, L.ox, L.oy, iw * L.sc, ih * L.sc); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,230,180,.08)'; ctx.beginPath(); ctx.ellipse(W / 2, L.oy + ih * L.sc * .95, iw * L.sc * .5, 40, 0, 0, 7); ctx.fill();
    for (const q of S.pieces) {
      if (!q.ok) { ctx.save(); ctx.shadowColor = 'rgba(255,210,120,.7)'; ctx.shadowBlur = S.drag && S.drag.q === q ? 30 : 14; }
      if (q.im) { if (q.im.naturalWidth) ctx.drawImage(q.im, q.x, q.y, q.w, q.h); } else ctx.drawImage(sk, q.sx, 0, q.sw, ih, q.x, q.y, q.w, q.h); if (!q.ok) ctx.restore();
    }
    ctx.font = `800 ${v ? 44 : 40}px "Baloo 2", Arial`; ctx.textAlign = v ? 'center' : 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffd98a';
    ctx.fillText(`Huesos: ${S.done} / ${S.pieces.length}`, v ? W / 2 : W * .035, v ? H * .17 : H * .115); ctx.textAlign = 'center';
    // clock
    const cx = v ? W * .84 : W * .9, cy = v ? H * .17 : H * .26, R = v ? 58 : 52, left = S.tEnd ? Math.max(0, S.tEnd - performance.now() / 1000) : S.limit, u = left / S.limit, warn = left <= 3 && !S.win;
    const pul = warn ? 1 + .08 * Math.sin(performance.now() / 55) : 1;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(pul, pul); ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#1d1a16'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = warn ? '#e0402a' : '#5cb531'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R - 8, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1d1a16'; ctx.font = `800 ${Math.round(R * .95)}px "Baloo 2", Arial`; ctx.textBaseline = 'middle'; ctx.lineWidth = 6; ctx.strokeStyle = '#fffaf0';
    const t = S.win ? '✓' : String(Math.ceil(left)); ctx.strokeText(t, 0, 4); ctx.fillText(t, 0, 4); ctx.restore(); ctx.textBaseline = 'alphabetic';
    if (S.over) banner('⏰ ¡Se acabó el tiempo!', H * .5);
    if (S.win) banner('🦴 ¡Lo lograste!', H * .5);
  }
  function banner(t, y) { const { v } = dims(); ctx.font = `800 ${v ? 56 : 52}px "Baloo 2", Arial`; ctx.textAlign = 'center'; ctx.lineWidth = 10; ctx.strokeStyle = '#1d1a16'; ctx.fillStyle = '#ffe28a'; ctx.strokeText(t, dims().W / 2, y); ctx.fillText(t, dims().W / 2, y); }

  // =========================== FÓSIL ===========================
  // ---- textura de roca sedimentaria (capas, granos, piedritas, grietas) ----
  function rockTexture(cw, ch, seed) {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d');
    const id = x.createImageData(cw, ch), d = id.data;
    // ruido suave por capas
    const N = (gw, gh) => { const a = new Float32Array((gw + 1) * (gh + 1)); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return (u, v) => { const X = u * gw, Y = v * gh, x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), g = (i, j) => a[Math.min(gh, j) * (gw + 1) + Math.min(gw, i)];
      return (g(x0, y0) * (1 - sx) + g(x0 + 1, y0) * sx) * (1 - sy) + (g(x0, y0 + 1) * (1 - sx) + g(x0 + 1, y0 + 1) * sx) * sy; }; };
    const n1 = N(6, 4), n2 = N(24, 14), n3 = N(80, 46), wav = N(5, 2);
    for (let y = 0; y < ch; y++) for (let xx = 0; xx < cw; xx++) {
      const u = xx / cw, v = y / ch, band = Math.sin((v + wav(u, v) * .18) * 38) * .5 + .5;
      const t = n1(u, v) * .45 + n2(u, v) * .3 + n3(u, v) * .25, g = Math.random();
      let r = 196 + (t - .5) * 70 + band * 18 - 9, gg = 160 + (t - .5) * 62 + band * 14 - 7, b = 112 + (t - .5) * 48 + band * 8;
      r += (g - .5) * 26; gg += (g - .5) * 22; b += (g - .5) * 18;
      const k = (y * cw + xx) * 4; d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = 255; }
    x.putImageData(id, 0, 0);
    for (let i = 0; i < 70; i++) { const px = rr(0, cw), py = rr(0, ch), rx = rr(3, 11), ry = rx * rr(.5, .9), l = rr(-40, 10);
      const gr = x.createRadialGradient(px - rx * .3, py - ry * .4, 1, px, py, rx); gr.addColorStop(0, `rgb(${170 + l},${140 + l},${105 + l})`); gr.addColorStop(1, `rgb(${110 + l},${88 + l},${62 + l})`);
      x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(px + 2, py + 2, rx, ry, 0, 0, 7); x.fill(); x.fillStyle = gr; x.beginPath(); x.ellipse(px, py, rx, ry, rr(0, 3), 0, 7); x.fill(); }
    for (let i = 0; i < 9; i++) { x.strokeStyle = 'rgba(90,65,40,.45)'; x.lineWidth = rr(.8, 1.8); x.beginPath(); let px = rr(0, cw), py = rr(0, ch); x.moveTo(px, py); for (let k = 0; k < 8; k++) { px += rr(-30, 30); py += rr(-20, 20); x.lineTo(px, py); } x.stroke(); }
    return c;
  }
  // ---- sonido de cepillado: ruido filtrado que suena mientras se mueve la brocha ----
  let BAC = null, bG = null, bF = null;
  function brushAudio() { if (BAC) return; try { BAC = new (window.AudioContext || window.webkitAudioContext)(); const n = BAC.sampleRate * 2, b = BAC.createBuffer(1, n, BAC.sampleRate), d = b.getChannelData(0);
      let p = 0; for (let i = 0; i < n; i++) { p = p * .82 + (Math.random() * 2 - 1) * .5; d[i] = p * (.85 + .15 * Math.random()); } const src = BAC.createBufferSource(); src.buffer = b; src.loop = true;
      bF = BAC.createBiquadFilter(); bF.type = 'lowpass'; bF.frequency.value = 2200; bF.Q.value = .3; const hp = BAC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350;
      bG = BAC.createGain(); bG.gain.value = 0; src.connect(hp).connect(bF).connect(bG).connect(BAC.destination); src.start(); } catch (_) {} }
  function brushSound(speed) { if (!BAC || !bG) return; const m = (() => { try { return host().muted(); } catch (_) { return false; } })();
    const t = BAC.currentTime, g = m ? 0 : Math.pow(clamp(speed / 1600, 0, 1), .8) * .32; bG.gain.setTargetAtTime(g, t, .07); bF.frequency.setTargetAtTime(1500 + clamp(speed, 0, 1500) * .9, t, .1); }
  // propio: {img, titulo, buscar:{x,y,r}, voz} = otro fósil dentro del juego donde hay que encontrar algo (sin adivinar el nombre)
  E.fosil = function (done, propio) {
    const c = propio || cfg().fosil, h = host();
    if (!c) { done(); return; }
    make(); img(c.img); const G = h.G; G.mode = 'etapa'; show(true); brushAudio(); if (BAC && BAC.state === 'suspended') BAC.resume();
    const SW = 960, SH = 540, sand = rockTexture(SW, SH), x = sand.getContext('2d');
    const mini = document.createElement('canvas'); mini.width = 96; mini.height = 54;
    S = { k: 'fosil', cfg: c, born: performance.now(), done, sand, sx: x, SW, SH, mini, mx: mini.getContext('2d', { willReadFrequently: true }), clean: 0, opts: null, pick: null, bad: null, parts: [], dust: [], frame: rockTexture(480, 270), spd: 0, ang: 0 };
    say(c.voz.intro);
  };
  function fosLay() { const { W, H, v } = dims(); let w, h; if (v) { w = W * .98; h = w * 9 / 16; } else { h = H * .68; w = Math.min(W * .95, h * 2.2); } return { x: (W - w) / 2, y: v ? H * .22 : H * .145, w, h }; }
  // punto de la foto (0..1) -> pantalla, con el mismo recorte que usa drawFosil
  function fosPt(u, w) { const b = fosLay(), im = img(S.cfg.img), iw = im.naturalWidth || 16, ih = im.naturalHeight || 9, A = b.w / b.h; let sw = iw, sh = iw / A; if (sh > ih) { sh = ih; sw = ih * A; } const ox = (iw - sw) / 2, oy = (ih - sh) * .45; return { x: b.x + (u * iw - ox) / sw * b.w, y: b.y + (w * ih - oy) / sh * b.h, w: iw / sw * b.w }; }
  function optLay() {
    const { W, H, v } = dims(), b = fosLay();
    if (v) { const bw = W * .8, bh = 110, gap = 24; return S.opts.map((o, i) => ({ ...o, x: W / 2 - bw / 2, y: b.y + b.h + 50 + i * (bh + gap), w: bw, h: bh })); }
    const bw = W * .22, bh = 96, gap = 30; return S.opts.map((o, i) => ({ ...o, x: W / 2 - (bw * 3 + gap * 2) / 2 + i * (bw + gap), y: Math.min(b.y + b.h + 26, H - bh - 14), w: bw, h: bh }));
  }
  function brush(p, dx, dy) {
    const b = fosLay(); if (p.x < b.x || p.x > b.x + b.w || p.y < b.y || p.y > b.y + b.h) return;
    const now = performance.now(); S.bx = p.x; S.by = p.y; S.bt = now;
    const u = (p.x - b.x) / b.w * S.SW, v = (p.y - b.y) / b.h * S.SH, R = S.SW * .055;
    const x = S.sx; x.globalCompositeOperation = 'destination-out';
    const g = x.createRadialGradient(u, v, 0, u, v, R); g.addColorStop(0, 'rgba(0,0,0,.16)'); g.addColorStop(.6, 'rgba(0,0,0,.09)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(u, v, R, 0, 7); x.fill();
    // marcas de las cerdas
    for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(0,0,0,.07)'; x.beginPath(); x.ellipse(u + rr(-R, R) * .7, v + rr(-R, R) * .5, R * .5, R * .06, Math.atan2(dy || 0, dx || 1), 0, 7); x.fill(); }
    x.globalCompositeOperation = 'source-over';
    // polvo que se levanta hacia atrás del movimiento y granitos que caen
    const L = Math.hypot(dx || 0, dy || 0) || 1, ux = (dx || 0) / L, uy = (dy || 0) / L;
    if (Math.random() < .55) S.dust.push({ x: p.x + rr(-18, 18), y: p.y + rr(-10, 10), vx: ux * rr(40, 120) + rr(-30, 30), vy: uy * rr(20, 60) - rr(30, 80), t: 0, life: rr(1.1, 1.8), r: rr(14, 30) });
    for (let k = 0; k < 2; k++) if (Math.random() < .7) S.parts.push({ x: p.x + rr(-14, 14), y: p.y + rr(-8, 8), vx: ux * rr(60, 220) + rr(-60, 60), vy: rr(-220, -60), t: 0, r: rr(1.2, 3.2), c: Math.random() < .5 ? '#c9a46a' : '#a7834e' });
    if (!S.chk || now - S.chk > 250) { S.chk = now; S.mx.clearRect(0, 0, 96, 54); S.mx.drawImage(S.sand, 0, 0, 96, 54); const d = S.mx.getImageData(0, 0, 96, 54).data; let c = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 70) c++; S.clean = c / (96 * 54);
      if (!S.opts && S.clean > .78) { const cf = S.cfg; S.opts = cf.buscar ? [] : [cf.nombre, ...cf.otros].map((n, i) => ({ n, ok: i === 0 })).sort(() => Math.random() - .5); brushSound(0);
        // lo que queda de arena se sopla y se va
        S.blow = now; sfx(520, 900, .25, 'triangle', .08); say(cf.voz.pregunta); } }
  }
  function drawBrush(x, y, bend, k) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-.55 + bend * .25); ctx.scale(k, k);
    // sombra
    ctx.save(); ctx.translate(14, 18); ctx.globalAlpha = .25; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.roundRect(-9, -190, 18, 150, 9); ctx.fill(); ctx.fillRect(-20, -45, 40, 45); ctx.restore();
    // cerdas
    for (let i = 0; i < 26; i++) { const u = i / 25 - .5, sx = u * 40, len = 46 + Math.sin(i * 7.3) * 4; ctx.strokeStyle = i % 3 ? '#3b2a1c' : '#5a4230'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(sx, -40); ctx.quadraticCurveTo(sx + bend * 16, -12, sx + bend * 30 + u * 8, 0 + Math.abs(bend) * -4); ctx.stroke(); }
    // virola
    const mg = ctx.createLinearGradient(-22, 0, 22, 0); mg.addColorStop(0, '#7d7f84'); mg.addColorStop(.35, '#e8eaee'); mg.addColorStop(.6, '#b9bcc2'); mg.addColorStop(1, '#6a6c70');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.roundRect(-22, -72, 44, 34, 5); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-22, -60); ctx.lineTo(22, -60); ctx.moveTo(-22, -50); ctx.lineTo(22, -50); ctx.stroke();
    // mango de madera
    const wg = ctx.createLinearGradient(-11, 0, 11, 0); wg.addColorStop(0, '#7a4a22'); wg.addColorStop(.4, '#c88a4a'); wg.addColorStop(1, '#6a3d1a');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.moveTo(-13, -72); ctx.lineTo(-9, -200); ctx.quadraticCurveTo(0, -212, 9, -200); ctx.lineTo(13, -72); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(70,35,10,.4)'; ctx.lineWidth = 1; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-5 + i * 5, -80); ctx.quadraticCurveTo(-3 + i * 5, -140, -4 + i * 4, -195); ctx.stroke(); }
    ctx.restore();
  }
  function fosTap(p) {
    if (!S.opts || S.pick) return; const c = S.cfg;
    if (c.buscar) { if (performance.now() - S.blow < 900) return; const q = fosPt(c.buscar.x, c.buscar.y), R = c.buscar.r * q.w, b = fosLay();
      if (Math.hypot(p.x - q.x, p.y - q.y) < R * 1.15) { S.pick = 'si'; S.okT = performance.now(); sfx(660, 1320, .3, 'triangle', .08); buzz(40, 40, 80); try { host().G.stars++; } catch (_) {} const d = say(c.voz.correcto); after(d + .8, () => { if (S) S.out = performance.now(); }); after(d + 1.6, () => { const f = S && S.done; S = null; cap = null; show(false); f && f(); }); }
      else if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) { S.fails = (S.fails || 0) + 1; S.missP = p; S.missT = performance.now(); sfx(300, 180, .2, 'triangle', .07); if (S.fails % 2 === 1) say(c.voz.no); }
      return; }
    for (const o of optLay()) if (p.x > o.x && p.x < o.x + o.w && p.y > o.y && p.y < o.y + o.h) {
      if (o.ok) { S.pick = o.n; S.okT = performance.now(); sfx(660, 1320, .3, 'triangle', .08); buzz(40, 40, 80); say(c.voz.correcto); playVideo(); }
      else { S.bad = o.n; S.badT = performance.now(); sfx(300, 180, .25, 'square', .07); buzz(80); say(c.voz.no); }
      return;
    }
  }
  function playVideo() {
    const c = S.cfg, v = document.createElement('video');
    v.src = c.video; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.preload = 'auto';
    v.muted = !!host().muted(); v.style.cssText = 'position:absolute;width:2px;height:2px;opacity:0;pointer-events:none;left:0;top:0';
    document.getElementById('stage').appendChild(v); video = v; S.vt = performance.now();
    const end = () => { if (S.vend) return; S.vend = performance.now(); after(2.8, () => { try { v.pause(); v.remove(); } catch (_) {} video = null; const d = S.done; S = null; cap = null; show(false); d(); }); };
    v.addEventListener('ended', end); v.addEventListener('error', end); after(17, end);
    after(1.2, () => { const p = v.play(); if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(end); }); });
  }
  function drawFosil() {
    const { W, H, v } = dims(), c = S.cfg;
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6b4c2a'); g.addColorStop(1, '#2e2012'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (video && S.vt && performance.now() - S.vt > 1200) {
      ctx.fillStyle = '#0d0904'; ctx.fillRect(0, 0, W, H);
      const k = Math.min(1, (performance.now() - S.vt - 1200) / 700), vw = video.videoWidth || 16, vh = video.videoHeight || 9, s = (v ? W / vw : Math.max(W / vw, H / vh)) * (.85 + .15 * k), w = vw * s, h = vh * s;
      ctx.globalAlpha = k; if (video.readyState >= 2) ctx.drawImage(video, W / 2 - w / 2, (v ? H * .42 : H / 2) - h / 2, w, h); ctx.globalAlpha = 1;
      if (S.vend) { ctx.globalAlpha = Math.min(1, (performance.now() - S.vend) / 600); banner('¡Próximo: ' + c.nombre + '!', v ? H * .72 : H * .86); ctx.globalAlpha = 1; }
      return;
    }
    const b = fosLay(), im = img(c.img), now = performance.now();
    // roca alrededor
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.roundRect(b.x - 30, b.y - 26, b.w + 60, b.h + 56, 34); ctx.fill();
    ctx.beginPath(); ctx.roundRect(b.x - 24, b.y - 24, b.w + 48, b.h + 48, 30); ctx.clip(); ctx.filter = 'brightness(.62) contrast(1.1)'; ctx.drawImage(S.frame, b.x - 24, b.y - 24, b.w + 48, b.h + 48); ctx.restore();
    if (im && im.naturalWidth) { ctx.save(); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14); ctx.clip(); if (c.buscar && S.pick) { const q = fosPt(c.buscar.x, c.buscar.y), u = clamp((now - S.okT) / 1500, 0, 1), z = 1 + 1.5 * u * u * (3 - 2 * u); ctx.translate(q.x + (b.x + b.w / 2 - q.x) * (z - 1) / 1.5, q.y + (b.y + b.h / 2 - q.y) * (z - 1) / 1.5); ctx.scale(z, z); ctx.translate(-q.x, -q.y); } { const iw = im.naturalWidth, ih = im.naturalHeight, A = b.w / b.h; let sw = iw, sh = iw / A; if (sh > ih) { sh = ih; sw = ih * A; } ctx.drawImage(im, (iw - sw) / 2, (ih - sh) * .45, sw, sh, b.x, b.y, b.w, b.h); }
      if (c.buscar && S.opts) { const q = fosPt(c.buscar.x, c.buscar.y), R = c.buscar.r * q.w, a = S.pick ? clamp((now - S.okT) / 400, 0, 1) : (S.fails || 0) >= 2 || now - S.blow > 14000 ? .35 + .3 * Math.sin(now / 220) : 0;
        if (a > 0) { ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = S.pick ? 4 : 6; ctx.shadowColor = '#ffb52e'; ctx.shadowBlur = 24; ctx.beginPath(); ctx.ellipse(q.x, q.y, R * 1.05, R * .75, 0, 0, 7); ctx.stroke(); ctx.restore(); }
        if (S.missT && now - S.missT < 600 && !S.pick) { ctx.save(); ctx.globalAlpha = 1 - (now - S.missT) / 600; ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(S.missP.x, S.missP.y, 20 + (now - S.missT) / 12, 0, 7); ctx.stroke(); ctx.restore(); } }
      const ig = ctx.createLinearGradient(0, b.y, 0, b.y + 30); ig.addColorStop(0, 'rgba(0,0,0,.45)'); ig.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = ig; ctx.fillRect(b.x, b.y, b.w, 30); ctx.restore(); }
    // la arena tiene espesor: proyecta sombra sobre el fósil
    let sa = 1; if (S.pick) sa = Math.max(0, 1 - (now - S.okT) / 500); else if (S.blow) sa = Math.max(0, 1 - (now - S.blow) / 900);
    if (S.blow && sa > 0 && Math.random() < .5) S.dust.push({ x: rr(b.x, b.x + b.w), y: rr(b.y, b.y + b.h), vx: rr(60, 200), vy: rr(-80, -20), t: 0, life: 1.2, r: rr(16, 34) });
    if (sa > 0) { ctx.save(); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14); ctx.clip(); ctx.globalAlpha = sa; ctx.shadowColor = 'rgba(30,18,6,.6)'; ctx.shadowBlur = 10; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 4; ctx.drawImage(S.sand, b.x, b.y, b.w, b.h); ctx.restore(); }
    ctx.strokeStyle = 'rgba(60,40,20,.9)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4, 15); ctx.stroke();
    // progreso
    if (!S.opts) { const u = Math.min(1, S.clean / .78), bw = v ? W * .7 : W * .4, by = b.y + b.h + 34; ctx.fillStyle = 'rgba(255,250,240,.9)'; ctx.beginPath(); ctx.roundRect(W / 2 - bw / 2, by, bw, 26, 13); ctx.fill(); ctx.fillStyle = '#e0a33a'; ctx.beginPath(); ctx.roundRect(W / 2 - bw / 2 + 3, by + 3, (bw - 6) * u, 20, 10); ctx.fill();
      ctx.font = `800 ${v ? 28 : 24}px "Baloo 2", Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#1d1a16'; ctx.fillText('🖌️ ¡Limpia el fósil!', W / 2, by + 14); ctx.textBaseline = 'alphabetic'; }
    // polvo (nubecitas suaves) y granitos
    const dt = 1 / 60;
    S.dust = S.dust.filter(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .985; p.vy = p.vy * .985 - 8 * dt; const a = Math.sin(Math.min(1, p.t / p.life) * Math.PI) * .32, r = p.r * (1 + p.t * 1.6);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, `rgba(222,196,150,${a})`); g.addColorStop(1, 'rgba(222,196,150,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); return p.t < p.life; });
    S.parts = S.parts.filter(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; ctx.globalAlpha = Math.max(0, 1 - p.t / .9); ctx.fillStyle = p.c || '#d9b77a'; ctx.fillRect(p.x, p.y, p.r, p.r); ctx.globalAlpha = 1; return p.t < .9; });
    // la brocha (mango de madera, virola de metal y cerdas que se doblan)
    const act = S.bt && now - S.bt < 350; if (!act) brushSound(0);
    if (!S.opts || act) { const bx = act ? S.bx : b.x + b.w * (.5 + .3 * Math.sin(now / 450)), by = act ? S.by : b.y + b.h * .55;
      const target = act ? clamp((S.vx || 0) / 900, -1, 1) * .5 : Math.cos(now / 450) * .35; S.ang += (target - S.ang) * .25;
      drawBrush(bx, by, S.ang, v ? 1.25 : 1); }
    if (S.opts) {
      if (!S.pick && !(c.buscar && !v && cap && performance.now() / 1000 < cap.until)) { ctx.font = `800 ${v ? 34 : 30}px "Baloo 2", Arial`; ctx.textAlign = 'center'; ctx.lineWidth = 7; ctx.strokeStyle = '#1d1a16'; ctx.fillStyle = '#ffe28a'; const t = c.titulo || '¿De qué dinosaurio es?', y = b.y - 22; ctx.strokeText(t, W / 2, y); ctx.fillText(t, W / 2, y); }
      for (const o of optLay()) { const bad = S.bad === o.n && now - S.badT < 500, dx = bad ? Math.sin((now - S.badT) / 20) * 8 : 0, ok = S.pick === o.n;
        ctx.fillStyle = ok ? '#6fd13a' : S.bad === o.n ? '#bdb5a6' : '#fffaf0'; ctx.strokeStyle = '#1d1a16'; ctx.lineWidth = 6; ctx.beginPath(); ctx.roundRect(o.x + dx, o.y, o.w, o.h, o.h / 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1d1a16'; ctx.font = `800 ${v ? 44 : 34}px "Baloo 2", Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.n, o.x + o.w / 2 + dx, o.y + o.h / 2 + 2); ctx.textBaseline = 'alphabetic'; }
    }
  }

  // =========================== shared ===========================
  function down(e) {
    if (!S) return; try { host().audio && host().audio(); } catch (_) {}
    const p = toLogical(e); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    if (S.k === 'fosil') { if (!S.opts) { brushAudio(); if (BAC && BAC.state === 'suspended') BAC.resume(); S.down = true; S.lx = p.x; S.ly = p.y; S.lt = performance.now(); brush(p, 0, 0); } else fosTap(p); return; }
    if (S.k === 'huesos' && S.pieces && !S.over && !S.win) {
      for (let i = S.pieces.length - 1; i >= 0; i--) { const q = S.pieces[i]; if (q.ok) continue; const pad = 30;
        if (p.x > q.x - pad && p.x < q.x + q.w + pad && p.y > q.y - pad && p.y < q.y + q.h + pad) { S.drag = { q, dx: p.x - q.x, dy: p.y - q.y }; S.pieces.splice(i, 1); S.pieces.push(q); sfx(500, 700, .06, 'triangle', .06); break; } }
    }
  }
  function move(e) {
    if (!S) return; const p = toLogical(e);
    if (S.k === 'fosil' && S.down && !S.opts) { const now = performance.now(), dtm = Math.max(8, now - (S.lt || now - 16)) / 1000, dx = p.x - S.lx, dy = p.y - S.ly, sp = Math.hypot(dx, dy) / dtm; S.lt = now; S.vx = dx / dtm; brushSound(sp);
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 12)); for (let i = 1; i <= n; i++) brush({ x: S.lx + dx * i / n, y: S.ly + dy * i / n }, dx, dy); S.lx = p.x; S.ly = p.y; return; }
    if (S.k === 'huesos' && S.drag) { S.drag.q.x = p.x - S.drag.dx; S.drag.q.y = p.y - S.drag.dy; }
  }
  function up() {
    if (!S) return; if (S.k === 'fosil') { S.down = false; brushSound(0); return; }
    if (S.k === 'huesos' && S.drag) { const q = S.drag.q; S.drag = null; const { W, H } = dims();
      if (Math.hypot(q.x - q.tx, q.y - q.ty) < Math.max(70, Math.min(W, H) * .09)) { q.ok = true; q.x = q.tx; q.y = q.ty; S.done++; sfx(700, 1100, .12, 'triangle', .08); buzz(40);
        if (S.done === S.pieces.length && !S.over) { S.win = true; sfx(660, 1320, .35, 'triangle', .08); try { host().G.stars++; } catch (_) {} const d = say(cfg().huesos.voz.ok); after(d + .3, finishHuesos); } } }
  }
  function frame(t) {
    raf = 0; if (!S) { cv && (cv.style.display = 'none'); return; }
    fitCanvas(); const { W } = dims(), k = cv.width / W; ctx.setTransform(k, 0, 0, k, 0, 0);
    if (S.k === 'huesos') { stepHuesos(); if (S) drawHuesos(); } else if (S.k === 'fosil') { drawFosil(); if (S && S.cfg.buscar) { const n = performance.now(), a = Math.max(1 - (n - S.born) / 700, S.out ? (n - S.out) / 700 : 0); cv.style.opacity = clamp(1 - a, 0, 1); } }
    if (cap && performance.now() / 1000 < cap.until && S) drawCap();
    raf = requestAnimationFrame(frame);
  }
  function drawCap() {
    const { W, H, v } = dims(); ctx.font = `700 ${v ? 30 : 26}px Nunito, Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const words = cap.t.split(' '), lines = [], mw = W * .8; let cur = '';
    for (const w of words) { const n = cur ? cur + ' ' + w : w; if (ctx.measureText(n).width > mw && cur) { lines.push(cur); cur = w; } else cur = n; } if (cur) lines.push(cur);
    const lh = v ? 38 : 32, y0 = v ? H * .095 : H * .1;
    lines.forEach((l, i) => { const y = y0 + i * lh; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,15,10,.85)'; ctx.strokeText(l, W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(l, W / 2, y); });
    ctx.textBaseline = 'alphabetic';
  }
  window.Etapas = E;
  // Prueba directa: ?huesos=1 salta al juego de los huesos al tocar Jugar
  if (/[?&]huesos=1/.test(location.search)) {
    document.addEventListener('click', function go(e) {
      if (!e.target.closest || !e.target.closest('#play')) return;
      document.removeEventListener('click', go, true);
      setTimeout(() => { const h = window.__host; if (h && h.G) h.G.walk = false; E.huesos({}); }, 700);
    }, true);
  }
})();
