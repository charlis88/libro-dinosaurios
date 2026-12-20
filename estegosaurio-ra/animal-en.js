// Estegosaurio en realidad aumentada: come plantas bajas donde el niño las pone, da coletazos con las púas de su cola a lo que pongas detrás, brama y descansa.
import {RA, THREE, rnd, angTo} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop, huevo, botella} from '../ra-comun/props.js?v=2';
usarProps(['tronco']);

let steg = null, stegG = null, busy = false, plantTex = null;
const say = t => ra.msg(t);
const NOSE = 4.2, TAIL = 4.2;   // head and tail tip from the centre, metres

const ra = new RA({
  emoji: '🦕', title: 'Real-size Stegosaurus', theName: 'the Stegosaurus',
  intro: 'Put a Stegosaurus in your yard: 8.5 metres long, with plates taller than you! Give it low plants and put something behind it to see its spiked tail strike.',
  placeText: 'Ready! Tap the floor where you want the Stegosaurus to appear',
  sounds: {bram: 'bramido.mp3', chew: 'mastica.mp3', hit: 'golpe.mp3', whoosh: 'coletazo.mp3'},
  usdz: 'estegosaurio.usdz', qlimg: 'estegosaurio-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.3},
  realText: '🦕 8.5 metres long and 4 metres tall with its plates! As heavy as two small elephants.',
  viewDist: 12, viewH: 1.8, shadowSpan: 4, groundColor: 0x7d8f4a, zoneR: 5,
  buttons: [
    {id: 'planta', label: '🌿 Plant'}, {id: 'coletazo', label: '💥 Tail'}, {id: 'bramido', label: '📢 Bellow'}, {id: 'descansar', label: '😴 Rest'},
  ],
  commands: [
    ['plant', ['planta', 'plantas', 'helecho', 'hojas', 'plant', 'fern', 'leaves']],
    ['tail', ['cola', 'coletazo', 'pega', 'golpea', 'puas', 'púas', 'tail', 'hit', 'spikes']],
    ['bellow', ['brama', 'bramido', 'ruge', 'rugido', 'bellow', 'roar']],
  ],
  help: '<b>Tell the Stegosaurus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>😴 <b>lie down</b> / échate · 🌿 <b>plant</b> / planta<br>💥 <b>tail</b> / coletazo · 📢 <b>roar</b> / ruge · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 🌿 and 💥 you choose the place: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command,
});
ra.cfg.ready = Promise.all([ra.load('estegosaurio.glb').then(g => { stegG = g }), new THREE.TextureLoader().loadAsync('cica.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; plantTex = t })]);

function onPlace(p, yaw) {
  steg = ra.creature(stegG, {walkSpeed: .55, run: null, turn: 1.4, accel: 1, wander: 3, nose: NOSE, rad: 1.2, ds: 3});
  steg.pos.copy(p); steg.yaw = yaw; steg.home = p.clone(); ra.world.add(steg.obj); steg.to('Quieta', 0);
  ra.play('bram', .8);
  say('🦕 A Stegosaurus! Look at its plates: taller than you! Say "come!" or use the buttons.');
}
const rest = () => { steg.idle(); steg.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; steg.free = true };
const take = () => { busy = ra.busy = true; steg.free = false };
function makePlant() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({map: plantTex, transparent: true, alphaTest: .45, side: THREE.DoubleSide, roughness: .9});
  for (let i = 0; i < 4; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .76), m); q.position.y = .37; q.rotation.y = i * Math.PI / 4 + rnd(-.1, .1); q.castShadow = true; g.add(q) }
  return g
}
function plant(p) {
  const f = makePlant(); f.position.copy(p); f.position.y = 0; ra.world.add(f); take();
  say('🌿 A cycad! Stegosaurus ate low plants: its head stayed close to the ground.');
  steg.approach(p, NOSE - .1, () => {
    steg.act('Comer', 6, () => { ra.world.remove(f); free(); rest(); say('😋 Yum! Its brain was tiny, like a lemon… but it ate all day long!') },
      [[1, () => ra.play('chew', 1)], [2.2, () => { ra.play('chew', 1); f.scale.multiplyScalar(.7) }], [3.4, () => { ra.play('chew', 1); f.scale.multiplyScalar(.6) }], [4.6, () => f.scale.multiplyScalar(.4)]]);
  });
}
function makeLog() {
  const g = new THREE.Group(), bark = new THREE.MeshStandardMaterial({color: 0x6b4a2b, roughness: 1}), cut = new THREE.MeshStandardMaterial({color: 0xc9a46a, roughness: .9});
  const real = prop('tronco', 1.8); if (real) { real.rotation.y = Math.PI / 2; g.add(real); return g }
  const c = new THREE.Mesh(new THREE.CylinderGeometry(.28, .3, 1.8, 16, 1), [bark, cut, cut]); c.rotation.x = Math.PI / 2; c.position.y = .3; c.castShadow = true; g.add(c); return g
}
// the boy puts something on the floor; the Stegosaurus turns its BACK to it and strikes it with the spiked tail
function tail(p) {
  const L = makeLog(); L.position.copy(p); L.position.y = 0; ra.world.add(L); take();
  say('🪵 Something behind it… watch its spiked tail!');
  const dir = steg.pos.clone().sub(p).setY(0).normalize(), spot = p.clone().addScaledVector(dir, TAIL - .6);
  steg.goto(spot, () => {
    steg.turnTo(spot.clone().addScaledVector(dir, 5), () => {   // faces away from the target: tail toward it
      steg.act('Coletazo', 1.6, () => { free(); rest(); say('💥 WHAM! Scientists found an Allosaurus bone with a hole made by a spike just like these.') },
        [[.2, () => ra.play('whoosh', 1)], [.45, () => knock(L, steg.fwd().negate())]], .15);
    });
  }, {dist: .3});
}
function knock(L, dir) {
  ra.play('hit', 1); let t = 0; const side = new THREE.Vector3(dir.z, 0, -dir.x);
  const f = dt => { t += dt; if (!L.parent) return; const u = Math.min(1, t / 1.1);
    L.position.addScaledVector(side, dt * 3.5 * (1 - u)); L.position.addScaledVector(dir, dt * 1.5 * (1 - u)); L.position.y = Math.sin(u * Math.PI) * .5; L.rotation.y += dt * 5 * (1 - u);
    if (t > 6) { ra.world.remove(L); ra.tickers.splice(ra.tickers.indexOf(f), 1) } };
  ra.tickers.push(f);
}
function bellow() { if (busy) return; steg.act('Bramido', 3, () => rest(), [[.4, () => ra.play('bram', 1)]]);
  say('📢 A bellow! Nobody knows exactly how it sounded… maybe a deep sound, like a big moo!') }
