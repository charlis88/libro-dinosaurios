// Plesiosaurio en realidad aumentada: un reptil marino de cuello larguísimo que nada por el aire como en el mar.
// Estira el cuello para atrapar el pez que sueltas, baja al fondo a tragar piedritas, mira a su alrededor, sube a respirar y aletea (el teléfono vibra).
import {RA, THREE, rnd, attach} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop} from '../ra-comun/props.js?v=2';
usarProps(['roca']);
import {flyer} from '../ra-comun/vuelo.js';
import {sea} from '../ra-comun/mar.js';

let pl = null, plG = null, busy = false, F = null, S = null, fishTex = null, deep = false, nextTrip = 6;
const say = t => ra.msg(t);
const SMALL = .35;
const H = m => m / ra.k;   // room metres -> world-local units

const ra = new RA({
  emoji: '🌊', title: 'Real-size Plesiosaurus', theName: 'the Plesiosaurus',
  intro: 'Make a Plesiosaurus swim through the air of your room, as if it were the sea. A marine reptile about 5 metres long, with a very long neck and four flippers!',
  placeText: 'Ready! Tap the floor where you want the Plesiosaurus to appear',
  sounds: {mar: '../mosasaurio-ra/fondo.mp3', nado: '../mosasaurio-ra/nado.mp3', respiro: '../mosasaurio-ra/respiro.mp3', mordida: '../tiranosaurio-ra/mordida.mp3', trago: '../mosasaurio-ra/trago.mp3', piedra: '../ra-comun/snd/golpe.mp3'},
  usdz: 'plesiosaurio.usdz', qlimg: 'plesiosaurio-ql.jpg',
  sizes: {'Small': SMALL, 'Real size': 1},
  sizeMsg: {'Small': '🌊 Small, so it fits in your room.'},
  realText: '😮 Real size: about 5 metres, and almost half of it is neck!',
  viewDist: 2.5, viewH: 1, shadowSpan: 2, groundColor: 0x2c5a6e, zoneR: 2.5,
  buttons: [{id: 'pez', label: '🐟 Fish'}, {id: 'piedras', label: '🪨 Pebbles'}, {id: 'cuello', label: '🦢 Neck'}, {id: 'respirar', label: '💨 Breathe'}, {id: 'mar', label: '🌊 Deep sea'}],
  commands: [
    ['fish', ['pez', 'pescado', 'come', 'caza', 'fish', 'eat', 'hunt']],
    ['stones', ['piedras', 'piedritas', 'piedra', 'stones', 'stone', 'rocks']],
    ['neck', ['cuello', 'mira', 'neck', 'look']],
    ['breathe', ['respira', 'respirar', 'aire', 'arriba', 'breathe', 'air', 'up']],
    ['deep', ['mar', 'profundo', 'sea', 'deep']],
  ],
  help: '<b>Tell the Plesiosaurus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>🐟 <b>fish</b> / pez · 🪨 <b>stones</b> / piedras · 🦢 <b>neck</b> / cuello<br>💨 <b>breathe</b> / respira · 🌊 <b>sea</b> / mar · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 🐟 and 🪨 you choose the place: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, onFreeTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('plesiosaurio.glb').then(g => { plG = g }),
  new THREE.TextureLoader().loadAsync('pez.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; fishTex = t })]);
ra.SND.mar.loop = true;

function onPlace(p, yaw) {
  pl = ra.creature(plG, {walkSpeed: 1, turn: .6, accel: .5, wander: 0, nose: 2.5, rad: 1, once: ['Morder', 'Sacudir', 'Mirar']});
  pl.pos.copy(p); pl.yaw = yaw; pl.home = p.clone(); ra.world.add(pl.obj); pl.set('swim'); pl.to('Quieta', 0);
  ra.setScale(SMALL); pl.yOff = H(.6);
  F = flyer(ra, pl, {speed: H(.45), accel: .6, turn: .8, minY: H(.2), near: H(.12), bank: .5, pitch: .35});
  pl.custom = dt => { F.update(dt); if (!pl.acting) pl.to(F.speedNow() > H(.06) ? 'Paso' : 'Quieta', .6, Math.max(.6, Math.min(1.6, F.speedNow() / H(.35)))) };
  S = sea(ra, {radius: H(2.2), height: H(2.4), bubbleSize: .012}); S.center(p);
  ra.play('mar', .35); pl.free = true;
  say('🌊 A Plesiosaurus! It was not a dinosaur: it was a marine reptile. Tap 🐟 Fish to watch it hunt with its long neck.');
}
const take = () => { busy = ra.busy = true };
const free = () => { busy = ra.busy = false; nextTrip = rnd(4, 8) };
function clip(name, dur, then, events = []) { pl.acting = true; pl.to(name, .25); const t0 = performance.now();
  const evs = events.map(e => ({t: e[0], fn: e[1], done: false}));
  const tick = () => { const t = (performance.now() - t0) / 1000; for (const e of evs) if (!e.done && t >= e.t) { e.done = true; e.fn() }
    if (t >= dur) { pl.acting = false; then && then() } else requestAnimationFrame(tick) }; requestAnimationFrame(tick) }
const nose = () => pl.local(.75, 0, 2.6).setY(pl.yOff + .85);   // the snout, in world-local units (the model is 5 m long at scale 1)

// ---------- fish: a fish swims away and the plesiosaur snaps it with its long neck ----------
function makeFish() {
  const m = new THREE.MeshStandardMaterial({map: fishTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .35, metalness: .4});
  const w = .7, g = new THREE.Group(), q = new THREE.Mesh(new THREE.PlaneGeometry(w, w * fishTex.image.height / fishTex.image.width), m); q.rotation.y = Math.PI / 2; g.add(q); return g;
}
function fishAt(p) {
  if (busy) return; take(); const f = makeFish(); f.position.set(p.x, pl.yOff + .9, p.z); ra.world.add(f);
  say('🐟 A fish! Watch it sneak up slowly and quietly…');
  const away = p.clone().sub(pl.pos).setY(0); if (away.length() < .1) away.set(1, 0, 0); away.normalize();
  let ft = 0; const swimAway = dt => { ft += dt; f.position.addScaledVector(away, H(.12) * dt); f.position.y += Math.sin(ft * 3) * .005; f.rotation.y = Math.atan2(away.x, away.z) - Math.PI / 2 + Math.sin(ft * 9) * .15 };
  ra.tickers.push(swimAway);
  const chase = () => { const tgt = f.position.clone(); const d = tgt.clone().sub(pl.pos).setY(0); const L = d.length() || 1;
    const stand = tgt.clone().addScaledVector(d.divideScalar(L), -2.8); stand.y = tgt.y - .85;
    F.to(stand, () => {
      const i = ra.tickers.indexOf(swimAway); if (i >= 0) ra.tickers.splice(i, 1);
      F.stop(); ra.play('nado', .8);
      clip('Morder', 2, () => clip('Sacudir', 2.4, () => { ra.world.remove(f); ra.play('trago', 1); free(); say('😋 Got it! Its long neck helped it catch fish by surprise.') },
        [[1.2, () => f.scale.multiplyScalar(.6)]]),
        [[.9, () => { ra.play('mordida', .8, 1.2); try { navigator.vibrate && navigator.vibrate(100) } catch (e) {} f.position.copy(nose()) }], [1.1, () => attach(ra, f, pl, 'head', new THREE.Vector3(0, 0, .6))]]);
    }, {speed: H(.9), near: H(.2)});
  };
  setTimeout(chase, 700);
}
// ---------- stones: it dives to the floor and swallows pebbles to sink better ----------
function stonesAt(p) {
  if (busy) return; take(); const g = new THREE.Group();
  for (let i = 0; i < 5; i++) { let s = prop('roca', rnd(.2, .32)); if (s) { s.position.set(rnd(-.4, .4), 0, rnd(-.4, .4)); s.rotation.y = rnd(0, 6) } else { s = new THREE.Mesh(new THREE.DodecahedronGeometry(.1 + Math.random() * .06, 0), new THREE.MeshStandardMaterial({color: 0x777777, roughness: .9})); s.position.set(rnd(-.4, .4), .08, rnd(-.4, .4)) } g.add(s) }
  g.position.copy(p).setY(0); ra.world.add(g); ra.play('piedra', .6);
  say('🪨 Pebbles! Look: it dives to the bottom…');
  const d = p.clone().sub(pl.pos).setY(0); const L = d.length() || 1; const stand = p.clone().addScaledVector(d.divideScalar(L), -2.6); stand.y = H(.05);
  F.to(stand, () => { F.stop();
    clip('Morder', 2, () => clip('Morder', 2, () => { ra.world.remove(g); ra.play('trago', .8); say('🪨 It swallowed the pebbles! That helped it sink, like a submarine.');
      setTimeout(() => F.to(pl.pos.clone().setY(H(.6)), free, {speed: H(.4)}), 1200) }, [[.9, () => { ra.play('piedra', .5, 1.2); g.children.slice(0, 3).forEach(c => c.visible = false) }]]),
      [[.9, () => { ra.play('piedra', .5, 1.1); g.children[3].visible = false }]]);
  }, {speed: H(.5), near: H(.15)});
}
// ---------- the long neck: looks around ----------
function neck() { if (busy) return; take(); F.stop(); clip('Mirar', 4, free); say('🦢 Look at its neck! It was as long as its whole body. It moved it around to look for fish.') }
// ---------- breathe: swim up, blow air, come back down ----------
function breathe() {
  if (busy) return; take(); const top = pl.pos.clone(); top.y = H(1.9);
  say('💨 It breathed air, like sea turtles: it swims up for air…');
  F.to(top, () => { ra.play('respiro', 1); spray(); say('💨 Whoosh! It takes a breath… and goes back down.');
    setTimeout(() => F.to(pl.pos.clone().setY(H(.6)), free, {speed: H(.45)}), 1500) }, {speed: H(.55)});
}
function spray() {
  const n = 40, pos = new Float32Array(n * 3), v = []; const o = nose();
  for (let i = 0; i < n; i++) { pos.set([o.x, o.y, o.z], i * 3); v.push(new THREE.Vector3(rnd(-.3, .3), rnd(1.2, 2.2), rnd(-.3, .3))) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({color: 0xeaf8ff, size: .12, transparent: true, opacity: .85, depthWrite: false})); ra.world.add(pts);
  let t = 0; const tk = dt => { t += dt; const a = geo.attributes.position; for (let i = 0; i < n; i++) { v[i].y -= 4 * dt; a.array[i * 3] += v[i].x * dt; a.array[i * 3 + 1] += v[i].y * dt; a.array[i * 3 + 2] += v[i].z * dt } a.needsUpdate = true;
    pts.material.opacity = Math.max(0, .85 - t * .5); if (t > 1.8) { ra.world.remove(pts); const i = ra.tickers.indexOf(tk); if (i >= 0) ra.tickers.splice(i, 1) } };
  ra.tickers.push(tk);
}
function flap() { if (busy) return; ra.play('nado', 1, .8); try { navigator.vibrate && navigator.vibrate([60, 40, 60]) } catch (e) {} F.to(F.randomPoint(.5, 1.2, 1.4), null, {speed: H(.8)}); say('🌊 A strong flap! Its four flippers were like oars.') }
function deepSea() { deep = S.deep(!deep); ra.sun.intensity = deep ? 1.2 : 2.2; say(deep ? '🌊 Into the deep sea! Everything turns dark blue.' : '☀️ Back to the light.') }

function onFreeTap(p) { if (pl && !busy) { const l = pl.obj.worldToLocal(ra.world.localToWorld(p.clone())); if (Math.hypot(l.x, l.z) < 3) flap() } }
function update(dt) {
  if (!pl) return; S && S.update(dt);
  if (F.moving()) ra.playLoop('nado', .2, .7); else ra.stop('nado');
  if (busy || !pl.free) return;
  if ((nextTrip -= dt) < 0) { nextTrip = rnd(5, 9); F.to(F.randomPoint(.5, 1.2, 1.4), null, {speed: H(.35)}) }
}
function onButton(id) {
  if (id === 'mar') return deepSea();
  if (busy) { say('🌊 Wait, it is busy…'); return }
  if (id === 'pez') ra.ask('pez', 'Tap the floor where you want to release the fish'); else if (id === 'piedras') ra.ask('piedras', 'Tap the floor where you want to put the pebbles');
  else if (id === 'cuello') neck(); else if (id === 'respirar') breathe();
}
function onTap(id, p) { if (id === 'pez') fishAt(p); else if (id === 'piedras') stonesAt(p) }
function command(c) {
  if (c === 'deep') return deepSea();
  if (c === 'speak') { flap(); return }
  if (busy && c !== 'stay') { say('🌊 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { take(); const cp = ra.camFloorPos(); const d = pl.pos.clone().sub(cp).setY(0); if (d.length() < .1) d.set(0, 0, 1); d.normalize();
      const t = cp.clone().addScaledVector(d, H(1.4)); t.y = H(.6); say('🐾 It heard you! It is swimming toward you.');
      F.to(t, () => { F.to(t, free, {face: cp.clone().setY(H(.6))}); say('🌊 Here it is! Look at its very long neck and its flippers.') }, {speed: H(.55)}); break }
    case 'stay': pl.free = false; F.stop(); say('🧍 It stays still, floating. Walk around it to see it well!'); break;
    case 'free': pl.free = true; nextTrip = 1; say('🌿 Free! It swims wherever it wants.'); break;
    case 'fish': case 'eat': ra.ask('pez', 'Tap the floor where you want to release the fish'); break;
    case 'stones': ra.ask('piedras', 'Tap the floor where you want to put the pebbles'); break;
    case 'neck': neck(); break;
    case 'breathe': case 'fly': case 'jump': breathe(); break;
    case 'call': case 'run': flap(); break;
    case 'sit': case 'lie': say('🌊 It lived in the sea! It almost never left the water.'); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Plesiosaurus", "shake": "Sacudir", "call": "Mirar", "callSnd": "respiro", "labels": {"brazos": "Front flippers", "patas": "Back flippers"}, "antes": () => ra.setScale(SMALL)});
