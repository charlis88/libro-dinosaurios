// Iguanodonte en realidad aumentada: se come las piñas que pones en el piso, se para en dos patas
// para mostrar los pinchos de sus pulgares, llama, corre alrededor del niño y se echa a descansar.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=11';

let ig = null, igG = null, busy = false, coneTex = null;
const say = t => ra.msg(t);
const NOSE = 5;

const ra = new RA({
  emoji: '🦕', title: 'Real-size Iguanodon', theName: 'the Iguanodon',
  intro: 'Put an Iguanodon in your home: 10 metres, as long as a bus! Give it pine cones to eat and ask it to stand on two legs to see the spikes on its thumbs.',
  placeText: 'Ready! Tap the floor where you want the Iguanodon to appear',
  sounds: {call: 'llamado.mp3', chew: '../parasaurolofus-ra/mastica.mp3', step1: '../parasaurolofus-ra/pisada1.mp3', step2: '../parasaurolofus-ra/pisada2.mp3'},
  usdz: 'iguanodonte.usdz', qlimg: 'iguanodonte-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.25},
  realText: '🦕 10 metres long, as long as a bus!',
  viewDist: 13, viewH: 2, shadowSpan: 3.5, groundColor: 0x6f7a44, zoneR: 7,
  buttons: [{id: 'pinas', label: '🌲 Pine cones'}, {id: 'pulgar', label: '👍 Thumbs'}, {id: 'llamado', label: '📢 Call'}, {id: 'corre', label: '🏃 Run'}, {id: 'echate', label: '😴 Lie down'}],
  commands: [
    ['cone', ['piña', 'piñas', 'pina', 'pinas', 'come', 'comida', 'pine cone', 'pinecone', 'eat', 'food']],
    ['thumb', ['pulgar', 'pulgares', 'pincho', 'párate', 'parate', 'arriba', 'thumb', 'thumbs', 'spike', 'stand up']],
    ['call', ['llama', 'llamado', 'ruge', 'call', 'roar']],
  ],
  help: '<b>Tell the Iguanodon</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>🌲 <b>pine cone</b> / piñas · 👍 <b>thumb</b> / pulgar · 😴 <b>lie down</b> / échate<br>📢 <b>call</b> / llama · 🏃 <b>run</b> / corre · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 🌲 you choose the place: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('iguanodonte.glb').then(g => { igG = g }),
  new THREE.TextureLoader().loadAsync('pina.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; coneTex = t })]);

function onPlace(p, yaw) {
  ig = ra.creature(igG, {walkSpeed: 1.3, run: 'Corre', runSpeed: 4.5, turn: 1.4, accel: 1.5, wander: 5, nose: NOSE, rad: 1.6, ds: 3, once: ['Llamado', 'Comer', 'Erguida']});
  ig.pos.copy(p); ig.yaw = yaw; ig.home = p.clone(); ra.world.add(ig.obj); ig.to('Quieta', 0);
  ra.play('call', .8);
  say('🦕 An Iguanodon! Tap 👍 Thumbs to see the spikes on its hands.');
}
const rest = () => { ig.idle(); ig.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; ig.free = true };
const take = () => { busy = ra.busy = true; ig.free = false };
let sp = 0;
function update() {
  if (!ig) return; const a = ig.cur, n = ig.curName; if (!a || (n !== 'Paso' && n !== 'Corre')) return;
  const d = a.getClip().duration, p = (a.time % d) / d;
  for (const k of [.01, .26, .51, .76]) if ((sp < k && p >= k) || (sp > p && k < p && sp > .9)) ra.play(Math.random() < .5 ? 'step1' : 'step2', n === 'Corre' ? .6 : .4, rnd(.85, 1));
  sp = p;
}
function call() { if (busy && ig.state !== 'idle' && ig.state !== 'hold') { ra.play('call', 1); return }
  ig.act('Llamado', 3, () => rest(), [[.3, () => ra.play('call', 1)]]); say('📢 Hoooom! It lived in herds, and maybe they called to each other like this.') }
// three pine cones on the floor where you tap; it walks to each one and eats it
function cones(p) {
  take(); const S = ra.k * .4, list = [];
  for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: coneTex, transparent: true, alphaTest: .3})); s.scale.set(S, S * 1.25, 1);
    const q = p.clone().add(new THREE.Vector3(rnd(-.6, .6) * ra.k * 2, 0, rnd(-.6, .6) * ra.k * 2)); s.position.copy(q).setY(S * .62); ra.world.add(s); list.push(s) }
  say('🌲 Pine cones! It ate plants: ferns, horsetails and pine cones.');
  let i = 0;
  const next = () => {
    if (i >= list.length) { free(); rest(); say('😋 Yummy! It had teeth for chewing, like a cow.'); return }
    const s = list[i++]; ig.approach(s.position.clone().setY(0), NOSE - .5, () => ig.act('Comer', 3, () => next(),
      [[.9, () => ra.play('chew', .9)], [1.8, () => { ra.world.remove(s); ra.play('chew', .9, 1.1) }]]));
  }; next();
}
function thumbs() {
  if (busy) return; take();
  say('👍 On two legs! Look at the spikes on its thumbs.');
  ig.act('Erguida', 4, () => { free(); rest() }, [[.6, () => ra.play('call', .7, .9)]]);
}
function runAround() {
  if (busy) return; take(); const c = ra.camFloorPos(), r = 7 * ra.k; let i = 0;
  say('🏃 Look at it trot! It could walk on four legs and run on two.');
  const pts = [0, 1, 2, 3, 4, 5].map(k => c.clone().add(new THREE.Vector3(Math.sin(k * Math.PI / 3) * r, 0, Math.cos(k * Math.PI / 3) * r)));
  const next = () => { if (i >= pts.length) { free(); rest(); say('🦕 Phew! Now it rests.'); return } ig.goto(pts[i++], next, {run: true}) }; next();
}
function lie() { if (busy) return; ig.free = false; ig.hold('Echada'); say('😴 It lies down to rest. Come closer and look!') }
function onButton(id) {
  if (id === 'llamado') return call();
  if (busy) { say('🦕 Wait, it is busy…'); return }
  if (id === 'pinas') ra.ask('pinas', 'Tap the floor where you want to put the pine cones');
  else if (id === 'pulgar') thumbs(); else if (id === 'corre') runAround(); else if (id === 'echate') lie();
}
function onTap(id, p) { if (id === 'pinas') cones(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦕 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); ig.free = false; ig.approach(cp, NOSE + 1, () => { ig.hold('Quieta'); say('🦕 Here it is! Look at its head, a bit like a horse.') }); say('🐾 It heard you! Here it comes…'); break }
    case 'stay': ig.free = false; ig.hold('Quieta'); say('🧍 It stays still. Find the spikes on its thumbs!'); break;
    case 'free': ig.free = true; ig.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': lie(); break;
    case 'jump': say('🦕 It did not jump, but it could stand on two legs!'); break;
    case 'run': runAround(); break;
    case 'cone': case 'eat': ra.ask('pinas', 'Tap the floor where you want to put the pine cones'); break;
    case 'thumb': thumbs(); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Iguanodon", "shake": "Erguida", "call": "Llamado", "callSnd": "call", "labels": {"brazos": "Front legs", "patas": "Back legs"}});
