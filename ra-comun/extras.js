// Botones extra de la realidad aumentada: 🥚 huevos de tamaño real y 👤 una persona de 1,70 m con una regla que mide a los dos.
// Se activa solo desde armar.js (todas las páginas de dinosaurios lo usan).
import {THREE} from './core.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// largo y ancho del huevo (cm), cuántos, y si se han encontrado (true), si es de su familia ('fam') o estimado (false)
const HUEVOS = {
  tiranosaurio: {L: 43, W: 17, n: 2, k: false, es: 'Tiranosaurio', en: 'T. rex'},
  triceratops: {L: 22, W: 16, n: 3, k: false, es: 'Triceratops', en: 'Triceratops'},
  velociraptor: {L: 15, W: 6.5, n: 4, k: false, es: 'Velociraptor', en: 'Velociraptor'},
  estegosaurio: {L: 18, W: 14, n: 3, k: false, es: 'Estegosaurio', en: 'Stegosaurus'},
  braquiosaurio: {L: 25, W: 22, n: 3, k: 'fam', es: 'Braquiosaurio', en: 'Brachiosaurus'},
  espinosaurio: {L: 20, W: 15, n: 3, k: false, es: 'Espinosaurio', en: 'Spinosaurus'},
  anquilosaurio: {L: 15, W: 12, n: 3, k: false, es: 'Anquilosaurio', en: 'Ankylosaurus'},
  parasaurolofus: {L: 20, W: 17, n: 3, k: 'fam', es: 'Parasaurolofus', en: 'Parasaurolophus'},
  diplodocus: {L: 25, W: 22, n: 3, k: 'fam', es: 'Diplodocus', en: 'Diplodocus'},
  pteranodon: {L: 10, W: 6, n: 2, k: false, es: 'Pteranodon', en: 'Pteranodon'},
  paquicefalosaurio: {L: 12, W: 9, n: 3, k: false, es: 'Paquicefalosaurio', en: 'Pachycephalosaurus'},
  alosaurio: {L: 13, W: 10, n: 4, k: 'fam', es: 'Alosaurio', en: 'Allosaurus'},
  carnotauro: {L: 15, W: 12, n: 3, k: false, es: 'Carnotauro', en: 'Carnotaurus'},
  dilofosaurio: {L: 13, W: 7, n: 4, k: false, es: 'Dilofosaurio', en: 'Dilophosaurus'},
  iguanodonte: {L: 18, W: 14, n: 3, k: false, es: 'Iguanodonte', en: 'Iguanodon'},
  argentinosaurio: {L: 15, W: 14, n: 4, k: true, es: 'Argentinosaurio', en: 'Argentinosaurus'},
  compsognathus: {L: 3, W: 2, n: 4, k: false, es: 'Compsognathus', en: 'Compsognathus'},
  gigantosaurio: {L: 30, W: 14, n: 3, k: false, es: 'Gigantosaurio', en: 'Giganotosaurus'},
  mosasaurio: {vivo: true, es: 'Mosasaurio', en: 'Mosasaurus'},
  plesiosaurio: {vivo: true, es: 'Plesiosaurio', en: 'Plesiosaurus'},
};
const $ = id => document.getElementById(id);
const cm = (v, en) => en ? v + ' cm' : String(v).replace('.', ',') + ' cm';

