// Triceratops in augmented reality: come helechos donde el niño los pone, embiste un tronco, muestra la gola, brama y descansa.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop, huevo, botella} from '../ra-comun/props.js?v=2';
usarProps(['tronco']);

let tri = null, triG = null, busy = false, fernTex = null, log = null;
const say = t => ra.msg(t);
const NOSE = 3.9;   // from the root (between the legs) to the beak, metres

const ra = new RA({
  emoji: '🦕', title: 'Real-size Triceratops', theName: 'the Triceratops',
  intro: 'Put a real Triceratops in your yard. It is 8 metres long, like a bus! Give it ferns, watch it charge with its horns and show off its frill.',
  placeText: 'Ready! Tap the floor where you want the Triceratops to appear',
  sounds: {bram: 'bramido.mp3', chew: 'mastica.mp3', hit: 'golpe.mp3'},
  usdz: 'triceratops.usdz', qlimg: 'triceratops-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.3},
  realText: '🦕 8 metres long and 6 tonnes! As heavy as a big elephant.',
  viewDist: 11, viewH: 1.6, shadowSpan: 4, groundColor: 0x8f8a5a, zoneR: 5,
  buttons: [
    {id: 'helecho', label: '🌿 Fern'}, {id: 'embestir', label: '💥 Charge'}, {id: 'gola', label: '🛡️ Frill'},
    {id: 'bramido', label: '📢 Bellow'}, {id: 'descansar', label: '😴 Rest'},
  ],
  commands: [
    ['fern', ['helecho', 'helechos', 'planta', 'plantas', 'hojas', 'fern', 'plant', 'leaves']],
    ['charge', ['embiste', 'embestir', 'cuernos', 'ataca', 'charge', 'horns', 'attack']],
    ['frill', ['gola', 'escudo', 'muestra', 'frill', 'shield', 'show']],
    ['bellow', ['brama', 'bramido', 'ruge', 'rugido', 'bellow', 'roar']],
  ],
  help: '<b>Tell the Triceratops</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>💨 <b>run</b> / corre · 😴 <b>lie down</b> / échate<br>🌿 <b>fern</b> / helecho · 💥 <b>charge</b> / embiste<br>🛡️ <b>frill</b> / gola · 📢 <b>roar</b> / ruge · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 🌿 and 💥 you choose the place: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command,
});
ra.cfg.ready = Promise.all([ra.load('triceratops.glb').then(g => { triG = g }), new THREE.TextureLoader().loadAsync('helecho.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; fernTex = t })]);

function onPlace(p, yaw) {
  tri = ra.creature(triG, {walkSpeed: .86, run: 'Trote', runSpeed: 2.4, turn: .9, accel: 1.2, wander: 3, nose: NOSE, rad: 1.2, ds: 3, once: ['Embestir']});
  tri.pos.copy(p); tri.yaw = yaw; tri.home = p.clone(); ra.world.add(tri.obj); tri.to('Quieta', 0);
  ra.play('bram', .8);
  say('🦕 A Triceratops! Its name means "three-horned face". Say "come!" or use the buttons.');
}
const rest = () => { tri.idle(); tri.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; tri.free = true };
const take = () => { busy = ra.busy = true; tri.free = false };

// ---------- food: a fern made of crossed leaves (the boy chooses the place) ----------
function makeFern() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({map: fernTex, transparent: true, alphaTest: .45, side: THREE.DoubleSide, roughness: .9});
  for (let i = 0; i < 4; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.25), m); q.position.y = .6; q.rotation.y = i * Math.PI / 4 + rnd(-.1, .1); q.castShadow = true; g.add(q) }
  g.scale.setScalar(rnd(.95, 1.15)); return g
}
function fern(p) {
  const f = makeFern(); f.position.copy(p); f.position.y = 0; ra.world.add(f); take();
  say('🌿 Ferns! Triceratops was a herbivore: it ate low plants.');
  tri.approach(p, NOSE - .8, () => {
    tri.act('Comer', 6, () => { ra.world.remove(f); free(); rest(); say('😋 Delicious! It had a parrot-like beak to cut tough plants, and hundreds of teeth to chew them.') },
      [[1.2, () => ra.play('chew', 1)], [2.4, () => { ra.play('chew', 1); f.scale.multiplyScalar(.7) }], [3.6, () => { ra.play('chew', 1); f.scale.multiplyScalar(.6) }], [4.8, () => { f.scale.multiplyScalar(.4) }]]);
    say('🦜 Watch it lower its head and snip the leaves with its beak…');
  });
}
// ---------- charge: a fallen log the boy places; the Triceratops knocks it away ----------
function makeLog() {
  const g = new THREE.Group(), bark = new THREE.MeshStandardMaterial({color: 0x6b4a2b, roughness: 1}), cut = new THREE.MeshStandardMaterial({color: 0xc9a46a, roughness: .9});
  const real = prop('tronco', 2.6); if (real) { g.add(real); return g }
  const c = new THREE.Mesh(new THREE.CylinderGeometry(.35, .4, 2.6, 18, 1), [bark, cut, cut]); c.rotation.z = Math.PI / 2; c.position.y = .37; c.castShadow = true; g.add(c); return g
}
function charge(p) {
  if (log) ra.world.remove(log); log = makeLog(); log.position.copy(p); log.position.y = 0; log.rotation.y = tri.yaw + Math.PI / 2; ra.world.add(log); take();
  say('🪵 A log in the way! Watch it push it aside with its horns…');
  tri.turnTo(p, () => {
    tri.o.walkSpeed = 2.2; tri.o.accel = 4; ra.play('bram', .6);
    tri.goto(p, () => {
      tri.o.walkSpeed = .86; tri.o.accel = 1.2;
      tri.act('Embestir', 1.6, () => { free(); rest(); say('💪 BOOM! It weighed 6 tonnes: nothing could stop it!') }, [[.75, () => hit(p)]], .15);
    }, {dist: NOSE + .2});
  });
}
function hit(p) {
  ra.play('hit', 1); const L = log, dir = p.clone().sub(tri.pos).setY(0).normalize(); let t = 0;
  const f = dt => { t += dt; if (!L.parent) return; const u = Math.min(1, t / 1.1);
    L.position.addScaledVector(dir, dt * 3 * (1 - u)); L.position.y = Math.sin(u * Math.PI) * .6; L.rotation.x += dt * 4 * (1 - u);
    if (t > 6) { ra.world.remove(L); ra.tickers.splice(ra.tickers.indexOf(f), 1) } };
  ra.tickers.push(f);
}
function frill() { if (busy) return; take(); ra.play('bram', .7);
  tri.act('Gola', 2.4, () => { free(); rest() }, [[1.2, () => ra.play('bram', .5, 1.1)]]);
  say('🛡️ Its frill! This bony shield helped it protect itself, show off, and be recognised by its herd.') }
