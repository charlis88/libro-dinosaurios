// Armar el esqueleto y darle vida, dentro de cualquier página de realidad aumentada (RA).
// Uso en animal.js, justo después de crear `ra`:
//   import {armar} from '../ra-comun/armar.js';
//   armar(ra, {nombre: 'Compsognathus', shake: 'Sacudir', call: 'Llamado', callSnd: 'call'});
// Necesita en la carpeta: esqueleto.glb (piezas con nombre: craneo, cuello, costillas, brazos, patas, cola) y hueso-<pieza>.webp
import {THREE} from './core.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {extras} from './extras.js?v=1';

const NOMBRES_EN = {craneo: 'Skull', cuello: 'Neck', costillas: 'Ribs', brazos: 'Arms', patas: 'Legs', cola: 'Tail', aletas: 'Flippers', alas: 'Wings', placas: 'Plates', cuernos: 'Horns'};
const NOMBRES = {craneo: 'Cráneo', cuello: 'Cuello', costillas: 'Costillas', brazos: 'Brazos', patas: 'Patas', cola: 'Cola', aletas: 'Aletas', alas: 'Alas', placas: 'Placas', cuernos: 'Cuernos'};
const $ = id => document.getElementById(id);
const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .55*n3(p)+.3*n3(p*2.3)+.15*n3(p*5.1);}`;

export function armar(ra, o = {}) {
  o = Object.assign({v: 1, skel: null, shake: 'Sacudir', call: 'Llamado', callSnd: 'call', dur: 15}, o);
  o.skel = o.skel || 'esqueleto.glb?v=' + o.v;
  try { extras(ra, {en: o.en}) } catch (e) {}
  let skelG = null; const skelReady = new GLTFLoader().loadAsync(o.skel).then(g => { skelG = g }).catch(() => {});
  const realPlaceAll = ra.placeAll.bind(ra);
  const U = {uGrow: {value: 0}, uSkin: {value: 0}};
  let S = null;   // estado del armado

  // ---------- interfaz ----------
  const css = document.createElement('style');
  css.textContent = `#armTop{position:absolute;top:calc(8px + env(safe-area-inset-top));left:0;right:0;text-align:center;pointer-events:none!important;color:#fff;font-weight:800;text-shadow:0 2px 6px #000}
