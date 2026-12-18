/* Etapa "volcán" (corta, casi al final): el volcán despierta y el niño toca muy rápido para que el dinosaurio corra.
   El fondo es un video real (IA) de lava y erupción; el dinosaurio corre con su propia carrera.
   window.ETAPAS.volcan = {video:'etapas/volcan.mp4', fondo:'etapas/volcan.jpg',
     corre:{ruta:'etapas/corre/', n:31, fps:24, steps:[1,18], pie:304, v:1},
     segundos:13, voz:{go:I, lento:I, ok:I}}
   Volcan.start(ev) — al terminar pone ev.resume. */
(() => {
  'use strict';
  const host = () => window.__host;
  const cfg = () => (window.ETAPAS || {}).volcan || {};
  let cv = null, ctx = null, S = null, raf = 0, last = 0, cap = null, AC = null, rumble = null, vid = null;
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
    cv.addEventListener('pointerdown', e => { e.preventDefault(); try { host().audio(); } catch (_) {} tapRun(); });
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

  // ---------- sonido: retumbo del volcán ----------
  function noiseBuf(sec) { const b = AC.createBuffer(1, AC.sampleRate * sec, AC.sampleRate), d = b.getChannelData(0); let p = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; p = .97 * p + .03 * w; d[i] = p * 4 + w * .12; } return b; }
  function audioOn() {
    if (muted()) return;
    try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (_) { AC = null; return; }
    const src = AC.createBufferSource(); src.buffer = noiseBuf(3); src.loop = true;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
    const g = AC.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(.6, AC.currentTime, .4);
    src.connect(lp).connect(g).connect(AC.destination); src.start(); rumble = { src, g };
  }
  function audioOff() { if (rumble) { try { rumble.g.gain.setTargetAtTime(0, AC.currentTime, .5); const s = rumble.src; setTimeout(() => { try { s.stop(); } catch (_) {} }, 2000); } catch (_) {} rumble = null; } }
  function boom(v = 1) { if (!AC || muted()) return; const t = AC.currentTime;
    const n = AC.createBufferSource(); n.buffer = noiseBuf(1.8); const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(50, t + 1.6);
    const g = AC.createGain(); g.gain.setValueAtTime(1.3 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.7); n.connect(lp).connect(g).connect(AC.destination); n.start();
    const o = AC.createOscillator(); o.frequency.setValueAtTime(60, t); o.frequency.exponentialRampToValueAtTime(25, t + 1.2); const og = AC.createGain(); og.gain.setValueAtTime(.8 * v, t); og.gain.exponentialRampToValueAtTime(.001, t + 1.3); o.connect(og).connect(AC.destination); o.start(); o.stop(t + 1.4); }

  // ---------- inicio ----------
  const Volcan = {};
  Volcan.start = function (ev) {
    const c = cfg(), h = host(); if (!h) return;
    h.G.mode = 'etapa'; make();
    const frames = [];
    if (c.corre) for (let i = 0; i < c.corre.n; i++) frames.push(img(c.corre.ruta + String(i).padStart(2, '0') + '.webp' + (c.corre.v ? '?v=' + c.corre.v : '')));
    if (c.video) { vid = document.createElement('video'); vid.src = c.video; vid.muted = true; vid.loop = true; vid.playsInline = true; vid.setAttribute('playsinline', ''); vid.preload = 'auto'; vid.play().catch(() => {}); }
    S = { ev, t: 0, frames, bg: c.fondo ? img(c.fondo) : null, spd: 0, taps: [], prog: 0, slow: 0, lastSlow: -9, shake: 1.2, flash: 1, heat: 0,
      phase: 'erupt', dur: c.segundos || 13, ph: 0, parts: [], lastStep: -1 };
    show(true); audioOn(); boom(1.2); buzz(300, 80, 300);
    const d = say(c.voz && c.voz.go); S.runAt = Math.min(d, 6) * .9;
  };
  function finish() {
    const ev = S && S.ev; S = null; cap = null; show(false); audioOff();
    if (vid) { try { vid.pause(); } catch (_) {} vid = null; }
    const h = host(); h.G.mode = 'play'; if (ev) ev.resume = h.G.t + .4;
  }
  function L() { const { W, H, v } = dims(); const fw = v ? W * .9 : W * .46, fh = fw * 405 / 720; return { W, H, v, fw, fh, gy: H * (v ? .84 : .9), hx: W * (v ? .5 : .46) }; }
  function tapRun() { if (!S || S.phase === 'done') return; S.taps = S.taps.filter(t => S.t - t < .7); S.taps.push(S.t); }

  function step(dt) {
    const c = cfg(), m = L(); S.t += dt;
    if (S.phase === 'erupt' && S.t > S.runAt) S.phase = 'run';
    S.shake = Math.max(0, S.shake - dt * .7); S.flash = Math.max(0, S.flash - dt * 1.2);
    S.taps = S.taps.filter(t => S.t - t < .7);
    const want = S.phase === 'done' ? 0 : clamp(S.taps.length / 4, 0, 1);
    S.spd += (want - S.spd) * Math.min(1, dt * (want > S.spd ? 4 : 2.5));
    if (S.phase === 'run') { S.prog += S.spd * dt / (S.dur * .75); S.slow = S.spd < .35 ? S.slow + dt : 0;
      S.heat = clamp(S.heat + (S.spd < .35 ? dt * .35 : -dt * .5), 0, 1);
      if (S.slow > 1.6 && S.t - S.lastSlow > 4.5) { S.lastSlow = S.t; say(c.voz && c.voz.lento); buzz(120, 60, 120); }
      if (S.prog >= 1 || S.t > S.runAt + S.dur * 2.2) { S.phase = 'done'; audioOff(); tone(330, 660, .4, 'triangle', .06);
        const d = say(c.voz && c.voz.ok); setTimeout(finish, (d + .8) * 1000); } }
    const cr = c.corre || {}; S.ph += dt * (cr.fps || 24) * clamp(S.spd / .85, 0, 1.25);
    const fi = Math.floor(S.ph) % (cr.n || 1);
    if (S.spd > .2 && cr.steps && cr.steps.includes(fi) && fi !== S.lastStep) { S.lastStep = fi; tone(75, 38, .2, 'sine', .25); tone(140, 60, .08, 'triangle', .08); S.shake = Math.max(S.shake, .06 + S.spd * .08); dust(m.hx - m.fw * .05, m.gy, 4); }
    if (S.phase !== 'done' && Math.random() < dt * 1.5) S.shake = Math.max(S.shake, .15);
    S.parts.forEach(p => { p.t += dt; p.x += (p.vx - m.W * .6 * S.spd) * dt; p.y += p.vy * dt; p.vy += 600 * dt; });
    S.parts = S.parts.filter(p => p.t < p.life);
  }
  function dust(x, y, n) { for (let i = 0; i < n; i++) S.parts.push({ x: x + rr(-30, 30), y, vx: rr(-60, 40), vy: rr(-140, -40), t: 0, life: rr(.5, .9), r: rr(8, 18) }); }

  function draw() {
    const m = L(), { W, H } = m; ctx.save();
    if (S.shake > 0) ctx.translate(rr(-1, 1) * 12 * S.shake, rr(-1, 1) * 8 * S.shake);
    if (vid && vid.readyState >= 2) { const vw = vid.videoWidth, vh = vid.videoHeight, s = Math.max(W / vw, H / vh) * 1.04;
      if (S.phase !== 'done') { try { vid.playbackRate = clamp(.35 + S.spd * .9, .35, 1.25); } catch (_) {} }
      ctx.drawImage(vid, (W - vw * s) / 2, (H - vh * s) / 2, vw * s, vh * s); }
    else if (S.bg && S.bg.naturalWidth) { const s = H / S.bg.naturalHeight * 1.04, bw = S.bg.naturalWidth * s; ctx.drawImage(S.bg, -(S.t * 30) % (bw - W), -H * .02, bw, S.bg.naturalHeight * s); }
    else { ctx.fillStyle = '#2a0d08'; ctx.fillRect(0, 0, W, H); }
    S.parts.forEach(p => { const a = (1 - p.t / p.life) * .5; ctx.fillStyle = `rgba(60,48,40,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.t), 0, 7); ctx.fill(); });
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(m.hx, m.gy + 4, m.fw * .22, 12, 0, 0, 7); ctx.fill();
    const c = cfg().corre || {}, fr = S.frames;
    if (fr.length) { const f = fr[Math.floor(S.ph) % fr.length]; if (f && f.naturalWidth) {
      ctx.save(); ctx.filter = 'brightness(.92) saturate(1.05)'; const fh = m.fw * f.naturalHeight / f.naturalWidth; ctx.drawImage(f, m.hx - m.fw / 2, m.gy - (c.pie || 304) / f.naturalHeight * fh, m.fw, fh); ctx.restore(); } }
    ctx.restore();
    const k = S.heat * (.7 + .3 * Math.sin(S.t * 8)); if (k > .02) { const g = ctx.createLinearGradient(0, 0, W * .5, 0); g.addColorStop(0, `rgba(255,80,10,${.55 * k})`); g.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W * .5, H); }
    if (S.flash > 0) { ctx.fillStyle = `rgba(255,140,40,${S.flash * .45})`; ctx.fillRect(0, 0, W, H); }
    hud(m);
  }
  function hud(m) {
    const { W, H, v } = m;
    const bw = W * (v ? .8 : .5), bx = (W - bw) / 2, by = H * .2;
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.roundRect(bx - 34, by - 18, bw + 68, 36, 18); ctx.fill();
    const p = clamp(S.prog, 0, 1); ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.roundRect(bx, by - 5, bw * p, 10, 5); ctx.fill();
    ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🌋', bx - 16, by); ctx.fillText('🏞️', bx + bw + 16, by); ctx.fillText('🦖', bx + bw * p, by - 2);
    if (S.phase === 'run') { const r = v ? 74 : 66, x = v ? W / 2 : r + 30, y = H - r - 26, pulse = 1 + .06 * Math.sin(S.t * 18);
      ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse); ctx.fillStyle = 'rgba(255,120,40,.95)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.fillStyle = '#2a1600'; ctx.font = `900 ${v ? 22 : 20}px Nunito, Arial`; ctx.fillText('¡TOCA', 0, -10); ctx.fillText('RÁPIDO!', 0, 14); ctx.restore(); }
    if (cap && performance.now() / 1000 < cap.until) {
      ctx.font = `700 ${v ? 26 : 22}px Nunito, Arial`; const words = cap.t.split(' '), lines = [], mw = W * .8; let cur = '';
      for (const w of words) { const n = cur ? cur + ' ' + w : w; if (ctx.measureText(n).width > mw && cur) { lines.push(cur); cur = w; } else cur = n; } if (cur) lines.push(cur);
      const lh = v ? 32 : 28, y0 = H * .07;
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
  window.__volcan = { get S() { return S; }, tap: tapRun };
})();