export function extras(ra, o = {}) {
  const en = !!o.en, key = (location.pathname.match(/\/([a-z]+)-ra\//) || [])[1] || '', H = HUEVOS[key];
  const css = document.createElement('style');
  css.textContent = `#exBox{position:absolute;right:8px;top:calc(122px + env(safe-area-inset-top));display:flex;flex-direction:column;gap:8px}
#exBox button{border:0;border-radius:22px;padding:9px 14px;background:rgba(255,255,255,.93);color:#3a2a10;font:800 15px Arial;box-shadow:0 2px 8px rgba(0,0,0,.35)}
#exBox button.on{background:linear-gradient(#ffd34d,#ff9a1f)}`;
  document.head.appendChild(css);
  $('ui').insertAdjacentHTML('beforeend', `<div id="exBox" style="display:none"><button id="exEgg">🥚 ${en ? 'Eggs' : 'Huevos'}</button><button id="exMan">👤 ${en ? 'Person' : 'Persona'}</button></div>`);
  for (const id of ['exBox', 'exEgg', 'exMan']) $(id).addEventListener('beforexrselect', e => e.preventDefault());
  // solo se ven con el dinosaurio ya puesto (no durante el armado de huesos)
  setInterval(() => { const arm = $('armTop'), armando = arm && !arm.classList.contains('armOff'); $('exBox').style.display = ra.placed && !armando ? '' : 'none' }, 400);

  const dino = () => ra.creatures[0];
  // un punto al lado del dinosaurio, del lado de la cámara (side = 1 o -1)
  function beside(side) { const c = dino(); if (!c) return null; const cam = ra.camFloorPos(), p = c.pos.clone(); p.y = 0;
    const toCam = cam.clone().sub(p); toCam.y = 0; const d = toCam.length() || 1; toCam.divideScalar(d);
    const lat = new THREE.Vector3(-toCam.z, 0, toCam.x), r = (c.o.rad || .5) * 1.4 + .5;
    return p.addScaledVector(toCam, Math.min(d * .55, r + .8)).addScaledVector(lat, side * (r * .6 + .4)) }
  function label(text, h = .16) { const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = '900 54px Arial'; const w = Math.ceil(x.measureText(text).width) + 44; c.width = w; c.height = 80;
    x.font = '900 54px Arial'; x.fillStyle = 'rgba(0,0,0,.6)'; x.beginPath(); x.roundRect(0, 0, w, 80, 40); x.fill(); x.fillStyle = '#ffe38a'; x.textBaseline = 'middle'; x.fillText(text, 22, 42);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, depthTest: false, transparent: true})); s.scale.set(h * w / 80, h, 1); s.renderOrder = 999; return s }

  // ---------- 🥚 huevos ----------
  let eggs = null;
  function eggTex() { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#efe4cc'); g.addColorStop(1, '#d8c7a4'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${90 + Math.random() * 40},${60 + Math.random() * 30},${30 + Math.random() * 20},${.15 + Math.random() * .5})`; x.beginPath(); x.ellipse(Math.random() * 512, Math.random() * 256, .6 + Math.random() * 3.5, .6 + Math.random() * 2.5, Math.random() * 3, 0, 7); x.fill() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t }
  function makeEggs() {
    const g = new THREE.Group(), L = H.L / 100, W = H.W / 100;
    const geo = new THREE.SphereGeometry(.5, 40, 28), pos = geo.attributes.position;   // forma de huevo: una punta más fina
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), k = y > 0 ? 1 - .18 * (y / .5) : 1; pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k) } geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({map: eggTex(), roughness: .75});
    const nest = new THREE.Mesh(new THREE.TorusGeometry(Math.max(L, W) * (H.n > 2 ? 1.05 : .8), Math.max(L, W) * .28, 10, 32).rotateX(Math.PI / 2).scale(1, .45, 1), new THREE.MeshStandardMaterial({color: 0x7a5a36, roughness: 1}));
    nest.position.y = Math.max(L, W) * .08; nest.receiveShadow = nest.castShadow = true; g.add(nest);
    for (let i = 0; i < H.n; i++) { const e = new THREE.Mesh(geo, mat); e.scale.set(W, L, W); const a = i / H.n * Math.PI * 2 + .4, rr = H.n > 1 ? Math.max(L, W) * .45 : 0;
      e.position.set(Math.cos(a) * rr, W * .5, Math.sin(a) * rr); e.rotation.set(Math.PI / 2 - .15, 0, a + Math.PI / 2); e.castShadow = e.receiveShadow = true; g.add(e) }
    const lb = label('🥚 ' + cm(H.L, en)); lb.position.y = Math.max(L, W) + .14; g.add(lb); return g }
  $('exEgg').onclick = () => {
    if (!H) return;
    if (eggs) { ra.world.remove(eggs); eggs = null; $('exEgg').classList.remove('on'); return }
    if (H.vivo) { ra.msg(en ? `🐣 The ${H.en} did not lay eggs: its babies were born alive in the water, like dolphins.` : `🐣 El ${H.es} no ponía huevos: sus crías nacían vivas dentro del agua, como los delfines.`); return }
    const p = beside(1); if (!p) return; eggs = makeEggs(); eggs.position.copy(p); ra.world.add(eggs); $('exEgg').classList.add('on');
    const t = en ? (H.k === true ? `🥚 Real-size ${H.en} eggs: about ${cm(H.L, 1)} long. Thousands were found in Argentina!` : H.k === 'fam' ? `🥚 Eggs of its dinosaur family, real size: about ${cm(H.L, 1)} long.` : `🥚 No ${H.en} eggs have been found yet. Scientists think they were about ${cm(H.L, 1)} long.`)
      : (H.k === true ? `🥚 Huevos del ${H.es} en tamaño real: unos ${cm(H.L)} de largo. ¡En Argentina se encontraron miles!` : H.k === 'fam' ? `🥚 Huevos de su familia de dinosaurios, en tamaño real: unos ${cm(H.L)} de largo.` : `🥚 Todavía no se han encontrado huevos del ${H.es}. Los científicos creen que medían unos ${cm(H.L)}.`);
    ra.msg(t + (en ? ' Get close to see them!' : ' ¡Acércate para verlos!'));
  };

  // ---------- 👤 persona de 1,70 m con regla ----------
  let man = null, manG = null; const manReady = new GLTFLoader().loadAsync('../ra-comun/persona.glb?v=1').then(g => { manG = g }).catch(() => {});
  function dinoHeight() { const c = dino(); if (!c) return 0; const b = new THREE.Box3().setFromObject(c.obj), s = ra.world.scale.x || 1; return (b.max.y - b.min.y) / s }
  function ruler(h) {   // regla vertical de h metros, con rayitas cada 10 cm y números cada metro
    const PX = 100, c = document.createElement('canvas'); c.width = 64; c.height = Math.ceil(h * PX); const x = c.getContext('2d');
    x.fillStyle = '#ffd34d'; x.fillRect(0, 0, 64, c.height); x.fillStyle = '#3a2a10';
    for (let i = 0; i <= h * 10; i++) { const y = c.height - i * PX / 10; x.fillRect(0, y - 1, i % 10 ? (i % 5 ? 18 : 30) : 64, i % 10 ? 2 : 4) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.12, h), new THREE.MeshBasicMaterial({map: t, side: THREE.DoubleSide})); m.position.y = h / 2; return m }
  function mark(h, text, color) { const g = new THREE.Group(); const ln = new THREE.Mesh(new THREE.PlaneGeometry(.9, .025), new THREE.MeshBasicMaterial({color, side: THREE.DoubleSide})); ln.position.set(.45, h, 0); g.add(ln);
    const lb = label(text, .2); lb.position.set(.5, h + .16, 0); g.add(lb); return g }
  $('exMan').onclick = async () => {
    if (man) { ra.world.remove(man); man = null; $('exMan').classList.remove('on'); return }
    const p = beside(-1); if (!p) return; await manReady;
    const g = new THREE.Group(); g.position.copy(p); { const cam = ra.camFloorPos(); g.rotation.y = Math.atan2(cam.x - p.x, cam.z - p.z) }
    if (manG) { const m = manG.scene.clone(true); m.traverse(k => { if (k.isMesh) { k.castShadow = true; k.receiveShadow = true } }); g.add(m) }
    else { const b = new THREE.Mesh(new THREE.CapsuleGeometry(.22, 1.26, 6, 12), new THREE.MeshStandardMaterial({color: 0x6f8fb8})); b.position.y = .85; g.add(b) }
    const dh = Math.round(dinoHeight() * 10) / 10, top = Math.max(1.7, dh) + .3, side = new THREE.Group(); side.position.set(.45, 0, 0); g.add(side);
    side.add(ruler(top)); side.add(mark(1.7, (en ? '👤 1.70 m' : '👤 1,70 m'), 0x2b8cff));
    if (dh > .2) side.add(mark(dh, '🦖 ' + (en ? dh.toFixed(1) + ' m' : dh.toFixed(1).replace('.', ',') + ' m'), 0xff7a1a));
    man = g; ra.world.add(g); $('exMan').classList.add('on');
    const n = en ? (H ? 'The ' + H.en : 'The dinosaur') : (H ? 'El ' + H.es : 'El dinosaurio');
    ra.msg(en ? `👤 A 1.70 m person. ${n} is ${dh.toFixed(1)} m tall. The yellow ruler measures both!` : `👤 Una persona de 1,70 m. ${n} mide ${dh.toFixed(1).replace('.', ',')} m de alto. ¡La regla amarilla mide a los dos!`);
  };

  // ---------- 🦘 saltar (botón y orden de voz "salta" / "jump") ----------
  const NO_SALTO = ['velociraptor', 'pteranodon', 'mosasaurio', 'plesiosaurio'];   // saltan a su manera o no pisan el suelo
  const CUELLO = ['braquiosaurio', 'diplodocus', 'argentinosaurio'];
  if (!NO_SALTO.includes(key)) {
    const bar = $('bar');
    if (bar) { const b = document.createElement('button'); b.className = 'b'; b.id = 'btn_saltarX'; b.textContent = en ? '🦘 Jump' : '🦘 Saltar'; bar.appendChild(b);
      b.addEventListener('beforexrselect', e => e.preventDefault()); b.onclick = () => { if (ra.placed) jump() } }
    const cmd0 = ra.cfg.command; ra.cfg.command = c => c === 'jump' ? jump() : cmd0(c);
  }
  let ac = null; const AC = () => (ac = ac || new (window.AudioContext || window.webkitAudioContext)());
  function rumble(power) { try { const A = AC(), t = A.currentTime, n = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = A.createBufferSource(), lp = A.createBiquadFilter(), g = A.createGain(); s.buffer = n; lp.type = 'lowpass'; lp.frequency.value = 160; g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.9 * power, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + 1.6);
      s.connect(lp); lp.connect(g); g.connect(A.destination); s.start(t); s.stop(t + 1.7);
      const o2 = A.createOscillator(), g2 = A.createGain(); o2.frequency.setValueAtTime(70, t); o2.frequency.exponentialRampToValueAtTime(28, t + .9); g2.gain.setValueAtTime(.001, t); g2.gain.exponentialRampToValueAtTime(.8 * power, t + .02); g2.gain.exponentialRampToValueAtTime(.001, t + 1);
      o2.connect(g2); g2.connect(A.destination); o2.start(t); o2.stop(t + 1.05) } catch (e) {} }
  function hop() { try { const A = AC(), t = A.currentTime, o2 = A.createOscillator(), g = A.createGain(); o2.type = 'triangle'; o2.frequency.setValueAtTime(220, t); o2.frequency.exponentialRampToValueAtTime(520, t + .18); g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); o2.connect(g); g.connect(A.destination); o2.start(t); o2.stop(t + .25) } catch (e) {} }
  let jumping = false;
  function quake(power, dur) {   // la tierra tiembla: se sacude todo lo que está puesto, y el teléfono vibra
    const w = ra.world, base = w.position.clone(); let t = 0; rumble(power); try { navigator.vibrate && navigator.vibrate(power > .6 ? [400, 80, 250, 60, 150] : [150, 50, 80]) } catch (e) {}
    const tick = dt => { t += dt; const k = Math.max(0, 1 - t / dur), a = .03 * power * k * (ra.k || 1); w.position.set(base.x + (Math.random() - .5) * a, base.y + (Math.random() - .5) * a * .6, base.z + (Math.random() - .5) * a);
      if (t >= dur) { w.position.copy(base); ra.tickers.splice(ra.tickers.indexOf(tick), 1) } };
    ra.tickers.push(tick) }
  function jump() {
    const c = dino(); if (!c || jumping) return; jumping = true;
    const H = dinoHeight(), big = H > 2.4, neck = CUELLO.includes(key), wasFree = c.free; c.free = false; c.speed = 0; if (c.hold) c.hold(c.o.idle || 'Quieta');
    const n = en ? (H ? 'the ' + (HUEVOS[key] || {}).en : 'it') : (HUEVOS[key] ? 'el ' + HUEVOS[key].es : 'él');
    ra.msg(neck ? (en ? `🦕 It was far too heavy to jump… but look what happens if ${n} stands up on two legs and drops! 🌋` : `🦕 En la vida real era demasiado pesado para saltar… ¡pero mira lo que pasa si se para en dos patas y cae! 🌋`)
      : big ? (en ? `😄 In real life it was too heavy to jump… but imagine if it did! Feel the ground shake!` : `😄 En la vida real era demasiado pesado para saltar… ¡pero imagina si lo hiciera! ¡Siente cómo tiembla la tierra!`)
      : (en ? '🦘 Jump!' : '🦘 ¡Salta!'));
    const obj = c.obj; obj.rotation.order = 'YXZ'; const y0 = c.yOff || 0; let t = 0;
    // distancia de la raíz a las patas de atrás (para que se apoye en ellas al pararse)
    let zr = 0; { obj.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), v = new THREE.Vector3(), sc = obj.matrixWorld.getMaxScaleOnAxis() || 1; let n = 0;
      obj.traverse(b => { if (!b.isBone) return; b.getWorldPosition(v); v.applyMatrix4(inv); if (v.y * sc < H * .18 && v.z < 0) { zr += -v.z; n++ } }); zr = n ? zr / n : (c.o.nose || 1) * .5 }
    const T = neck ? 3.2 : big ? 1.5 : .9, peak = neck ? 0 : big ? Math.max(.35, H * .12) : Math.max(.25, H * .45);
    let landed = false; if (!neck) hop();
    const tick = dt => { t += dt; const u = t / T;
      if (neck) {   // se para en dos patas: sube despacio, se mantiene, y cae de golpe
        const up = u < .45 ? Math.sin(u / .45 * Math.PI / 2) : u < .62 ? 1 : u < .7 ? 1 - Math.pow((u - .62) / .08, 2) : 0, ang = up * .55;
        obj.rotation.x = -ang; c.yOff = y0 + Math.sin(ang) * zr * (obj.scale.x || 1);
        if (u >= .7 && !landed) { landed = true; quake(1, 1.6); ra.play && ra.play(Object.keys(ra.SND).find(k => /call|llam|bram/.test(k)) || '', .7) } }
      else {   // agacharse, saltar y caer
        const crouch = u < .2 ? Math.sin(u / .2 * Math.PI) * .06 * H : 0, air = u >= .2 && u < .85 ? Math.sin((u - .2) / .65 * Math.PI) * peak : 0;
        c.yOff = y0 + air - crouch; obj.rotation.x = u >= .2 && u < .85 ? -.12 * Math.cos((u - .2) / .65 * Math.PI) : 0;
        if (u >= .85 && !landed) { landed = true; if (big) quake(Math.min(1, .5 + H / 10), 1.1); else { try { navigator.vibrate && navigator.vibrate(40) } catch (e) {} } } }
      if (t >= T + .3) { c.yOff = y0; obj.rotation.x = 0; ra.tickers.splice(ra.tickers.indexOf(tick), 1); jumping = false; c.free = wasFree; if (c.idle) c.idle() } };
    ra.tickers.push(tick) }
}
