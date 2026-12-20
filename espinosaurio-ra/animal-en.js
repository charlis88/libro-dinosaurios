// Espinosaurio en realidad aumentada: pesca el pez que el niño pone en el piso, atrapa en el aire el pez que le lanzas,
// muestra su gran vela y ruge.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=10';

let sp = null, spG = null, busy = false, fishTex = null, stepPh = 0;
const say = t => ra.msg(t);
const NOSE = 7.2;

const ra = new RA({
  emoji: '🦕', title: 'Real-size Spinosaurus', theName: 'the Spinosaurus',
  intro: 'Put a Spinosaurus in your yard: 15 metres, longer than a bus, with a sail on its back! Give it fish: it caught them with its crocodile-like snout.',
  placeText: 'Ready! Tap the floor where you want the Spinosaurus to appear (far from you: it is very long)',
  sounds: {roar: 'rugido.mp3', bite: 'mordida.mp3', splash: 'chapuzon.mp3', step1: 'pisada1.mp3', step2: 'pisada2.mp3'},
  usdz: 'espinosaurio.usdz', qlimg: 'espinosaurio-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.2},
  realText: '🦕 15 metres long! The longest meat-eating dinosaur we know of.',
  viewDist: 18, viewH: 1.8, shadowSpan: 6, groundColor: 0x9c8457, zoneR: 8,
  buttons: [
    {id: 'pez', label: '🐟 Fish'}, {id: 'lanzar', label: '🎯 Throw fish'}, {id: 'vela', label: '⛵ Sail'}, {id: 'rugido', label: '📢 Roar'},
  ],
  commands: [
    ['fish', ['pez', 'pescado', 'pesca', 'fish']],
    ['throw', ['lanza', 'lanzar', 'atrapa', 'throw', 'catch']],
    ['sail', ['vela', 'muestra', 'sail', 'show']],
    ['roar', ['ruge', 'rugido', 'roar']],
  ],
  help: '<b>Tell the Spinosaurus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>🐟 <b>fish</b> / pez · 🎯 <b>throw</b> / lanza<br>⛵ <b>sail</b> / vela · 📢 <b>roar</b> / ruge · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 🐟 you choose where the fish goes: tap the button, then the floor. With 🎯 you throw it at its mouth.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('espinosaurio.glb').then(g => { spG = g }),
  new THREE.TextureLoader().loadAsync('pez.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; fishTex = t })]);

function onPlace(p, yaw) {
  sp = ra.creature(spG, {walkSpeed: .9, run: null, turn: 1.0, accel: .8, wander: 5, nose: NOSE, rad: 2, ds: 4});
  sp.pos.copy(p); sp.yaw = yaw; sp.home = p.clone(); ra.world.add(sp.obj); sp.to('Quieta', 0);
  ra.play('roar', .7, 1.15);
  say('🦕 A Spinosaurus! Look at its sail and its long crocodile-like snout. Say "come!" or give it a fish.');
}
const rest = () => { sp.idle(); sp.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; sp.free = true };
const take = () => { busy = ra.busy = true; sp.free = false };
function update() {
  if (!sp) return;
  const a = sp.cur, n = sp.curName;
  if (a && n === 'Paso') {
    const d = a.getClip().duration, p = (a.time % d) / d;
    for (const c of [.01, .26, .51, .76]) if ((stepPh < c && p >= c) || (stepPh > p && c < p && stepPh > .9)) ra.play(Math.random() < .5 ? 'step1' : 'step2', .5, rnd(1.0, 1.15));
    stepPh = p;
  }
}
function makeFish() {
  const m = new THREE.MeshStandardMaterial({map: fishTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .6});
  const q = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6 * 177 / 700), m); q.castShadow = true; const g = new THREE.Group(); g.add(q); return g
}
// a fish flopping on the floor: it walks over, lunges down and snaps it
function fish(p) {
  const f = makeFish(); f.position.copy(p); f.position.y = .15; f.rotation.x = -Math.PI / 2 * .9; ra.world.add(f); take();
  let t = 0; const flop = dt => { t += dt; if (!f.parent) { ra.tickers.splice(ra.tickers.indexOf(flop), 1); return } f.position.y = .15 + Math.abs(Math.sin(t * 6)) * .18; f.rotation.z = Math.sin(t * 9) * .4 }; ra.tickers.push(flop);
  say('🐟 A fish! Spinosaurus ate lots of fish… some bigger than you!');
  sp.approach(p, NOSE - .3, () => {
    sp.act('Pescar', 1.8, () => { sp.act('Comer', 3, () => { free(); rest(); say('😋 Chomp! Its straight, pointed teeth held on to slippery fish.') }) },
      [[.4, () => ra.play('splash', .8)], [.5, () => { ra.play('bite', 1); ra.world.remove(f) }]]);
  });
}
// throw a fish at its head: it snaps it in the air
function throwFish() {
  if (busy) return; take();
  const head = new THREE.Vector3(); sp.obj.updateMatrixWorld(true);
  const nose = sp.pos.clone().add(sp.fwd().multiplyScalar(NOSE * ra.k)); nose.y = 2.6 * ra.k;
  const start = ra.camPos().clone(), f = makeFish(); f.position.copy(start); ra.world.add(f);
  sp.turnTo(ra.camFloorPos(), () => {});
  let t = 0; const dur = 1.1; say('🎯 Here it goes!');
  const fly = dt => { t += dt; const u = Math.min(1, t / dur); f.position.lerpVectors(start, nose, u); f.position.y += Math.sin(u * Math.PI) * 1.5 * ra.k; f.rotation.z += dt * 10;
    if (u >= .55 && !f.userData.s) { f.userData.s = 1; sp.act('Pescar', 1.8, () => { free(); rest(); say('🦕 It caught it in the air! That is how it hunted fish in the river, with a quick snap of its snout.') }, [[.5, () => ra.play('bite', 1)]]) }
    if (u >= 1) { ra.world.remove(f); ra.tickers.splice(ra.tickers.indexOf(fly), 1) } };
  ra.tickers.push(fly);
}
function sail() {
  if (busy) return; take();
  sp.act('Vela', 3, () => { free(); rest() }, [[.8, () => ra.play('roar', .6, 1.2)]]);
  say('⛵ It shows off its sail! Almost 2 metres tall: maybe it used it to show off and be seen from far away.');
}
function roar() {
  if (busy) return;
  sp.act('Rugido', 3, () => rest(), [[.5, () => ra.play('roar', 1, 1.15)]]);
  say('📢 It roars! Its head was long and narrow, like a crocodile’s.');
}
function onButton(id) {
  if (busy && id !== 'rugido') { say('🦕 Wait, it is busy…'); return }
  if (id === 'pez') ra.ask('pez', 'Tap the floor where you want to put the fish');
  else if (id === 'lanzar') throwFish(); else if (id === 'vela') sail(); else if (id === 'rugido') roar();
}
function onTap(id, p) { if (id === 'pez') fish(p) }
function command(c) {
  if (c === 'speak' || c === 'roar') return roar();
  if (busy && c !== 'stay') { say('🦕 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); sp.free = false; sp.approach(cp, NOSE + 1.5, () => { sp.hold('Quieta'); say('🦕 Here it is! Look closely at its straight, needle-like teeth.') }); say('🐾 It heard you! Here it comes…'); break }
    case 'stay': sp.free = false; sp.hold('Quieta'); say('🧍 It stays still. Walk beside it and see how long its tail is!'); break;
    case 'free': sp.free = true; sp.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': say('🦕 It preferred to rest in the water.'); break;
    case 'jump': say('🦕 It was far too heavy to jump! But it was a great swimmer.'); break;
    case 'run': say('🦕 On land it was slow: it was much better at swimming!'); break;
    case 'eat': case 'fish': ra.ask('pez', 'Tap the floor where you want to put the fish'); break;
    case 'throw': throwFish(); break;
    case 'sail': sail(); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Spinosaurus", "shake": "Vela", "call": "Rugido", "callSnd": "roar", "labels": {"brazos": "Front legs", "patas": "Back legs"}});
