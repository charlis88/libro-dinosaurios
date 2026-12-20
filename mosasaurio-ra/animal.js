// Mosasaurio en realidad aumentada: un reptil marino de 12 metros que nada por el aire como en el mar (con burbujas y rayos de luz),
// persigue y muerde el pez que sueltas, sube a respirar soplando aire, da coletazos (el teléfono vibra) y gruñe.
import {RA, THREE, rnd, attach, detach} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {flyer} from '../ra-comun/vuelo.js';
import {sea} from '../ra-comun/mar.js';

let mo = null, moG = null, busy = false, F = null, S = null, fishTex = null, deep = false, nextTrip = 6, prey = null;
const say = t => ra.msg(t);
const SMALL = .15;
const H = m => m / ra.k;   // room metres -> world-local units

const ra = new RA({
  emoji: '🌊', title: 'Mosasaurio de tamaño real', theName: 'al Mosasaurio',
  intro: 'Pon un Mosasaurio a nadar por el aire de tu cuarto o tu patio, como si fuera el mar. Era un reptil marino de 12 metros: ¡más largo que un autobús!',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Mosasaurio',
  sounds: {mar: 'fondo.mp3', nado: 'nado.mp3', respiro: 'respiro.mp3', mordida: '../tiranosaurio-ra/mordida.mp3', trago: 'trago.mp3', coletazo: 'coletazo.mp3', rugido: '../tiranosaurio-ra/rugido.mp3'},
  usdz: 'mosasaurio.usdz', qlimg: 'mosasaurio-ql.jpg',
  sizes: {'Pequeño': SMALL, 'Mediano': .4, 'Tamaño real': 1},
  sizeMsg: {'Pequeño': '🌊 Pequeño, para que quepa en tu cuarto.', 'Mediano': '🌊 Mediano: casi 5 metros. ¡Y aún es pequeño!'},
  realText: '😮 ¡Tamaño real: 12 metros, más largo que un autobús! Míralo en un parque o en un campo grande.',
  viewDist: 3, viewH: 1, shadowSpan: 3, groundColor: 0x2c5a6e, zoneR: 2.5,
  buttons: [{id: 'pez', label: '🐟 Pez'}, {id: 'respirar', label: '💨 Respirar'}, {id: 'coletazo', label: '💥 Coletazo'}, {id: 'grunir', label: '📢 Gruñido'}, {id: 'mar', label: '🌊 Mar profundo'}],
  commands: [
    ['fish', ['pez', 'pescado', 'come', 'caza', 'fish', 'eat', 'hunt']],
    ['breathe', ['respira', 'respirar', 'aire', 'arriba', 'breathe', 'air', 'up']],
    ['tail', ['coletazo', 'cola', 'golpe', 'tail', 'slap']],
    ['growl', ['gruñe', 'gruñido', 'ruge', 'growl', 'roar']],
    ['deep', ['mar', 'profundo', 'sea', 'deep']],
  ],
  help: '<b>Dile al Mosasaurio</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>🐟 <b>pez</b> / fish · 💨 <b>respira</b> / breathe · 💥 <b>coletazo</b> / tail<br>📢 <b>gruñe</b> / growl · 🌊 <b>mar</b> / sea · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 🐟 eliges el lugar: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, onFreeTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('mosasaurio.glb').then(g => { moG = g }),
  new THREE.TextureLoader().loadAsync('pez.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; fishTex = t })]);
ra.SND.mar.loop = true;

function onPlace(p, yaw) {
  mo = ra.creature(moG, {walkSpeed: 1, turn: .5, accel: .4, wander: 0, nose: 6, rad: 2.5, once: ['Morder', 'Sacudir', 'Coletazo']});
  mo.pos.copy(p); mo.yaw = yaw; mo.home = p.clone(); ra.world.add(mo.obj); mo.set('swim'); mo.to('Quieta', 0);
  ra.setScale(SMALL); mo.yOff = H(.7);
  F = flyer(ra, mo, {speed: H(.5), accel: .6, turn: .7, minY: H(.25), near: H(.15), bank: .45, pitch: .35});
  mo.custom = dt => { F.update(dt); if (!mo.acting) mo.to(F.speedNow() > H(.08) ? 'Paso' : 'Quieta', .6, Math.max(.6, Math.min(1.6, F.speedNow() / H(.4)))) };
  S = sea(ra, {radius: H(2.4), height: H(2.6), bubbleSize: .014}); S.center(p);
  ra.play('mar', .35); mo.free = true;
  say('🌊 ¡Un Mosasaurio! Era un reptil marino gigante, primo de los lagartos. Toca "Pez" para darle de comer.');
}
const take = () => { busy = ra.busy = true };
const free = () => { busy = ra.busy = false; nextTrip = rnd(4, 8) };
function clip(name, dur, then, events = []) { mo.acting = true; mo.to(name, .25); const t0 = performance.now();
  const evs = events.map(e => ({t: e[0], fn: e[1], done: false}));
  const tick = () => { const t = (performance.now() - t0) / 1000; for (const e of evs) if (!e.done && t >= e.t) { e.done = true; e.fn() }
    if (t >= dur) { mo.acting = false; then && then() } else requestAnimationFrame(tick) }; requestAnimationFrame(tick) }
const nose = () => mo.local(0, 0, 6).setY(mo.yOff + 2.8);   // the snout, in world-local units (the model is 12 m long at scale 1)

// ---------- fish: a big fish swims away and the mosasaur chases and bites it ----------
function makeFish() {
  const m = new THREE.MeshStandardMaterial({map: fishTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .35, metalness: .3});
  const w = 3.2, g = new THREE.Group(), q = new THREE.Mesh(new THREE.PlaneGeometry(w, w * fishTex.image.height / fishTex.image.width), m); q.rotation.y = Math.PI / 2; q.castShadow = true; g.add(q); return g;
}
function fishAt(p) {
  if (busy) return; take(); const f = makeFish(); prey = f; f.position.set(p.x, mo.yOff + 2.2, p.z); ra.world.add(f);
  say('🐟 ¡Un Xiphactinus, un pez enorme! Mira cómo lo persigue…');
  const away = p.clone().sub(mo.pos).setY(0); if (away.length() < .1) away.set(1, 0, 0); away.normalize();
  let ft = 0; const swimAway = dt => { ft += dt; f.position.addScaledVector(away, H(.18) * dt); f.position.y += Math.sin(ft * 3) * .01; f.rotation.y = Math.atan2(away.x, away.z) - Math.PI / 2 + Math.sin(ft * 9) * .12 };
  ra.tickers.push(swimAway);
  const chase = () => { const tgt = f.position.clone(); const d = tgt.clone().sub(mo.pos).setY(0); const L = d.length() || 1;
    const stand = tgt.clone().addScaledVector(d.divideScalar(L), -6.2); stand.y = tgt.y - 2.6;
    F.to(stand, () => {
      const i = ra.tickers.indexOf(swimAway); if (i >= 0) ra.tickers.splice(i, 1);
      F.stop(); ra.play('nado', .8);
      clip('Morder', 2, () => clip('Sacudir', 2.4, () => { ra.world.remove(f); prey = null; ra.play('trago', 1); free(); say('😋 ¡Se lo tragó entero! Podía abrir mucho la boca, como las serpientes.') },
        [[.6, () => ra.play('mordida', .8)], [1.6, () => f.scale.multiplyScalar(.7)]]),
        [[.9, () => { ra.play('mordida', 1); try { navigator.vibrate && navigator.vibrate(120) } catch (e) {} f.position.copy(nose()) }], [1.2, () => { const k = attach(ra, f, mo, 'head', new THREE.Vector3(0, -.2, 1.2)); f.userData.k = k }]]);
    }, {speed: H(1.1), near: H(.25)});
  };
  setTimeout(chase, 700);
}
// ---------- breathe: swim up, blow air, come back down ----------
function breathe() {
  if (busy) return; take(); const top = mo.pos.clone(); top.y = H(2.1);
  say('💨 Respiraba aire, como las ballenas: sube a tomar aire…');
  F.to(top, () => { ra.play('respiro', 1); spray(); say('💨 ¡Fuuuh! Toma una gran bocanada de aire… y vuelve a bajar.');
    setTimeout(() => F.to(mo.pos.clone().setY(H(.7)), free, {speed: H(.5)}), 1500) }, {speed: H(.6)});
}
let drops = null;
function spray() {
  const n = 60, pos = new Float32Array(n * 3), v = []; const o = nose();
  for (let i = 0; i < n; i++) { pos.set([o.x, o.y, o.z], i * 3); v.push(new THREE.Vector3(rnd(-.6, .6), rnd(2.5, 4.5), rnd(-.6, .6))) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({color: 0xeaf8ff, size: .25, transparent: true, opacity: .85, depthWrite: false})); ra.world.add(pts);
  let t = 0; const tk = dt => { t += dt; const a = geo.attributes.position; for (let i = 0; i < n; i++) { v[i].y -= 6 * dt; a.array[i * 3] += v[i].x * dt; a.array[i * 3 + 1] += v[i].y * dt; a.array[i * 3 + 2] += v[i].z * dt } a.needsUpdate = true;
    pts.material.opacity = Math.max(0, .85 - t * .5); if (t > 1.8) { ra.world.remove(pts); const i = ra.tickers.indexOf(tk); if (i >= 0) ra.tickers.splice(i, 1) } };
  ra.tickers.push(tk);
}
function tailSlap() {
  if (busy) return; take(); F.stop();
  clip('Coletazo', 1.8, free, [[.35, () => ra.play('coletazo', 1, .8)], [.6, () => { ra.play('nado', 1, .7); try { navigator.vibrate && navigator.vibrate([80, 40, 140]) } catch (e) {} }]]);
  say('💥 ¡Coletazo! Su cola con aleta lo empujaba rapidísimo, como a un tiburón.');
}
function growl() { ra.play('rugido', 1, .6); if (!busy && !mo.acting) clip('Morder', 2, null);
  say('📢 ¡Grrr! Nadie sabe cómo sonaba de verdad… pero era el gran cazador del mar.') }
function deepSea() { deep = S.deep(!deep); ra.sun.intensity = deep ? 1.2 : 2.2; say(deep ? '🌊 ¡Al mar profundo! Todo se pone azul oscuro.' : '☀️ De vuelta a la luz.') }

function onFreeTap(p) { if (mo && !busy) { const l = mo.obj.worldToLocal(ra.world.localToWorld(p.clone())); if (Math.hypot(l.x, l.z) < 7) tailSlap() } }
function update(dt) {
  if (!mo) return; S && S.update(dt);
  if (F.moving()) ra.playLoop('nado', .25, .6); else ra.stop('nado');
  if (busy || !mo.free) return;
  if ((nextTrip -= dt) < 0) { nextTrip = rnd(5, 9); F.to(F.randomPoint(.5, 1.4, 1.6), null, {speed: H(.4)}) }
}
function onButton(id) {
  if (id === 'grunir') return growl(); if (id === 'mar') return deepSea();
  if (busy) { say('🌊 Espera, está ocupado…'); return }
  if (id === 'pez') ra.ask('pez', 'Toca el piso donde quieres soltar el pez'); else if (id === 'respirar') breathe(); else if (id === 'coletazo') tailSlap();
}
function onTap(id, p) { if (id === 'pez') fishAt(p) }
function command(c) {
  if (c === 'speak' || c === 'growl') return growl(); if (c === 'deep') return deepSea();
  if (busy && c !== 'stay') { say('🌊 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { take(); const cp = ra.camFloorPos(); const d = mo.pos.clone().sub(cp).setY(0); if (d.length() < .1) d.set(0, 0, 1); d.normalize();
      const t = cp.clone().addScaledVector(d, H(1.6)); t.y = H(.6); say('🐾 ¡Te escuchó! Viene nadando hacia ti.');
      F.to(t, () => { F.to(t, free, {face: cp.clone().setY(H(.6))}); say('🌊 ¡Aquí está! Mira sus dientes afilados y sus aletas.') }, {speed: H(.6)}); break }
    case 'stay': mo.free = false; F.stop(); say('🧍 Se queda quieto, flotando. ¡Dale la vuelta para verlo bien!'); break;
    case 'free': mo.free = true; nextTrip = 1; say('🌿 ¡Libre! Nada por donde quiera.'); break;
    case 'fish': case 'eat': ra.ask('pez', 'Toca el piso donde quieres soltar el pez'); break;
    case 'breathe': case 'fly': case 'jump': breathe(); break;
    case 'tail': tailSlap(); break;
    case 'sit': case 'lie': say('🌊 ¡Vivía en el mar! Casi nunca salía del agua.'); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Mosasaurio", "shake": "Sacudir", "call": "Morder", "callSnd": "rugido", "labels": {"brazos": "Aletas delanteras", "patas": "Aletas traseras"}, "antes": () => ra.setScale(SMALL)});
