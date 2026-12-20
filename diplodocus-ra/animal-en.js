// Diplodocus en realidad aumentada: chasquea su cola como un látigo (el teléfono vibra), baja el cuello larguísimo para comer
// los helechos que pones, se traga piedras para hacer la digestión y lanza su llamado.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop, huevo, botella} from '../ra-comun/props.js?v=2';
usarProps(['roca']);

let dp = null, dpG = null, busy = false, fernTex = null, stepPh = 0;
const say = t => ra.msg(t);
const NOSE = 12.5;

const ra = new RA({
  emoji: '🦕', title: 'Real-size Diplodocus', theName: 'the Diplodocus',
  intro: 'Put a Diplodocus in a big park: 26 metres, longer than two buses! Its thin tail cracked like a whip.',
  placeText: 'Ready! Tap the floor where you want the Diplodocus to appear (very far from you: it is super long!)',
  sounds: {crack: 'latigo.mp3', whoosh: 'coletazo.mp3', call: 'llamado.mp3', chew: 'mastica.mp3', gulp: 'trago.mp3', step1: 'pisada1.mp3', step2: 'pisada2.mp3'},
  usdz: 'diplodocus.usdz', qlimg: 'diplodocus-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.12},
  realText: '🦕 26 metres long! Walk along it: how many steps does it take?',
  viewDist: 32, viewH: 1.8, shadowSpan: 10, groundColor: 0xa8774a, zoneR: 14,
  buttons: [
    {id: 'latigo', label: '💥 Whip'}, {id: 'helecho', label: '🌿 Ferns'}, {id: 'piedra', label: '🪨 Stone'}, {id: 'llamado', label: '📢 Call'},
  ],
  commands: [
    ['whip', ['latigo', 'látigo', 'cola', 'chasquea', 'whip', 'tail', 'crack']],
    ['fern', ['helecho', 'helechos', 'come', 'hojas', 'fern', 'ferns', 'leaves']],
    ['stone', ['piedra', 'piedras', 'stone', 'rock']],
    ['call', ['llama', 'llamado', 'ruge', 'call', 'roar']],
  ],
  help: '<b>Tell the Diplodocus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>💥 <b>whip</b> / látigo · 🌿 <b>ferns</b> / helechos · 🪨 <b>stone</b> / piedra<br>📢 <b>call</b> / llama · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 🌿 and 🪨 you choose the place: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('diplodocus.glb').then(g => { dpG = g }),
  new THREE.TextureLoader().loadAsync('helecho.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; fernTex = t })]);

function onPlace(p, yaw) {
  dp = ra.creature(dpG, {walkSpeed: 1.1, run: null, turn: .5, accel: .5, wander: 8, nose: NOSE, rad: 3.5, ds: 7});
  dp.pos.copy(p); dp.yaw = yaw; dp.home = p.clone(); ra.world.add(dp.obj); dp.to('Quieta', 0);
  ra.play('call', .7, .9);
  say('🦕 A Diplodocus! Look from its head to the tip of its tail… so long! Tap 💥 to hear its whip.');
}
const rest = () => { dp.idle(); dp.st.wait = rnd(9, 14) };
const free = () => { busy = ra.busy = false; dp.free = true };
const take = () => { busy = ra.busy = true; dp.free = false };
function update() {
  if (!dp) return;
  const a = dp.cur, n = dp.curName;
  if (a && n === 'Paso') {
    const d = a.getClip().duration, p = (a.time % d) / d;
    for (const c of [.01, .26, .51, .76]) if ((stepPh < c && p >= c) || (stepPh > p && c < p && stepPh > .9)) { ra.play(Math.random() < .5 ? 'step1' : 'step2', .9, rnd(.65, .75)); try { navigator.vibrate && navigator.vibrate(30) } catch (e) {} }
    stepPh = p;
  }
}
function whip() {
  if (busy) return; take();
  dp.act('Latigo', 1.8, () => { free(); rest() }, [[.3, () => ra.play('whoosh', .8, .8)], [.75, () => { ra.play('crack', 1); try { navigator.vibrate && navigator.vibrate([60, 30, 120]) } catch (e) {} }]]);
  say('💥 CRACK! The tip of its tail moved so fast it may have cracked like a whip… to scare predators!');
}
function makeFern() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({map: fernTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .9});
  for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), m); q.position.y = .7; q.rotation.y = i * Math.PI / 3; q.castShadow = true; g.add(q) }
  return g
}
function fern(p) {
  const f = makeFern(); f.position.copy(p); f.position.y = 0; ra.world.add(f); take();
  say('🌿 Ferns! Watch it lower its super long neck to the ground…');
  dp.approach(p, NOSE - .5, () => {
    dp.act('Comer', 5, () => { ra.world.remove(f); free(); rest(); say('😋 Its teeth were like a comb: it stripped the leaves and swallowed them without chewing.') },
      [[1.4, () => ra.play('chew', 1)], [2.4, () => { ra.play('chew', 1); f.scale.multiplyScalar(.7) }], [3.4, () => f.scale.multiplyScalar(.5)]]);
  });
}
function stone(p) {
  let s = prop('roca', .4); if (s) s.position.copy(p).setY(0); else { s = new THREE.Mesh(new THREE.SphereGeometry(.18, 20, 14), new THREE.MeshStandardMaterial({color: 0x9b948a, roughness: .35})); s.scale.set(1, .75, 1.15); s.position.copy(p); s.position.y = .14; s.castShadow = true } ra.world.add(s); take();
  say('🪨 A smooth stone! Diplodocus swallowed stones to help grind up the leaves.');
  dp.approach(p, NOSE - .5, () => {
    dp.act('Comer', 5, () => { free(); rest(); say('🪨 It swallowed it! The stones in its belly ground the leaves, like a blender.') }, [[1.6, () => { ra.play('gulp', 1); ra.world.remove(s) }]]);
  });
}
function call() {
  if (busy) return;
  dp.act('Llamado', 3, () => rest(), [[.5, () => ra.play('call', 1, .85)]]);
  say('📢 Its call! With such a long neck, its voice may have been very deep.');
}
function onButton(id) {
  if (busy && id !== 'llamado') { say('🦕 Wait, it is busy…'); return }
  if (id === 'latigo') whip(); else if (id === 'helecho') ra.ask('helecho', 'Tap the floor where you want to put the ferns');
  else if (id === 'piedra') ra.ask('piedra', 'Tap the floor where you want to put the stone'); else if (id === 'llamado') call();
}
function onTap(id, p) { if (id === 'helecho') fern(p); else if (id === 'piedra') stone(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦕 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); dp.free = false; dp.approach(cp, NOSE + 2, () => { dp.hold('Quieta'); say('🦕 Here it is! Look up: its little head is way up there.') }); say('🐾 It heard you! Here it comes… slowly.'); break }
    case 'stay': dp.free = false; dp.hold('Quieta'); say('🧍 It stays still. Walk to the tip of its tail!'); break;
    case 'free': dp.free = true; dp.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': say('🦕 It was so big it almost never lay down!'); break;
    case 'jump': say('🦕 It weighed as much as 3 elephants! It could not jump.'); break;
    case 'run': say('🦕 Diplodocus walked slowly, step by step!'); break;
    case 'whip': whip(); break;
    case 'eat': case 'fern': ra.ask('helecho', 'Tap the floor where you want to put the ferns'); break;
    case 'stone': ra.ask('piedra', 'Tap the floor where you want to put the stone'); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Diplodocus", "shake": "Latigo", "call": "Llamado", "callSnd": "call", "labels": {"brazos": "Front legs", "patas": "Back legs"}});