function lie() { steg.free = false; steg.hold('Echada'); say('😴 It lies down to rest. Walk around it and count its plates! It had 17.') }

function onButton(id) {
  if (busy && id !== 'bramido') { say('🦕 Wait, it is busy…'); return }
  if (id === 'planta') ra.ask('planta', 'Tap the floor where you want to put the plant');
  else if (id === 'coletazo') ra.ask('coletazo', 'Tap the floor where you want to put the log');
  else if (id === 'bramido') bellow(); else if (id === 'descansar') lie();
}
function onTap(id, p) { if (id === 'planta') plant(p); else if (id === 'coletazo') tail(p) }
function command(c) {
  if (c === 'speak' || c === 'bellow') return bellow();
  if (busy && c !== 'stay') { say('🦕 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); steg.free = false; steg.approach(cp, NOSE + 1.5, () => { steg.hold('Quieta'); say('🦕 Here it is! Look at its small head… and its huge plates.') }); say('🐾 It heard you! It is coming… slowly.'); break }
    case 'stay': steg.free = false; steg.hold('Quieta'); say('🧍 It stays still. Walk around it and look at the four spikes on its tail!'); break;
    case 'free': steg.free = true; steg.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': lie(); break;
    case 'jump': say('🦕 It was far too heavy to jump!'); break;
    case 'run': say('🦕 Stegosaurus was slow: it walked calmly, like an elephant!'); break;
    case 'eat': case 'plant': ra.ask('planta', 'Tap the floor where you want to put the plant'); break;
    case 'tail': ra.ask('coletazo', 'Tap the floor where you want to put the log'); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Stegosaurus", "shake": "Coletazo", "call": "Bramido", "callSnd": "bram", "labels": {"brazos": "Front legs", "patas": "Back legs"}});