#armTop b{display:block;font-size:20px;color:#ffd98a}#armTop span{display:inline-block;margin-top:4px;background:rgba(0,0,0,.45);border-radius:20px;padding:2px 14px;font-size:17px}
#armHint{font-size:14px;margin-top:6px;transition:opacity 1s}
#armTouch{position:absolute;inset:0;touch-action:none}
#armTray{position:absolute;left:0;right:0;bottom:calc(10px + env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:0 8px}
#armTray .p{width:30vw;max-width:150px;height:80px;border:0;border-radius:16px;background:rgba(40,28,16,.85);box-shadow:0 0 14px rgba(255,200,110,.55) inset,0 3px 10px rgba(0,0,0,.5);color:#ffe7b8;font:800 14px Arial;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:4px}
#armTray .p img{max-width:90%;max-height:48px;object-fit:contain;filter:drop-shadow(0 0 4px rgba(255,210,130,.8))}
#armTray .p.done{opacity:.25}
#armLife{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(16px + env(safe-area-inset-bottom));border:0;border-radius:32px;padding:16px 30px;background:linear-gradient(#ffd34d,#ff9a1f);color:#3a1d00;font:900 22px Arial;box-shadow:0 0 24px rgba(255,190,60,.9),0 4px 14px rgba(0,0,0,.5);animation:armPulse 1.2s infinite}
@keyframes armPulse{50%{transform:translateX(-50%) scale(1.07)}}
#armSkip{position:absolute;right:10px;top:calc(78px + env(safe-area-inset-top));border:0;border-radius:22px;padding:10px 16px;background:linear-gradient(#7ee08a,#2fa84a);color:#08310f;font:900 15px Arial;box-shadow:0 3px 10px rgba(0,0,0,.5)}
.armOff{display:none!important}`;
  document.head.appendChild(css);
  const ui = $('ui');
  ui.insertAdjacentHTML('beforeend', `<div id="armTouch" class="armOff"></div><div id="armTop" class="armOff"><b>🦴 ${o.en ? 'Build the ' + (o.nombre ? o.nombre + ' ' : '') + 'skeleton' : 'Arma el esqueleto' + (o.nombre ? ' del ' + o.nombre : '')}</b><span id="armCount">0 / 6</span><div id="armHint">${o.en ? 'Tap a bone to put it in place' : 'Toca un hueso para ponerlo en su lugar'}</div></div><div id="armTray" class="armOff"></div><button id="armSkip" class="armOff">${o.en ? '🦖 See the dinosaur now' : '🦖 Ver el dinosaurio ya'}</button><button id="armLife" class="armOff">${o.en ? '✨ Bring it back to life' : '✨ Volver a la vida'}</button>`);
  for (const id of ['armTouch', 'armTray', 'armLife', 'armSkip']) $(id).addEventListener('beforexrselect', e => e.preventDefault());
  const show = (id, on) => $(id).classList.toggle('armOff', !on);
  const hideRA = on => { for (const id of ['bar', 'bLang', 'bHelp', 'bSize', 'bZone']) { const e = $(id); if (e) e.style.visibility = on ? 'hidden' : '' } };

  // ---------- sonidos cortos ----------
  let ac; const snd = (f1, f2, d, type = 'triangle', v = .15) => { try { ac = ac || new AudioContext(); const os = ac.createOscillator(), g = ac.createGain(); os.type = type;
    os.frequency.setValueAtTime(f1, ac.currentTime); os.frequency.exponentialRampToValueAtTime(f2, ac.currentTime + d); g.gain.setValueAtTime(v, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); os.connect(g); g.connect(ac.destination); os.start(); os.stop(ac.currentTime + d) } catch (e) {} };

  // ---------- sonido de la transformación (hecho con código, sin archivos) ----------
  function lifeSound() {
    try { ac = ac || new AudioContext(); const A = ac, T0 = A.currentTime, out = A.createGain(); out.gain.value = .9; out.connect(A.destination);
      const noise = (() => { const b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b })();
      // zumbido de energía que sube (todo el tiempo)
      const dr = A.createOscillator(), dr2 = A.createOscillator(), lp = A.createBiquadFilter(), dg = A.createGain(); dr.type = 'sawtooth'; dr2.type = 'sawtooth';
      dr.frequency.setValueAtTime(45, T0); dr.frequency.exponentialRampToValueAtTime(110, T0 + 12.5); dr2.frequency.setValueAtTime(45.7, T0); dr2.frequency.exponentialRampToValueAtTime(111.3, T0 + 12.5);
      lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(120, T0); lp.frequency.exponentialRampToValueAtTime(1400, T0 + 12.5);
      dg.gain.setValueAtTime(.0001, T0); dg.gain.exponentialRampToValueAtTime(.09, T0 + 2); dg.gain.setValueAtTime(.09, T0 + 12.4); dg.gain.exponentialRampToValueAtTime(.0001, T0 + 13.4);
      dr.connect(lp); dr2.connect(lp); lp.connect(dg); dg.connect(out); dr.start(T0); dr2.start(T0); dr.stop(T0 + 13.5); dr2.stop(T0 + 13.5);
      const burst = (t, dur, f, q, v, type = 'bandpass', f2) => { const s = A.createBufferSource(), bp = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; s.playbackRate.value = .6 + Math.random() * .8;
        bp.type = type; bp.Q.value = q; bp.frequency.setValueAtTime(f, t); if (f2) bp.frequency.exponentialRampToValueAtTime(f2, t + dur);
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(.02, dur * .3)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
        s.connect(bp); bp.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + .05) };
      // 0-2 s: huesos que crujen y tiemblan
      for (let i = 0; i < 26; i++) burst(T0 + Math.random() * 1.9, .03 + Math.random() * .05, 1800 + Math.random() * 2500, 8, .25);
      // 2-9.5 s: carne y músculos creciendo: chasquidos húmedos que se aceleran, y estiramientos
      for (let t = 2; t < 9.6; t += .05 + .22 * Math.random() * (1 - (t - 2) / 9)) burst(T0 + t, .08 + Math.random() * .12, 300 + Math.random() * 500, 4, .22 + .1 * Math.random(), 'bandpass', 120 + Math.random() * 200);
      for (let t = 2.4; t < 9.5; t += .7 + Math.random() * .6) { const o2 = A.createOscillator(), g = A.createGain(); o2.type = 'triangle';   // tendones que se estiran
        o2.frequency.setValueAtTime(90 + Math.random() * 60, T0 + t); o2.frequency.exponentialRampToValueAtTime(260 + Math.random() * 200, T0 + t + .35);
        g.gain.setValueAtTime(.0001, T0 + t); g.gain.exponentialRampToValueAtTime(.08, T0 + t + .05); g.gain.exponentialRampToValueAtTime(.0001, T0 + t + .4); o2.connect(g); g.connect(out); o2.start(T0 + t); o2.stop(T0 + t + .45) }
      // corazón que empieza a latir y se acelera (3 - 13 s)
      for (let t = 3; t < 13; ) { const v = Math.min(.55, .12 + (t - 3) * .045);
        for (const [dt, f] of [[0, 62], [.16, 52]]) { const o2 = A.createOscillator(), g = A.createGain(); o2.type = 'sine'; o2.frequency.setValueAtTime(f * 1.6, T0 + t + dt); o2.frequency.exponentialRampToValueAtTime(f, T0 + t + dt + .08);
          g.gain.setValueAtTime(.0001, T0 + t + dt); g.gain.exponentialRampToValueAtTime(v, T0 + t + dt + .01); g.gain.exponentialRampToValueAtTime(.0001, T0 + t + dt + .22); o2.connect(g); g.connect(out); o2.start(T0 + t + dt); o2.stop(T0 + t + dt + .25) }
        t += Math.max(.42, 1.1 - (t - 3) * .07) }
      // 9.8-12.6 s: la piel: brillo mágico
      for (let i = 0; i < 22; i++) { const t = 9.8 + i * .13, o2 = A.createOscillator(), g = A.createGain(); o2.type = 'sine'; o2.frequency.value = [1047, 1319, 1568, 2093, 1760][i % 5] * (1 + (i % 3) * .002);
        g.gain.setValueAtTime(.0001, T0 + t); g.gain.exponentialRampToValueAtTime(.05, T0 + t + .02); g.gain.exponentialRampToValueAtTime(.0001, T0 + t + .6); o2.connect(g); g.connect(out); o2.start(T0 + t); o2.stop(T0 + t + .65) }
      burst(T0 + 9.8, 2.6, 400, .7, .12, 'bandpass', 5000);
      // 12.6 s: golpe final al cobrar vida
      burst(T0 + 12.6, 1, 3000, .6, .35, 'lowpass', 150);
      { const o2 = A.createOscillator(), g = A.createGain(); o2.type = 'sine'; o2.frequency.setValueAtTime(120, T0 + 12.6); o2.frequency.exponentialRampToValueAtTime(35, T0 + 13.4);
        g.gain.setValueAtTime(.0001, T0 + 12.6); g.gain.exponentialRampToValueAtTime(.7, T0 + 12.62); g.gain.exponentialRampToValueAtTime(.0001, T0 + 13.5); o2.connect(g); g.connect(out); o2.start(T0 + 12.6); o2.stop(T0 + 13.6) }
    } catch (e) {}
  }

  // ---------- 1. tocar el piso: aparece el esqueleto fantasma ----------
  ra.placeAll = async p => {
    if (S) return;
    await skelReady; if (!skelG) return realPlaceAll(p);
    if (o.antes) o.antes();
    const camYaw = Math.atan2(ra.camFloorPos().x - p.x, ra.camFloorPos().z - p.z);
    const yaw = camYaw + Math.PI / 2;   // de lado, mirando a la izquierda del niño
    S = {p: p.clone(), yaw, placed: 0, phase: 'armar', t: 0, lift: 0, tilt: 0, scale: 1, pieces: {}, skelMats: [], ghosts: []};
    ra.reticle.visible = false; S.hit = ra.hitSource; ra.hitSource = null; ra.guide(null); ra.msg('');
    const root = SkelUtilsClone(skelG.scene); root.traverse(c => { if (c.isMesh) { c.castShadow = true } });
    const box = new THREE.Box3().setFromObject(root); S.C = (box.max.y - box.min.y) * .5; S.Lc = Math.max(box.max.z - box.min.z, box.max.x - box.min.x);
    const holder = S.holder = new THREE.Group(); holder.rotation.order = 'YXZ'; holder.position.set(p.x, S.C, p.z); holder.rotation.y = yaw; root.position.y = -S.C; holder.add(root); ra.world.add(holder);
    S.root = root;
    const names = []; root.traverse(c => { if (c.parent === root || (c.parent && c.parent.parent === root && !names.includes(c.parent.name))) {} });
    for (const ch of [...root.children]) { const k = ch.name; if (!k) continue; names.push(k);
      const ghost = ch.clone(); ghost.traverse(m => { if (m.isMesh) { m.material = new THREE.MeshBasicMaterial({color: 0xffe2a8, transparent: true, opacity: .14, depthWrite: false}); m.castShadow = false } });
      root.add(ghost); S.ghosts.push(ghost); ch.visible = false;
      S.pieces[k] = {node: ch, home: ch.position.clone(), homeQ: ch.quaternion.clone(), t: -1} }
    S.total = names.length; $('armCount').textContent = '0 / ' + S.total;
    const tr = $('armTray'); tr.innerHTML = '';
    for (const k of names.sort(() => Math.random() - .5)) { const b = document.createElement('button'); b.className = 'p';
      b.innerHTML = `<img src="hueso-${k}.webp?v=${o.v}" onerror="this.remove()"><span>${(o.labels || {})[k] || (o.en ? NOMBRES_EN : NOMBRES)[k] || k}</span>`; b.onclick = () => putPiece(k, b); tr.appendChild(b) }
    hideRA(true); show('armTop', true); show('armTray', true); show('armSkip', true); if ((ra.renderer.xr.isPresenting || ra.eight)) show('armTouch', true);
    snd(400, 800, .15);
  };
  function putPiece(k, b) { const q = S.pieces[k]; if (!q || q.t >= 0) return; b.classList.add('done'); q.t = 0; q.node.visible = true;
    q.from = q.home.clone().add(new THREE.Vector3((Math.random() - .5) * .6, .8, (Math.random() - .5) * .6));
    q.fromQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 2, Math.random() * 2, Math.random() * 2)); snd(500, 900, .15) }
  function landed() { S.placed++; $('armCount').textContent = S.placed + ' / ' + S.total; snd(220, 110, .12, 'square', .12); setTimeout(() => snd(880, 1320, .12), 90); navigator.vibrate && navigator.vibrate(40);
    if (S.placed === S.total) { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => snd(f, f, .25), i * 140)); for (const g of S.ghosts) g.visible = false;
      $('armHint').innerHTML = (o.en ? 'You built it! 🎉<br>' : '¡Lo armaste! 🎉<br>') + ((ra.renderer.xr.isPresenting || ra.eight) ? (o.en ? '☝️ Lift it, turn it, and spread two fingers to see it up close' : '☝️ Súbelo, gíralo y ábrelo con dos dedos para verlo de cerca') : (o.en ? '👀 Turn it with your finger to see it up close' : '👀 Gíralo con el dedo para verlo de cerca'));
      show('armTray', false); show('armSkip', false); setTimeout(() => show('armLife', true), 900) } }
  $('armLife').onclick = () => { show('armLife', false); startLife() };
  // sin armar: el dinosaurio aparece directo en el mismo lugar
  $('armSkip').onclick = () => { if (!S || S.phase !== 'armar') return; snd(500, 900, .15);
    const p = S.p; ra.world.remove(S.holder); ra.hitSource = S.hit;
    for (const id of ['armTop', 'armTray', 'armTouch', 'armLife', 'armSkip']) show(id, false); hideRA(false); S = null; realPlaceAll(p) };

  // ---------- gestos: 1 dedo sube/baja y gira; 2 dedos agrandan e inclinan ----------
  const tp = new Map(); let pinch = 0;
  const T = $('armTouch');
  T.addEventListener('pointerdown', e => { tp.set(e.pointerId, {x: e.clientX, y: e.clientY}); pinch = 0 });
  T.addEventListener('pointermove', e => { const q = tp.get(e.pointerId); if (!q || !S) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
    if (tp.size === 1) { S.holder.rotation.y += dx * .012; S.lift = Math.max(0, Math.min(S.Lc, S.lift - dy * .004 * S.Lc)) }
    else { const pts = [...tp.values()], d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y); if (pinch) S.scale = Math.max(1, Math.min(3, S.scale * d / pinch)); pinch = d; S.tilt = Math.max(-1.4, Math.min(1.4, S.tilt + dy * .004)) }
  });
  const up = e => { tp.delete(e.pointerId); pinch = 0 }; T.addEventListener('pointerup', up); T.addEventListener('pointercancel', up);

  // ---------- órganos (aparecen dentro de las costillas) ----------
  function organs() {
    S.holder.updateMatrixWorld(true); const rib = S.pieces.costillas ? S.pieces.costillas.node : S.root; const b = new THREE.Box3().setFromObject(rib);
    const inv = new THREE.Matrix4().copy(S.root.matrixWorld).invert(); b.applyMatrix4(inv);   // en coordenadas del esqueleto
    const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); const L = Math.max(s.x, s.z), front = 1;   // cabeza hacia +Z
    const g = new THREE.Group(); const R = Math.min(s.y, L) ;
    const mk = (geo, col, em) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: col, roughness: .35, metalness: 0, emissive: em || 0x000000, emissiveIntensity: .3})); m.castShadow = true; g.add(m); return m };
    const heart = mk(new THREE.SphereGeometry(R * .16, 20, 14).scale(1, 1.25, 1), 0x9e0d12, 0x500000); heart.position.set(c.x, c.y - s.y * .12, c.z + front * L * .22);
    const lungL = mk(new THREE.SphereGeometry(R * .2, 20, 14).scale(.7, 1, 1.5), 0xd96a7a); lungL.position.set(c.x - s.x * .18, c.y + s.y * .08, c.z + front * L * .08);
    const lungR = lungL.clone(); lungR.material = lungL.material; lungR.position.x = c.x + s.x * .18; g.add(lungR);
    const stom = mk(new THREE.SphereGeometry(R * .18, 20, 14).scale(.9, .8, 1.3), 0xb8746a); stom.position.set(c.x, c.y - s.y * .15, c.z - front * L * .12);
    const pts = []; for (let i = 0; i < 60; i++) { const a = i * .55; pts.push(new THREE.Vector3(Math.cos(a) * R * .13, -i * R * .004 + Math.sin(a * 1.7) * R * .04, Math.sin(a) * R * .13 - i * R * .006)) }
    const gut = mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, R * .035, 8), 0xd39a86); gut.position.set(c.x, c.y - s.y * .18, c.z - front * L * .25);
    for (const m of g.children) { m.userData.s = m.scale.clone(); m.scale.setScalar(.001) }
    S.root.add(g); S.org = {g, heart, lungs: [lungL, lungR]};
  }

  // ---------- 2. "Volver a la vida": 15 segundos ----------
  function startLife() {
    S.phase = 'vida'; S.t = 0; $('armHint').style.opacity = 1; $('armHint').textContent = o.en ? "✨ It's coming back to life!" : '✨ ¡Está volviendo a la vida!';
    for (const k in S.pieces) S.pieces[k].node.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.emissive = new THREE.Color(0xffb060); S.skelMats.push(m.material) } });
    if (o.organos) organs();
    // el dinosaurio de verdad se crea ahora, quieto, justo donde está el esqueleto
    const play0 = ra.play, msg0 = ra.msg; ra.play = () => {}; ra.msg = () => {};
    ra.hitSource = S.hit; realPlaceAll(S.p); ra.play = play0; ra.msg = msg0; hideRA(true);
    const c = S.c = ra.creatures[0]; if (!c) return; S.posY = c.pos.y || 0; S.restY = S.posY + (c.yOff || 0);
    const cu = c.update.bind(c); S.frozen = true;
    c.update = dt => { if (!S || !S.frozen) return cu(dt);
      S.holder.updateMatrixWorld(true); const m = new THREE.Matrix4().copy(ra.world.matrixWorld).invert().multiply(S.root.matrixWorld);
      m.decompose(c.obj.position, c.obj.quaternion, c.obj.scale); c.mixer.update(dt) };
    c.to(c.o.idle || 'Quieta', 0);
    c.obj.traverse(m => { if (m.isMesh) { m.userData.mat0 = m.material; m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox; m.material = m.material.clone(); flesh(m.material, bb.min.y, bb.max.y) } });
    c.obj.visible = false; lifeSound();
  }
  function flesh(mat, y0, y1) {
    mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, U, {uY0: {value: y0}, uY1: {value: y1}});
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvL=transformed;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;uniform float uGrow,uSkin,uY0,uY1;\n' + NOISE)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float sc=.34/(uY1-uY0);vec3 vM=vL*sc;float hN=clamp((vL.y-uY0)/(uY1-uY0),0.,1.);
          float g=hN*.55+fbm(vM*30.)*.45; if(g>uGrow*1.15)discard;
          float edge=1.-smoothstep(0.,.06,uGrow*1.15-g);
          float sk=fbm(vM*24.+7.)*.7+hN*.3; float skinM=smoothstep(sk-.05,sk+.05,uSkin*1.15);`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float fib=.5+.5*sin(vM.z*380.+vM.y*90.+fbm(vM*40.)*5.);
          float grv=smoothstep(.15,.0,abs(fbm(vM*14.)-.5));
          vec3 musc=mix(vec3(.26,.02,.03),vec3(.62,.08,.07),fib)*(1.-.55*grv);
          musc=mix(musc,vec3(.85,.78,.66),smoothstep(.72,.9,fbm(vM*18.+3.))*.6);
          diffuseColor.rgb=mix(musc,diffuseColor.rgb,skinM);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.3,roughnessFactor,skinM);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance+=vec3(1.,.55,.3)*edge*1.2*(1.-skinM)+vec3(.35,.02,.02)*(1.-skinM)*.35;`) };
    mat.needsUpdate = true;
  }
  const clamp01 = x => Math.max(0, Math.min(1, x)), ease = t => 1 - Math.pow(1 - t, 3);
  function lifeTick(dt) {
    const D = o.dur / 15; S.t += dt; const t = S.t / D;   // t en "segundos de guion" (0-15)
    const glow = t < 1.8 ? (.5 + .5 * Math.sin(t * 22)) * Math.min(1, t * 2) : Math.max(0, 1 - (t - 1.8) * 1.5);
    for (const m of S.skelMats) m.emissiveIntensity = glow * .8;
    S.shake = t < 1.8 ? .01 * S.Lc : 0;
    // órganos 1.5 - 4.5 s, latido y respiración
    if (S.org) { const k = clamp01((t - 1.5) / 3); for (const m of S.org.g.children) { const i = S.org.g.children.indexOf(m); const kk = ease(clamp01(k * 1.6 - i * .15)); m.scale.copy(m.userData.s).multiplyScalar(Math.max(.001, kk)) }
      const beat = 1 + .12 * Math.pow(Math.max(0, Math.sin(S.t * 7.5)), 8); S.org.heart.scale.multiplyScalar(beat);
      for (const l of S.org.lungs) l.scale.multiplyScalar(1 + .06 * Math.sin(S.t * 2.6));
      if (t > 1.6 && t < 10 && Math.floor(S.t * 7.5 / Math.PI) !== S.lastBeat) { S.lastBeat = Math.floor(S.t * 7.5 / Math.PI); if (S.lastBeat % 2 === 0) snd(70, 40, .12, 'sine', .25) }
      if (t > 11.5) S.org.g.visible = false }
    if (t >= 1.8 && S.c && !S.c.obj.visible) S.c.obj.visible = true;
    U.uGrow.value = clamp01((t - 2) / 7.5);       // músculos y tendones 2 - 9.5 s
    U.uSkin.value = clamp01((t - 9.8) / 2.8);     // piel 9.8 - 12.6 s
    const fade = clamp01((t - 7.6) / 1.8); for (const m of S.skelMats) m.opacity = 1 - fade;
    if (fade >= 1) for (const k in S.pieces) S.pieces[k].node.visible = false;
    if (t > 2 && t < 9.8) $('armHint').textContent = o.en ? '💪 Its muscles are growing!' : '💪 ¡Le están creciendo los músculos!'; else if (t >= 9.8 && t < 13) $('armHint').textContent = o.en ? '🦎 Now the skin!' : '🦎 ¡Ahora la piel!';
    // 13 s: vuelve al piso, se sacude y llama
    if (t >= 12.6 && !S.down) { S.down = true; S.down0 = {lift: S.lift, tilt: S.tilt, scale: S.scale}; S.downT = 0 }
    if (S.down && S.downT < 1) { S.downT = Math.min(1, S.downT + dt / .9); const e = ease(S.downT); S.lift = S.down0.lift + (S.restY - S.down0.lift) * e; S.tilt = S.down0.tilt * (1 - e); S.scale = 1 + (S.down0.scale - 1) * (1 - e) }
    if (t >= 13 && !S.sh) { S.sh = true; const a = S.c && S.c.acts[o.shake]; if (a) S.c.to(o.shake, .3) }
    if (t >= 14 && !S.cl) { S.cl = true; const a = S.c && S.c.acts[o.call]; if (a) S.c.to(o.call, .3); ra.play(o.callSnd, .9) }
    if (t >= 15.3 && S.downT >= 1) finish();
  }
  function finish() {
    const c = S.c; S.frozen = false;
    c.obj.traverse(m => { if (m.isMesh && m.userData.mat0) m.material = m.userData.mat0 });
    const wp = new THREE.Vector3(); S.root.getWorldPosition(wp); ra.world.worldToLocal(wp); c.pos.set(wp.x, S.posY, wp.z); c.yaw = S.holder.rotation.y; c.obj.scale.setScalar(1);
    ra.world.remove(S.holder); c.idle(); c.to(c.o.idle || 'Quieta', .4);
    show('armTop', false); show('armTouch', false); hideRA(false); S = null;
    ra.msg(o.en ? '🦖 ' + (o.nombre ? 'The ' + o.nombre : 'Your dinosaur') + ' is alive! Use the buttons or talk to it.' : '🦖 ¡' + (o.nombre ? 'El ' + o.nombre : 'Tu dinosaurio') + ' está vivo! Usa los botones o háblale.');
  }

  // ---------- cada cuadro ----------
  const upd0 = ra.update.bind(ra);
  ra.update = dt => {
    if (S) {
      for (const k in S.pieces) { const q = S.pieces[k]; if (q.t < 0 || q.t >= 1) continue; q.t = Math.min(1, q.t + dt / 1.1); const e = ease(q.t);
        q.node.position.lerpVectors(q.from, q.home, e); q.node.position.y += Math.sin(e * Math.PI) * .15; q.node.quaternion.slerpQuaternions(q.fromQ, q.homeQ, e); if (q.t >= 1) landed() }
      if (S.phase === 'vida') lifeTick(dt);
      if (S) { const h = S.holder; h.position.set(S.p.x + (S.shake ? (Math.random() - .5) * S.shake : 0), S.C * S.scale + S.lift, S.p.z); h.rotation.x = -S.tilt; h.scale.setScalar(S.scale);
        if (ra.controls && !ra.placed) ra.controls.target.set(S.p.x, S.C * S.scale + S.lift, S.p.z) }
    }
    upd0(dt);
  };
}

// copia simple (el esqueleto no tiene huesos animados)
function SkelUtilsClone(o) { return o.clone(true) }
