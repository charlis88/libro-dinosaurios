/* Etapas comunes de los juegos del libro de dinosaurios:
   - huesos: reto veloz de armar el esqueleto en 10 segundos (a mitad del juego)
   - fosil:  limpiar con la brocha el fósil del próximo dinosaurio, adivinarlo y verlo revivir (al final)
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
    make(); cv.style.display = on ? 'block' : 'none';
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
    ctx.font = `800 ${v ? 44 : 40}px "Baloo 2", Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffd98a';
    ctx.fillText(`Huesos: ${S.done} / ${S.pieces.length}`, W / 2, v ? H * .17 : H * .115);
    // clock
    const cx = v ? W * .84 : W * .9, cy = v ? H * .17 : H * .13, R = v ? 58 : 52, left = S.tEnd ? Math.max(0, S.tEnd - performance.now() / 1000) : S.limit, u = left / S.limit, warn = left <= 3 && !S.win;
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
  E.fosil = function (done) {
    const c = cfg().fosil, h = host();
    if (!c) { done(); return; }
    make(); img(c.img); const G = h.G; G.mode = 'etapa'; show(true);
    const sand = document.createElement('canvas'); sand.width = 480; sand.height = 270; const x = sand.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 270); g.addColorStop(0, '#d9b77a'); g.addColorStop(1, '#b8915a'); x.fillStyle = g; x.fillRect(0, 0, 480, 270);
    for (let i = 0; i < 2600; i++) { const l = rr(-30, 30); x.fillStyle = `rgba(${200 + l | 0},${165 + l * .9 | 0},${110 + l * .7 | 0},${rr(.25, .7)})`; x.beginPath(); x.arc(rr(0, 480), rr(0, 270), rr(.6, 2.2), 0, 7); x.fill(); }
    for (let i = 0; i < 40; i++) { const l = rr(-25, 15); x.fillStyle = `rgba(${150 + l | 0},${120 + l | 0},${85 + l | 0},.9)`; x.beginPath(); x.ellipse(rr(0, 480), rr(0, 270), rr(2, 6), rr(1.5, 4), rr(0, 3), 0, 7); x.fill(); }
    for (let i = 0; i < 7; i++) { x.strokeStyle = 'rgba(150,115,70,.35)'; x.lineWidth = rr(1, 2.5); x.beginPath(); const y0 = rr(0, 270); x.moveTo(0, y0); x.bezierCurveTo(160, y0 + rr(-30, 30), 320, y0 + rr(-30, 30), 480, y0 + rr(-20, 20)); x.stroke(); }
    S = { k: 'fosil', done, sand, sx: x, cells: new Uint8Array(24 * 14), clean: 0, opts: null, pick: null, bad: null, parts: [] };
    say(c.voz.intro);
  };
  function fosLay() { const { W, H, v } = dims(); const w = v ? W * .94 : W * .56, h = w * 9 / 16; return { x: (W - w) / 2, y: v ? H * .25 : H * .2, w, h }; }
  function optLay() {
    const { W, H, v } = dims(), b = fosLay();
    if (v) { const bw = W * .8, bh = 110, gap = 24; return S.opts.map((o, i) => ({ ...o, x: W / 2 - bw / 2, y: b.y + b.h + 50 + i * (bh + gap), w: bw, h: bh })); }
    const bw = W * .22, bh = 96, gap = 30; return S.opts.map((o, i) => ({ ...o, x: W / 2 - (bw * 3 + gap * 2) / 2 + i * (bw + gap), y: b.y + b.h + 26, w: bw, h: bh }));
  }
  function brush(p) {
    const b = fosLay(); if (p.x < b.x || p.x > b.x + b.w || p.y < b.y || p.y > b.y + b.h) return;
    S.bx = p.x; S.by = p.y; S.bt = performance.now();
    const u = (p.x - b.x) / b.w * 480, v = (p.y - b.y) / b.h * 270;
    S.sx.globalCompositeOperation = 'destination-out'; S.sx.beginPath(); S.sx.arc(u, v, 30, 0, 7); S.sx.fill(); S.sx.globalCompositeOperation = 'source-over';
    if (!S.snd || performance.now() - S.snd > 110) { S.snd = performance.now(); sfx(rr(140, 210), rr(90, 130), .06, 'sawtooth', .012); }
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const cx = Math.floor(u / 20) + i, cy = Math.floor(v / 20) + j; if (cx >= 0 && cx < 24 && cy >= 0 && cy < 14 && Math.hypot(i, j) <= 2.1 && !S.cells[cy * 24 + cx]) { S.cells[cy * 24 + cx] = 1; S.clean++; } }
    if (Math.random() < .35) S.parts.push({ x: p.x, y: p.y, vx: rr(-140, 140), vy: rr(-200, -60), t: 0, r: rr(3, 7) });
    if (!S.opts && S.clean / 336 > .8) {
      const c = cfg().fosil; S.opts = [c.nombre, ...c.otros].map((n, i) => ({ n, ok: i === 0 })).sort(() => Math.random() - .5);
      sfx(520, 900, .25, 'triangle', .08); say(c.voz.pregunta);
    }
  }
  function fosTap(p) {
    if (!S.opts || S.pick) return; const c = cfg().fosil;
    for (const o of optLay()) if (p.x > o.x && p.x < o.x + o.w && p.y > o.y && p.y < o.y + o.h) {
      if (o.ok) { S.pick = o.n; S.okT = performance.now(); sfx(660, 1320, .3, 'triangle', .08); buzz(40, 40, 80); say(c.voz.correcto); playVideo(); }
      else { S.bad = o.n; S.badT = performance.now(); sfx(300, 180, .25, 'square', .07); buzz(80); say(c.voz.no); }
      return;
    }
  }
  function playVideo() {
    const c = cfg().fosil, v = document.createElement('video');
    v.src = c.video; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.preload = 'auto';
    v.muted = !!host().muted(); v.style.cssText = 'position:absolute;width:2px;height:2px;opacity:0;pointer-events:none;left:0;top:0';
    document.getElementById('stage').appendChild(v); video = v; S.vt = performance.now();
    const end = () => { if (S.vend) return; S.vend = performance.now(); after(2.8, () => { try { v.pause(); v.remove(); } catch (_) {} video = null; const d = S.done; S = null; cap = null; show(false); d(); }); };
    v.addEventListener('ended', end); v.addEventListener('error', end); after(17, end);
    after(1.2, () => { const p = v.play(); if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(end); }); });
  }
  function drawFosil() {
    const { W, H, v } = dims(), c = cfg().fosil;
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6b4c2a'); g.addColorStop(1, '#2e2012'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (video && S.vt && performance.now() - S.vt > 1200) {
      ctx.fillStyle = '#0d0904'; ctx.fillRect(0, 0, W, H);
      const k = Math.min(1, (performance.now() - S.vt - 1200) / 700), vw = video.videoWidth || 16, vh = video.videoHeight || 9, s = (v ? W / vw : Math.max(W / vw, H / vh)) * (.85 + .15 * k), w = vw * s, h = vh * s;
      ctx.globalAlpha = k; if (video.readyState >= 2) ctx.drawImage(video, W / 2 - w / 2, (v ? H * .42 : H / 2) - h / 2, w, h); ctx.globalAlpha = 1;
      if (S.vend) { ctx.globalAlpha = Math.min(1, (performance.now() - S.vend) / 600); banner('¡Próximo: ' + c.nombre + '!', v ? H * .72 : H * .86); ctx.globalAlpha = 1; }
      return;
    }
    const b = fosLay(), im = img(c.img);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(b.x - 14, b.y - 14, b.w + 28, b.h + 28);
    if (im && im.naturalWidth) { ctx.save(); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 16); ctx.clip(); ctx.drawImage(im, b.x, b.y, b.w, b.h); ctx.restore(); }
    ctx.save(); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 16); ctx.clip(); if (S.pick) ctx.globalAlpha = Math.max(0, 1 - (performance.now() - S.okT) / 500); else if (S.opts) ctx.globalAlpha = .25; ctx.drawImage(S.sand, b.x, b.y, b.w, b.h); ctx.restore(); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 8; ctx.beginPath(); ctx.roundRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8, 18); ctx.stroke();
    // progress
    if (!S.opts) { const u = Math.min(1, S.clean / 336 / .8), bw = v ? W * .7 : W * .4, by = b.y - 46; ctx.fillStyle = 'rgba(255,250,240,.9)'; ctx.beginPath(); ctx.roundRect(W / 2 - bw / 2, by, bw, 26, 13); ctx.fill(); ctx.fillStyle = '#e0a33a'; ctx.beginPath(); ctx.roundRect(W / 2 - bw / 2 + 3, by + 3, (bw - 6) * u, 20, 10); ctx.fill();
      ctx.font = `800 ${v ? 28 : 24}px "Baloo 2", Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#1d1a16'; ctx.fillText('🖌️ ¡Limpia el fósil!', W / 2, by + 14); ctx.textBaseline = 'alphabetic'; }
    // brush hint
    const now = performance.now(), act = S.bt && now - S.bt < 400;
    if (!S.opts || act) { const bx = act ? S.bx : b.x + b.w * (.5 + .3 * Math.sin(now / 450)), by = act ? S.by : b.y + b.h * .55; ctx.font = `${v ? 84 : 76}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🖌️', bx + 20, by - 20); ctx.textBaseline = 'alphabetic'; }
    // sand flying
    S.parts = S.parts.filter(p => { p.t += 1 / 60; p.x += p.vx / 60; p.y += p.vy / 60; p.vy += 600 / 60; ctx.globalAlpha = Math.max(0, 1 - p.t / .8); ctx.fillStyle = '#d9b77a'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; return p.t < .8; });
    if (S.opts) {
      if (!S.pick) { ctx.font = `800 ${v ? 34 : 30}px "Baloo 2", Arial`; ctx.textAlign = 'center'; ctx.lineWidth = 7; ctx.strokeStyle = '#1d1a16'; ctx.fillStyle = '#ffe28a'; const t = '¿De qué dinosaurio es?', y = b.y - 22; ctx.strokeText(t, W / 2, y); ctx.fillText(t, W / 2, y); }
      for (const o of optLay()) { const bad = S.bad === o.n && now - S.badT < 500, dx = bad ? Math.sin((now - S.badT) / 20) * 8 : 0, ok = S.pick === o.n;
        ctx.fillStyle = ok ? '#6fd13a' : S.bad === o.n ? '#bdb5a6' : '#fffaf0'; ctx.strokeStyle = '#1d1a16'; ctx.lineWidth = 6; ctx.beginPath(); ctx.roundRect(o.x + dx, o.y, o.w, o.h, o.h / 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1d1a16'; ctx.font = `800 ${v ? 44 : 34}px "Baloo 2", Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.n, o.x + o.w / 2 + dx, o.y + o.h / 2 + 2); ctx.textBaseline = 'alphabetic'; }
    }
  }

  // =========================== shared ===========================
  function down(e) {
    if (!S) return; try { host().audio && host().audio(); } catch (_) {}
    const p = toLogical(e); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    if (S.k === 'fosil') { if (!S.opts) { S.down = true; S.lx = p.x; S.ly = p.y; brush(p); } else fosTap(p); return; }
    if (S.k === 'huesos' && S.pieces && !S.over && !S.win) {
      for (let i = S.pieces.length - 1; i >= 0; i--) { const q = S.pieces[i]; if (q.ok) continue; const pad = 30;
        if (p.x > q.x - pad && p.x < q.x + q.w + pad && p.y > q.y - pad && p.y < q.y + q.h + pad) { S.drag = { q, dx: p.x - q.x, dy: p.y - q.y }; S.pieces.splice(i, 1); S.pieces.push(q); sfx(500, 700, .06, 'triangle', .06); break; } }
    }
  }
  function move(e) {
    if (!S) return; const p = toLogical(e);
    if (S.k === 'fosil' && S.down && !S.opts) { const n = Math.max(1, Math.ceil(Math.hypot(p.x - S.lx, p.y - S.ly) / 18)); for (let i = 1; i <= n; i++) brush({ x: S.lx + (p.x - S.lx) * i / n, y: S.ly + (p.y - S.ly) * i / n }); S.lx = p.x; S.ly = p.y; return; }
    if (S.k === 'huesos' && S.drag) { S.drag.q.x = p.x - S.drag.dx; S.drag.q.y = p.y - S.drag.dy; }
  }
  function up() {
    if (!S) return; if (S.k === 'fosil') { S.down = false; return; }
    if (S.k === 'huesos' && S.drag) { const q = S.drag.q; S.drag = null; const { W, H } = dims();
      if (Math.hypot(q.x - q.tx, q.y - q.ty) < Math.max(70, Math.min(W, H) * .09)) { q.ok = true; q.x = q.tx; q.y = q.ty; S.done++; sfx(700, 1100, .12, 'triangle', .08); buzz(40);
        if (S.done === S.pieces.length && !S.over) { S.win = true; sfx(660, 1320, .35, 'triangle', .08); try { host().G.stars++; } catch (_) {} const d = say(cfg().huesos.voz.ok); after(d + .3, finishHuesos); } } }
  }
  function frame(t) {
    raf = 0; if (!S) { cv && (cv.style.display = 'none'); return; }
    fitCanvas(); const { W } = dims(), k = cv.width / W; ctx.setTransform(k, 0, 0, k, 0, 0);
    if (S.k === 'huesos') { stepHuesos(); if (S) drawHuesos(); } else if (S.k === 'fosil') drawFosil();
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