function bellow() { if (busy) return; tri.act('Bramido', 3, () => rest(), [[.4, () => ra.play('bram', 1)]]);
  say('📢 A bellow! Scientists think they called each other with deep sounds, mouth closed.') }
function lie() { tri.free = false; tri.hold('Echada'); say('😴 It lies down to rest. Walk around it slowly and see how big its head is: one of the biggest of any land animal!') }

function onButton(id) {
  if (busy && id !== 'bramido') { say('🦕 Wait, it is busy…'); return }
  if (id === 'helecho') ra.ask('helecho', 'Tap the floor where you want to put the ferns');
  else if (id === 'embestir') ra.ask('embestir', 'Tap the floor where you want to put the log');
  else if (id === 'gola') frill(); else if (id === 'bramido') bellow(); else if (id === 'descansar') lie();
}
function onTap(id, p) { if (id === 'helecho') fern(p); else if (id === 'embestir') charge(p) }
function command(c) {
  if (c === 'speak' || c === 'bellow') return bellow();
  if (busy && c !== 'stay') { say('🦕 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); tri.free = false; tri.approach(cp, NOSE + 1.5, () => { tri.hold('Quieta'); say('🦕 Here it is! Look at its three horns: the top ones were almost a metre long.') }); say('🐾 It heard you! It is coming.'); break }
    case 'stay': tri.free = false; tri.hold('Quieta'); say('🧍 It stays still. Walk around it: look at its tail and its legs, strong as columns!'); break;
    case 'free': tri.free = true; tri.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': lie(); break;
    case 'jump': say('🦕 It was far too heavy to jump! It weighed about 6 tonnes.'); break;
    case 'run': { const f = tri.fwd(); tri.free = false; tri.goto(tri.pos.clone().addScaledVector(f, 7), () => rest(), {run: true}); say('💨 Trotting! It was heavy, but over short distances it could run faster than a person.'); break }
    case 'eat': case 'fern': ra.ask('helecho', 'Tap the floor where you want to put the ferns'); break;
    case 'charge': ra.ask('embestir', 'Tap the floor where you want to put the log'); break;
    case 'frill': frill(); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Triceratops", "shake": "Gola", "call": "Bramido", "callSnd": "bram", "labels": {"brazos": "Front legs", "patas": "Back legs"}});
