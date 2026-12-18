/* Etapa "volcán": el dinosaurio corre huyendo de la lava y salta rocas.
   Cada juego define window.ETAPAS.volcan:
     {fondo:'etapas/volcan.jpg', corre:{ruta:'etapas/corre/', n:40, fps:30, pie:304}, segundos:26,
      voz:{go:I, hit:I, mid:I, ok:I, salto:I}}
   y llama a Volcan.start(ev) desde su lista de paradas. Al terminar pone ev.resume. */
(() => {
  'use strict';
  const host = () => window.__host;
  const cfg = () => (window.ETAPAS || {}).volcan || {};
  let cv = null, ctx = null, S = null, raf = 0, last = 0, cap = null, AC = null, rumble = null;
  const rr = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dims = () => ({ W: host().W, H: host().H, v: host().orient === 'v' });
  const IMG = {};
  const img = s => { if (!IMG[s]) { const i = new Image(); i.src = s; IMG[s] = i; } return IMG[s]; };
  const buzz = (...p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (_) {} };
  const muted = () => { try { return host().muted(); } catch (_) { return false; } };

  function make() {
    if (cv) return;
    const stage = document.getElementById('stage');
    cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:none;touch-action:none';
    const ui = document.getElementById('ui');
    if (ui && ui.parentNode === stage) stage.insertBefore(cv, ui); else stage.appendChild(cv);
    ctx = cv.getContext('2d');
    cv.addEventListener('pointerdown', e => { e.preventDefault(); try { host().audio(); } catch (_) {} jump(); });
  }
  function show(on) {
    make(); cv.style.display = on ? 'block' : 'none';
    ['ctrl', 'moveWrap', 'runWrap'].forEach(id => { const el = document.getElementById(id); if (el) { if (on) { el.dataset.vHid = el.hidden ? '1' : ''; el.hidden = true; } else if (el.dataset.vHid !== '1') el.hidden = false; } });
    if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  function fitCanvas() {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    const side = document.body.classList.contains('sideways');
    const pw = Math.round((side ? r.height : r.width) * d), ph = Math.round((side ? r.width : r.height) * d);
    if (pw > 0 && (cv.width !== pw || cv.height !== ph)) { cv.width = pw; cv.height = ph; }
  }
  function say(i) {
    const h = host(); if (i == null || !h) return 1.5;
    const G = h.G; G.q = []; G.said[i] = false;
    try { h.playLine(i); } catch (_) {}
    const d = (h.AS.vodur && h.AS.vodur[i]) || 3;
    cap = { t: h.AS.lines[i], until: performance.now() / 1000 + d + .5 };
    return d;
  }

  // ---------- sonido del volcán (hecho con código) ----------
  function noiseBuf(sec) { const b = AC.createBuffer(1, AC.sampleRate * sec, AC.sampleRate), d = b.getChannelData(0); let p = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; p = .97 * p + .03 * w; d[i] = p * 4 + w * .15; } return b; }
  function audioOn() {
    if (muted()) return;
    try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (_) { AC = null; return; }
    const src = AC.createBufferSource(); src.buffer = noiseBuf(3); src.loop = true;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140;
    const g = AC.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(.55, AC.currentTime, .4);
    src.connect(lp).connect(g).connect(AC.destination); src.start(); rumble = { src, g };
  }
  function audioOff() { if (rumble) { try { rumble.g.gain.setTargetAtTime(0, AC.currentTime, .3); const s = rumble.src; setTimeout(() => { try { s.stop(); } catch (_) {} }, 1500); } catch (_) {} rumble = null; } }
  function boom(v = 1) { if (!AC || muted()) return; const t = AC.currentTime;
    const n = AC.createBufferSource(); n.buffer = noiseBuf(1.6); const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(60, t + 1.4);
    const g = AC.createGain(); g.gain.setValueAtTime(1.2 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.5); n.connect(lp).connect(g).connect(AC.destination); n.start();
    const o = AC.createOscillator(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(28, t + 1); const og = AC.createGain(); og.gain.setValueAtTime(.7 * v, t); og.gain.exponentialRampToValueAtTime(.001, t + 1.1); o.connect(og).connect(AC.destination); o.start(); o.stop(t + 1.2); }
  function sizzle() { if (!AC || muted()) return; const t = AC.currentTime; const n = AC.createBufferSource(), b = AC.createBuffer(1, AC.sampleRate * .6, AC.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (AC.sampleRate * .25)); n.buffer = b; const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    const g = AC.createGain(); g.gain.value = .5; n.connect(hp).connect(g).connect(AC.destination); n.start(); }
  function tone(f0, f1, d, type, vol) { try { host().tone(f0, f1, d, type, vol); } catch (_) {} }

  // ---------- inicio ----------
  const Volcan = {};
  Volcan.start = function (ev) {
    const c = cfg(), h = host(); if (!h) return;
    const G = h.G; G.mode = 'etapa'; make();
    const frames = [];
    if (c.corre) for (let i = 0; i < c.corre.n; i++) frames.push(img(c.corre.ruta + String(i).padStart(2, '0') + '.webp' + (c.corre.v ? '?v=' + c.corre.v : '')));
    S = { ev, t: 0, dist: 0, frames, bg: c.fondo ? img(c.fondo) : null, obs: [], bombs: [], parts: [], smoke: [],
      y: 0, vy: 0, air: false, gap: 0, gapT: .34, spawnAt: 3.8, hits: 0, jumps: 0, shake: 1.2, flash: 1,
      phase: 'erupt', dur: c.segundos || 26, said: {}, hill: null, lift: 0, lastHit: -9, star: [] };
    show(true); audioOn(); boom(1.2); buzz(300, 80, 300);
    const d = say(c.voz && c.voz.go);
    S.runAt = Math.min(d, 5) * .55;
  };
  function finish() {
    const ev = S && S.ev; S = null; cap = null; show(false); audioOff();
    const h = host(); h.G.mode = 'play'; if (ev) ev.resume = h.G.t + .4;
  }
  function L() {   // medidas según orientación
    const { W, H, v } = dims();
    const fw = v ? W * .82 : W * .4, fh = fw * 405 / 720;
    return { W, H, v, fw, fh, gy: H * (v ? .86 : .86), hx: W * (v ? .5 : .44), sp: W * (v ? .62 : .5) };
  }
  function jump() {
    if (!S || S.phase !== 'run' || S.air) return;
    const m = L(); S.air = true; S.vy = -Math.sqrt(2 * gravity() * m.fh * .62);
    tone(320, 640, .18, 'triangle', .05); S.jumps++;
  }
  const gravity = () => L().fh * 9.5;

  // ---------- lógica ----------
  function step(dt) {
    const m = L(), c = cfg(); S.t += dt;
    if (S.phase === 'erupt' && S.t > S.runAt) S.phase = 'run';
    const running = S.phase === 'run' || S.phase === 'erupt';
    const base = c.corre && c.corre.speed ? c.corre.speed * (c.corre.fps || 24) * m.fw / 720 : m.sp;
    const sp = S.phase === 'hill' ? base * .55 : S.phase === 'done' ? 0 : base;
    S.dist += sp * dt;
    if (c.corre && c.corre.steps && sp > 0 && !S.air) { const fi = Math.floor(S.t * (S.phase === 'hill' ? .55 : 1) * (c.corre.fps || 24)) % c.corre.n;
      if (c.corre.steps.includes(fi) && fi !== S.lastStep) { S.lastStep = fi; tone(75, 38, .2, 'sine', .24); tone(140, 60, .08, 'triangle', .08); S.shake = Math.max(S.shake, .08); } }
    S.shake = Math.max(0, S.shake - dt * .8); S.flash = Math.max(0, S.flash - dt * 1.5);
    // lava: se acerca poco a poco y se aleja con buenos saltos
    const tg = S.phase === 'erupt' ? .34 : S.gapT;
    S.gap += (tg - S.gap) * Math.min(1, dt * 1.6);
    if (S.phase === 'run') S.gapT = clamp(S.gapT - dt * .006, .08, .4);
    // salto
    if (S.air) { S.vy += gravity() * dt; S.y += S.vy * dt; if (S.y >= 0) { S.y = 0; S.vy = 0; S.air = false; dust(m.hx - m.fw * .05, m.gy, 6); } }
    // bombas volcánicas que caen y se vuelven obstáculos
    if (S.phase === 'run' && S.t > S.spawnAt && S.t < S.dur - 3) {
      S.spawnAt = S.t + rr(1.5, 2.3);
      const big = Math.random() < .35;
      S.bombs.push({ x: m.W * rr(.95, 1.25), y: -m.H * .1, tx: m.W * rr(1.05, 1.2), t: 0, T: 1.1, r: m.fh * (big ? .2 : .15), log: !big && Math.random() < .4 });
    }
    S.bombs.forEach(b => { b.t += dt; b.x -= sp * dt; const k = clamp(b.t / b.T, 0, 1); b.y = -m.H * .1 + (m.gy - b.r * .6 + m.H * .1) * k * k;
      if (Math.random() < .6) S.smoke.push({ x: b.x, y: b.y, r: b.r * rr(.4, .8), t: 0, life: rr(.6, 1.1), fire: 1 });
      if (k >= 1 && !b.land) { b.land = 1; S.obs.push({ x: b.x, r: b.r, log: b.log, rot: rr(0, 6) }); boom(.35); sparks(b.x, m.gy, 14); S.shake = Math.max(S.shake, .25); } });
    S.bombs = S.bombs.filter(b => !b.land);
    // obstáculos y choques
    const footL = m.hx - m.fw * .1, footR = m.hx + m.fw * .2;
    S.obs.forEach(o => { o.x -= sp * dt;
      const ow = o.log ? o.r * 2.6 : o.r * 1.8, oh = o.log ? o.r * .9 : o.r * 1.5;
      if (!o.hit && !o.passed && o.x + ow / 2 > footL && o.x - ow / 2 < footR && -S.y < oh * .8) { o.hit = 1; hit(); }
      if (!o.hit && !o.passed && o.x + ow / 2 < footL) { o.passed = 1; S.gapT = clamp(S.gapT + .035, .08, .4); S.star.push({ x: m.hx, y: m.gy - m.fh * .9, t: 0 }); try { host().G.stars++; } catch (_) {} tone(660, 990, .15, 'triangle', .05);
        if (!S.said.salto && c.voz && c.voz.salto != null && performance.now() / 1000 > (cap ? cap.until : 0)) { S.said.salto = 1; say(c.voz.salto); } } });
    S.obs = S.obs.filter(o => o.x > -m.W * .3);
    if (S.phase === 'run' && S.t > S.dur * .55 && !S.said.mid && c.voz) { S.said.mid = 1; if (performance.now() / 1000 > (cap ? cap.until : 0) - .3) say(c.voz.mid); }
    // la colina del final
    if (S.phase === 'run' && S.t >= S.dur) { S.phase = 'hill'; S.hill = { x: m.W * 1.05 }; }
    if (S.hill) { S.hill.x -= sp * dt; const climb = clamp((m.hx - S.hill.x) / (m.W * .35), 0, 1); S.lift = climb * m.H * .2;
      if (climb >= 1 && S.phase === 'hill') { S.phase = 'done'; S.doneAt = S.t; roar(); audioOff(); const d = say(c.voz && c.voz.ok); setTimeout(finish, (d + .8) * 1000); }
      S.gapT = clamp(S.gapT + dt * .08, 0, .6); }
    // partículas
    S.parts.forEach(p => { p.t += dt; p.x += (p.vx - sp * .3) * dt; p.y += p.vy * dt; p.vy += m.H * 1.2 * dt; });
    S.parts = S.parts.filter(p => p.t < p.life);
    S.smoke.forEach(s => { s.t += dt; s.x -= sp * .25 * dt; s.y -= m.H * .04 * dt; s.r += m.H * .03 * dt; });
    S.smoke = S.smoke.filter(s => s.t < s.life);
    S.star.forEach(s => { s.t += dt; s.y -= 60 * dt; }); S.star = S.star.filter(s => s.t < 1);
    if (running && Math.random() < dt * 3) S.smoke.push({ x: rr(0, lavaX() + 40), y: m.gy - rr(10, m.fh * .5), r: rr(20, 50), t: 0, life: rr(1.2, 2.2) });
  }
  function hit() {
    const c = cfg(), m = L(); S.hits++; S.gapT = clamp(S.gapT - .09, .04, .4); S.shake = .6; S.flash = .5; sizzle(); buzz(120, 60, 120); tone(220, 110, .3, 'sawtooth', .06);
    sparks(m.hx + m.fw * .15, m.gy - 10, 18);
    if (S.t - S.lastHit > 4 && c.voz && c.voz.hit != null) { S.lastHit = S.t; say(c.voz.hit); }
  }
  function roar() { if (!AC || muted()) return; const t = AC.currentTime;
    [110, 82].forEach((f, k) => { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * .6, t + 1.6);
      const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; const g = AC.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .25); g.gain.exponentialRampToValueAtTime(.001, t + 1.8);
      o.connect(lp).connect(g).connect(AC.destination); o.start(t + k * .03); o.stop(t + 1.9); }); }
  function dust(x, y, n) { for (let i = 0; i < n; i++) S.parts.push({ x: x + rr(-20, 20), y, vx: rr(-120, 60), vy: rr(-160, -40), t: 0, life: rr(.4, .8), k: 'dust', r: rr(6, 14) }); }
  function sparks(x, y, n) { for (let i = 0; i < n; i++) { const a = rr(-3, -.1), s = rr(150, 480); S.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: rr(.4, .9), k: 'spark', r: rr(2, 4.5) }); } }
  function lavaX() { const m = L(); return m.hx - m.fw * .5 - S.gap * m.W; }

  // ---------- dibujo ----------
  function draw() {
    const m = L(), { W, H } = m; ctx.save();
    if (S.shake > 0) ctx.translate(rr(-1, 1) * 14 * S.shake, rr(-1, 1) * 10 * S.shake);
    // fondo
    const bg = S.bg;
    if (bg && bg.naturalWidth) { const s = H / bg.naturalHeight * 1.02, bw = bg.naturalWidth * s; let x = -((S.dist * .45) % bw);
      for (; x < W; x += bw) ctx.drawImage(bg, x, -H * .01, bw + 1, bg.naturalHeight * s); }
    else { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a0d08'); g.addColorStop(.6, '#8a2a0e'); g.addColorStop(1, '#1a0d08'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    // tinte rojizo y oscuridad del humo
    ctx.fillStyle = `rgba(255,80,20,${.06 + .05 * Math.sin(S.t * 3)})`; ctx.fillRect(0, 0, W, H);
    // colina final
    if (S.hill) { const x0 = S.hill.x, top = m.gy - H * .2;
      const hg = ctx.createLinearGradient(0, top, 0, H); hg.addColorStop(0, '#5b4a3c'); hg.addColorStop(.25, '#3a2c22'); hg.addColorStop(1, '#140d09');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(x0, m.gy + 6);
      ctx.bezierCurveTo(x0 + W * .18, m.gy + 6, x0 + W * .2, top, x0 + W * .38, top);
      for (let x = x0 + W * .38; x < x0 + W * 3; x += 34) ctx.lineTo(x, top + Math.sin(x * .07) * 5 + Math.sin(x * .023) * 7);
      ctx.lineTo(x0 + W * 3, H); ctx.lineTo(x0, H); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 2; for (let i = 0; i < 14; i++) { const x = x0 + W * .3 + i * W * .17, y = top + 30 + (i * 37 % 80); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 50, y + 12); ctx.stroke(); }
      for (let i = 0; i < 9; i++) { const x = x0 + W * .42 + i * W * .21; fern(x, top + Math.sin(x * .07) * 5 + Math.sin(x * .023) * 7 + 2, 26 + (i * 13 % 20)); } }
    // humo de fondo
    S.smoke.forEach(s => { const a = (1 - s.t / s.life) * (s.fire ? .55 : .35); const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
      if (s.fire) { g.addColorStop(0, `rgba(255,190,80,${a})`); g.addColorStop(.4, `rgba(220,70,20,${a * .7})`); g.addColorStop(1, 'rgba(40,20,15,0)'); }
      else { g.addColorStop(0, `rgba(60,45,40,${a})`); g.addColorStop(1, 'rgba(40,30,28,0)'); }
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); });
    // bombas que caen
    S.bombs.forEach(b => drawRock(b.x, b.y, b.r, b.log, S.t * 4, 1));
    // obstáculos en el suelo
    S.obs.forEach(o => drawRock(o.x, m.gy - (o.log ? o.r * .45 : o.r * .6), o.r, o.log, o.rot, 0));
    // sombra y dinosaurio
    const gy = m.gy - S.lift, hy = gy + S.y;
    ctx.fillStyle = `rgba(0,0,0,${.35 * (1 + S.y / (m.fh * .8))})`; ctx.beginPath(); ctx.ellipse(m.hx, gy + 4, m.fw * .2 * (1 + S.y / (m.fh * 2)), 10, 0, 0, 7); ctx.fill();
    const fr = S.frames; if (fr.length) { const c = cfg().corre, f = S.phase === 'done' ? fr[0] : fr[Math.floor(S.t * (S.phase === 'hill' ? .55 : 1) * (c.fps || 24)) % fr.length];
      if (f && f.naturalWidth) { ctx.save(); ctx.filter = 'brightness(.95) sepia(.15) saturate(1.15)'; ctx.drawImage(f, m.hx - m.fw / 2, hy - (c.pie || 304) / 405 * m.fh, m.fw, m.fh); ctx.restore();
        // luz roja de la lava sobre el dinosaurio
        ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.restore(); } }
    drawLava(m);
    // partículas
    S.parts.forEach(p => { const a = 1 - p.t / p.life; if (p.k === 'spark') { ctx.fillStyle = `rgba(255,${180 + Math.random() * 60 | 0},80,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
      else { ctx.fillStyle = `rgba(70,55,45,${a * .6})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.t), 0, 7); ctx.fill(); } });
    S.star.forEach(s => { ctx.globalAlpha = 1 - s.t; ctx.font = '44px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⭐', s.x, s.y); ctx.globalAlpha = 1; });
    ctx.restore();
    if (S.flash > 0) { ctx.fillStyle = `rgba(255,140,40,${S.flash * .5})`; ctx.fillRect(0, 0, W, H); }
    hud(m);
  }
  function drawRock(x, y, r, log, rot, falling) {
    ctx.save(); ctx.translate(x, y);
    if (falling) { const g = ctx.createRadialGradient(0, 0, r * .2, 0, 0, r * 2.2); g.addColorStop(0, 'rgba(255,170,60,.65)'); g.addColorStop(1, 'rgba(255,60,10,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 2.2, 0, 7); ctx.fill(); }
    ctx.rotate(rot);
    if (log) { ctx.fillStyle = '#2a1a12'; ctx.beginPath(); ctx.roundRect(-r * 1.3, -r * .45, r * 2.6, r * .9, r * .4); ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,30,.9)'; ctx.lineWidth = 3; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * r * .45, -r * .35); ctx.lineTo(i * r * .45 + r * .2, r * .3); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,150,40,.85)'; for (let i = 0; i < 4; i++) { const fx = rr(-r, r), fh = rr(r * .3, r * .8); ctx.beginPath(); ctx.moveTo(fx - 8, -r * .4); ctx.quadraticCurveTo(fx, -r * .4 - fh, fx + 8, -r * .4); ctx.fill(); } }
    else { const rg = ctx.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r * 1.1); rg.addColorStop(0, '#6a5a50'); rg.addColorStop(.55, '#2c211c'); rg.addColorStop(1, '#0e0907');
      ctx.fillStyle = rg; ctx.beginPath(); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, q = r * (.8 + .2 * Math.sin(i * 7.3)); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q * .85); } ctx.closePath(); ctx.fill();
      if (!falling) { const eg = ctx.createRadialGradient(0, r * .7, 0, 0, r * .7, r * 1.3); eg.addColorStop(0, 'rgba(255,120,30,.45)'); eg.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = eg; ctx.fillRect(-r * 1.4, 0, r * 2.8, r * 1.5); }
      ctx.strokeStyle = falling ? 'rgba(255,200,90,.95)' : 'rgba(255,110,30,.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-r * .5, -r * .2); ctx.lineTo(0, r * .1); ctx.lineTo(r * .4, -r * .3); ctx.moveTo(0, r * .1); ctx.lineTo(r * .1, r * .55); ctx.stroke(); }
    ctx.restore();
  }
  function fern(x, y, h) { ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#3f6a2a'; ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * .32; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a) * h * .5, Math.sin(a) * h * .7, Math.cos(a) * h, Math.sin(a) * h * .8 + h * .25); ctx.stroke(); } ctx.restore(); }
  function drawLava(m) {
    const fx = lavaX(), { H } = m, t = S.t;
    if (fx < -40) return;
    // brillo sobre todo lo que está cerca
    const glow = ctx.createLinearGradient(fx - 40, 0, fx + m.W * .35, 0); glow.addColorStop(0, 'rgba(255,110,20,.45)'); glow.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = glow; ctx.fillRect(fx - 40, 0, m.W * .4, H);
    // ola de lava
    ctx.beginPath(); ctx.moveTo(-20, H);
    const top = m.gy - m.fh * .55;
    for (let y = H; y >= top; y -= 8) { const k = (H - y) / (H - top); const w = Math.sin(y * .03 + t * 5) * 10 + Math.sin(y * .011 - t * 3) * 16; ctx.lineTo(fx + w - k * k * 60, y); }
    ctx.quadraticCurveTo(fx - 80, top - m.fh * .25, -20, top - m.fh * .1); ctx.closePath();
    const g = ctx.createLinearGradient(fx - 260, 0, fx + 20, 0); g.addColorStop(0, '#5a0d02'); g.addColorStop(.5, '#c2300a'); g.addColorStop(.85, '#ff7a14'); g.addColorStop(1, '#ffd24a');
    ctx.fillStyle = g; ctx.fill();
    // costra oscura y burbujas
    ctx.save(); ctx.clip();
    for (let i = 0; i < 18; i++) { const x = fx - ((i * 97 + t * 120) % 420), y = top + ((i * 53) % (H - top)); ctx.fillStyle = 'rgba(40,10,5,.35)'; ctx.beginPath(); ctx.ellipse(x, y, 40, 10, .3, 0, 7); ctx.fill(); }
    for (let i = 0; i < 10; i++) { const p = ((t * .7 + i * .37) % 1), x = fx - 30 - (i * 41 % 200), y = H - p * (H - top); ctx.fillStyle = `rgba(255,230,120,${1 - p})`; ctx.beginPath(); ctx.arc(x, y, 4 + 6 * (1 - p), 0, 7); ctx.fill(); }
    ctx.restore();
    if (Math.random() < .5) S.parts.push({ x: fx + rr(-30, 5), y: rr(top, m.gy), vx: rr(-40, 80), vy: rr(-300, -120), t: 0, life: rr(.3, .7), k: 'spark', r: rr(2, 4) });
  }
  function hud(m) {
    const { W, H, v } = m;
    // barra: volcán -> dinosaurio -> colina
    const bw = W * (v ? .8 : .5), bx = (W - bw) / 2, by = v ? H * .2 : H * .2;
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.roundRect(bx - 34, by - 18, bw + 68, 36, 18); ctx.fill();
    const p = clamp(S.t / S.dur, 0, 1); ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.roundRect(bx, by - 5, bw * p, 10, 5); ctx.fill();
    ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🌋', bx - 16, by); ctx.fillText('⛰️', bx + bw + 16, by); ctx.fillText('🦖', bx + bw * p, by - 2);
    if (S.phase === 'run') { const r = v ? 70 : 62, x = W - r - 24, y = H - r - 24; ctx.fillStyle = S.air ? 'rgba(255,200,80,.6)' : 'rgba(255,176,46,.92)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.fillStyle = '#2a1600'; ctx.font = `900 ${v ? 26 : 22}px Nunito, Arial`; ctx.fillText('⬆ SALTAR', x, y); }
    if (cap && performance.now() / 1000 < cap.until) {
      ctx.font = `700 ${v ? 28 : 24}px Nunito, Arial`; const words = cap.t.split(' '), lines = [], mw = W * .8; let cur = '';
      for (const w of words) { const n = cur ? cur + ' ' + w : w; if (ctx.measureText(n).width > mw && cur) { lines.push(cur); cur = w; } else cur = n; } if (cur) lines.push(cur);
      const lh = v ? 34 : 30, y0 = v ? H * .07 : H * .07;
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
  window.Volcan = Volcan;
  window.__volcan = { get S() { return S; }, jump };
})();
