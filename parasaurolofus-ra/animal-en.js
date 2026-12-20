// Parasaurolofus en realidad aumentada: sopla por su cresta, llama a su cría (que aparece donde el niño toca y corre hacia ella),
// come las plantas que el niño pone y corre alrededor del niño.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=10';

let pa = null, paG = null, babyG = null, baby = null, busy = false, plantTex = null, stepPh = 0;
const say = t => ra.msg(t);
const NOSE = 4.6;

const ra = new RA({
  emoji: '🦕', title: 'Real-size Parasaurolophus', theName: 'the Parasaurolophus',
  intro: 'Put a Parasaurolophus in your home: 9.5 metres long, with a hollow crest that sounded like a trumpet! Make it sing and call its baby.',
  placeText: 'Ready! Tap the floor where you want the Parasaurolophus to appear',
  sounds: {call: 'cresta.mp3', baby: 'cria.mp3', chew: 'mastica.mp3', step1: 'pisada1.mp3', step2: 'pisada2.mp3'},
  usdz: 'parasaurolofus.usdz', qlimg: 'parasaurolofus-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.3},
  realText: '🦕 9.5 metres long! Its crest was almost a metre long.',
  viewDist: 12, viewH: 1.8, shadowSpan: 4, groundColor: 0x7d8f4a, zoneR: 6,
  buttons: [
    {id: 'cresta', label: '🎺 Crest'}, {id: 'bebe', label: '👶 Baby'}, {id: 'planta', label: '🌿 Plant'}, {id: 'corre', label: '🏃 Run'},
  ],
  commands: [
    ['crest', ['canta', 'cresta', 'trompeta', 'llama', 'sing', 'call', 'crest']],
    ['baby', ['bebe', 'bebé', 'cria', 'cría', 'hijo', 'baby']],
    ['plant', ['planta', 'plantas', 'hojas', 'come', 'plant', 'leaves']],
  ],
  help: '<b>Tell the Parasaurolophus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>🎺 <b>sing</b> / canta · 👶 <b>baby</b> / bebé · 🌿 <b>plant</b> / planta<br>🏃 <b>run</b> / corre · 😴 <b>lie down</b> / échate · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 👶 and 🌿 you choose the place: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('parasaurolofus.glb').then(g => { paG = g }), ra.load('parasaurolofus.glb').then(g => { babyG = g }),
  new THREE.TextureLoader().loadAsync('planta.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; plantTex = t })]);

function onPlace(p, yaw) {
  pa = ra.creature(paG, {walkSpeed: .9, run: 'Corre', runSpeed: 4.5, turn: 1.6, accel: 1.2, wander: 4, nose: NOSE, rad: 1.3, ds: 3});
  pa.pos.copy(p); pa.yaw = yaw; pa.home = p.clone(); ra.world.add(pa.obj); pa.to('Quieta', 0);
  ra.play('call', .8);
  say('🦕 A Parasaurolophus! Look at its long crest. Tap 🎺 to make it sing.');
}
const rest = () => { pa.idle(); pa.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; pa.free = true };
const take = () => { busy = ra.busy = true; pa.free = false };
function update() {
  if (!pa) return;
  const a = pa.cur, n = pa.curName;
  if (a && (n === 'Paso' || n === 'Corre')) {
    const d = a.getClip().duration, p = (a.time % d) / d;
    for (const c of [.01, .26, .51, .76]) if ((stepPh < c && p >= c) || (stepPh > p && c < p && stepPh > .9)) ra.play(Math.random() < .5 ? 'step1' : 'step2', n === 'Corre' ? .6 : .4, rnd(1.1, 1.25));
    stepPh = p;
  }
}
function sing() {
  if (busy) return; take();
  pa.act('Llamado', 3, () => { free(); rest() }, [[.5, () => ra.play('call', 1)]]);
  say('🎺 Toooot! Air went through the tubes in its crest and sounded like a giant trumpet.');
}
// the baby appears where you tap, the mother calls, and it runs to her
function callBaby(p) {
  take();
  if (!baby) { baby = ra.creature(babyG, {walkSpeed: .7, run: 'Corre', runSpeed: 3, turn: 3, accel: 2, wander: 1, nose: NOSE * .35, rad: .5, ds: 1}); baby.obj.scale.setScalar(.35); ra.world.add(baby.obj) }
  baby.pos.copy(p); baby.pos.y = 0; baby.yaw = Math.atan2(pa.pos.x - p.x, pa.pos.z - p.z); baby.to('Quieta', 0); baby.free = false;
  say('👶 A baby! Now its mother will call it…');
  pa.turnTo(p, () => pa.act('Llamado', 3, () => { free(); rest() }, [[.5, () => ra.play('call', 1)], [1.6, () => {
    ra.play('baby', 1);
    const side = new THREE.Vector3(Math.cos(pa.yaw), 0, -Math.sin(pa.yaw)).multiplyScalar(2.2 * ra.k), spot = pa.pos.clone().add(side);
    baby.goto(spot, () => { baby.turnTo(pa.pos, () => baby.hold('Quieta')); ra.play('baby', .8, 1.15); say('💕 It reached its mother! Babies stayed close to the herd.') }, {run: true});
  }]]));
}
function makePlant() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({map: plantTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .9});
  for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), m); q.position.y = .55; q.rotation.y = i * Math.PI / 3 + rnd(-.1, .1); q.castShadow = true; g.add(q) }
  return g
}
function plant(p) {
  const f = makePlant(); f.position.copy(p); f.position.y = 0; ra.world.add(f); take();
  say('🌿 Plants! It tore off leaves with its duck-like beak and chewed them with hundreds of teeth.');
  pa.approach(p, NOSE - .2, () => {
    pa.act('Comer', 4, () => { ra.world.remove(f); free(); rest(); say('😋 Yum! It had lots of teeth in rows, like a grater.') },
      [[1, () => ra.play('chew', 1)], [2, () => { ra.play('chew', 1); f.scale.multiplyScalar(.7) }], [3, () => f.scale.multiplyScalar(.5)]]);
  });
}
// it runs a big circle around you
function runAround() {
  if (busy) return; take(); const c = ra.camFloorPos(), r = 7 * ra.k; let i = 0;
  say('🏃 Look at it run! It ran very fast to escape from predators.');
  const pts = [0, 1, 2, 3, 4, 5].map(k => c.clone().add(new THREE.Vector3(Math.sin(k * Math.PI / 3) * r, 0, Math.cos(k * Math.PI / 3) * r)));
  const next = () => { if (i >= pts.length) { free(); rest(); say('🦕 Phew! Now it rests.'); return } pa.goto(pts[i++], next, {run: true}) }; next();
}
function lie() { pa.free = false; pa.hold('Echada'); say('😴 It lies down to rest. Come closer to see its crest!') }
function onButton(id) {
  if (busy && id !== 'cresta') { say('🦕 Wait, it is busy…'); return }
  if (id === 'cresta') sing(); else if (id === 'bebe') ra.ask('bebe', 'Tap the floor where you want the baby to appear');
  else if (id === 'planta') ra.ask('planta', 'Tap the floor where you want to put the plants'); else if (id === 'corre') runAround();
}
function onTap(id, p) { if (id === 'bebe') callBaby(p); else if (id === 'planta') plant(p) }
function command(c) {
  if (c === 'speak' || c === 'crest') return sing();
  if (busy && c !== 'stay') { say('🦕 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); pa.free = false; pa.approach(cp, NOSE + 1, () => { pa.hold('Quieta'); say('🦕 Here it is! Look closely at its duck-like beak.') }); say('🐾 It heard you! Here it comes…'); break }
    case 'stay': pa.free = false; pa.hold('Quieta'); say('🧍 It stays still. Walk around it and look at its crest!'); break;
    case 'free': pa.free = true; pa.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': lie(); break;
    case 'jump': say('🦕 It did not jump, but it ran on two legs!'); break;
    case 'run': runAround(); break;
    case 'baby': ra.ask('bebe', 'Tap the floor where you want the baby to appear'); break;
    case 'eat': case 'plant': ra.ask('planta', 'Tap the floor where you want to put the plants'); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Parasaurolophus", "shake": null, "call": "Llamado", "callSnd": "call", "labels": {"brazos": "Front legs", "patas": "Back legs"}});
